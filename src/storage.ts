import type { AdminAuth } from './auth';
import { GoogleDriveClient, type DriveFrameEntry, type DriveManifest } from './drive';
import {
  isAllowedMediaUrl,
  sanitizeFileName,
  sanitizeMetaPatch,
  sanitizeRecPatch,
  validateUploadFile,
} from './security';

export type MediaKind = 'image' | 'video';

export interface Rec {
  id: string;
  blob?: Blob;
  mediaKind?: MediaKind;
  mimeType?: string;
  fileName?: string;
  driveFileId?: string;
  caption?: string;
  place?: string;
  date?: string;
  fx: number;
  fy: number;
  at: number;
}
export type RecPatch = Partial<Pick<Rec, 'caption' | 'place' | 'date' | 'fx' | 'fy'>>;

export interface Meta {
  school: string;
  cls: string;
  years: string;
  motto: string;
}

export const DEFAULT_META: Meta = {
  school: 'TRƯỜNG THPT HOÀNG VĂN THỤ',
  cls: 'TIỀN THÂN: CẤP III VIỆT-BA B',
  years: '1967 – 2027 · 60 NĂM',
  motto: 'Mạch nguồn Lớp học · Trường học · Nhà trường',
};

export type SyncState = 'idle' | 'syncing' | 'saved' | 'local' | 'error';

export interface SyncStatus {
  state: SyncState;
  message: string;
}

export interface MediaStorageProvider {
  readonly label: string;
  init(): Promise<void>;
  all(): Promise<Map<string, Rec>>;
  put(id: string, file: Blob, relFolder?: string, fileName?: string, patch?: RecPatch): Promise<Rec>;
  patch(id: string, p: RecPatch): Promise<Rec>;
  clear(id: string): Promise<Rec | null>;
  meta(): Promise<Meta>;
  saveMeta(m: Partial<Meta>): Promise<Meta>;
  url(r: Rec): string | null;
  mediaKind(r: Rec): MediaKind;
}

const MAX_EDGE = 1600;

export const isVideoBlob = (file: Blob): boolean => file.type.startsWith('video/');

/** Validate MIME & size (blocks SVG XSS), then downscale raster images to WebP <=1600px off the main thread. */
export async function prepareMedia(file: Blob): Promise<{ blob: Blob; kind: MediaKind; ext: string }> {
  const check = validateUploadFile(file);
  if (!check.ok) {
    throw new Error(check.reason);
  }
  if (check.kind === 'video') {
    return { blob: file, kind: 'video', ext: check.ext };
  }
  if (check.mimeType === 'image/gif') {
    return { blob: file, kind: 'image', ext: 'gif' };
  }
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    if (typeof OffscreenCanvas !== 'undefined') {
      const c = new OffscreenCanvas(w, h);
      c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
      bmp.close();
      return { blob: await c.convertToBlob({ type: 'image/webp', quality: 0.86 }), kind: 'image', ext: 'webp' };
    }
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const out = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b ?? file), 'image/webp', 0.86));
    return { blob: out, kind: 'image', ext: 'webp' };
  } catch {
    return { blob: file, kind: 'image', ext: check.ext };
  }
}

export const DRIVE_ROOT = 'MemoryBook';
export const driveFolder = (ch: number, sec: number) =>
  `Chapter${ch}_${['', 'KhoiNguon', 'TiepNoi', 'VuonXa'][ch]}/Section${String(sec).padStart(2, '0')}`;

export class LocalIndexedDBProvider implements MediaStorageProvider {
  readonly label = 'IndexedDB Local Archive';
  private db: IDBDatabase | null = null;
  private urls = new Map<string, string>();
  private memFrames = new Map<string, Rec>();
  private memMeta: Meta = { ...DEFAULT_META };

