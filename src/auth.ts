export interface EnvConfig {
  clientId: string;
  apiKey: string;
  folderId: string;
  adminEmails: string[];
  localPin: string;
}

export interface AdminSession {
  mode: 'google' | 'local';
  email: string;
  name: string;
  accessToken: string | null;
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

const RUNTIME_KEY = 'memory-book-runtime-cfg-v1';
const SESSION_KEY = 'memory-book-admin-session-v1';
const DRIVE_SCOPES = 'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile';

function parseEmails(raw: string): string[] {
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/** Extract bare folder ID whether user pasted a full Google Drive folder URL or just the ID. */
export function normalizeFolderId(input: string): string {
  const s = input.trim();
  const m = s.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : s;
}

export function loadConfig(): EnvConfig {
  const env = import.meta.env;
  let saved: Partial<{ clientId: string; apiKey: string; folderId: string; adminEmails: string }> = {};
  try {
    const raw = localStorage.getItem(RUNTIME_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    // Ignore storage read errors
  }
  const clientId = (saved.clientId || env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const apiKey = (saved.apiKey || env.VITE_GOOGLE_API_KEY || '').trim();
  const folderId = normalizeFolderId(saved.folderId || env.VITE_DRIVE_FOLDER_ID || '');
  const adminEmails = parseEmails(saved.adminEmails || env.VITE_ADMIN_EMAILS || '');
  const localPin = (env.VITE_LOCAL_ADMIN_PIN || 'hvt1967').trim();
  return { clientId, apiKey, folderId, adminEmails, localPin };
}

export function saveRuntimeConfig(patch: {
  clientId?: string;
  apiKey?: string;
  folderId?: string;
  adminEmails?: string;
}): EnvConfig {
  let prev: Record<string, string> = {};
  try {
    const raw = localStorage.getItem(RUNTIME_KEY);
    if (raw) prev = JSON.parse(raw);
  } catch {
    // Ignore
  }
  const next = { ...prev };
  if (patch.clientId !== undefined) next.clientId = patch.clientId.trim();
  if (patch.apiKey !== undefined) next.apiKey = patch.apiKey.trim();
  if (patch.folderId !== undefined) next.folderId = normalizeFolderId(patch.folderId);
  if (patch.adminEmails !== undefined) next.adminEmails = patch.adminEmails.trim();
  try {
    localStorage.setItem(RUNTIME_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return loadConfig();
}

export class AdminAuth {
  config: EnvConfig = loadConfig();
  session: AdminSession | null = null;
  private listeners = new Set<(s: AdminSession | null) => void>();

  constructor() {
    this.restore();
  }

  get isAdmin(): boolean {
    return this.session !== null;
  }

  get token(): string | null {
    if (!this.session?.accessToken) return null;
    if (Date.now() > this.session.expiresAt - 60_000) return null;
    return this.session.accessToken;
  }

  get hasGoogleOAuth(): boolean {
    return Boolean(this.config.clientId);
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
      // Ignore
    }
  }

  private restore() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) {
        document.body.dataset.admin = 'false';
        return;
      }
      const parsed = JSON.parse(raw) as AdminSession;
      if (parsed && parsed.expiresAt > Date.now() + 30_000) {
        this.session = parsed;
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {
      this.session = null;
    }
    document.body.dataset.admin = String(this.isAdmin);
  }

  async signInWithGoogle(prompt: 'consent' | 'select_account' | '' = 'select_account'): Promise<AdminSession> {
    this.reloadConfig();
    if (!this.config.clientId) {
      throw new Error('Chưa cấu hình VITE_GOOGLE_CLIENT_ID. Hãy nhập Google Client ID trong .env hoặc phần cài đặt.');
    }
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      throw new Error('Chưa tải được thư viện Google Identity Services. Kiểm tra kết nối mạng và tải lại trang.');
    }

    const tokenResp = await new Promise<GisTokenResponse>((resolve, reject) => {
      const client = oauth2.initTokenClient({
        client_id: this.config.clientId,
        scope: DRIVE_SCOPES,
        callback: (resp) => {
          if (resp.error || !resp.access_token) {
            reject(new Error(resp.error_description || resp.error || 'Đăng nhập Google bị hủy.'));
          } else {
            resolve(resp);
          }
        },
        error_callback: (err) => {
          reject(new Error(err.message || err.type || 'Không mở được cửa sổ đăng nhập Google.'));
        },
      });
      client.requestAccessToken({ prompt });
    });

    const accessToken = tokenResp.access_token!;
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!userRes.ok) throw new Error('Không xác minh được email tài khoản Google.');
    const profile = (await userRes.json()) as { email?: string; name?: string };
    const email = (profile.email || '').toLowerCase();
    if (!email) throw new Error('Tài khoản Google không trả về địa chỉ email.');

    if (this.config.adminEmails.length > 0 && !this.config.adminEmails.includes(email)) {
      window.google?.accounts?.oauth2?.revoke(accessToken);
      throw new Error(`Tài khoản ${email} không nằm trong danh sách Admin được cấp quyền.`);
    }

    const session: AdminSession = {
      mode: 'google',
      email,
      name: profile.name || email,
      accessToken,
      expiresAt: Date.now() + (tokenResp.expires_in ?? 3500) * 1000,
    };
    this.session = session;
    this.persist(session);
    this.emit();
    return session;
  }

  /** Local dev fallback when Google OAuth Client ID is not yet configured. */
  signInLocal(pin: string): AdminSession {
    this.reloadConfig();
    if (this.config.clientId) {
      throw new Error('Hệ thống đã kết nối Google OAuth. Vui lòng đăng nhập bằng tài khoản Google Admin.');
    }
    if (pin.trim() !== this.config.localPin) {
      throw new Error('Mã PIN quản trị cục bộ không đúng.');
    }
    const session: AdminSession = {
      mode: 'local',
      email: 'local-admin@preview',
      name: 'Quản trị cục bộ',
      accessToken: null,
      expiresAt: Date.now() + 12 * 3600 * 1000,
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
    if (!s.accessToken) throw new Error('Phiên đăng nhập Google đã hết hạn.');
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
