import { FRAME } from './data';
import type { DriveFrameEntry, DriveManifest } from './drive';
import type { MediaKind, Meta, RecPatch } from './storage';

const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{8,128}$/;
const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const CLIENT_ID_RE = /^[a-zA-Z0-9._-]{6,128}\.apps\.googleusercontent\.com$/;
const FOLDER_SEGMENT_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const CTRL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

const ALLOWED_IMAGE_MIMES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

const ALLOWED_VIDEO_MIMES = new Map<string, string>([
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov'],
]);

const ALLOWED_MEDIA_HOSTS = new Set([
  'lh3.googleusercontent.com',
  'drive.google.com',
  'www.googleapis.com',
]);

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 120 * 1024 * 1024;

export function isValidDriveId(value: unknown): value is string {
  return typeof value === 'string' && DRIVE_ID_RE.test(value.trim());
}

export function isValidEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const s = value.trim().toLowerCase();
  return s.length >= 5 && s.length <= 254 && EMAIL_RE.test(s);
}

export function isValidClientId(value: unknown): value is string {
  return typeof value === 'string' && CLIENT_ID_RE.test(value.trim());
}

export function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(CTRL_CHARS_RE, ' ').trim().slice(0, maxLen);
}

export function clampPercent(value: unknown, fallback = 50): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** Allow only trusted HTTPS Google media hosts or local browser Blob URLs (blocks javascript:/data:/arbitrary hosts). */
export function isAllowedMediaUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'blob:') {
      return parsed.origin === window.location.origin;
    }
    if (parsed.protocol === 'https:') {
      return ALLOWED_MEDIA_HOSTS.has(parsed.hostname);
    }
    return false;
  } catch {
    return false;
  }
}

export type FileValidationResult =
  | { ok: true; kind: MediaKind; mimeType: string; ext: string }
  | { ok: false; reason: string };

/** Strict MIME allowlist + size caps; explicitly blocks SVG uploads to prevent Stored SVG XSS. */
export function validateUploadFile(file: Blob): FileValidationResult {
  const mime = (file.type || '').toLowerCase().trim();
  const imgExt = ALLOWED_IMAGE_MIMES.get(mime);
  if (imgExt) {
    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return { ok: false, reason: 'Dung lượng ảnh không hợp lệ (tối đa 15MB).' };
    }
    return { ok: true, kind: 'image', mimeType: mime, ext: imgExt };
  }
  const vidExt = ALLOWED_VIDEO_MIMES.get(mime);
  if (vidExt) {
    if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
      return { ok: false, reason: 'Dung lượng video không hợp lệ (tối đa 120MB).' };
    }
    return { ok: true, kind: 'video', mimeType: mime, ext: vidExt };
  }
  return { ok: false, reason: 'Định dạng tệp không được hỗ trợ (chỉ chấp nhận JPG, PNG, WebP, GIF, MP4, WebM, MOV).' };
}

/** Prevent path traversal or control characters in uploaded filenames. */
export function sanitizeFileName(raw: string, fallback: string): string {
  const base = raw
    .replace(/[\\/]+/g, '_')
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[._-]+/, '')
    .slice(0, 96);
  return base || fallback;
}

/** Validate Drive relative folder path segments against path traversal and query injection. */
export function sanitizeRelFolder(relPath: string): string[] {
  const parts = relPath.split('/').filter(Boolean);
  if (!parts.length || parts.length > 4) {
    throw new Error('Đường dẫn thư mục lưu trữ không hợp lệ.');
  }
  for (const part of parts) {
    if (part === '.' || part === '..' || !FOLDER_SEGMENT_RE.test(part)) {
      throw new Error('Tên thư mục lưu trữ không hợp lệ.');
    }
  }
  return parts;
}

export function sanitizeMetaPatch(patch: Partial<Meta>): Partial<Meta> {
  const out: Partial<Meta> = {};
  if (patch.school !== undefined) out.school = sanitizeText(patch.school, 120);
  if (patch.cls !== undefined) out.cls = sanitizeText(patch.cls, 120);
  if (patch.years !== undefined) out.years = sanitizeText(patch.years, 64);
  if (patch.motto !== undefined) out.motto = sanitizeText(patch.motto, 180);
  return out;
}

export function sanitizeRecPatch(patch: RecPatch): RecPatch {
  const out: RecPatch = {};
  if (patch.caption !== undefined) out.caption = sanitizeText(patch.caption, 240);
  if (patch.place !== undefined) out.place = sanitizeText(patch.place, 120);
  if (patch.date !== undefined) out.date = sanitizeText(patch.date, 48);
  if (patch.fx !== undefined) out.fx = clampPercent(patch.fx, 50);
  if (patch.fy !== undefined) out.fy = clampPercent(patch.fy, 50);
  return out;
}

