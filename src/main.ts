import './styles/base.css';
import './styles/sections.css';

import { mountAudioToggle } from './audio';
import { AdminAuth } from './auth';
import { FRAME, FRAMES, SECTION } from './data';
import { Engine } from './engine';
import type { FrameView } from './frame';
import { appLog } from './logger';
import { mountBackdropFlow, mountTypographyReveals, scheduleScrollRefresh } from './motion';
import { mountPreloader } from './preloader';
import { buildChapter1 } from './sections/ch1';
import { buildChapter2 } from './sections/ch2';
import { buildChapter3 } from './sections/ch3';
import { buildBridge12, buildBridge23, makeFactory } from './sections/shared';
import { DEFAULT_META, HybridMemoryStorage, type MediaKind, type Meta, type Rec, type RecPatch } from './storage';
import { mountThread } from './thread';
import { buildPrologue, mountAdminModal, mountLightbox, mountQuickMenu, mountRail, mountStudio, type StudioCtrl } from './ui';

declare global {
  interface Window {
    __MEMORY_BOOK__?: {
      engine: Engine;
      auth: AdminAuth;
      provider: HybridMemoryStorage;
      log: typeof appLog;
      totalFrames: number;
      populated: () => number;
      setExhibition: (on: boolean) => void;
      clearFrame: (id: string) => Promise<void>;
    };
  }
}

function showDriveNotice(message: string, onRetry?: () => void) {
  const host = document.getElementById('drive-toast');
  if (!host) return;
  host.hidden = false;
  host.innerHTML = `
    <span class="dt-msg">${message.replace(/</g, '&lt;')}</span>
    ${onRetry ? '<button type="button" class="dt-btn" id="dt-retry">Thử lại</button>' : ''}
    <button type="button" class="dt-close" id="dt-close" aria-label="Đóng thông báo">✕</button>
  `;
  host.classList.add('is-visible');
  host.querySelector('#dt-close')?.addEventListener('click', () => {
    host.classList.remove('is-visible');
    window.setTimeout(() => {
      host.hidden = true;
    }, 260);
  });
  host.querySelector('#dt-retry')?.addEventListener('click', () => {
    host.classList.remove('is-visible');
    onRetry?.();
  });
}

