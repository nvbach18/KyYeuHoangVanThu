import { SECTIONS, type SectionCfg } from '../data';
import { clamp, ease, pin, type Engine } from '../engine';
import { buildBreathingInterlude, prepareSvgDraw } from '../motion';
import { chapterShell, sectionHeader, type MakeFrame } from './shared';

/** Section 1: Cut-Paper Desk Excavation */
function buildS01(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s01';
  el.appendChild(sectionHeader(sec));

  const stage = document.createElement('div');
  stage.className = 'stage s01-stage';
  stage.innerHTML = `
    <div class="s01-desk">
      <div class="s01-plaque gpu">
        <div class="s01-over"><span>HỒ SƠ LƯU TRỮ</span><span>Nº 001</span></div>
        <span class="s01-year">1967</span>
        <span class="s01-rule" aria-hidden="true"></span>
        <div class="s01-name">Cấp III Việt-Ba B</div>
        <div class="s01-arrow">→ THPT Hoàng Văn Thụ</div>
        <div class="s01-sub">QUYẾT ĐỊNH THÀNH LẬP TRƯỜNG</div>
      </div>
      <div class="s01-pile"></div>
    </div>
  `;
  const plaque = stage.querySelector<HTMLElement>('.s01-plaque')!;
  const pile = stage.querySelector<HTMLElement>('.s01-pile')!;

  // Hand-laid pile: small offsets & rotations while stacked over the plaque
  const pileJit = [
    { x: -6, y: -4, r: -4 }, { x: 8, y: 3, r: 3.5 }, { x: -4, y: 6, r: 2 }, { x: 5, y: -6, r: -2.5 },
    { x: -9, y: 2, r: 5 }, { x: 3, y: 8, r: -5 }, { x: 7, y: -2, r: 1.5 }, { x: -2, y: -8, r: -1 },
  ];
  // Final desktop slots (column: -2 outer-left … +2 outer-right, row: -1 top / +1 bottom)
  const deskSlots = [
    { c: -1, r: -1, rot: -1.6, jy: 0 }, { c: 1, r: -1, rot: 1.4, jy: 0 },
    { c: -1, r: 1, rot: 1.1, jy: 0 }, { c: 1, r: 1, rot: -1.2, jy: 0 },
    { c: -2, r: -1, rot: 2.0, jy: 1 }, { c: 2, r: -1, rot: -1.8, jy: 1 },
    { c: -2, r: 1, rot: -1.4, jy: 1 }, { c: 2, r: 1, rot: 1.7, jy: 1 },
  ];
  // Final mobile slots (2 cols × 4 rows: 2 rows above plaque, 2 rows below plaque)
  const mobSlots = [
    { c: -1, r: -1, rot: -1.8 }, { c: 1, r: -1, rot: 1.5 },
    { c: -1, r: 1, rot: 1.4 }, { c: 1, r: 1, rot: -1.6 },
    { c: -1, r: -2, rot: 2.0 }, { c: 1, r: -2, rot: -1.9 },
    { c: -1, r: 2, rot: -1.5 }, { c: 1, r: 2, rot: 1.8 },
  ];

  const cards = sec.frames.map((cfg, i) => {
    const f = mk(cfg, { cls: 's01-card gpu', tape: true, clip: ((i % 3) + 1) as 1 | 2 | 3 });
    f.root.style.zIndex = String(20 - i);
    pile.appendChild(f.root);
    return f.root;
  });

  el.appendChild(stage);

  // Layout metrics are measured only on refresh (never inside the scroll loop)
  const m = { mob: false, inner: 0, outer: 0, row: 0, row2: 0, stag: 0, colX: 0, k: 1 };
  const measure = () => {
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    const cw = cards[0].offsetWidth;
    const ch = Math.max(...cards.map((c) => c.offsetHeight));
    const pw = plaque.offsetWidth;
    const ph = plaque.offsetHeight;
    m.mob = sw < 900;
    if (m.mob) {
      const gap = Math.max(10, Math.min(16, sw * 0.03));
      m.colX = cw / 2 + gap / 2;
      m.row = ph / 2 + gap + ch / 2;
      m.row2 = m.row + ch + gap;
      const needW = Math.max(pw, 2 * cw + gap) + 20;
      const needH = 2 * (m.row2 + ch / 2) + 20;
      const availW = sw - 16;
      const availH = sh - 46; // breathing room for top horizontal timeline
      m.k = Math.min(1, availW / needW, availH / needH);
    } else {
      const gap = Math.max(16, Math.min(28, sw * 0.018));
      m.inner = pw / 2 + gap * 1.5 + cw / 2;
      m.outer = m.inner + cw + gap;
      m.row = ch / 2 + gap / 2;
      m.stag = Math.min(22, gap);
      const needW = 2 * (m.outer + cw / 2) + 24;
      const needH = 2 * (m.row + ch / 2 + m.stag) + 24;
      // Keep clear of the left "Mạch Nguồn" thread and the right chapter rail (symmetric)
      const availW = sw - 2 * 128;
      m.k = Math.min(1, availW / needW, sh / needH);
    }
  };

  pin(e, stage, () => Math.round(e.vh * 2.1), (p) => {
    cards.forEach((card, i) => {
      const j = pileJit[i];
      const local = ease(clamp((p - i * 0.055) / 0.42));
      let ex: number;
      let ey: number;
      let targetRot: number;
      if (m.mob) {
        const s = mobSlots[i];
        ex = s.c * m.colX * m.k;
        ey = Math.sign(s.r) * (Math.abs(s.r) === 2 ? m.row2 : m.row) * m.k;
        targetRot = s.rot;
      } else {
        const s = deskSlots[i];
        ex = Math.sign(s.c) * (Math.abs(s.c) === 2 ? m.outer : m.inner) * m.k;
        ey = (s.r * m.row + s.jy * m.stag) * m.k;
        targetRot = s.rot;
      }
      const dx = j.x + (ex - j.x) * local;
      const dy = j.y + (ey - j.y) * local;
      const rot = j.r + (targetRot - j.r) * local;
      // Paper lifts slightly while in flight, then settles flat on the desk
      const lift = Math.sin(local * Math.PI) * 0.045;
      const startSc = m.mob ? Math.min(1.04, m.k * 1.25) : 1.06;
      const sc = (startSc + (m.k - startSc) * local) + lift;
      card.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    });
    const rev = ease(clamp((p - 0.08) / 0.55));
    const psc = 0.92 + rev * 0.08;
    plaque.style.transform = `translate3d(0,${((1 - rev) * 14).toFixed(1)}px,0) scale(${(psc * m.k).toFixed(3)})`;
    plaque.style.opacity = (0.2 + rev * 0.8).toFixed(3);
  }, measure);

  e.cull(el, [plaque, ...cards]);
  return el;
}

