import type { AdminAuth } from './auth';
import {
  isValidDriveId,
  sanitizeFileName,
  sanitizeRelFolder,
  validateManifest,
  validateUploadFile,
} from './security';
import { DEFAULT_META, type Meta } from './storage';

const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const MANIFEST_NAME = 'memory-book-manifest.json';

export interface DriveFrameEntry {
  fileId?: string;
  mimeType?: string;
  mediaKind?: 'image' | 'video';
  fileName?: string;
  caption?: string;
  place?: string;
  date?: string;
  fx: number;
  fy: number;
  at: number;
}

export interface DriveManifest {
  version: 2;
  updatedAt: number;
  updatedBy?: string;
  meta: Meta;
  frames: Record<string, DriveFrameEntry>;
}

const escQ = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

export class GoogleDriveClient {
  private folderCache = new Map<string, string>();
  private manifestId: string | null = null;

  constructor(private auth: AdminAuth) {}

  get folderId(): string {
    return this.auth.config.folderId;
  }

  get apiKey(): string {
    return this.auth.config.apiKey;
  }

  get canReadPublic(): boolean {
    return Boolean(this.folderId && (this.apiKey || this.auth.token));
  }

  get canWrite(): boolean {
    return Boolean(this.folderId && this.auth.isAdmin && this.auth.session?.mode === 'google');
  }

  resetCaches() {
    this.folderCache.clear();
    this.manifestId = null;
  }

  /** Build a direct media URL for public/viewer display from a validated Drive file ID. */
  mediaUrl(fileId: string, kind: 'image' | 'video' = 'image', maxWidth = 800): string {
    if (!isValidDriveId(fileId)) return '';
    if (kind === 'image') {
      const w = Math.max(320, Math.min(2000, Math.round(maxWidth)));
      return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w${w}`;
    }
    if (this.apiKey) {
      return `${DRIVE_API}/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(this.apiKey)}`;
    }
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
  }

  /** Secondary Google Drive thumbnail endpoint used as graceful fallback if lh3 rate-limits or times out. */
  fallbackImageUrl(fileId: string, maxWidth = 800): string {
    if (!isValidDriveId(fileId)) return '';
    const w = Math.max(320, Math.min(2000, Math.round(maxWidth)));
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${w}`;
  }

  /** Safe non-verbose error mapper — never exposes raw backend payloads or credentials to UI. */
  private safeError(prefix: string, status: number): Error {
    if (status === 401 || status === 403) {
      return new Error(`${prefix}: Không đủ quyền truy cập kho tư liệu.`);
    }
    if (status === 404) {
      return new Error(`${prefix}: Không tìm thấy tư liệu yêu cầu.`);
    }
    if (status === 429) {
      return new Error(`${prefix}: Hệ thống đang quá tải, vui lòng thử lại sau.`);
    }
    return new Error(`${prefix}: Kết nối kho tư liệu tạm thời gián đoạn.`);
  }

  private async authHeaders(write = false): Promise<HeadersInit> {
    if (write) {
      const tok = await this.auth.ensureToken();
      return { Authorization: `Bearer ${tok}` };
    }
    const tok = this.auth.token;
    return tok ? { Authorization: `Bearer ${tok}` } : {};
  }

  private withKey(url: string, useToken: boolean): string {
    if (useToken || !this.apiKey) return url;
    return `${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(this.apiKey)}`;
  }

  /** Find a file or folder by exact name inside a validated parent folder. */
  private async findByName(parentId: string, name: string, mimeType?: string, write = false): Promise<string | null> {
    if (!isValidDriveId(parentId)) return null;
    const qParts = [`'${escQ(parentId)}' in parents`, `name = '${escQ(name)}'`, 'trashed = false'];
    if (mimeType) qParts.push(`mimeType = '${escQ(mimeType)}'`);
    const q = encodeURIComponent(qParts.join(' and '));
    const useToken = write || Boolean(this.auth.token);
    const url = this.withKey(`${DRIVE_API}?q=${q}&fields=files(id,name)&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`, useToken);
    const res = await fetch(url, {
      headers: await this.authHeaders(write),
      referrerPolicy: 'no-referrer-when-downgrade',
    });
    if (!res.ok) throw this.safeError('Không đọc được danh mục tư liệu', res.status);
    const data = (await res.json()) as { files?: { id: string }[] };
    const foundId = data.files?.[0]?.id ?? null;
    return foundId && isValidDriveId(foundId) ? foundId : null;
  }