/** Validate untrusted JSON loaded from Google Drive manifest before hydrating DOM or IndexedDB. */
export function validateManifest(raw: unknown, fallbackMeta: Meta): DriveManifest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawMeta = obj.meta && typeof obj.meta === 'object' && !Array.isArray(obj.meta)
    ? (obj.meta as Record<string, unknown>)
    : {};

  const meta: Meta = {
    school: sanitizeText(rawMeta.school, 120) || fallbackMeta.school,
    cls: sanitizeText(rawMeta.cls, 120) || fallbackMeta.cls,
    years: sanitizeText(rawMeta.years, 64) || fallbackMeta.years,
    motto: sanitizeText(rawMeta.motto, 180) || fallbackMeta.motto,
  };

  const frames: Record<string, DriveFrameEntry> = {};
  const rawFrames = obj.frames;
  if (rawFrames && typeof rawFrames === 'object' && !Array.isArray(rawFrames)) {
    for (const [id, entry] of Object.entries(rawFrames as Record<string, unknown>)) {
      if (!FRAME.has(id) || !entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const e = entry as Record<string, unknown>;
      const fileId = isValidDriveId(e.fileId) ? e.fileId.trim() : undefined;
      const rawMime = typeof e.mimeType === 'string' ? e.mimeType.toLowerCase().trim() : '';
      const mimeType = ALLOWED_IMAGE_MIMES.has(rawMime) || ALLOWED_VIDEO_MIMES.has(rawMime) ? rawMime : undefined;
      const mediaKind: MediaKind =
        e.mediaKind === 'video' || (mimeType && ALLOWED_VIDEO_MIMES.has(mimeType)) ? 'video' : 'image';

      const clean: DriveFrameEntry = {
        fileId,
        mimeType,
        mediaKind,
        fileName: typeof e.fileName === 'string' ? sanitizeFileName(e.fileName, id) : undefined,
        caption: typeof e.caption === 'string' ? sanitizeText(e.caption, 240) : undefined,
        place: typeof e.place === 'string' ? sanitizeText(e.place, 120) : undefined,
        date: typeof e.date === 'string' ? sanitizeText(e.date, 48) : undefined,
        fx: clampPercent(e.fx, 50),
        fy: clampPercent(e.fy, 50),
        at: typeof e.at === 'number' && Number.isFinite(e.at) && e.at > 0 ? e.at : Date.now(),
      };
      frames[id] = clean;
    }
  }

  return {
    version: 2,
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : Date.now(),
    updatedBy: isValidEmail(obj.updatedBy) ? obj.updatedBy.trim().toLowerCase() : undefined,
    meta,
    frames,
  };
}

let inspectGuardInstalled = false;

/**
 * Client-side anti-inspect & content deterrence layer:
 * Blocks right-click context menu, DevTools / View-Source / Save shortcuts,
 * and media drag-out without interrupting normal scrolling or form inputs.
 */
export function installInspectProtection(): void {
  if (inspectGuardInstalled) return;
  inspectGuardInstalled = true;

  document.addEventListener(
    'contextmenu',
    (ev) => {
      ev.preventDefault();
    },
    { capture: true },
  );

  document.addEventListener(
    'keydown',
    (ev) => {
      const key = (ev.key || '').toLowerCase();
      const ctrlOrMeta = ev.ctrlKey || ev.metaKey;
      const isF12 = ev.key === 'F12' || ev.keyCode === 123;
      const isDevToolsShortcut =
        (ev.ctrlKey && ev.shiftKey && (key === 'i' || key === 'j' || key === 'c' || key === 'k')) ||
        (ev.metaKey && ev.altKey && (key === 'i' || key === 'j' || key === 'c' || key === 'u'));
      const isViewSourceOrSave = ctrlOrMeta && !ev.shiftKey && !ev.altKey && (key === 'u' || key === 's');

      if (isF12 || isDevToolsShortcut || isViewSourceOrSave) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
      }
    },
    { capture: true },
  );

  document.addEventListener(
    'dragstart',
    (ev) => {
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === 'IMG' || target.tagName === 'VIDEO')) {
        ev.preventDefault();
      }
    },
    { capture: true },
  );

  if (import.meta.env.PROD) {
    const noop = () => {};
    try {
      console.log = noop;
      console.info = noop;
      console.debug = noop;
      console.warn = noop;
    } catch {
      // Ignore read-only console environments
    }
  }
}