/** Section 2: 35mm Filmstrip & Optical Brass Loupe */
function buildS02(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s02';
  el.appendChild(sectionHeader(sec));

  const stage = document.createElement('div');
  stage.className = 'stage s02-stage';
  stage.innerHTML = `
    <div class="s02-viewport">
      <div class="s02-strip gpu">
        <div class="s02-perf s02-perf-top" aria-hidden="true"></div>
        <div class="s02-track"></div>
        <div class="s02-perf s02-perf-bot" aria-hidden="true"></div>
      </div>
      <div class="s02-loupe" aria-hidden="true">
        <span class="s02-ring-outer"></span>
        <span class="s02-ring-inner"></span>
        <span class="s02-ticks">35MM · LOUPE ×1.4</span>
      </div>
      <div class="s02-bio gpu">
        <span class="s02-bio-code"></span>
        <strong class="s02-bio-name"></strong>
        <span class="s02-bio-role"></span>
      </div>
    </div>
  `;

  const strip = stage.querySelector<HTMLElement>('.s02-strip')!;
  const track = stage.querySelector<HTMLElement>('.s02-track')!;
  const bioCode = stage.querySelector<HTMLElement>('.s02-bio-code')!;
  const bioName = stage.querySelector<HTMLElement>('.s02-bio-name')!;
  const bioRole = stage.querySelector<HTMLElement>('.s02-bio-role')!;

  const views = sec.frames.map((cfg) => {
    const v = mk(cfg, { cls: 's02-frame gpu', scrim: 'sepia' });
    track.appendChild(v.root);
    return v;
  });

  el.appendChild(stage);

  let step = 460;
  let lastActive = -1;
  const measureStep = () => {
    const first = views[0]?.root;
    const w = first ? first.offsetWidth : 400;
    const mob = e.vw < 900;
    const gap = mob ? 24 : 48;
    const pad = mob ? 18 : 32;
    strip.style.marginLeft = `-${Math.round(w / 2 + pad)}px`;
    step = w + gap;
  };

  pin(
    e,
    stage,
    () => Math.round(e.vh * 2.8),
    (p) => {
      const idxF = p * (views.length - 1);
      const offsetX = -idxF * step;
      strip.style.transform = `translate3d(${offsetX.toFixed(1)}px,0,0)`;

      let best = 0;
      let bestDist = Infinity;
      views.forEach((v, i) => {
        const dist = Math.abs(i - idxF);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
        const focus = ease(clamp(1 - dist / 0.85));
        const sc = 0.88 + focus * (e.vw < 900 ? 0.16 : 0.22);
        const tz = focus * (e.vw < 900 ? 46 : 70);
        v.root.style.transform = `translate3d(0,0,${tz.toFixed(1)}px) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
        if (v.scrimEl) v.scrimEl.style.opacity = (0.72 * (1 - focus)).toFixed(3);
      });

      if (best !== lastActive) {
        lastActive = best;
        const cfg = views[best].cfg;
        bioCode.textContent = `${cfg.fig} · ${cfg.date}`;
        bioName.textContent = cfg.caption;
        bioRole.textContent = cfg.place;
      }
    },
    measureStep,
  );

  e.cull(el, [strip, ...views.map((v) => v.root)]);
  return el;
}

/** Section 3: 3D Tri-Fold Origami Postcard & Stamp */
function buildS03(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s03';
  el.appendChild(sectionHeader(sec));

  const stage = document.createElement('div');
  stage.className = 'stage s03-stage';
  stage.innerHTML = `
    <div class="s03-desk">
      <div class="s03-pile-label">BƯU THIẾP ĐÃ ĐÓNG DẤU</div>
      <div class="s03-cards"></div>
    </div>
  `;
  const container = stage.querySelector<HTMLElement>('.s03-cards')!;

  const items = sec.frames.map((cfg, i) => {
    const card = document.createElement('div');
    card.className = 's03-card gpu';
    card.style.zIndex = String(10 + i);
    card.innerHTML = `
      <div class="s03-inner">
        <div class="s03-flap s03-flap-l gpu" aria-hidden="true"><span>POSTCARD · ${String(i + 1).padStart(2, '0')}</span></div>
        <div class="s03-flap s03-flap-r gpu" aria-hidden="true"><span>HÀ NỘI · 1967</span></div>
        <div class="s03-stamp gpu" aria-hidden="true">1967 • HOÀNG VĂN THỤ</div>
      </div>
    `;
    const inner = card.querySelector<HTMLElement>('.s03-inner')!;
    const v = mk(cfg, { cls: 's03-frame' });
    inner.insertBefore(v.root, inner.firstChild);
    container.appendChild(card);
    return {
      card,
      flapL: card.querySelector<HTMLElement>('.s03-flap-l')!,
      flapR: card.querySelector<HTMLElement>('.s03-flap-r')!,
      stamp: card.querySelector<HTMLElement>('.s03-stamp')!,
    };
  });

  el.appendChild(stage);

  pin(e, stage, () => Math.round(e.vh * 3.4), (p) => {
    const n = items.length;
    const prog = p * n;
    const mob = e.vw < 900;
    const pileX = mob ? -e.vw * 0.27 : -Math.min(360, e.vw * 0.28);

    items.forEach((it, i) => {
      const local = prog - i;
      if (local < -0.15) {
        it.card.style.opacity = '0';
        it.card.style.transform = `translate3d(0,${(e.vh * 0.65).toFixed(0)}px,-140px) scale3d(0.82,0.82,1)`;
        it.flapL.style.transform = 'rotateY(176deg)';
        it.flapR.style.transform = 'rotateY(-176deg)';
        it.stamp.style.opacity = '0';
        return;
      }

      if (local <= 1.0) {
        // 0..0.28 rise in, 0.28..0.72 unfold flaps, 0.72..0.92 stamp slam, 0.92..1.0 settle start
        const enter = ease(clamp(local / 0.26));
        const unfold = ease(clamp((local - 0.2) / 0.48));
        const stampT = ease(clamp((local - 0.66) / 0.2));
        const y = (1 - enter) * e.vh * 0.52;
        const rotX = (1 - enter) * 24;
        const sc = 0.85 + enter * 0.15;
        it.card.style.opacity = clamp(enter * 1.4).toFixed(3);
        it.card.style.transform = `translate3d(0,${y.toFixed(1)}px,${(enter * 40).toFixed(1)}px) rotateX(${rotX.toFixed(1)}deg) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
        const ang = 174 * (1 - unfold);
        it.flapL.style.transform = `rotateY(${ang.toFixed(1)}deg)`;
        it.flapR.style.transform = `rotateY(${(-ang).toFixed(1)}deg)`;
        it.flapL.style.opacity = (1 - unfold * 0.92).toFixed(3);
        it.flapR.style.opacity = (1 - unfold * 0.92).toFixed(3);
        const sScale = 2.1 - stampT * 1.1;
        it.stamp.style.opacity = stampT.toFixed(3);
        it.stamp.style.transform = `translate3d(0,0,16px) rotate3d(0,0,1,-11deg) scale3d(${sScale.toFixed(3)},${sScale.toFixed(3)},1)`;
      } else {
        // Glide to the left archival pile
        const park = ease(clamp((local - 1.0) / 0.45));
        const x = pileX * park + (i % 3) * (mob ? 5 : 8) * park;
        const y = (mob ? -e.vh * 0.29 + i * 10 : -120 + i * 32) * park;
        const sc = 1 - park * (mob ? 0.72 : 0.66);
        const rot = (-8 + (i % 4) * 4) * park;
        it.card.style.opacity = (1 - park * 0.15).toFixed(3);
        it.card.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${(-80 + i * 6).toFixed(1)}px) rotate3d(0,0,1,${rot.toFixed(1)}deg) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
        it.flapL.style.opacity = '0';
        it.flapR.style.opacity = '0';
        it.stamp.style.opacity = '0.9';
        it.stamp.style.transform = 'translate3d(0,0,16px) rotate3d(0,0,1,-11deg) scale3d(1,1,1)';
      }
    });
  });

  e.cull(el, items.map((it) => it.card));
  return el;
}