  init(): Promise<void> {
    if (typeof indexedDB === 'undefined') return Promise.resolve();
    return new Promise((ok) => {
      try {
        const req = indexedDB.open('memory-book-1967-2027', 2);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('frames')) db.createObjectStore('frames', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        };
        req.onsuccess = () => {
          this.db = req.result;
          ok();
        };
        req.onerror = () => ok();
      } catch {
        ok();
      }
    });
  }

  private run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return new Promise((ok, bad) => {
      const r = fn(this.db!.transaction(store, mode).objectStore(store));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => bad(r.error);
    });
  }

  async all(): Promise<Map<string, Rec>> {
    if (!this.db) return new Map(this.memFrames);
    const list = await this.run<Rec[]>('frames', 'readonly', (s) => s.getAll());
    const map = new Map(list.map((r) => [r.id, r]));
    this.memFrames = new Map(map);
    return map;
  }

  async get(id: string): Promise<Rec | undefined> {
    if (!this.db) return this.memFrames.get(id);
    return this.run<Rec | undefined>('frames', 'readonly', (s) => s.get(id));
  }

  async saveRecord(rec: Rec): Promise<Rec> {
    this.memFrames.set(rec.id, rec);
    if (this.db) await this.run('frames', 'readwrite', (s) => s.put(rec));
    return rec;
  }

  async deleteRecord(id: string): Promise<void> {
    this.memFrames.delete(id);
    this.revoke(id);
    if (this.db) await this.run('frames', 'readwrite', (s) => s.delete(id));
  }

  async put(id: string, file: Blob, _relFolder?: string, fileName?: string, patch?: RecPatch): Promise<Rec> {
    const prev = await this.get(id);
    const prepared = await prepareMedia(file);
    const cleanPatch = patch ? sanitizeRecPatch(patch) : undefined;
    const safeName = sanitizeFileName(fileName || `${id}.${prepared.ext}`, `${id}.${prepared.ext}`);
    const rec: Rec = {
      id,
      fx: 50,
      fy: 50,
      ...prev,
      ...cleanPatch,
      blob: prepared.blob,
      mediaKind: prepared.kind,
      mimeType: prepared.blob.type,
      fileName: safeName,
      at: Date.now(),
    };
    await this.saveRecord(rec);
    this.revoke(id);
    return rec;
  }

  async patch(id: string, p: RecPatch): Promise<Rec> {
    const prev = await this.get(id);
    const rec: Rec = { id, fx: 50, fy: 50, ...prev, ...sanitizeRecPatch(p), at: Date.now() };
    await this.saveRecord(rec);
    return rec;
  }

  async clear(id: string): Promise<Rec | null> {
    const prev = await this.get(id);
    this.revoke(id);
    if (!prev) return null;
    const { blob: _b, driveFileId: _d, mediaKind: _k, mimeType: _m, fileName: _fn, ...rest } = prev;
    if (rest.caption || rest.place || rest.date) {
      const rec = { ...rest, at: Date.now() } as Rec;
      await this.saveRecord(rec);
      return rec;
    }
    await this.deleteRecord(id);
    return null;
  }

  async meta(): Promise<Meta> {
    if (!this.db) return { ...this.memMeta };
    const saved = await this.run<Meta | undefined>('meta', 'readonly', (s) => s.get('cover'));
    this.memMeta = { ...DEFAULT_META, ...saved };
    return { ...this.memMeta };
  }

  async saveMeta(m: Partial<Meta>): Promise<Meta> {
    const next = { ...(await this.meta()), ...sanitizeMetaPatch(m) };
    this.memMeta = next;
    if (this.db) await this.run('meta', 'readwrite', (s) => s.put(next, 'cover'));
    return next;
  }

  url(r: Rec): string | null {
    if (!r.blob) return null;
    let u = this.urls.get(r.id);
    if (!u) {
      u = URL.createObjectURL(r.blob);
      this.urls.set(r.id, u);
    }
    return u;
  }

  mediaKind(r: Rec): MediaKind {
    if (r.mediaKind) return r.mediaKind;
    if (r.mimeType?.startsWith('video/') || r.blob?.type.startsWith('video/')) return 'video';
    return 'image';
  }

  private revoke(id: string) {
    const u = this.urls.get(id);
    if (u) {
      URL.revokeObjectURL(u);
      this.urls.delete(id);
    }
  }
}

/**
 * Unified storage engine:
 * - Instant reads/writes against LocalIndexedDBProvider
 * - Public hydration from linked Google Drive folder (memory-book-manifest.json)
 * - Automatic Google Drive upload (images & videos) + manifest sync on every Admin edit
 */
