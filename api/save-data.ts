import type { VercelRequest, VercelResponse } from '@vercel/node';
import { put } from '@vercel/blob';
import { applySecurityHeaders, isAllowedOrigin, verifyAdminRequest } from './_auth';

const FRAME_ID_RE = /^s\d{2}-\d{2}$/;
const FILE_ID_RE = /^[a-zA-Z0-9_-]{8,128}$/;
const CTRL_RE = /[\u0000-\u001F\u007F]/g;
const MAX_PAYLOAD_BYTES = 512 * 1024;
const MAX_FRAMES = 150;

const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

function cleanStr(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  return val.replace(CTRL_RE, ' ').trim().slice(0, maxLen);
}

function clampPct(val: unknown): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return 50;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function validatePayload(raw: unknown, adminEmail: string): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawMeta = obj.meta && typeof obj.meta === 'object' && !Array.isArray(obj.meta)
    ? (obj.meta as Record<string, unknown>)
    : null;
  const rawFrames = obj.frames && typeof obj.frames === 'object' && !Array.isArray(obj.frames)
    ? (obj.frames as Record<string, unknown>)
    : null;

  if (!rawMeta || !rawFrames) return null;
  const entries = Object.entries(rawFrames);
  if (entries.length > MAX_FRAMES) return null;

  const frames: Record<string, Record<string, unknown>> = {};
  for (const [id, entry] of entries) {
    if (!FRAME_ID_RE.test(id) || !entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const e = entry as Record<string, unknown>;
    const fileId = typeof e.fileId === 'string' && FILE_ID_RE.test(e.fileId.trim()) ? e.fileId.trim() : undefined;
    const mime = typeof e.mimeType === 'string' && ALLOWED_MIMES.has(e.mimeType.toLowerCase())
      ? e.mimeType.toLowerCase()
      : undefined;
    frames[id] = {
      ...(fileId ? { fileId } : {}),
      ...(mime ? { mimeType: mime } : {}),
      mediaKind: e.mediaKind === 'video' ? 'video' : 'image',
      fileName: cleanStr(e.fileName, 96),
      caption: cleanStr(e.caption, 240),
      place: cleanStr(e.place, 120),
      date: cleanStr(e.date, 48),
      fx: clampPct(e.fx),
      fy: clampPct(e.fy),
      at: typeof e.at === 'number' && Number.isFinite(e.at) && e.at > 0 ? e.at : Date.now(),
    };
  }

  return {
    version: 2,
    updatedAt: Date.now(),
    updatedBy: adminEmail,
    meta: {
      school: cleanStr(rawMeta.school, 120) || '',
      cls: cleanStr(rawMeta.cls, 120) || '',
      years: cleanStr(rawMeta.years, 64) || '',
      motto: cleanStr(rawMeta.motto, 180) || '',
    },
    frames,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  applySecurityHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }

  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const validated = validatePayload(req.body, admin.email);
    if (!validated) {
      return res.status(400).json({ error: 'Invalid manifest payload' });
    }

    const serialized = JSON.stringify(validated, null, 2);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_PAYLOAD_BYTES) {
      return res.status(413).json({ error: 'Payload too large' });
    }

    const blob = await put('data/memory-book-manifest.json', serialized, {
      access: 'public',
      contentType: 'application/json',
      addRandomSuffix: false,
    });

    return res.status(200).json({ url: blob.url });
  } catch (err) {
    console.error('[save-data] failed:', err instanceof Error ? err.message : 'unknown');
    return res.status(500).json({ error: 'Failed to save data' });
  }
}
