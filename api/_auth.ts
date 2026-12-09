import type { VercelRequest, VercelResponse } from '@vercel/node';

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

export interface VerifiedAdmin {
  email: string;
}

export function applySecurityHeaders(res: VercelResponse): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

export function isAllowedOrigin(req: VercelRequest): boolean {
  const allowedRaw = (process.env.ALLOWED_ORIGINS || '').trim();
  if (!allowedRaw) return true;
  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') return false;
  const allowed = allowedRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.includes(origin);
}

function getAdminAllowlist(): string[] {
  const raw = (process.env.ADMIN_EMAILS || process.env.VITE_ADMIN_EMAILS || '').trim();
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 5 && s.length <= 254 && EMAIL_RE.test(s));
}

/**
 * Zero-Trust server-side verification of Google OAuth Bearer token + Admin email allowlist.
 * Fails closed whenever ADMIN_EMAILS is unset or token cannot be verified by Google.
 */
export async function verifyAdminRequest(req: VercelRequest): Promise<VerifiedAdmin | null> {
  const allowlist = getAdminAllowlist();
  if (allowlist.length === 0) return null;

  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (token.length < 20 || token.length > 4096) return null;

  const expectedClientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  if (expectedClientId) {
    const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`);
    if (!infoRes.ok) return null;
    const info = (await infoRes.json()) as { aud?: string; exp?: string };
    if (info.aud !== expectedClientId) return null;
  }

  const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!userRes.ok) return null;

  const profile = (await userRes.json()) as { email?: string; email_verified?: boolean };
  const email = (profile.email || '').trim().toLowerCase();
  if (!email || profile.email_verified !== true || !allowlist.includes(email)) {
    return null;
  }

  return { email };
}
