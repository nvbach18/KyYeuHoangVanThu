import type { FrameCfg } from './data';
import { scheduleScrollRefresh } from './motion/scroll';
import { isAllowedMediaUrl, validateUploadFile } from './security';
import type { MediaKind, Rec } from './storage';

export interface FrameHandlers {
  upload(id: string, file: File): void;
  edit(id: string): void;
  open(id: string): void;
  isExhibition(): boolean;
  isAdmin(): boolean;
}

export interface FrameOpts {
  cls?: string;
  scrim?: 'sepia' | 'frost';
  tape?: boolean;
  clip?: 1 | 2 | 3;
  hideMeta?: boolean;
}

export interface FrameView {
  id: string;
  cfg: FrameCfg;
  root: HTMLElement;
  scrimEl: HTMLElement | null;
  apply(rec: Rec | null, url: string | null, kind?: MediaKind, fallbackUrl?: string | null): void;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const isAcceptedFile = (f: File) => validateUploadFile(f).ok;

function emptyMarkup(cfg: FrameCfg): string {
  const num = String(cfg.n).padStart(2, '0');
  if (cfg.ch === 1) {
    return `
      <div class="f-empty f-empty-1" aria-hidden="true">
        <span class="f-corner c-tl"></span><span class="f-corner c-tr"></span>
        <span class="f-corner c-bl"></span><span class="f-corner c-br"></span>
        <div class="f-e-top">
          <span class="f-stamp">ARC</span>
          <span class="f-code">${esc(cfg.fig)}</span>
        </div>
        <div class="f-e-mid">
          <span class="f-e-num">${num}</span>
          <span class="f-e-hint f-e-hint-admin">THẢ HOẶC NHẤP TẢI ẢNH / VIDEO</span>
          <span class="f-e-hint f-e-hint-pub">TƯ LIỆU LƯU TRỮ · 1967</span>
        </div>
        <div class="f-e-bot">${esc(cfg.date)} · ${esc(cfg.place)}</div>
      </div>`;
  }
  if (cfg.ch === 2) {
    return `
      <div class="f-empty f-empty-2" aria-hidden="true">
        <span class="f-cross-h"></span><span class="f-cross-v"></span>
        <div class="f-e-top">
          <span class="f-code">${esc(cfg.fig)}</span>
          <span class="f-tag">THANH XUÂN · DẤU ẤN</span>
        </div>
        <div class="f-e-mid">
          <span class="f-e-num">${num}</span>
          <span class="f-e-hint f-e-hint-admin">KÉO THẢ HOẶC NHẤP TẢI ẢNH / VIDEO</span>
          <span class="f-e-hint f-e-hint-pub">KHO TƯ LIỆU HOÀNG VĂN THỤ</span>
        </div>
        <div class="f-e-bot">${esc(cfg.place)} — ${esc(cfg.date)}</div>
      </div>`;
  }
  return `
    <div class="f-empty f-empty-3" aria-hidden="true">
      <span class="f-ret r-tl"></span><span class="f-ret r-tr"></span>
      <span class="f-ret r-bl"></span><span class="f-ret r-br"></span>
      <div class="f-e-top">
        <span class="f-code">${esc(cfg.fig)}</span>
        <span class="f-tag">HƯỚNG TỚI 2027 // ${num}</span>
      </div>
      <div class="f-e-mid">
        <span class="f-e-num">${num}</span>
        <span class="f-e-hint f-e-hint-admin">NHẤP HOẶC THẢ ẢNH / VIDEO TƯƠNG LAI</span>
        <span class="f-e-hint f-e-hint-pub">HỒ SƠ KỶ NIỆM 60 NĂM</span>
      </div>
      <div class="f-e-bot">${esc(cfg.place)} · ${esc(cfg.date)}</div>
    </div>`;
}

export function createFrame(cfg: FrameCfg, handlers: FrameHandlers, opts: FrameOpts = {}): FrameView {
  const root = document.createElement('figure');
  root.className = `frame frame-ch${cfg.ch} asp-${cfg.aspect}${opts.cls ? ` ${opts.cls}` : ''}${opts.clip ? ` clip-${opts.clip}` : ''}`;
  root.dataset.frameId = cfg.id;
  root.dataset.section = cfg.sec;
  root.dataset.chapter = String(cfg.ch);
  root.dataset.has = 'false';
  root.dataset.loading = 'false';
  root.dataset.kind = 'image';

  const isAboveFold = cfg.sec === 's01';
  const tapeHtml = opts.tape ? '<span class="f-tape" aria-hidden="true"></span>' : '';
  const scrimHtml = opts.scrim ? `<span class="f-scrim f-scrim-${opts.scrim} gpu" aria-hidden="true"></span>` : '';
  const metaHtml = opts.hideMeta
    ? ''
    : `<figcaption class="f-meta">
        <div class="f-meta-row">
          <span class="f-fig">${esc(cfg.fig)}</span>
          <span class="f-date">${esc(cfg.date)}</span>
        </div>
        <div class="f-cap">${esc(cfg.caption)}</div>
        <div class="f-place">${esc(cfg.place)}</div>
      </figcaption>`;

  root.innerHTML = `
    ${tapeHtml}
    <div class="f-stage">
      <span class="f-skel" aria-hidden="true"></span>
      <img class="f-img" alt="${esc(cfg.caption)}" decoding="async" loading="${isAboveFold ? 'eager' : 'lazy'}" referrerpolicy="no-referrer" />
      <video class="f-video" muted loop playsinline preload="metadata"></video>
      <span class="f-video-badge" aria-hidden="true">▶ VIDEO</span>
      ${emptyMarkup(cfg)}
      ${scrimHtml}
      <div class="f-tools admin-only">
        <button type="button" class="f-btn f-edit" title="Biên tập thông tin tư liệu">Biên tập</button>
        <button type="button" class="f-btn f-up" title="Tải ảnh hoặc video lên khung này">Tải ảnh/video</button>
      </div>
      <input class="f-file" type="file" accept="image/*,video/*" tabindex="-1" aria-label="Tải ảnh hoặc video cho ${esc(cfg.fig)}" data-frame-input="${cfg.id}" />
    </div>
    ${metaHtml}
  `;

  const stage = root.querySelector<HTMLElement>('.f-stage')!;
  const img = root.querySelector<HTMLImageElement>('.f-img')!;
  const video = root.querySelector<HTMLVideoElement>('.f-video')!;
  const fileInput = root.querySelector<HTMLInputElement>('.f-file')!;
  const editBtn = root.querySelector<HTMLButtonElement>('.f-edit')!;
  const upBtn = root.querySelector<HTMLButtonElement>('.f-up')!;
  const capEl = root.querySelector<HTMLElement>('.f-cap');
  const placeEl = root.querySelector<HTMLElement>('.f-place');
  const dateEl = root.querySelector<HTMLElement>('.f-date');
  const scrimEl = root.querySelector<HTMLElement>('.f-scrim');

  let pendingFallback: string | null = null;
  let triedFallback = false;

  const canEditNow = () => handlers.isAdmin() && !handlers.isExhibition();

  editBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (!handlers.isAdmin()) return;
    handlers.edit(cfg.id);
  });

  upBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (!handlers.isAdmin()) return;
    fileInput.click();
  });

  stage.addEventListener('click', () => {
    if (!canEditNow() || root.dataset.has === 'true') {
      handlers.open(cfg.id);
    } else {
      fileInput.click();
    }
  });

  fileInput.addEventListener('change', () => {
    if (!handlers.isAdmin()) {
      fileInput.value = '';
      return;
    }
    const f = fileInput.files?.[0];
    if (f && isAcceptedFile(f)) handlers.upload(cfg.id, f);
    fileInput.value = '';
  });

  const onDrag = (over: boolean) => (ev: DragEvent) => {
    if (!canEditNow()) return;
    ev.preventDefault();
    root.classList.toggle('is-drag', over);
  };
  root.addEventListener('dragenter', onDrag(true));
  root.addEventListener('dragover', onDrag(true));
  root.addEventListener('dragleave', onDrag(false));
  root.addEventListener('drop', (ev) => {
    if (!canEditNow()) return;
    ev.preventDefault();
    root.classList.remove('is-drag');
    const f = ev.dataTransfer?.files?.[0];
    if (f && isAcceptedFile(f)) handlers.upload(cfg.id, f);
  });

  // Shimmer skeleton resolution + ScrollTrigger sync on image load
  img.addEventListener('load', () => {
    root.dataset.loading = 'false';
    root.dataset.error = 'false';
    if (root.dataset.has === 'true') scheduleScrollRefresh();
  });

  // Graceful fallback if primary Google Drive lh3 endpoint rate-limits or fails
  img.addEventListener('error', () => {
    if (!triedFallback && pendingFallback && img.src !== pendingFallback) {
      triedFallback = true;
      img.src = pendingFallback;
      return;
    }
    root.dataset.loading = 'false';
    root.dataset.error = 'true';
    root.dataset.has = 'false';
  });

  video.addEventListener('loadeddata', () => {
    root.dataset.loading = 'false';
  });

  // Auto-play muted preview video on hover only when populated
  root.addEventListener('pointerenter', () => {
    if (root.dataset.has === 'true' && root.dataset.kind === 'video') {
      video.play().catch(() => {});
    }
  });
  root.addEventListener('pointerleave', () => {
    if (root.dataset.kind === 'video') video.pause();
  });

  return {
    id: cfg.id,
    cfg,
    root,
    scrimEl,
    apply(rec, url, kind = 'image', fallbackUrl = null) {
      const cap = rec?.caption?.trim() || cfg.caption;
      const place = rec?.place?.trim() || cfg.place;
      const date = rec?.date?.trim() || cfg.date;
      if (capEl) capEl.textContent = cap;
      if (placeEl) placeEl.textContent = place;
      if (dateEl) dateEl.textContent = date;
      img.alt = cap;
      const fx = rec?.fx ?? 50;
      const fy = rec?.fy ?? 50;
      const pos = `${fx}% ${fy}%`;
      img.style.objectPosition = pos;
      video.style.objectPosition = pos;
      root.dataset.kind = kind;
      root.dataset.error = 'false';
      const safeUrl = url && isAllowedMediaUrl(url) ? url : null;
      pendingFallback = fallbackUrl && isAllowedMediaUrl(fallbackUrl) ? fallbackUrl : null;
      triedFallback = false;

      if (safeUrl && kind === 'video') {
        img.removeAttribute('src');
        if (video.src !== safeUrl) {
          root.dataset.loading = 'true';
          video.src = safeUrl;
          video.load();
        }
        root.dataset.has = 'true';
      } else if (safeUrl) {
        video.pause();
        video.removeAttribute('src');
        img.loading = isAboveFold ? 'eager' : 'lazy';
        img.decoding = 'async';
        if (img.src !== safeUrl) {
          root.dataset.loading = 'true';
          img.src = safeUrl;
          if (img.complete && img.naturalWidth > 0) {
            root.dataset.loading = 'false';
          }
        }
        root.dataset.has = 'true';
      } else {
        video.pause();
        video.removeAttribute('src');
        img.removeAttribute('src');
        root.dataset.loading = 'false';
        root.dataset.has = 'false';
      }
    },
  };
}