export class HybridMemoryStorage implements MediaStorageProvider {
  readonly local = new LocalIndexedDBProvider();
  readonly drive: GoogleDriveClient;
  private records = new Map<string, Rec>();
  private currentMeta: Meta = { ...DEFAULT_META };
  private statusListeners = new Set<(s: SyncStatus) => void>();
  private manifestTimer: number | null = null;
  lastStatus: SyncStatus = { state: 'idle', message: 'Chưa đồng bộ' };

  constructor(private auth: AdminAuth) {
    this.drive = new GoogleDriveClient(auth);
  }

  get label(): string {
    return this.drive.folderId ? 'Google Drive Folder + IndexedDB Cache' : this.local.label;
  }

  onStatus(fn: (s: SyncStatus) => void) {
    this.statusListeners.add(fn);
    fn(this.lastStatus);
  }

  private emitStatus(state: SyncState, message: string) {
    this.lastStatus = { state, message };
    this.statusListeners.forEach((fn) => fn(this.lastStatus));
  }

  async init(): Promise<void> {
    await this.local.init();
    this.records = await this.local.all();
    this.currentMeta = await this.local.meta();
    await this.pullFromDrive();
  }

  /** Pull latest manifest from the linked Google Drive folder (works publicly via API Key or Admin token). */
  async pullFromDrive(): Promise<boolean> {
    if (!this.drive.canReadPublic) {
      this.emitStatus('local', 'Lưu cục bộ (chưa liên kết thư mục Drive)');
      return false;
    }
    this.emitStatus('syncing', 'Đang tải dữ liệu từ Google Drive...');
    try {
      const manifest = await this.drive.readManifest();
      if (!manifest) {
        this.emitStatus('saved', 'Đã kết nối Google Drive (thư mục mới)');
        return false;
      }
      this.currentMeta = { ...DEFAULT_META, ...manifest.meta };
      await this.local.saveMeta(this.currentMeta);

      for (const [id, entry] of Object.entries(manifest.frames || {})) {
        const prev = this.records.get(id);
        const merged: Rec = {
          ...prev,
          id,
          driveFileId: entry.fileId,
          mediaKind: entry.mediaKind ?? (entry.mimeType?.startsWith('video/') ? 'video' : 'image'),
          mimeType: entry.mimeType,
          fileName: entry.fileName,
          caption: entry.caption,
          place: entry.place,
          date: entry.date,
          fx: entry.fx ?? 50,
          fy: entry.fy ?? 50,
          at: entry.at ?? Date.now(),
        };
        // If remote file replaced an older local blob, drop stale blob so remote Drive file displays
        if (prev?.driveFileId && entry.fileId && prev.driveFileId !== entry.fileId) {
          delete merged.blob;
        }
        this.records.set(id, merged);
        await this.local.saveRecord(merged);
      }

      // Remove stale remote-only entries that were cleared on Drive
      for (const [id, rec] of [...this.records.entries()]) {
        if (rec.driveFileId && !manifest.frames?.[id]) {
          this.records.delete(id);
          await this.local.deleteRecord(id);
        }
      }

      this.emitStatus('saved', 'Đã đồng bộ dữ liệu Google Drive');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi đọc Google Drive';
      this.emitStatus('error', msg);
      return false;
    }
  }

  async all(): Promise<Map<string, Rec>> {
    return new Map(this.records);
  }

  async meta(): Promise<Meta> {
    return { ...this.currentMeta };
  }

  async put(id: string, file: Blob, relFolder = 'Uploads', fileName?: string, patch?: RecPatch): Promise<Rec> {
    const prev = this.records.get(id);
    const oldDriveId = prev?.driveFileId;
    const rec = await this.local.put(id, file, relFolder, fileName, patch);
    this.records.set(id, rec);

    if (this.drive.canWrite && rec.blob) {
      this.emitStatus('syncing', `Đang tải ${rec.mediaKind === 'video' ? 'video' : 'ảnh'} ${id.toUpperCase()} lên Drive...`);
      try {
        const upName = rec.fileName || `${id}.${rec.mediaKind === 'video' ? 'mp4' : 'webp'}`;
        const { fileId, mimeType } = await this.drive.uploadMedia(rec.blob, upName, relFolder);
        rec.driveFileId = fileId;
        rec.mimeType = mimeType;
        await this.local.saveRecord(rec);
        this.records.set(id, rec);
        if (oldDriveId && oldDriveId !== fileId) {
          void this.drive.trashFile(oldDriveId);
        }
        await this.syncManifestNow();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi tải tệp lên Drive';
        this.emitStatus('error', msg);
      }
    } else {
      this.emitStatus('local', 'Đã lưu cục bộ (đăng nhập Google Admin để đồng bộ Drive)');
    }
    return rec;
  }