async function boot() {
  appLog.installGlobalHooks();
  appLog.info('INIT', 'Khởi động The Memory Book (1967 – 2027)...');
  const preloader = mountPreloader();

  const auth = new AdminAuth();
  const provider = new HybridMemoryStorage(auth);

  let studio: StudioCtrl | null = null;
  let lastSyncMsg = '';
  let retryPull: (() => void) | undefined;

  provider.onStatus((st) => {
    studio?.setSyncStatus(st);
    if (st.state === 'idle') return;
    const sig = `${st.state}|${st.message}`;
    if (sig !== lastSyncMsg) {
      lastSyncMsg = sig;
      if (st.state === 'error') {
        appLog.err('DRIVE', st.message);
        showDriveNotice(`Kết nối Google Drive tạm gián đoạn — đang dùng bản lưu trữ sẵn có.`, retryPull);
      } else if (st.state === 'saved') {
        appLog.ok('DRIVE', st.message);
      } else if (st.state === 'local') {
        appLog.warn('STORAGE', st.message);
      } else {
        appLog.info('DRIVE', st.message);
      }
    }
  });

  preloader.setProgress(0.24, 'Đang mở kho lưu trữ cục bộ & Google Drive...');
  await provider.init();
  preloader.setProgress(0.66, 'Đang dàn trang 60 năm Mạch Nguồn...');

  let records = await provider.all();
  let meta: Meta = await provider.meta().catch(() => ({ ...DEFAULT_META }));

  const engine = new Engine();
  const views = new Map<string, FrameView>();
  let lightbox!: ReturnType<typeof mountLightbox>;
  let adminModal!: ReturnType<typeof mountAdminModal>;

  const getUrl = (id: string, maxWidth = 800) => {
    const r = records.get(id);
    return r ? provider.url(r, maxWidth) : null;
  };

  const getFallbackUrl = (id: string, maxWidth = 800) => {
    const r = records.get(id);
    return r ? provider.fallbackUrl(r, maxWidth) : null;
  };

  const getKind = (id: string): MediaKind => {
    const r = records.get(id);
    return r ? provider.mediaKind(r) : 'image';
  };

  const applyFrame = (id: string) => {
    const v = views.get(id);
    if (!v) return;
    const r = records.get(id) ?? null;
    // Fetch compact =w800 thumbnails for gallery cards; hero/cinema screen uses =w1200
    const cardW = id === 's14-01' ? 1200 : 800;
    v.apply(
      r,
      r ? provider.url(r, cardW) : null,
      r ? provider.mediaKind(r) : 'image',
      r ? provider.fallbackUrl(r, cardW) : null,
    );
  };

  const hydrateAll = () => {
    for (const cfg of FRAMES) applyFrame(cfg.id);
    prologue.applyMeta(meta);
    studio?.refreshCounts();
  };

  const populatedCount = () => {
    let n = 0;
    for (const r of records.values()) if (r.blob || r.driveFileId) n++;
    return n;
  };

  const folderForFrame = (id: string) => {
    const cfg = FRAME.get(id);
    const sec = cfg ? SECTION.get(cfg.sec) : undefined;
    return sec?.drive || 'Uploads';
  };

  const onUpload = async (id: string, file: File) => {
    if (!auth.isAdmin) return;
    appLog.info('UPLOAD', `Đang tải ${file.name} vào ${id.toUpperCase()}...`);
    const rec = await provider.put(id, file, folderForFrame(id), `${id}_${file.name}`);
    records.set(id, rec);
    applyFrame(id);
    studio?.refreshCounts();
    appLog.ok('UPLOAD', `Đã lưu tư liệu cho ${id.toUpperCase()}`);
  };

  const onBatchUpload = async (secId: string, files: File[]) => {
    if (!auth.isAdmin) return;
    const sec = SECTION.get(secId);
    if (!sec) return;
    appLog.info('BATCH', `Tải hàng loạt ${files.length} tệp vào ${secId.toUpperCase()}...`);
    const emptyIds = sec.frames
      .filter((f) => {
        const r = records.get(f.id);
        return !r?.blob && !r?.driveFileId;
      })
      .map((f) => f.id);
    const allIds = sec.frames.map((f) => f.id);
    const queue = [...emptyIds, ...allIds.filter((id) => !emptyIds.includes(id))];
    for (let i = 0; i < files.length && i < queue.length; i++) {
      const id = queue[i];
      const rec = await provider.put(id, files[i], sec.drive, `${id}_${files[i].name}`);
      records.set(id, rec);
      applyFrame(id);
    }
    studio?.refreshCounts();
    appLog.ok('BATCH', `Hoàn tất tải ${Math.min(files.length, queue.length)} tệp vào ${secId.toUpperCase()}`);
  };

  const onPatch = async (id: string, patch: RecPatch) => {
    if (!auth.isAdmin) return;
    const rec = await provider.patch(id, patch);
    records.set(id, rec);
    applyFrame(id);
  };

  const onClear = async (id: string) => {
    if (!auth.isAdmin) return;
    const rec = await provider.clear(id);
    if (rec) records.set(id, rec);
    else records.delete(id);
    applyFrame(id);
    studio?.refreshCounts();
    appLog.warn('MEDIA', `Đã gỡ tư liệu khỏi khung ${id.toUpperCase()}`);
  };

  const mk = makeFactory(
    {
      upload: (id, file) => void onUpload(id, file),
      edit: (id) => studio?.openInspector(id),
      open: (id) => lightbox.open(id),
      isExhibition: () => studio?.isExhibition() ?? false,
      isAdmin: () => auth.isAdmin,
    },
    views,
  );

  // Replace static SEO fallback inside #root cleanly with the interactive scrollytelling app
  const root = document.getElementById('root')!;
  root.innerHTML = '';

  const prologue = buildPrologue(
    engine,
    meta,
    () => studio?.openCoverTab(),
    () => adminModal.open(),
  );
  root.appendChild(prologue.el);
  root.appendChild(buildChapter1(engine, mk));
  root.appendChild(buildBridge12(engine));
  root.appendChild(buildChapter2(engine, mk));
  root.appendChild(buildBridge23(engine));
  root.appendChild(buildChapter3(engine, mk));
  mountTypographyReveals(root);

  const onSaveMeta = async (patch: Partial<Meta>) => {
    if (!auth.isAdmin) return;
    meta = await provider.saveMeta(patch);
    prologue.applyMeta(meta);
    appLog.ok('META', 'Đã cập nhật thông tin bìa kỷ yếu');
  };

  const pullAndHydrate = async () => {
    await provider.pullFromDrive();
    records = await provider.all();
    meta = await provider.meta();
    hydrateAll();
    scheduleScrollRefresh('Đã đồng bộ lại tọa độ cuộn sau khi nạp Google Drive');
    appLog.ok('DATA', `Nạp xong ${populatedCount()} / ${FRAMES.length} khung tư liệu`);
  };
  retryPull = () => void pullAndHydrate();

  const handleSignOut = () => {
    auth.signOut();
    studio?.refreshAuth();
    appLog.info('AUTH', 'Đã đăng xuất tài khoản quản trị');
  };

  lightbox = mountLightbox(
    engine,
    (id) => ({
      rec: records.get(id) ?? null,
      url: getUrl(id, 1600),
      fallbackUrl: getFallbackUrl(id, 1600),
      kind: getKind(id),
    }),
    (id) => studio?.openInspector(id),
  );

  adminModal = mountAdminModal(
    engine,
    auth,
    async () => {
      studio?.refreshAuth();
      await pullAndHydrate();
    },
    async () => {
      provider.drive.resetCaches();
      studio?.refreshAuth();
      await pullAndHydrate();
    },
  );

  studio = mountStudio({
    engine,
    auth,
    getRec: (id): Rec | null => records.get(id) ?? null,
    getUrl: (id) => getUrl(id, 800),
    getKind,
    getMeta: () => meta,
    populatedCount,
    onUpload,
    onBatchUpload,
    onPatch,
    onClear,
    onSaveMeta,
    onSyncNow: async () => {
      await provider.syncManifestNow();
    },
    onPullNow: pullAndHydrate,
    onSignOut: handleSignOut,
    onOpenAdminModal: () => adminModal.open(),
    onExhibitionChange: () => {},
  });

  studio.setSyncStatus(provider.lastStatus);
  auth.onChange(() => studio?.refreshAuth());

  mountRail(engine);
  mountThread(engine);
  mountBackdropFlow(engine);
  mountAudioToggle(engine);
  mountQuickMenu({
    engine,
    auth,
    onOpenLogin: () => adminModal.open(),
    onOpenStudio: () => studio?.openStudio(),
    onSignOut: handleSignOut,
  });

  hydrateAll();
  appLog.ok('READY', `Sẵn sàng · ${populatedCount()} / ${FRAMES.length} khung có tư liệu`);

  engine.start();
  scheduleScrollRefresh('Đã đồng bộ tọa độ ScrollTrigger sau khi nạp tư liệu', 220);

  // Resolve preloader gracefully once fonts settle (with fast cap so it never blocks)
  preloader.setProgress(0.92, 'Hoàn thiện typography & hiệu ứng...');
  Promise.race([document.fonts.ready, new Promise((ok) => window.setTimeout(ok, 450))]).then(() => {
    preloader.finish();
    scheduleScrollRefresh(undefined, 90);
  });

  window.__MEMORY_BOOK__ = {
    engine,
    auth,
    provider,
    log: appLog,
    totalFrames: FRAMES.length,
    populated: populatedCount,
    setExhibition: (on) => studio?.setExhibition(on),
    clearFrame: onClear,
  };
}

boot().catch((err) => {
  appLog.err('FATAL', err instanceof Error ? err.message : String(err));
  document.getElementById('preloader')?.remove();
  showDriveNotice('Có lỗi khởi tạo ứng dụng. Nhấn Thử lại để tải lại trang.', () => location.reload());
});
