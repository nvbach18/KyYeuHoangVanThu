import { isValidClientId, isValidDriveId, isValidEmail, sanitizeText } from './security';

export interface EnvConfig {
  clientId: string;
  apiKey: string;
  folderId: string;
  adminEmails: string[];
}

export interface AdminSession {
  mode: 'google';
  email: string;
  name: string;
  accessToken: string;
  expiresAt: number;
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken(overrideConfig?: { prompt?: string }): void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient(cfg: {
            client_id: string;
            scope: string;
            callback: (resp: GisTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }): GisTokenClient;
          revoke(token: string, done?: () => void): void;
        };
      };
    };
  }
}

const LEGACY_RUNTIME_KEY = 'memory-book-runtime-cfg-v1';
const SESSION_KEY = 'memory-book-admin-session-v2';
const LEGACY_SESSION_KEY = 'memory-book-admin-session-v1';
const MAX_SESSION_TTL_MS = 3600 * 1000;
const DRIVE_SCOPES = 'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile';

function parseEmails(raw: string): string[] {
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => isValidEmail(s));
}

/** Extract and validate bare Drive folder ID whether configured as URL or raw ID. */
export function normalizeFolderId(input: string): string {
  const s = input.trim();
  const m = s.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  const candidate = m ? m[1] : s;
  return isValidDriveId(candidate) ? candidate : '';
}

/** Load immutable build-time configuration only (never accepts untrusted client localStorage overrides). */
export function loadConfig(): EnvConfig {
  try {
    localStorage.removeItem(LEGACY_RUNTIME_KEY);
    sessionStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // Ignore storage cleanup errors
  }

  const env = import.meta.env;
  const rawCid = (env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const clientId = isValidClientId(rawCid) ? rawCid : '';
  const apiKey = (env.VITE_GOOGLE_API_KEY || '').trim();
  const folderId = normalizeFolderId(env.VITE_DRIVE_FOLDER_ID || '');
  const adminEmails = parseEmails(env.VITE_ADMIN_EMAILS || '');
  return { clientId, apiKey, folderId, adminEmails };
}

function isValidStoredSession(raw: unknown, allowedEmails: readonly string[]): raw is AdminSession {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const s = raw as Record<string, unknown>;
  if (s.mode !== 'google') return false;
  if (!isValidEmail(s.email)) return false;
  const email = s.email.trim().toLowerCase();
  if (allowedEmails.length === 0 || !allowedEmails.includes(email)) return false;
  if (typeof s.accessToken !== 'string' || s.accessToken.length < 20 || s.accessToken.length > 4096) return false;
  if (typeof s.expiresAt !== 'number' || !Number.isFinite(s.expiresAt)) return false;
  const now = Date.now();
  if (s.expiresAt <= now + 30_000 || s.expiresAt > now + MAX_SESSION_TTL_MS + 60_000) return false;
  return true;
}

export class AdminAuth {
  config: EnvConfig = loadConfig();
  session: AdminSession | null = null;
  private listeners = new Set<(s: AdminSession | null) => void>();

  constructor() {
    this.restore();
  }

  get isAdmin(): boolean {
    return Boolean(this.session && this.token);
  }

  get token(): string | null {
    if (!this.session?.accessToken) return null;
    if (Date.now() > this.session.expiresAt - 60_000) return null;
    return this.session.accessToken;
  }

  get hasGoogleOAuth(): boolean {
    return Boolean(this.config.clientId && this.config.adminEmails.length > 0);
  }

  get hasDriveFolder(): boolean {
    return Boolean(this.config.folderId);
  }

  onChange(fn: (s: AdminSession | null) => void) {
    this.listeners.add(fn);
  }

  reloadConfig() {
    this.config = loadConfig();
  }

  private emit() {
    document.body.dataset.admin = String(this.isAdmin);
    this.listeners.forEach((fn) => fn(this.session));
  }

  private persist(s: AdminSession | null) {
    try {
      if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage write errors
    }
  }

  private restore() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) {
        document.body.dataset.admin = 'false';
        return;
      }
      const parsed: unknown = JSON.parse(raw);
      if (isValidStoredSession(parsed, this.config.adminEmails)) {
        this.session = {
          mode: 'google',
          email: parsed.email.trim().toLowerCase(),
          name: sanitizeText(parsed.name, 120) || parsed.email,
          accessToken: parsed.accessToken,
          expiresAt: parsed.expiresAt,
        };
      } else {
        sessionStorage.removeItem(SESSION_KEY);
        this.session = null;
      }
    } catch {
      this.session = null;
    }
    document.body.dataset.admin = String(this.isAdmin);
  }

  async signInWithGoogle(prompt: 'consent' | 'select_account' | '' = 'select_account'): Promise<AdminSession> {
    this.reloadConfig();
    if (!this.config.clientId || this.config.adminEmails.length === 0) {
      throw new Error('Cổng đăng nhập quản trị hiện không khả dụng.');
    }
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      throw new Error('Không thể khởi tạo dịch vụ xác thực. Vui lòng thử lại sau.');
    }

    const tokenResp = await new Promise<GisTokenResponse>((resolve, reject) => {
      const client = oauth2.initTokenClient({
        client_id: this.config.clientId,
        scope: DRIVE_SCOPES,
        callback: (resp) => {
          if (resp.error || !resp.access_token) {
            reject(new Error('Xác thực tài khoản không thành công hoặc đã bị hủy.'));
          } else {
            resolve(resp);
          }
        },
        error_callback: () => {
          reject(new Error('Không thể mở cửa sổ xác thực. Vui lòng kiểm tra trình chặn popup.'));
        },
      });
      client.requestAccessToken({ prompt });
    });

    const accessToken = tokenResp.access_token!;
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      referrerPolicy: 'no-referrer',
    });
    if (!userRes.ok) {
      window.google?.accounts?.oauth2?.revoke(accessToken);
      throw new Error('Không xác minh được danh tính tài khoản.');
    }
    const profile = (await userRes.json()) as { email?: string; email_verified?: boolean; name?: string };
    const email = (profile.email || '').trim().toLowerCase();
    if (!isValidEmail(email) || profile.email_verified === false) {
      window.google?.accounts?.oauth2?.revoke(accessToken);
      throw new Error('Tài khoản chưa được xác minh email hợp lệ.');
    }

    // Fail-closed authorization check against build-time admin allowlist
    if (!this.config.adminEmails.includes(email)) {
      window.google?.accounts?.oauth2?.revoke(accessToken);
      throw new Error('Tài khoản không có quyền truy cập Ban Biên Tập.');
    }

    const ttlMs = Math.min(MAX_SESSION_TTL_MS, Math.max(300, Number(tokenResp.expires_in) || 3500) * 1000);
    const session: AdminSession = {
      mode: 'google',
      email,
      name: sanitizeText(profile.name, 120) || email,
      accessToken,
      expiresAt: Date.now() + ttlMs,
    };
    this.session = session;
    this.persist(session);
    this.emit();
    return session;
  }

  /** Refresh expired OAuth token silently or via popup when Admin performs a Drive write. */
  async ensureToken(): Promise<string> {
    if (this.token) return this.token;
    const s = await this.signInWithGoogle('');
    if (!s.accessToken) throw new Error('Phiên đăng nhập đã hết hạn.');
    return s.accessToken;
  }

  signOut() {
    const tok = this.session?.accessToken;
    this.session = null;
    this.persist(null);
    if (tok) window.google?.accounts?.oauth2?.revoke(tok);
    this.emit();
  }
}
