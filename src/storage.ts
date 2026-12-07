export interface Rec {
  id: string;
  blob?: Blob;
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

/** Storage abstraction — LocalIndexedDBProvider is active, GoogleDriveMediaProvider is the final-stage target. */
export interface MediaStorageProvider {
  readonly label: string;
  init(): Promise<void>;
  all(): Promise<Map<string, Rec>>;
  put(id: string, file: Blob, patch?: RecPatch): Promise<Rec>;
  patch(id: string, p: RecPatch): Promise<Rec>;
  clear(id: string): Promise<Rec | null>;
  meta(): Promise<Meta>;
  saveMeta(m: Partial<Meta>): Promise<Meta>;
  url(r: Rec): string | null;
}

const MAX_EDGE = 1600;

/** Downscale to display resolution off the main thread where OffscreenCanvas exists, so 120+ textures stay VRAM-friendly. */
export async function optimize(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k);
  const h = Math.round(bmp.height * k);
  let out: Blob;
  if (typeof OffscreenCanvas !== 'undefined') {
    const c = new OffscreenCanvas(w, h);
    c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    out = await c.convertToBlob({ type: 'image/webp', quality: 0.85 });
  } else {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    out = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), 'image/webp', 0.85));
  }
  bmp.close();
  return out;
}

const req = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, ko) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });

export class LocalIndexedDBProvider implements MediaStorageProvider {
  readonly label = 'IndexedDB Local Archive';
  private db!: IDBDatabase;
  private urls = new Map<string, string>();

  async init() {
    const open = indexedDB.open('memory-book-1967-2027', 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('frames', { keyPath: 'id' });
      open.result.createObjectStore('meta');
    };
    this.db = await req(open);
  }
  private store(name: 'frames' | 'meta', mode: IDBTransactionMode = 'readonly') {
    return this.db.transaction(name, mode).objectStore(name);
  }
  async all() {
    const list = (await req(this.store('frames').getAll())) as Rec[];
    return new Map(list.map((r) => [r.id, r]));
  }
  private async get(id: string): Promise<Rec> {
    return ((await req(this.store('frames').get(id))) as Rec) ?? { id, fx: 50, fy: 50, at: 0 };
  }
  private async save(r: Rec) {
    r.at = Date.now();
    await req(this.store('frames', 'readwrite').put(r));
    return r;
  }
  async put(id: string, file: Blob, patch: RecPatch = {}) {
    const r = await this.get(id);
    this.revoke(id);
    return this.save({ ...r, ...patch, blob: await optimize(file) });
  }
  async patch(id: string, p: RecPatch) {
    return this.save({ ...(await this.get(id)), ...p });
  }
  async clear(id: string) {
    this.revoke(id);
    const r = await this.get(id);
    delete r.blob;
    if (!r.caption && !r.place && !r.date) {
      await req(this.store('frames', 'readwrite').delete(id));
      return null;
    }
    return this.save(r);
  }
  async meta() {
    return { ...DEFAULT_META, ...((await req(this.store('meta').get('cover'))) as Meta | undefined) };
  }
  async saveMeta(m: Partial<Meta>) {
    const next = { ...(await this.meta()), ...m };
    await req(this.store('meta', 'readwrite').put(next, 'cover'));
    return next;
  }
  url(r: Rec) {
    if (!r.blob) return null;
    let u = this.urls.get(r.id);
    if (!u) this.urls.set(r.id, (u = URL.createObjectURL(r.blob)));
    return u;
  }
  private revoke(id: string) {
    const u = this.urls.get(id);
    if (u) URL.revokeObjectURL(u);
    this.urls.delete(id);
  }
}

/** Folder map used once Google Drive is connected: MemoryBook/Chapter{n}_{Name}/Section{nn}. */
export const DRIVE_ROOT = 'MemoryBook';
export const driveFolder = (ch: number, sec: number) =>
  `${DRIVE_ROOT}/Chapter${ch}_${['KhoiNguon', 'TiepNoi', 'VuonXa'][ch - 1]}/Section${String(sec).padStart(2, '0')}`;

/**
 * Google Drive provider stub (connect last).
 * 1. Load Google Identity Services + Picker (`https://accounts.google.com/gsi/client`, `https://apis.google.com/js/api.js`).
 * 2. Provide VITE_GDRIVE_CLIENT_ID / VITE_GDRIVE_API_KEY, scope `drive.file`.
 * 3. authorize() → token; openPicker(sectionFolder) → files; put() uploads multipart to driveFolder(ch, sec).
 * 4. Swap the provider in main.ts (or keep IndexedDB as a local cache layer).
 */
export class GoogleDriveMediaProvider implements MediaStorageProvider {
  readonly label = 'Google Drive API (stub)';
  constructor(readonly clientId = '', readonly apiKey = '') {}
  async authorize(): Promise<string> {
    throw new Error('OAuth2 hook: configure VITE_GDRIVE_CLIENT_ID to enable.');
  }
  async openPicker(folder: string): Promise<{ fileId: string; url: string }[]> {
    throw new Error(`Drive Picker hook ready for ${folder}.`);
  }
  async init() {}
  async all() {
    return new Map<string, Rec>();
  }
  async put(): Promise<Rec> {
    throw new Error('Drive not connected');
  }
  async patch(): Promise<Rec> {
    throw new Error('Drive not connected');
  }
  async clear() {
    return null;
  }
  async meta() {
    return { ...DEFAULT_META };
  }
  async saveMeta(m: Partial<Meta>) {
    return { ...DEFAULT_META, ...m };
  }
  url() {
    return null;
  }
}
