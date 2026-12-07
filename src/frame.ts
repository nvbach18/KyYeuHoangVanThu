import type { FrameCfg } from './data';
import type { Rec } from './storage';

export interface FrameHandlers {
  upload(id: string, file: File): void;
  edit(id: string): void;
  open(id: string): void;
  isExhibition(): boolean;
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
  apply(rec: Rec | null, url: string | null): void;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
          <span class="f-e-hint">THẢ HOẶC NHẤP TẢI ẢNH TƯ LIỆU</span>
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
          <span class="f-tag">LỚP HỌC / SÂN TRƯỜNG</span>
        </div>
        <div class="f-e-mid">
          <span class="f-e-num">${num}</span>
          <span class="f-e-hint">KÉO THẢ HOẶC NHẤP ĐỂ ĐƯA ẢNH VÀO KHUNG</span>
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
        <span class="f-tag">ARCHIVE_NODE // ${num}</span>
      </div>
      <div class="f-e-mid">
        <span class="f-e-num">${num}</span>
        <span class="f-e-hint">NHẤP HOẶC THẢ KHUNG HÌNH TƯƠNG LAI</span>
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
      <img class="f-img" alt="${esc(cfg.caption)}" decoding="async" loading="lazy" />
      ${emptyMarkup(cfg)}
      ${scrimHtml}
      <div class="f-tools">
        <button type="button" class="f-btn f-edit" title="Biên tập thông tin ảnh">Biên tập</button>
        <button type="button" class="f-btn f-up" title="Tải ảnh lên khung này">Tải ảnh</button>
      </div>
      <input class="f-file" type="file" accept="image/*" tabindex="-1" aria-label="Tải ảnh cho ${esc(cfg.fig)}" data-frame-input="${cfg.id}" />
    </div>
    ${metaHtml}
  `;

  const stage = root.querySelector<HTMLElement>('.f-stage')!;
  const img = root.querySelector<HTMLImageElement>('.f-img')!;
  const fileInput = root.querySelector<HTMLInputElement>('.f-file')!;
  const editBtn = root.querySelector<HTMLButtonElement>('.f-edit')!;
  const upBtn = root.querySelector<HTMLButtonElement>('.f-up')!;
  const capEl = root.querySelector<HTMLElement>('.f-cap');
  const placeEl = root.querySelector<HTMLElement>('.f-place');
  const dateEl = root.querySelector<HTMLElement>('.f-date');
  const scrimEl = root.querySelector<HTMLElement>('.f-scrim');

  editBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    handlers.edit(cfg.id);
  });

  upBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    fileInput.click();
  });

  stage.addEventListener('click', () => {
    if (handlers.isExhibition() || root.dataset.has === 'true') {
      handlers.open(cfg.id);
    } else {
      fileInput.click();
    }
  });

  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) handlers.upload(cfg.id, f);
    fileInput.value = '';
  });

  const onDrag = (over: boolean) => (ev: DragEvent) => {
    if (handlers.isExhibition()) return;
    ev.preventDefault();
    root.classList.toggle('is-drag', over);
  };
  root.addEventListener('dragenter', onDrag(true));
  root.addEventListener('dragover', onDrag(true));
  root.addEventListener('dragleave', onDrag(false));
  root.addEventListener('drop', (ev) => {
    if (handlers.isExhibition()) return;
    ev.preventDefault();
    root.classList.remove('is-drag');
    const f = ev.dataTransfer?.files?.[0];
    if (f && f.type.startsWith('image/')) handlers.upload(cfg.id, f);
  });

  return {
    id: cfg.id,
    cfg,
    root,
    scrimEl,
    apply(rec, url) {
      const cap = rec?.caption?.trim() || cfg.caption;
      const place = rec?.place?.trim() || cfg.place;
      const date = rec?.date?.trim() || cfg.date;
      if (capEl) capEl.textContent = cap;
      if (placeEl) placeEl.textContent = place;
      if (dateEl) dateEl.textContent = date;
      img.alt = cap;
      const fx = rec?.fx ?? 50;
      const fy = rec?.fy ?? 50;
      img.style.objectPosition = `${fx}% ${fy}%`;

      if (url) {
        img.loading = 'eager';
        if (img.src !== url) {
          img.src = url;
          img.decode().catch(() => {});
        }
        root.dataset.has = 'true';
      } else {
        img.removeAttribute('src');
        root.dataset.has = 'false';
      }
    },
  };
}