  /** Ensure nested folder path (e.g. Chapter1_KhoiNguon/Section01) exists under the root folder. */
  async ensureSubfolder(relPath: string): Promise<string> {
    if (!isValidDriveId(this.folderId)) throw new Error('Kho lưu trữ chưa sẵn sàng.');
    const parts = sanitizeRelFolder(relPath);
    let parent = this.folderId;
    let key = parent;

    for (const part of parts) {
      key += `/${part}`;
      const cached = this.folderCache.get(key);
      if (cached) {
        parent = cached;
        continue;
      }
      const existing = await this.findByName(parent, part, 'application/vnd.google-apps.folder', true);
      if (existing) {
        this.folderCache.set(key, existing);
        parent = existing;
        continue;
      }
      const res = await fetch(`${DRIVE_API}?fields=id&supportsAllDrives=true`, {
        method: 'POST',
        headers: {
          ...(await this.authHeaders(true)),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: part,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parent],
        }),
      });
      if (!res.ok) throw this.safeError('Không tạo được thư mục lưu trữ', res.status);
      const created = (await res.json()) as { id?: string };
      if (!created.id || !isValidDriveId(created.id)) {
        throw new Error('Phản hồi tạo thư mục không hợp lệ.');
      }
      this.folderCache.set(key, created.id);
      parent = created.id;
    }
    return parent;
  }

  /** Load and strictly validate memory-book-manifest.json from the linked Drive folder. */
  async readManifest(): Promise<DriveManifest | null> {
    if (!this.canReadPublic) return null;
    const id = await this.findByName(this.folderId, MANIFEST_NAME, undefined, false);
    this.manifestId = id;
    if (!id) return null;
    const useToken = Boolean(this.auth.token);
    const url = this.withKey(`${DRIVE_API}/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`, useToken);
    const res = await fetch(url, {
      headers: await this.authHeaders(false),
      cache: 'no-store',
      referrerPolicy: 'no-referrer-when-downgrade',
    });
    if (!res.ok) throw this.safeError('Không đọc được dữ liệu kỷ yếu', res.status);
    const raw: unknown = await res.json();
    return validateManifest(raw, DEFAULT_META);
  }

  /** Create or update memory-book-manifest.json inside the linked Drive folder. */
  async writeManifest(manifest: DriveManifest): Promise<string> {
    if (!this.canWrite || !isValidDriveId(this.folderId)) throw new Error('Không có quyền ghi kho lưu trữ.');
    const headers = await this.authHeaders(true);
    const payload = JSON.stringify(manifest, null, 2);

    if (!this.manifestId) {
      this.manifestId = await this.findByName(this.folderId, MANIFEST_NAME, undefined, true);
    }

    if (this.manifestId && isValidDriveId(this.manifestId)) {
      const res = await fetch(`${DRIVE_UPLOAD}/${encodeURIComponent(this.manifestId)}?uploadType=media&supportsAllDrives=true`, {
        method: 'PATCH',
        headers: { ...headers, 'Content-Type': 'application/json; charset=UTF-8' },
        body: payload,
      });
      if (!res.ok) throw this.safeError('Lưu dữ liệu thất bại', res.status);
      return this.manifestId;
    }

    const boundary = `mb_${Date.now()}`;
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify({ name: MANIFEST_NAME, mimeType: 'application/json', parents: [this.folderId] }) +
      `\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      payload +
      `\r\n--${boundary}--`;

    const res = await fetch(`${DRIVE_UPLOAD}?uploadType=multipart&fields=id&supportsAllDrives=true`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    });
    if (!res.ok) throw this.safeError('Khởi tạo dữ liệu thất bại', res.status);
    const created = (await res.json()) as { id?: string };
    if (!created.id || !isValidDriveId(created.id)) {
      throw new Error('Phản hồi lưu dữ liệu không hợp lệ.');
    }
    this.manifestId = created.id;
    await this.makePublicReadable(created.id).catch(() => {});
    return created.id;
  }

  /** Upload a validated image or video to the target Drive subfolder using resumable upload. */
  async uploadMedia(blob: Blob, fileName: string, relFolder: string): Promise<{ fileId: string; mimeType: string }> {
    if (!this.canWrite) throw new Error('Không có quyền tải tư liệu lên kho lưu trữ.');
    const check = validateUploadFile(blob);
    if (!check.ok) throw new Error(check.reason);

    const parentId = await this.ensureSubfolder(relFolder);
    const headers = await this.authHeaders(true);
    const safeName = sanitizeFileName(fileName, `media.${check.ext}`);

    const initRes = await fetch(`${DRIVE_UPLOAD}?uploadType=resumable&fields=id&supportsAllDrives=true`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': check.mimeType,
        'X-Upload-Content-Length': String(blob.size),
      },
      body: JSON.stringify({
        name: safeName,
        mimeType: check.mimeType,
        parents: [parentId],
      }),
    });
    if (!initRes.ok) throw this.safeError('Khởi tạo tải tệp thất bại', initRes.status);
    const uploadUrl = initRes.headers.get('Location');
    if (!uploadUrl || !uploadUrl.startsWith('https://www.googleapis.com/upload/')) {
      throw new Error('Địa chỉ tải tệp không hợp lệ.');
    }

    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': check.mimeType },
      body: blob,
    });
    if (!putRes.ok) throw this.safeError('Tải tệp thất bại', putRes.status);
    const uploaded = (await putRes.json()) as { id?: string };
    if (!uploaded.id || !isValidDriveId(uploaded.id)) {
      throw new Error('Phản hồi tải tệp không hợp lệ.');
    }
    await this.makePublicReadable(uploaded.id).catch(() => {});
    return { fileId: uploaded.id, mimeType: check.mimeType };
  }

  /** Grant public read-only permission on newly uploaded files so visitors can view without signing in. */
  async makePublicReadable(fileId: string): Promise<void> {
    if (!isValidDriveId(fileId) || !this.canWrite) return;
    await fetch(`${DRIVE_API}/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true`, {
      method: 'POST',
      headers: {
        ...(await this.authHeaders(true)),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    });
  }

  /** Move an old replaced/cleared file to trash on Google Drive. */
  async trashFile(fileId: string): Promise<void> {
    if (!isValidDriveId(fileId) || !this.canWrite) return;
    await fetch(`${DRIVE_API}/${encodeURIComponent(fileId)}?supportsAllDrives=true`, {
      method: 'PATCH',
      headers: {
        ...(await this.authHeaders(true)),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed: true }),
    });
  }
}