  async patch(id: string, p: RecPatch): Promise<Rec> {
    const rec = await this.local.patch(id, p);
    this.records.set(id, rec);
    this.scheduleManifestSync();
    return rec;
  }

  async clear(id: string): Promise<Rec | null> {
    const prev = this.records.get(id);
    const oldDriveId = prev?.driveFileId;
    const next = await this.local.clear(id);
    if (next) this.records.set(id, next);
    else this.records.delete(id);

    if (this.drive.canWrite) {
      if (oldDriveId) void this.drive.trashFile(oldDriveId);
      await this.syncManifestNow();
    } else {
      this.emitStatus('local', 'Đã cập nhật cục bộ');
    }
    return next;
  }

  async saveMeta(m: Partial<Meta>): Promise<Meta> {
    this.currentMeta = await this.local.saveMeta(m);
    if (this.drive.canWrite) {
      await this.syncManifestNow();
    } else {
      this.emitStatus('local', 'Đã lưu bìa cục bộ');
    }
    return { ...this.currentMeta };
  }

  private scheduleManifestSync() {
    if (!this.drive.canWrite) {
      this.emitStatus('local', 'Đã lưu thay đổi cục bộ');
      return;
    }
    this.emitStatus('syncing', 'Đang lưu dữ liệu chỉnh sửa lên Google Drive...');
    if (this.manifestTimer !== null) window.clearTimeout(this.manifestTimer);
    this.manifestTimer = window.setTimeout(() => {
      this.manifestTimer = null;
      void this.syncManifestNow();
    }, 650);
  }

  async syncManifestNow(): Promise<void> {
    if (!this.drive.canWrite) {
      this.emitStatus('local', 'Chưa kết nối phiên Google Drive Admin');
      return;
    }
    this.emitStatus('syncing', 'Đang lưu dữ liệu lên Google Drive...');
    try {
      const frames: Record<string, DriveFrameEntry> = {};
      for (const [id, r] of this.records.entries()) {
        if (!r.driveFileId && !r.caption && !r.place && !r.date && r.fx === 50 && r.fy === 50) continue;
        frames[id] = {
          fileId: r.driveFileId,
          mimeType: r.mimeType,
          mediaKind: this.mediaKind(r),
          fileName: r.fileName,
          caption: r.caption,
          place: r.place,
          date: r.date,
          fx: r.fx ?? 50,
          fy: r.fy ?? 50,
          at: r.at ?? Date.now(),
        };
      }
      const manifest: DriveManifest = {
        version: 2,
        updatedAt: Date.now(),
        updatedBy: this.auth.session?.email,
        meta: this.currentMeta,
        frames,
      };
      await this.drive.writeManifest(manifest);
      this.emitStatus('saved', `Đã lưu Google Drive · ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi lưu dữ liệu lên Drive';
      this.emitStatus('error', msg);
    }
  }

  url(r: Rec, maxWidth = 800): string | null {
    const localUrl = this.local.url(r);
    if (localUrl && isAllowedMediaUrl(localUrl)) return localUrl;
    if (r.driveFileId) {
      const remote = this.drive.mediaUrl(r.driveFileId, this.mediaKind(r), maxWidth);
      return isAllowedMediaUrl(remote) ? remote : null;
    }
    return null;
  }

  fallbackUrl(r: Rec, maxWidth = 800): string | null {
    if (!r.driveFileId || this.mediaKind(r) !== 'image') return null;
    const remote = this.drive.fallbackImageUrl(r.driveFileId, maxWidth);
    return isAllowedMediaUrl(remote) ? remote : null;
  }

  mediaKind(r: Rec): MediaKind {
    return this.local.mediaKind(r);
  }
}
