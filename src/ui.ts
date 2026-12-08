import gsap from 'gsap';
import { loadConfig, saveRuntimeConfig, type AdminAuth } from './auth';
import { CHAPTERS, FRAME, FRAMES, SECTIONS } from './data';
import { clamp, ease, pin, type Engine } from './engine';
import { appLog, type LogEntry } from './logger';
import type { MediaKind, Meta, Rec, RecPatch, SyncStatus } from './storage';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildPrologue(e: Engine, initial: Meta, onEditMeta: () => void, onSecretAdmin: () => void) {
  const sec = document.createElement('section');
  sec.id = 'prologue';
  sec.className = 'prologue';
  sec.innerHTML = `
    <div class="pro-stage">
      <div class="pro-persp">
        <div class="cov-book gpu">
          <div class="cov-spine" aria-hidden="true"></div>
          <div class="cov-face">
            <div class="cov-sheen gpu" aria-hidden="true"></div>
            <div class="cov-top">
              <span class="cov-badge">HỒ SƠ LƯU TRỮ · ARCHIVE 60</span>
              <span class="cov-years" data-meta="years">${esc(initial.years)}</span>
            </div>
            <div class="cov-mid">
              <svg class="cov-crest" viewBox="0 0 96 96" aria-hidden="true">
                <circle cx="48" cy="48" r="44" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".45" />
                <circle cx="48" cy="44" r="28" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 4" opacity=".6" />
                <path d="M26 58 C38 46 52 40 70 26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
                <circle cx="26" cy="58" r="3" fill="currentColor" />
                <circle cx="70" cy="26" r="3" fill="currentColor" />
                <text x="48" y="83" text-anchor="middle" font-size="8" fill="currentColor" letter-spacing="1.6">1967 · 2027</text>
              </svg>
              <p class="cov-cls" data-meta="cls">${esc(initial.cls)}</p>
              <h1 class="cov-title">THE MEMORY BOOK</h1>
              <p class="cov-school" data-meta="school">${esc(initial.school)}</p>
              <p class="cov-motto" data-meta="motto">${esc(initial.motto)}</p>
            </div>
            <div class="cov-bot">
              <div class="cov-ch-list">
                <span>I · KHỞI NGUỒN</span>
                <span>II · DẤU ẤN</span>
                <span>III · HƯỚNG TỚI 2027</span>
              </div>
              <button type="button" class="cov-edit-btn admin-only" title="Chỉnh sửa thông tin bìa">Sửa bìa</button>
            </div>
          </div>
        </div>
      </div>
      <div class="pro-cue gpu">
        <span class="pro-cue-line"></span>
        <span>Mở trang đầu · Cuộn để bắt đầu</span>
      </div>
    </div>
  `;

  const stage = sec.querySelector<HTMLElement>('.pro-stage')!;
  const book = sec.querySelector<HTMLElement>('.cov-book')!;
  const sheen = sec.querySelector<HTMLElement>('.cov-sheen')!;
  const cue = sec.querySelector<HTMLElement>('.pro-cue')!;
  sec.querySelector<HTMLButtonElement>('.cov-edit-btn')!.addEventListener('click', onEditMeta);

  // Hidden touch/desktop trigger: 5 quick taps on the Prologue brass crest opens Admin Login
  let taps = 0;
  let tapTimer: number | null = null;
  sec.querySelector('.cov-crest')!.addEventListener('click', () => {
    taps++;
    if (tapTimer) window.clearTimeout(tapTimer);
    if (taps >= 5) {
      taps = 0;
      onSecretAdmin();
    } else {
      tapTimer = window.setTimeout(() => {
        taps = 0;
      }, 1500);
    }
  });

  let rx = 0;
  let ry = 0;
  let tx = 0;
  let ty = 0;
  let openP = 0;

  if (e.motion && e.finePointer) {
    sec.addEventListener('pointermove', (ev) => {
      if (openP > 0.15) return;
      const nx = ev.clientX / Math.max(1, e.vw) - 0.5;
      const ny = ev.clientY / Math.max(1, e.vh) - 0.5;
      tx = -ny * 8;
      ty = nx * 10;
    });
    sec.addEventListener('pointerleave', () => {
      tx = 0;
      ty = 0;
    });
  }

  const renderBook = () => {
    const p = ease(openP);
    const hinge = -p * 74;
    const tz = p * 220;
    const sc = 1 + p * 0.08;
    const tiltX = rx * (1 - p);
    const tiltY = ry * (1 - p);
    book.style.transform = `translate3d(0,0,${tz.toFixed(1)}px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${(hinge + tiltY).toFixed(2)}deg) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
    book.style.opacity = String(clamp(1 - (openP - 0.55) / 0.42).toFixed(3));
    sheen.style.transform = `translate3d(${(tiltY * 14).toFixed(1)}px,${(tiltX * -12).toFixed(1)}px,0)`;
    sheen.style.opacity = String((0.18 + Math.min(0.22, (Math.abs(tiltX) + Math.abs(tiltY)) * 0.025)) * (1 - p));
    cue.style.opacity = String(clamp(1 - openP * 3.5).toFixed(3));
    cue.style.transform = `translate3d(0,${(openP * 24).toFixed(1)}px,0)`;
  };

  e.subscribe(() => {
    if (!e.isOn(sec)) return;
    if (Math.abs(tx - rx) > 0.02 || Math.abs(ty - ry) > 0.02) {
      rx += (tx - rx) * 0.12;
      ry += (ty - ry) * 0.12;
      renderBook();
    }
  });

  pin(e, stage, () => Math.round(e.vh * 1.15), (p) => {
    openP = p;
    renderBook();
  });

  e.cull(sec, [book, sheen, cue]);

  return {
    el: sec,
    applyMeta(m: Meta) {
      sec.querySelector<HTMLElement>('[data-meta="school"]')!.textContent = m.school;
      sec.querySelector<HTMLElement>('[data-meta="cls"]')!.textContent = m.cls;
      sec.querySelector<HTMLElement>('[data-meta="years"]')!.textContent = m.years;
      sec.querySelector<HTMLElement>('[data-meta="motto"]')!.textContent = m.motto;
    },
  };
}

const DECADE_JUMPS = [
  { label: '1967', target: '#s01' },
  { label: '1987', target: '#s06' },
  { label: '2007', target: '#s09' },
  { label: '2027', target: '#s11' },
];

const RAIL_SHORT: Record<number, string> = {
  1: 'Khởi nguồn',
  2: 'Dấu ấn',
  3: '2027',
};

export function mountRail(e: Engine) {
  const nav = document.getElementById('rail')!;
  nav.innerHTML = `
    <div class="rail-track" aria-hidden="true"><span class="rail-fill"></span></div>
    <button type="button" class="rail-item" data-ch="0" data-target="#prologue"><span class="rail-dot"></span><span class="rail-lbl">Bìa</span></button>
    ${CHAPTERS.map(
      (c) =>
        `<button type="button" class="rail-item" data-ch="${c.ch}" data-target="#chapter${c.ch}" title="Chương ${c.roman} · ${c.name}"><span class="rail-dot"></span><span class="rail-lbl">${c.roman} · ${RAIL_SHORT[c.ch] ?? c.name}</span></button>`,
    ).join('')}
    <div class="rail-decades" aria-label="Nhảy nhanh theo mốc năm">
      ${DECADE_JUMPS.map((d) => `<button type="button" class="rail-dec" data-target="${d.target}">${d.label}</button>`).join('')}
    </div>
  `;

  const fill = nav.querySelector<HTMLElement>('.rail-fill')!;
  const items = [...nav.querySelectorAll<HTMLButtonElement>('.rail-item')];
  const decBtns = [...nav.querySelectorAll<HTMLButtonElement>('.rail-dec')];
  items.forEach((btn) => {
    btn.addEventListener('click', () => e.scrollTo(btn.dataset.target!, 1.25));
  });
  decBtns.forEach((btn) => {
    btn.addEventListener('click', () => e.scrollTo(btn.dataset.target!, 1.2));
  });

  // Compact floating mobile chapter quick-jump pill bar
  const mobNav = document.getElementById('mob-jump');
  let mobItems: HTMLButtonElement[] = [];
  if (mobNav) {
    mobNav.innerHTML = `
      <button type="button" class="mj-pill is-active" data-ch="0" data-target="#prologue">Bìa</button>
      <button type="button" class="mj-pill" data-ch="1" data-target="#chapter1">I · 1967</button>
      <button type="button" class="mj-pill" data-ch="2" data-target="#chapter2">II · Dấu ấn</button>
      <button type="button" class="mj-pill" data-ch="3" data-target="#chapter3">III · 2027</button>
    `;
    mobItems = [...mobNav.querySelectorAll<HTMLButtonElement>('.mj-pill')];
    mobItems.forEach((btn) => {
      btn.addEventListener('click', () => e.scrollTo(btn.dataset.target!, 1.1));
    });
  }

  let lastCh = -1;
  let lastP = -1;
  e.subscribe((eng) => {
    const p = clamp(eng.y / eng.docH);
    if (Math.abs(p - lastP) > 0.0005) {
      lastP = p;
      fill.style.transform = `scale3d(1,${p.toFixed(4)},1)`;
    }
    if (eng.chapter !== lastCh) {
      lastCh = eng.chapter;
      items.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.ch) === eng.chapter));
      mobItems.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.ch) === eng.chapter));
    }
  });
}

export function mountAdminModal(
  e: Engine,
  auth: AdminAuth,
  onSignedIn: () => Promise<void>,
  onConfigUpdated: () => Promise<void>,
) {
  const modal = document.getElementById('admin-modal')!;
  const stealthBtn = document.getElementById('admin-stealth-btn')!;

  modal.innerHTML = `
    <div class="am-backdrop"></div>
    <div class="am-card">
      <div class="am-head">
        <div>
          <div class="am-kicker">QUẢN TRỊ BIÊN TẬP · ADMIN GATE</div>
          <h3 class="am-title">Đăng nhập Ban Biên Tập</h3>
        </div>
        <button type="button" class="am-close" id="am-close" aria-label="Đóng">✕</button>
      </div>
      <p class="am-desc">Chỉ tài khoản quản trị được cấp quyền mới hiển thị công cụ biên tập và đồng bộ ảnh/video lên thư mục Google Drive.</p>

      <div id="am-google-box" class="am-box">
        <button type="button" class="am-btn am-btn-google" id="am-google-btn">
          <span>Đăng nhập bằng tài khoản Google Admin</span>
        </button>
        <div class="am-hint" id="am-google-hint"></div>
      </div>

      <div id="am-local-box" class="am-box">
        <label class="sd-label" for="am-pin">Chế độ thử nghiệm cục bộ (chưa cấu hình Google Client ID)</label>
        <div class="am-row">
          <input type="password" class="sd-input" id="am-pin" placeholder="Nhập mã PIN quản trị (mặc định: hvt1967)" autocomplete="current-password" />
          <button type="button" class="sd-btn sd-btn-primary" id="am-pin-btn">Mở khóa</button>
        </div>
      </div>

      <details class="am-details" id="am-cfg-details">
        <summary>Cấu hình nhanh Google API & Thư mục Drive (tùy chọn thay cho .env)</summary>
        <div class="am-cfg-grid">
          <label class="sd-label">Google OAuth Client ID</label>
          <input class="sd-input" id="am-cfg-cid" type="text" placeholder="xxxx.apps.googleusercontent.com" />
          <label class="sd-label">Google API Key (đọc công khai cho khách)</label>
          <input class="sd-input" id="am-cfg-key" type="text" placeholder="AIza..." />
          <label class="sd-label">ID hoặc URL thư mục Google Drive</label>
          <input class="sd-input" id="am-cfg-folder" type="text" placeholder="https://drive.google.com/drive/folders/..." />
          <label class="sd-label">Email Admin được phép (cách nhau bằng dấu phẩy)</label>
          <input class="sd-input" id="am-cfg-emails" type="text" placeholder="admin@gmail.com" />
          <button type="button" class="sd-btn" id="am-cfg-save">Lưu cấu hình kết nối</button>
        </div>
      </details>

      <div class="am-msg" id="am-msg" role="alert"></div>
    </div>
  `;

  const googleBox = modal.querySelector<HTMLElement>('#am-google-box')!;
  const localBox = modal.querySelector<HTMLElement>('#am-local-box')!;
  const googleHint = modal.querySelector<HTMLElement>('#am-google-hint')!;
  const msgEl = modal.querySelector<HTMLElement>('#am-msg')!;
  const pinInput = modal.querySelector<HTMLInputElement>('#am-pin')!;
  const cidInput = modal.querySelector<HTMLInputElement>('#am-cfg-cid')!;
  const keyInput = modal.querySelector<HTMLInputElement>('#am-cfg-key')!;
  const folderInput = modal.querySelector<HTMLInputElement>('#am-cfg-folder')!;
  const emailsInput = modal.querySelector<HTMLInputElement>('#am-cfg-emails')!;

  const syncView = () => {
    const cfg = loadConfig();
    auth.reloadConfig();
    cidInput.value = cfg.clientId;
    keyInput.value = cfg.apiKey;
    folderInput.value = cfg.folderId;
    emailsInput.value = cfg.adminEmails.join(', ');

    if (cfg.clientId) {
      googleBox.style.display = 'flex';
      localBox.style.display = 'none';
      googleHint.textContent = cfg.folderId
        ? `Thư mục Drive liên kết: ${cfg.folderId}`
        : 'Đã có Google Client ID — hãy thêm ID thư mục Drive để đồng bộ đám mây.';
    } else {
      googleBox.style.display = 'none';
      localBox.style.display = 'flex';
    }
  };

  let isOpen = false;
  const open = () => {
    e.setAutoScroll(false);
    syncView();
    msgEl.textContent = '';
    msgEl.dataset.kind = '';
    isOpen = true;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    e.lenis?.stop();
    appLog.info('AUTH', 'Mở cửa sổ đăng nhập quản trị');
  };
  const close = () => {
    if (!isOpen) return;
    isOpen = false;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    e.lenis?.start();
  };

  const showMsg = (text: string, kind: 'err' | 'ok' = 'err') => {
    msgEl.textContent = text;
    msgEl.dataset.kind = kind;
  };

  stealthBtn.addEventListener('click', open);
  modal.querySelector('.am-backdrop')!.addEventListener('click', close);
  modal.querySelector('#am-close')!.addEventListener('click', close);

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && isOpen) close();
    if (ev.ctrlKey && ev.shiftKey && ev.key.toLowerCase() === 'a') {
      ev.preventDefault();
      if (isOpen) close();
      else open();
    }
  });

  modal.querySelector('#am-google-btn')!.addEventListener('click', async () => {
    showMsg('Đang mở cửa sổ xác thực Google...', 'ok');
    appLog.info('AUTH', 'Bắt đầu xác thực Google Admin...');
    try {
      const s = await auth.signInWithGoogle('select_account');
      appLog.ok('AUTH', `Đăng nhập Google thành công: ${s.email}`);
      await onSignedIn();
      close();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Đăng nhập Google thất bại.';
      showMsg(msg);
      appLog.err('AUTH', msg);
    }
  });

  const submitPin = async () => {
    try {
      const s = auth.signInLocal(pinInput.value);
      pinInput.value = '';
      appLog.ok('AUTH', `Đăng nhập cục bộ thành công (${s.name})`);
      await onSignedIn();
      close();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Mã PIN không đúng.';
      showMsg(msg);
      appLog.err('AUTH', msg);
    }
  };
  modal.querySelector('#am-pin-btn')!.addEventListener('click', () => void submitPin());
  pinInput.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') void submitPin();
  });

  modal.querySelector('#am-cfg-save')!.addEventListener('click', async () => {
    saveRuntimeConfig({
      clientId: cidInput.value,
      apiKey: keyInput.value,
      folderId: folderInput.value,
      adminEmails: emailsInput.value,
    });
    syncView();
    await onConfigUpdated();
    showMsg('Đã lưu cấu hình Google API & thư mục Drive.', 'ok');
    appLog.ok('CFG', 'Đã lưu cấu hình Google API & thư mục Drive');
  });

  return { open, close };
}

export interface StudioOpts {
  engine: Engine;
  auth: AdminAuth;
  getRec(id: string): Rec | null;
  getUrl(id: string): string | null;
  getKind(id: string): MediaKind;
  getMeta(): Meta;
  populatedCount(): number;
  onUpload(id: string, file: File): Promise<void>;
  onBatchUpload(secId: string, files: File[]): Promise<void>;
  onPatch(id: string, patch: RecPatch): Promise<void>;
  onClear(id: string): Promise<void>;
  onSaveMeta(m: Partial<Meta>): Promise<void>;
  onSyncNow(): Promise<void>;
  onPullNow(): Promise<void>;
  onSignOut(): void;
  onOpenAdminModal(): void;
  onExhibitionChange(on: boolean): void;
}

export interface StudioCtrl {
  openStudio(): void;
  openInspector(frameId: string): void;
  openCoverTab(): void;
  setExhibition(on: boolean): void;
  isExhibition(): boolean;
  refreshCounts(): void;
  setSyncStatus(st: SyncStatus): void;
  refreshAuth(): void;
}

export function mountStudio(opts: StudioOpts): StudioCtrl {
  const dock = document.getElementById('dock')!;
  let exhibition = false;
  let drawerOpen = false;
  let activeTab: 'batch' | 'edit' | 'meta' = 'batch';
  let selectedFrameId = FRAMES[0].id;

  dock.innerHTML = `
    <div class="dock-bar admin-only">
      <span class="dock-sync" id="dock-sync" data-state="idle" title="Trạng thái đồng bộ Google Drive">
        <span class="dock-sync-dot"></span>
        <span class="dock-sync-txt">Sẵn sàng</span>
      </span>
      <span class="dock-count" id="dock-count">0 / ${FRAMES.length}</span>
      <button type="button" class="dock-btn" id="btn-studio">Curator Studio</button>
      <button type="button" class="dock-btn dock-btn-accent" id="btn-exhibition" title="Chế độ xem khách (phím E)">Xem như khách</button>
      <button type="button" class="dock-btn dock-btn-out" id="btn-admin-logout" title="Đăng xuất quyền Admin">Đăng xuất</button>
    </div>
    <button type="button" class="exit-exh admin-only" id="btn-exit-exhibition">Thoát xem khách (E)</button>
    <div class="studio-drawer admin-only" id="studio-drawer" aria-hidden="true">
      <div class="sd-head">
        <div>
          <div class="sd-kicker">CURATOR STUDIO · QUẢN TRỊ KỶ YẾU</div>
          <div class="sd-title">The Memory Book 1967 – 2027</div>
          <div class="sd-admin-who" id="sd-admin-who"></div>
        </div>
        <button type="button" class="sd-close" id="sd-close" aria-label="Đóng">✕</button>
      </div>
      <div class="sd-tabs" role="tablist">
        <button type="button" class="sd-tab is-active" data-tab="batch">Tải hàng loạt</button>
        <button type="button" class="sd-tab" data-tab="edit">Biên tập khung</button>
        <button type="button" class="sd-tab" data-tab="meta">Bìa & Drive</button>
      </div>
      <div class="sd-body">
        <div class="sd-pane is-active" data-pane="batch">
          <label class="sd-label">Chọn phân đoạn (15 chương hồi · 120 khung)</label>
          <select class="sd-select" id="sd-sec-select">
            ${SECTIONS.map((s) => `<option value="${s.id}">${String(s.no).padStart(2, '0')} · [Ch.${s.ch}] ${esc(s.title)}</option>`).join('')}
          </select>
          <div class="sd-sec-info" id="sd-sec-info"></div>
          <label class="sd-drop" id="sd-batch-drop">
            <input type="file" id="sd-batch-input" accept="image/*,video/*" multiple />
            <strong>Chọn hoặc thả nhiều ảnh / video</strong>
            <span>Hỗ trợ ảnh (JPG/PNG/WebP) và video (MP4/WebM/MOV), tự đồng bộ thư mục Drive</span>
          </label>
          <div class="sd-actions">
            <button type="button" class="sd-btn" id="sd-jump-sec">Đi tới phân đoạn này</button>
          </div>
          <div class="sd-status" id="sd-batch-status"></div>
        </div>

        <div class="sd-pane" data-pane="edit">
          <div class="sd-frame-head">
            <span class="sd-mono" id="sd-f-code"></span>
            <button type="button" class="sd-link" id="sd-f-jump">Cuộn tới khung</button>
          </div>
          <div class="sd-preview" id="sd-f-preview"></div>
          <label class="sd-label">Chú thích</label>
          <input class="sd-input" id="sd-f-cap" type="text" />
          <div class="sd-grid2">
            <div>
              <label class="sd-label">Địa điểm / Vai trò</label>
              <input class="sd-input" id="sd-f-place" type="text" />
            </div>
            <div>
              <label class="sd-label">Năm / Mốc</label>
              <input class="sd-input" id="sd-f-date" type="text" />
            </div>
          </div>
          <div class="sd-grid2">
            <div>
              <label class="sd-label">Tâm khung X (<span id="sd-fx-val">50</span>%)</label>
              <input class="sd-range" id="sd-f-fx" type="range" min="0" max="100" value="50" />
            </div>
            <div>
              <label class="sd-label">Tâm khung Y (<span id="sd-fy-val">50</span>%)</label>
              <input class="sd-range" id="sd-f-fy" type="range" min="0" max="100" value="50" />
            </div>
          </div>
          <div class="sd-actions">
            <label class="sd-btn sd-btn-primary">
              Thay ảnh / video
              <input type="file" id="sd-f-file" accept="image/*,video/*" hidden />
            </label>
            <button type="button" class="sd-btn sd-btn-danger" id="sd-f-clear">Xóa tư liệu</button>
          </div>
        </div>

        <div class="sd-pane" data-pane="meta">
          <label class="sd-label">Tên trường</label>
          <input class="sd-input" id="sd-m-school" type="text" />
          <label class="sd-label">Tiền thân / Khóa</label>
          <input class="sd-input" id="sd-m-cls" type="text" />
          <label class="sd-label">Niên khóa / Kỷ niệm</label>
          <input class="sd-input" id="sd-m-years" type="text" />
          <label class="sd-label">Khẩu hiệu / Dòng mạch nguồn</label>
          <input class="sd-input" id="sd-m-motto" type="text" />
          <div class="sd-actions">
            <button type="button" class="sd-btn sd-btn-primary" id="sd-m-save">Lưu bìa & đồng bộ Drive</button>
          </div>

          <div class="sd-card">
            <div class="sd-card-title">LIÊN KẾT GOOGLE DRIVE (ẢNH, VIDEO & DỮ LIỆU)</div>
            <p class="sd-small" id="sd-drive-summary"></p>
            <div class="sd-drive-map">
              <code>memory-book-manifest.json (dữ liệu bìa + chú thích)</code>
              <code>Chapter1_KhoiNguon/Section01..05</code>
              <code>Chapter2_TiepNoi/Section01..05</code>
              <code>Chapter3_VuonXa/Section01..05</code>
            </div>
            <div class="sd-actions">
              <button type="button" class="sd-btn sd-btn-primary" id="sd-sync-now">Lưu Drive ngay</button>
              <button type="button" class="sd-btn" id="sd-pull-now">Tải từ Drive</button>
              <button type="button" class="sd-btn" id="sd-open-cfg">Cài đặt API</button>
            </div>
          </div>

          <div class="sd-card">
            <div class="sd-card-title">KIỂM ĐỊNH TYPOGRAPHY TIẾNG VIỆT (0% SERIF)</div>
            <div class="qa-sample qa-1"><span>Ch.I · Archivo / IBM Plex Mono</span>Ký ức Lớp học – Trường học – Nhà trường: Ắ Ằ Ẳ Ẵ Ặ — Đ Ê Ô Ơ Ư</div>
            <div class="qa-sample qa-2"><span>Ch.II · Be Vietnam Pro / Inter</span>Ký ức Lớp học – Trường học – Nhà trường: Ắ Ằ Ẳ Ẵ Ặ — Đ Ê Ô Ơ Ư</div>
            <div class="qa-sample qa-3"><span>Ch.III · Space Grotesk / JetBrains Mono</span>Ký ức Lớp học – Trường học – Nhà trường: Ắ Ằ Ẳ Ẵ Ặ — Đ Ê Ô Ơ Ư</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const drawer = dock.querySelector<HTMLElement>('#studio-drawer')!;
  const countEl = dock.querySelector<HTMLElement>('#dock-count')!;
  const syncEl = dock.querySelector<HTMLElement>('#dock-sync')!;
  const syncTxt = dock.querySelector<HTMLElement>('.dock-sync-txt')!;
  const adminWho = dock.querySelector<HTMLElement>('#sd-admin-who')!;
  const driveSummary = dock.querySelector<HTMLElement>('#sd-drive-summary')!;
  const secSelect = dock.querySelector<HTMLSelectElement>('#sd-sec-select')!;
  const secInfo = dock.querySelector<HTMLElement>('#sd-sec-info')!;
  const batchInput = dock.querySelector<HTMLInputElement>('#sd-batch-input')!;
  const batchStatus = dock.querySelector<HTMLElement>('#sd-batch-status')!;

  const fCode = dock.querySelector<HTMLElement>('#sd-f-code')!;
  const fPreview = dock.querySelector<HTMLElement>('#sd-f-preview')!;
  const fCap = dock.querySelector<HTMLInputElement>('#sd-f-cap')!;
  const fPlace = dock.querySelector<HTMLInputElement>('#sd-f-place')!;
  const fDate = dock.querySelector<HTMLInputElement>('#sd-f-date')!;
  const fFx = dock.querySelector<HTMLInputElement>('#sd-f-fx')!;
  const fFy = dock.querySelector<HTMLInputElement>('#sd-f-fy')!;
  const fxVal = dock.querySelector<HTMLElement>('#sd-fx-val')!;
  const fyVal = dock.querySelector<HTMLElement>('#sd-fy-val')!;
  const fFile = dock.querySelector<HTMLInputElement>('#sd-f-file')!;

  const mSchool = dock.querySelector<HTMLInputElement>('#sd-m-school')!;
  const mCls = dock.querySelector<HTMLInputElement>('#sd-m-cls')!;
  const mYears = dock.querySelector<HTMLInputElement>('#sd-m-years')!;
  const mMotto = dock.querySelector<HTMLInputElement>('#sd-m-motto')!;

  const setOpen = (on: boolean) => {
    if (on && !opts.auth.isAdmin) return;
    drawerOpen = on;
    drawer.classList.toggle('is-open', on);
    drawer.setAttribute('aria-hidden', String(!on));
  };

  const refreshAuth = () => {
    const s = opts.auth.session;
    const cfg = opts.auth.config;
    if (!s) {
      setOpen(false);
      exhibition = false;
      document.body.dataset.exhibition = 'false';
      adminWho.textContent = '';
      return;
    }
    adminWho.textContent = s.mode === 'google' ? `Google Admin: ${s.email}` : 'Chế độ thử nghiệm cục bộ (chưa nối Drive)';
    if (cfg.folderId && s.mode === 'google') {
      driveSummary.innerHTML = `Đã liên kết thư mục Drive <a class="sd-link" href="https://drive.google.com/drive/folders/${encodeURIComponent(cfg.folderId)}" target="_blank" rel="noopener">${esc(cfg.folderId)}</a>. Mọi ảnh, video và chỉnh sửa tự động lưu lên Drive.`;
    } else if (cfg.folderId) {
      driveSummary.textContent = `Thư mục Drive: ${cfg.folderId}. Hãy đăng nhập bằng tài khoản Google Admin để ghi dữ liệu lên Drive.`;
    } else {
      driveSummary.textContent = 'Chưa có ID thư mục Google Drive. Dữ liệu đang lưu cục bộ trên trình duyệt (IndexedDB).';
    }
  };

  const setTab = (t: 'batch' | 'edit' | 'meta') => {
    activeTab = t;
    dock.querySelectorAll<HTMLElement>('.sd-tab').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === t));
    dock.querySelectorAll<HTMLElement>('.sd-pane').forEach((p) => p.classList.toggle('is-active', p.dataset.pane === t));
    if (t === 'batch') updateSecInfo();
    if (t === 'edit') populateInspector(selectedFrameId);
    if (t === 'meta') {
      populateMeta();
      refreshAuth();
    }
  };

  const updateSecInfo = () => {
    const sec = SECTIONS.find((s) => s.id === secSelect.value)!;
    const filled = sec.frames.filter((f) => Boolean(opts.getUrl(f.id))).length;
    secInfo.innerHTML = `
      <div><strong>${filled} / ${sec.frames.length}</strong> khung đã có tư liệu · Cơ chế: <em>${esc(sec.mech)}</em></div>
      <div class="sd-mono">Drive: ${esc(sec.drive)}</div>
    `;
  };

  const populateInspector = (id: string) => {
    selectedFrameId = id;
    const cfg = FRAME.get(id)!;
    const rec = opts.getRec(id);
    const url = opts.getUrl(id);
    const kind = opts.getKind(id);
    fCode.textContent = `${cfg.id.toUpperCase()} · ${cfg.fig}${kind === 'video' && url ? ' · VIDEO' : ''}`;
    fCap.value = rec?.caption ?? cfg.caption;
    fPlace.value = rec?.place ?? cfg.place;
    fDate.value = rec?.date ?? cfg.date;
    const fx = rec?.fx ?? 50;
    const fy = rec?.fy ?? 50;
    fFx.value = String(fx);
    fFy.value = String(fy);
    fxVal.textContent = String(fx);
    fyVal.textContent = String(fy);
    if (url && kind === 'video') {
      fPreview.innerHTML = `<video src="${url}" controls muted playsinline style="object-position:${fx}% ${fy}%"></video>`;
    } else if (url) {
      fPreview.innerHTML = `<img src="${url}" alt="" referrerpolicy="no-referrer" style="object-position:${fx}% ${fy}%" />`;
    } else {
      fPreview.innerHTML = `<span>Chưa có tư liệu — nhấn "Thay ảnh / video" để tải lên</span>`;
    }
  };

  const populateMeta = () => {
    const m = opts.getMeta();
    mSchool.value = m.school;
    mCls.value = m.cls;
    mYears.value = m.years;
    mMotto.value = m.motto;
  };

  const setExhibition = (on: boolean) => {
    if (!opts.auth.isAdmin && on) return;
    exhibition = on;
    document.body.dataset.exhibition = String(on);
    if (on) setOpen(false);
    opts.onExhibitionChange(on);
  };

  const refreshCounts = () => {
    countEl.textContent = `${opts.populatedCount()} / ${FRAMES.length}`;
    if (drawerOpen && activeTab === 'batch') updateSecInfo();
    if (drawerOpen && activeTab === 'edit') populateInspector(selectedFrameId);
  };

  const setSyncStatus = (st: SyncStatus) => {
    syncEl.dataset.state = st.state;
    syncTxt.textContent = st.message;
  };

  dock.querySelector('#btn-studio')!.addEventListener('click', () => {
    setOpen(!drawerOpen);
    if (drawerOpen) setTab(activeTab);
  });
  dock.querySelector('#sd-close')!.addEventListener('click', () => setOpen(false));
  dock.querySelector('#btn-exhibition')!.addEventListener('click', () => setExhibition(!exhibition));
  dock.querySelector('#btn-exit-exhibition')!.addEventListener('click', () => setExhibition(false));
  dock.querySelector('#btn-admin-logout')!.addEventListener('click', () => {
    setOpen(false);
    setExhibition(false);
    opts.onSignOut();
  });

  dock.querySelectorAll<HTMLButtonElement>('.sd-tab').forEach((b) => {
    b.addEventListener('click', () => setTab(b.dataset.tab as 'batch' | 'edit' | 'meta'));
  });

  secSelect.addEventListener('change', updateSecInfo);
  dock.querySelector('#sd-jump-sec')!.addEventListener('click', () => {
    setOpen(false);
    opts.engine.scrollTo(`#${secSelect.value}`, 1.2);
  });

  const runBatch = async (files: FileList | null) => {
    if (!files || !files.length || !opts.auth.isAdmin) return;
    const list = [...files].filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (!list.length) return;
    batchStatus.textContent = `Đang tối ưu & tải ${list.length} tệp (ảnh/video)...`;
    await opts.onBatchUpload(secSelect.value, list);
    batchStatus.textContent = `Đã tải xong ${list.length} tệp vào phân đoạn ${secSelect.value.toUpperCase()}.`;
    updateSecInfo();
  };

  batchInput.addEventListener('change', () => {
    void runBatch(batchInput.files);
    batchInput.value = '';
  });

  const drop = dock.querySelector<HTMLElement>('#sd-batch-drop')!;
  drop.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    drop.classList.add('is-drag');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-drag'));
  drop.addEventListener('drop', (ev) => {
    ev.preventDefault();
    drop.classList.remove('is-drag');
    void runBatch(ev.dataTransfer?.files ?? null);
  });

  const saveFrameMeta = () => {
    if (!opts.auth.isAdmin) return;
    const fx = Number(fFx.value);
    const fy = Number(fFy.value);
    fxVal.textContent = String(fx);
    fyVal.textContent = String(fy);
    const media = fPreview.querySelector<HTMLElement>('img, video');
    if (media) media.style.objectPosition = `${fx}% ${fy}%`;
    void opts.onPatch(selectedFrameId, {
      caption: fCap.value,
      place: fPlace.value,
      date: fDate.value,
      fx,
      fy,
    });
  };
  [fCap, fPlace, fDate].forEach((el) => el.addEventListener('change', saveFrameMeta));
  [fFx, fFy].forEach((el) => el.addEventListener('input', saveFrameMeta));

  fFile.addEventListener('change', async () => {
    if (!opts.auth.isAdmin) return;
    const file = fFile.files?.[0];
    if (!file) return;
    await opts.onUpload(selectedFrameId, file);
    fFile.value = '';
    populateInspector(selectedFrameId);
  });

  dock.querySelector('#sd-f-clear')!.addEventListener('click', async () => {
    if (!opts.auth.isAdmin) return;
    await opts.onClear(selectedFrameId);
    populateInspector(selectedFrameId);
  });

  dock.querySelector('#sd-f-jump')!.addEventListener('click', () => {
    const cfg = FRAME.get(selectedFrameId)!;
    setOpen(false);
    opts.engine.scrollTo(`#${cfg.sec}`, 1.2);
  });

  dock.querySelector('#sd-m-save')!.addEventListener('click', async () => {
    if (!opts.auth.isAdmin) return;
    await opts.onSaveMeta({
      school: mSchool.value.trim(),
      cls: mCls.value.trim(),
      years: mYears.value.trim(),
      motto: mMotto.value.trim(),
    });
  });

  dock.querySelector('#sd-sync-now')!.addEventListener('click', () => void opts.onSyncNow());
  dock.querySelector('#sd-pull-now')!.addEventListener('click', () => void opts.onPullNow());
  dock.querySelector('#sd-open-cfg')!.addEventListener('click', () => {
    setOpen(false);
    opts.onOpenAdminModal();
  });

  window.addEventListener('keydown', (ev) => {
    if (!opts.auth.isAdmin) return;
    if (ev.key.toLowerCase() !== 'e' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const tag = (ev.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    setExhibition(!exhibition);
  });

  updateSecInfo();
  populateMeta();
  refreshAuth();

  return {
    openStudio() {
      if (!opts.auth.isAdmin) return;
      setExhibition(false);
      setOpen(true);
      setTab(activeTab);
    },
    openInspector(frameId) {
      if (!opts.auth.isAdmin) return;
      setExhibition(false);
      setOpen(true);
      setTab('edit');
      populateInspector(frameId);
    },
    openCoverTab() {
      if (!opts.auth.isAdmin) return;
      setExhibition(false);
      setOpen(true);
      setTab('meta');
      populateMeta();
    },
    setExhibition,
    isExhibition: () => exhibition,
    refreshCounts,
    setSyncStatus,
    refreshAuth,
  };
}

export function mountLightbox(
  e: Engine,
  getData: (id: string) => { rec: Rec | null; url: string | null; fallbackUrl?: string | null; kind: MediaKind },
  onEdit: (id: string) => void,
) {
  const lb = document.getElementById('lightbox')!;
  lb.innerHTML = `
    <div class="lb-backdrop"></div>
    <div class="lb-shell">
      <div class="lb-top">
        <div class="lb-top-meta">
          <span class="lb-era-pill" id="lb-era"></span>
          <span class="lb-code" id="lb-code"></span>
        </div>
        <div class="lb-actions">
          <button type="button" class="lb-btn admin-only" id="lb-edit">Biên tập</button>
          <button type="button" class="lb-btn" id="lb-close" aria-label="Đóng">✕</button>
        </div>
      </div>
      <div class="lb-media">
        <button type="button" class="lb-nav lb-prev" id="lb-prev" aria-label="Trước">‹</button>
        <div class="lb-stage" id="lb-stage"></div>
        <button type="button" class="lb-nav lb-next" id="lb-next" aria-label="Tiếp">›</button>
      </div>
      <div class="lb-foot">
        <div class="lb-foot-main">
          <div class="lb-sec-ctx" id="lb-sec"></div>
          <div class="lb-cap" id="lb-cap"></div>
        </div>
        <div class="lb-tags">
          <span class="lb-tag lb-tag-year" id="lb-year"></span>
          <span class="lb-tag lb-tag-place" id="lb-place"></span>
        </div>
      </div>
    </div>
  `;

  const backdropEl = lb.querySelector<HTMLElement>('.lb-backdrop')!;
  const shellEl = lb.querySelector<HTMLElement>('.lb-shell')!;
  const eraEl = lb.querySelector<HTMLElement>('#lb-era')!;
  const codeEl = lb.querySelector<HTMLElement>('#lb-code')!;
  const stageEl = lb.querySelector<HTMLElement>('#lb-stage')!;
  const secEl = lb.querySelector<HTMLElement>('#lb-sec')!;
  const capEl = lb.querySelector<HTMLElement>('#lb-cap')!;
  const yearEl = lb.querySelector<HTMLElement>('#lb-year')!;
  const placeEl = lb.querySelector<HTMLElement>('#lb-place')!;
  let curIdx = -1;
  let isClosing = false;

  const stopVideo = () => {
    const vid = stageEl.querySelector('video');
    if (vid) {
      vid.pause();
      vid.removeAttribute('src');
    }
  };

  const resetImgZoom = () => {
    const img = stageEl.querySelector<HTMLImageElement>('img');
    if (!img) return;
    img.classList.remove('is-zoomed');
    img.style.transform = '';
    img.style.transformOrigin = '50% 50%';
  };

  const getOriginDelta = (id: string) => {
    const srcEl = document.querySelector<HTMLElement>(`.frame[data-frame-id="${id}"] .f-stage`);
    const dw = shellEl.offsetWidth || Math.min(1040, window.innerWidth * 0.92);
    const dh = shellEl.offsetHeight || window.innerHeight * 0.8;
    if (srcEl) {
      const r = srcEl.getBoundingClientRect();
      const visible =
        r.width > 10 &&
        r.height > 10 &&
        r.bottom > 0 &&
        r.top < window.innerHeight &&
        r.right > 0 &&
        r.left < window.innerWidth;
      if (visible) {
        const dx = r.left + r.width / 2 - window.innerWidth / 2;
        const dy = r.top + r.height / 2 - window.innerHeight / 2;
        const scale = clamp(Math.min(r.width / dw, r.height / dh), 0.16, 0.85);
        return { x: dx, y: dy, scale };
      }
    }
    return { x: 0, y: 0, scale: 0.22 };
  };

  const render = (idx: number, animateSwitch = false) => {
    stopVideo();
    curIdx = (idx + FRAMES.length) % FRAMES.length;
    const cfg = FRAMES[curIdx];
    const chInfo = CHAPTERS[cfg.ch - 1];
    const secInfo = SECTIONS.find((s) => s.id === cfg.sec);
    const { rec, url, fallbackUrl, kind } = getData(cfg.id);

    lb.dataset.ch = String(cfg.ch);
    eraEl.textContent = `CHƯƠNG ${chInfo.roman} · ${chInfo.name.toUpperCase()}`;
    codeEl.textContent = `${cfg.fig}${url && kind === 'video' ? ' · VIDEO' : ''}`;
    secEl.textContent = secInfo ? `Mục ${String(secInfo.no).padStart(2, '0')} · ${secInfo.title}` : '';
    capEl.textContent = rec?.caption?.trim() || cfg.caption;
    yearEl.textContent = rec?.date?.trim() || cfg.date;
    placeEl.textContent = rec?.place?.trim() || cfg.place;

    if (url && kind === 'video') {
      stageEl.innerHTML = `<video src="${url}" controls autoplay playsinline></video>`;
    } else if (url) {
      stageEl.innerHTML = `<img src="${url}" alt="${esc(capEl.textContent || '')}" referrerpolicy="no-referrer" decoding="async" style="object-position:${rec?.fx ?? 50}% ${rec?.fy ?? 50}%" />`;
      const img = stageEl.querySelector<HTMLImageElement>('img')!;
      let triedFb = false;
      img.addEventListener('error', () => {
        if (!triedFb && fallbackUrl && img.src !== fallbackUrl) {
          triedFb = true;
          img.src = fallbackUrl;
        } else {
          stageEl.innerHTML = `<div class="lb-empty"><strong>${esc(cfg.fig)}</strong><span>Không tải được tệp ảnh từ Google Drive</span></div>`;
        }
      });
      img.addEventListener('click', (ev) => {
        if (img.classList.contains('is-zoomed')) {
          resetImgZoom();
          return;
        }
        const rect = img.getBoundingClientRect();
        const ox = clamp(((ev.clientX - rect.left) / (rect.width || 1)) * 100, 10, 90);
        const oy = clamp(((ev.clientY - rect.top) / (rect.height || 1)) * 100, 10, 90);
        img.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;
        img.classList.add('is-zoomed');
        img.style.transform = 'scale(1.85)';
      });
    } else {
      stageEl.innerHTML = `<div class="lb-empty"><strong>${esc(cfg.fig)}</strong><span>Tư liệu đang được Ban Biên Tập số hóa</span></div>`;
    }
    if (animateSwitch && e.motion) {
      const media = stageEl.firstElementChild as HTMLElement | null;
      if (media) {
        gsap.fromTo(
          media,
          { scale: 0.9, opacity: 0.5, force3D: true },
          { scale: 1, opacity: 1, duration: 0.3, ease: 'power3.out', force3D: true, clearProps: 'transform,opacity' },
        );
      }
    }
  };

  const open = (id: string) => {
    const idx = FRAMES.findIndex((f) => f.id === id);
    if (idx < 0) return;
    e.setAutoScroll(false);
    isClosing = false;
    gsap.killTweensOf([shellEl, backdropEl]);
    lb.style.pointerEvents = '';
    render(idx, false);
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    e.lenis?.stop();
    appLog.info('ẢNH', `Mở xem phóng to ${FRAMES[idx].fig} (${id.toUpperCase()})`);

    if (e.motion) {
      const from = getOriginDelta(id);
      gsap.fromTo(
        backdropEl,
        { opacity: 0 },
        { opacity: 1, duration: 0.34, ease: 'power2.out', overwrite: true },
      );
      gsap.fromTo(
        shellEl,
        { x: from.x, y: from.y, scale: from.scale, force3D: true },
        { x: 0, y: 0, scale: 1, duration: 0.44, ease: 'power3.out', force3D: true, overwrite: true },
      );
    } else {
      gsap.set(backdropEl, { opacity: 1 });
      gsap.set(shellEl, { x: 0, y: 0, scale: 1 });
    }
  };

  const finishClose = () => {
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    lb.style.pointerEvents = '';
    gsap.set(shellEl, { clearProps: 'transform' });
    isClosing = false;
    e.lenis?.start();
  };

  const close = () => {
    if (curIdx < 0 || isClosing) return;
    const closingId = FRAMES[curIdx].id;
    resetImgZoom();
    stopVideo();
    curIdx = -1;
    isClosing = true;
    lb.style.pointerEvents = 'none';

    if (e.motion) {
      const to = getOriginDelta(closingId);
      gsap.to(backdropEl, { opacity: 0, duration: 0.3, ease: 'power2.inOut', overwrite: true });
      gsap.to(shellEl, {
        x: to.x,
        y: to.y,
        scale: to.scale,
        duration: 0.34,
        ease: 'power2.inOut',
        force3D: true,
        overwrite: true,
        onComplete: finishClose,
      });
    } else {
      gsap.set(backdropEl, { opacity: 0 });
      finishClose();
    }
  };

  lb.querySelector('.lb-backdrop')!.addEventListener('click', close);
  lb.querySelector('#lb-close')!.addEventListener('click', close);
  lb.querySelector('#lb-prev')!.addEventListener('click', () => render(curIdx - 1, true));
  lb.querySelector('#lb-next')!.addEventListener('click', () => render(curIdx + 1, true));
  lb.querySelector('#lb-edit')!.addEventListener('click', () => {
    const id = FRAMES[curIdx]?.id;
    close();
    if (id) onEdit(id);
  });

  // Mobile touch swipe navigation inside lightbox
  let swipeX = 0;
  stageEl.addEventListener(
    'touchstart',
    (ev) => {
      swipeX = ev.touches[0]?.clientX || 0;
    },
    { passive: true },
  );
  stageEl.addEventListener(
    'touchend',
    (ev) => {
      const dx = (ev.changedTouches[0]?.clientX || 0) - swipeX;
      if (Math.abs(dx) > 48) {
        render(curIdx + (dx < 0 ? 1 : -1), true);
      }
    },
    { passive: true },
  );

  window.addEventListener('keydown', (ev) => {
    if (curIdx < 0) return;
    if (ev.key === 'Escape') close();
    else if (ev.key === 'ArrowLeft') render(curIdx - 1, true);
    else if (ev.key === 'ArrowRight') render(curIdx + 1, true);
  });

  return { open, close };
}

export interface QuickMenuOpts {
  engine: Engine;
  auth: AdminAuth;
  onOpenLogin: () => void;
  onOpenStudio: () => void;
  onSignOut: () => void;
}

const QM_CHAPTER_BADGE = ['BÌA', 'CHƯƠNG I', 'CHƯƠNG II', 'CHƯƠNG III'];

export function mountQuickMenu(opts: QuickMenuOpts) {
  const host = document.getElementById('quick-menu')!;
  host.innerHTML = `
    <button type="button" class="qm-toggle" id="qm-toggle" aria-label="Mở menu chức năng" aria-expanded="false" aria-controls="qm-panel" title="Menu chức năng">
      <span class="qm-bars" aria-hidden="true"><span></span><span></span><span></span></span>
      <span class="qm-live-dot" aria-hidden="true"></span>
    </button>
    <section class="qm-panel" id="qm-panel" aria-label="Menu chức năng nhanh" aria-hidden="true" data-lenis-prevent>
      <div class="qm-head">
        <span class="qm-title">CHỨC NĂNG</span>
        <span class="qm-ch-pill" id="qm-ch-pill">BÌA</span>
      </div>

      <div class="qm-row qm-scroll-row">
        <button type="button" class="qm-btn-auto" id="qm-auto-btn" aria-pressed="false" title="Bật / tắt tự động cuộn">
          <span class="qm-auto-ico" id="qm-auto-ico" aria-hidden="true">▶</span>
          <span id="qm-auto-lbl">Tự cuộn</span>
        </button>
        <div class="qm-speeds" role="group" aria-label="Tốc độ tự động cuộn">
          <button type="button" class="qm-spd" data-spd="0.6">0.6×</button>
          <button type="button" class="qm-spd is-active" data-spd="1">1×</button>
          <button type="button" class="qm-spd" data-spd="1.8">1.8×</button>
        </div>
      </div>

      <div class="qm-row qm-auth-row" id="qm-auth-row">
        <div class="qm-auth-info">
          <span class="qm-auth-dot" aria-hidden="true"></span>
          <span class="qm-auth-txt" id="qm-auth-txt">Chế độ khách</span>
        </div>
        <div class="qm-auth-btns">
          <button type="button" class="qm-btn-login" id="qm-login-btn">
            <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 6a5 5 0 0 1 10 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
            <span>Đăng nhập</span>
          </button>
          <button type="button" class="qm-btn-sm qm-admin-ctl" id="qm-studio-btn">Studio</button>
          <button type="button" class="qm-btn-sm qm-btn-danger qm-admin-ctl" id="qm-logout-btn">Đăng xuất</button>
        </div>
      </div>

      <div class="qm-log-win">
        <div class="qm-log-bar">
          <div class="qm-log-head">
            <span class="qm-log-title">CỬA SỔ LOG</span>
            <span class="qm-log-count" id="qm-log-count">0</span>
          </div>
          <div class="qm-log-actions">
            <button type="button" class="qm-log-act" id="qm-log-copy" title="Sao chép toàn bộ log">Chép</button>
            <button type="button" class="qm-log-act" id="qm-log-clear" title="Xóa nhật ký">Xóa</button>
          </div>
        </div>
        <div class="qm-log-list" id="qm-log-list" role="log" aria-live="polite" data-lenis-prevent></div>
      </div>
    </section>
  `;

  const toggleBtn = host.querySelector<HTMLButtonElement>('#qm-toggle')!;
  const panel = host.querySelector<HTMLElement>('#qm-panel')!;
  const chPill = host.querySelector<HTMLElement>('#qm-ch-pill')!;
  const autoBtn = host.querySelector<HTMLButtonElement>('#qm-auto-btn')!;
  const autoIco = host.querySelector<HTMLElement>('#qm-auto-ico')!;
  const autoLbl = host.querySelector<HTMLElement>('#qm-auto-lbl')!;
  const speedBtns = [...host.querySelectorAll<HTMLButtonElement>('.qm-spd')];
  const authRow = host.querySelector<HTMLElement>('#qm-auth-row')!;
  const authTxt = host.querySelector<HTMLElement>('#qm-auth-txt')!;
  const loginBtn = host.querySelector<HTMLButtonElement>('#qm-login-btn')!;
  const studioBtn = host.querySelector<HTMLButtonElement>('#qm-studio-btn')!;
  const logoutBtn = host.querySelector<HTMLButtonElement>('#qm-logout-btn')!;
  const logCount = host.querySelector<HTMLElement>('#qm-log-count')!;
  const logList = host.querySelector<HTMLElement>('#qm-log-list')!;
  const logCopy = host.querySelector<HTMLButtonElement>('#qm-log-copy')!;
  const logClear = host.querySelector<HTMLButtonElement>('#qm-log-clear')!;

  let open = false;
  const setOpen = (on: boolean) => {
    open = on;
    host.classList.toggle('is-open', on);
    toggleBtn.setAttribute('aria-expanded', String(on));
    panel.setAttribute('aria-hidden', String(!on));
    if (on) {
      logList.scrollTop = logList.scrollHeight;
    }
  };

  toggleBtn.addEventListener('click', () => setOpen(!open));

  document.addEventListener('pointerdown', (ev) => {
    if (!open) return;
    if (!host.contains(ev.target as Node)) setOpen(false);
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && open) setOpen(false);
  });

  // Auto-scroll controls
  autoBtn.addEventListener('click', () => opts.engine.toggleAutoScroll());
  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      opts.engine.setAutoSpeed(Number(btn.dataset.spd || 1));
    });
  });

  opts.engine.onAutoScroll((on, speed) => {
    host.classList.toggle('is-autoscroll', on);
    autoBtn.classList.toggle('is-active', on);
    autoBtn.setAttribute('aria-pressed', String(on));
    autoIco.textContent = on ? '❚❚' : '▶';
    autoLbl.textContent = on ? 'Đang cuộn' : 'Tự cuộn';
    speedBtns.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.spd) === speed));
  });

  // Chapter badge sync
  let lastCh = -1;
  opts.engine.subscribe((eng) => {
    if (eng.chapter !== lastCh) {
      lastCh = eng.chapter;
      chPill.textContent = QM_CHAPTER_BADGE[eng.chapter] || 'BÌA';
    }
  });

  // Auth controls
  const refreshAuth = () => {
    const s = opts.auth.session;
    authRow.classList.toggle('is-admin', Boolean(s));
    if (s) {
      authTxt.textContent = s.mode === 'google' ? s.email : s.name;
      authTxt.title = s.email;
    } else {
      authTxt.textContent = 'Chế độ khách';
      authTxt.title = '';
    }
  };

  loginBtn.addEventListener('click', () => {
    setOpen(false);
    opts.onOpenLogin();
  });
  studioBtn.addEventListener('click', () => {
    setOpen(false);
    opts.onOpenStudio();
  });
  logoutBtn.addEventListener('click', () => {
    opts.onSignOut();
    refreshAuth();
  });
  opts.auth.onChange(() => refreshAuth());
  refreshAuth();

  // Live Log Window
  const renderLogs = (entries: readonly LogEntry[]) => {
    const nearBottom = logList.scrollHeight - logList.scrollTop - logList.clientHeight < 36;
    logCount.textContent = String(entries.length);
    if (!entries.length) {
      logList.innerHTML = `<div class="qm-log-empty">Chưa có bản ghi nhật ký nào.</div>`;
      return;
    }
    logList.innerHTML = entries
      .map(
        (it) =>
          `<div class="qm-log-row qm-log-${it.level}"><span class="qm-log-ts">${it.ts}</span><span class="qm-log-tag">${esc(it.tag)}</span><span class="qm-log-msg">${esc(it.msg)}</span></div>`,
      )
      .join('');
    if (nearBottom || open) {
      logList.scrollTop = logList.scrollHeight;
    }
  };

  appLog.subscribe(renderLogs);

  logClear.addEventListener('click', () => appLog.clear());
  logCopy.addEventListener('click', async () => {
    const text = appLog.toText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      logCopy.textContent = 'Đã chép';
      window.setTimeout(() => {
        logCopy.textContent = 'Chép';
      }, 1400);
    } catch {
      appLog.warn('LOG', 'Trình duyệt không cho phép sao chép tự động');
    }
  });

  return { setOpen, refreshAuth };
}