/** Section 4: Historical Map Camera Rig */
function buildS04(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s04';
  el.appendChild(sectionHeader(sec));

  // Coordinates on a 2400x1400 historical relocation map
  const pts = [
    [320, 340], [640, 560], [920, 360], [1220, 680],
    [1520, 420], [1760, 780], [2020, 520], [2180, 980],
  ];
  const pathD = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');

  const stage = document.createElement('div');
  stage.className = 'stage s04-stage';
  stage.innerHTML = `
    <div class="s04-rig">
      <div class="s04-hud">
        <span class="s04-hud-pin">ĐIỂM 01 / 08</span>
        <span class="s04-hud-name">${sec.frames[0].caption}</span>
      </div>
      <div class="s04-map gpu">
        <svg class="s04-svg" viewBox="0 0 2400 1400" aria-hidden="true">
          <defs>
            <pattern id="map-grid" width="80" height="80" patternUnits="userSpaceOnUse">
              <path d="M80 0H0V80" fill="none" stroke="rgba(125,70,18,0.16)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="2400" height="1400" fill="url(#map-grid)" />
          <path d="${pathD}" fill="none" stroke="rgba(125,70,18,0.24)" stroke-width="3" stroke-dasharray="10 8" stroke-linecap="round" />
          <path class="s04-route-live" d="${pathD}" fill="none" stroke="#A66622" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
          ${pts
            .map(
              ([x, y], i) =>
                `<g class="s04-pin${i === 0 ? ' is-reached is-current' : ''}" transform="translate(${x},${y})"><circle class="s04-pin-halo" r="24" fill="rgba(166,102,34,0.18)" /><circle class="s04-pin-ring" r="16" fill="#FDF7EA" stroke="#7D4612" stroke-width="3" /><circle class="s04-pin-core" r="5" fill="#A66622" /><text x="26" y="6" font-family="JetBrains Mono, monospace" font-size="15" font-weight="600" fill="#3B2518">SITE 0${i + 1}</text></g>`,
            )
            .join('')}
        </svg>
        <div class="s04-nodes"></div>
      </div>
    </div>
  `;

  const map = stage.querySelector<HTMLElement>('.s04-map')!;
  const routeLive = stage.querySelector<SVGPathElement>('.s04-route-live')!;
  const pins = [...stage.querySelectorAll<SVGGElement>('.s04-pin')];
  const nodesWrap = stage.querySelector<HTMLElement>('.s04-nodes')!;
  const hudPin = stage.querySelector<HTMLElement>('.s04-hud-pin')!;
  const hudName = stage.querySelector<HTMLElement>('.s04-hud-name')!;
  const routeDraw = prepareSvgDraw(routeLive);

  const frames = sec.frames.map((cfg, i) => {
    const [x, y] = pts[i];
    const holder = document.createElement('div');
    holder.className = 's04-node gpu';
    holder.style.left = `${x}px`;
    holder.style.top = `${y}px`;
    const v = mk(cfg, { cls: 's04-frame', clip: ((i % 3) + 1) as 1 | 2 | 3 });
    holder.appendChild(v.root);
    nodesWrap.appendChild(holder);
    return holder;
  });

  el.appendChild(stage);

  let lastIdx = -1;
  pin(
    e,
    stage,
    () => Math.round(e.vh * 3.0),
    (p) => {
      const seg = p * (pts.length - 1);
      const i0 = Math.min(pts.length - 2, Math.floor(seg));
      const frac = ease(seg - i0);
      const camX = pts[i0][0] + (pts[i0 + 1][0] - pts[i0][0]) * frac;
      const camY = pts[i0][1] + (pts[i0 + 1][1] - pts[i0][1]) * frac;

      routeDraw.setProgress(seg / Math.max(1, pts.length - 1));

      const mob = e.vw < 900;
      const cx = stage.clientWidth * 0.5;
      const cy = stage.clientHeight * (mob ? 0.77 : 0.74);
      map.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0) rotateX(15deg) translate3d(${(-camX).toFixed(1)}px,${(-camY).toFixed(1)}px,0)`;

      frames.forEach((node, i) => {
        const dist = Math.abs(i - seg);
        const pop = ease(clamp(1 - dist / 1.15));
        const tz = pop * (mob ? 56 : 84);
        const sc = (mob ? 0.68 : 0.72) + pop * (mob ? 0.26 : 0.28);
        const topCut = (1 - pop) * 92;
        node.style.transform = `translate3d(-50%,-106%,${tz.toFixed(1)}px) rotateX(${(-15 * pop).toFixed(1)}deg) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
        node.style.opacity = (0.18 + pop * 0.82).toFixed(3);
        node.style.clipPath = `polygon(0% ${topCut.toFixed(1)}%, 22% ${(topCut * 0.92).toFixed(1)}%, 48% ${topCut.toFixed(1)}%, 76% ${(topCut * 0.9).toFixed(1)}%, 100% ${topCut.toFixed(1)}%, 100% 100%, 0% 100%)`;
      });

      const cur = Math.round(seg);
      pins.forEach((pinEl, i) => {
        pinEl.classList.toggle('is-reached', seg >= i - 0.18);
        pinEl.classList.toggle('is-current', i === cur);
      });

      if (cur !== lastIdx) {
        lastIdx = cur;
        const cfg = sec.frames[cur];
        hudPin.textContent = `ĐIỂM 0${cur + 1} / 08 · ${cfg.date}`;
        hudName.textContent = cfg.caption;
      }
    },
    () => {
      routeDraw.refresh();
    },
  );

  e.cull(el, [map, ...frames]);
  return el;
}

/** Section 5: 3D Library Card-Catalog Fan-Out */
function buildS05(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s05';
  el.appendChild(sectionHeader(sec));

  const stage = document.createElement('div');
  stage.className = 'stage s05-stage';
  stage.innerHTML = `
    <div class="s05-catalog">
      <div class="s05-drawer-rim" aria-hidden="true">
        <span>TỦ PHIẾU PHÒNG TRUYỀN THỐNG · ARCHIVE DRAWER 05</span>
      </div>
      <div class="s05-fan"></div>
    </div>
  `;
  const fan = stage.querySelector<HTMLElement>('.s05-fan')!;

  const pockets = sec.frames.map((cfg, i) => {
    const pocket = document.createElement('div');
    pocket.className = 's05-pocket gpu';
    pocket.innerHTML = `<div class="s05-tab"><span>#${String(i + 1).padStart(2, '0')} · ${cfg.date}</span><span>${cfg.place}</span></div>`;
    const v = mk(cfg, { cls: 's05-frame' });
    pocket.appendChild(v.root);
    fan.appendChild(pocket);
    return pocket;
  });

  el.appendChild(stage);

  pin(e, stage, () => Math.round(e.vh * 2.5), (p) => {
    const n = pockets.length;
    const open = ease(clamp(p / 0.35));
    const sweep = clamp((p - 0.15) / 0.78) * (n - 1);
    const radius = Math.min(480, e.vw * (e.vw < 900 ? 0.44 : 0.36));

    pockets.forEach((pk, i) => {
      const rel = i - sweep;
      const fanAng = rel * 16 * open;
      const rad = (fanAng * Math.PI) / 180;
      const x = Math.sin(rad) * radius * open;
      const y = (1 - Math.cos(rad)) * 120 * open + (1 - open) * i * 5;
      const z = -Math.abs(rel) * 85 * open - (1 - open) * i * 24;
      const focus = ease(clamp(1 - Math.abs(rel) / 1.1));
      const sc = 0.84 + focus * 0.2;
      pk.style.zIndex = String(Math.round(50 - Math.abs(rel) * 5));
      pk.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotate3d(0,0.4,1,${(fanAng * 0.55).toFixed(1)}deg) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
      pk.style.opacity = (0.35 + focus * 0.65).toFixed(3);
    });
  });

  e.cull(el, pockets);
  return el;
}

export function buildChapter1(e: Engine, mk: MakeFrame): HTMLElement {
  const wrap = chapterShell(1);
  const secs = SECTIONS.filter((s) => s.ch === 1);
  wrap.appendChild(buildS01(e, secs[0], mk));
  wrap.appendChild(buildS02(e, secs[1], mk));
  wrap.appendChild(buildS03(e, secs[2], mk));
  wrap.appendChild(
    buildBreathingInterlude(e, {
      ch: 1,
      tag: 'NHỊP NGHỈ · KÝ ỨC 1967',
      quote: 'Từ mái tranh sơ tán năm 1967, tiếng trống trường đầu tiên đã mở ra hành trình sáu thập kỷ.',
      credit: 'Mạch nguồn Khởi nguồn · Cấp III Việt-Ba B → THPT Hoàng Văn Thụ',
    }),
  );
  wrap.appendChild(buildS04(e, secs[3], mk));
  wrap.appendChild(buildS05(e, secs[4], mk));
  return wrap;
}
