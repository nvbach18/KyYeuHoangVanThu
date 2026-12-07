import { SECTIONS, type SectionCfg } from '../data';
import { clamp, ease, pin, type Engine } from '../engine';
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
        <span class="s01-year">1967</span>
        <div class="s01-name">CẤP III VIỆT-BA B → THPT HOÀNG VĂN THỤ</div>
        <div class="s01-sub">QUYẾT ĐỊNH THÀNH LẬP · KHỞI NGUỒN MẠCH KÝ ỨC 60 NĂM</div>
      </div>
      <div class="s01-pile"></div>
    </div>
  `;
  const plaque = stage.querySelector<HTMLElement>('.s01-plaque')!;
  const pile = stage.querySelector<HTMLElement>('.s01-pile')!;

  // Start clustered over the desk center, peel outward along radial archival vectors
  const targets = [
    { sx: -22, sy: -16, sr: -7, ex: -37, ey: -26, er: -12, ez: 30 },
    { sx: 18, sy: -14, sr: 6, ex: 36, ey: -25, er: 11, ez: 40 },
    { sx: -16, sy: 14, sr: 5, ex: -38, ey: 24, er: -9, ez: 35 },
    { sx: 20, sy: 16, sr: -6, ex: 37, ey: 25, er: 10, ez: 45 },
    { sx: -8, sy: -20, sr: -3, ex: -14, ey: -31, er: -5, ez: 25 },
    { sx: 10, sy: -18, sr: 4, ex: 15, ey: -31, er: 6, ez: 30 },
    { sx: -10, sy: 18, sr: 3, ex: -15, ey: 30, er: 5, ez: 20 },
    { sx: 8, sy: 20, sr: -4, ex: 15, ey: 30, er: -6, ez: 25 },
  ];

  const cards = sec.frames.map((cfg, i) => {
    const f = mk(cfg, { cls: 's01-card gpu', tape: true, clip: ((i % 3) + 1) as 1 | 2 | 3 });
    f.root.style.zIndex = String(20 - i);
    pile.appendChild(f.root);
    return f.root;
  });

  el.appendChild(stage);

  pin(e, stage, () => Math.round(e.vh * 2.1), (p) => {
    const w = e.vw;
    const h = e.vh;
    cards.forEach((card, i) => {
      const t = targets[i];
      const local = ease(clamp((p - i * 0.065) / 0.45));
      const dx = ((t.sx + (t.ex - t.sx) * local) / 100) * w;
      const dy = ((t.sy + (t.ey - t.sy) * local) / 100) * h;
      const dz = (cards.length - 1 - i) * 28 + local * t.ez;
      const rot = t.sr + (t.er - t.sr) * local;
      const tilt = Math.sin(local * Math.PI) * 5;
      const sc = 1 - local * 0.14;
      card.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,${dz.toFixed(1)}px) rotateZ(${rot.toFixed(1)}deg) rotateX(${tilt.toFixed(1)}deg) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
    });
    const rev = ease(clamp((p - 0.12) / 0.65));
    const psc = 0.86 + rev * 0.14;
    plaque.style.transform = `translate3d(0,0,${(rev * 40).toFixed(1)}px) scale3d(${psc.toFixed(3)},${psc.toFixed(3)},1)`;
    plaque.style.opacity = (0.28 + rev * 0.72).toFixed(3);
  });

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
    step = (first ? first.offsetWidth : 400) + 48;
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
        const sc = 0.88 + focus * 0.22;
        const tz = focus * 70;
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
    const pileX = -Math.min(360, e.vw * 0.28);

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
        const x = pileX * park + (i % 3) * 8 * park;
        const y = (-120 + i * 32) * park;
        const sc = 1 - park * 0.66;
        const rot = (-8 + (i % 4) * 4) * park;
        it.card.style.opacity = (1 - park * 0.12).toFixed(3);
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
              <path d="M80 0H0V80" fill="none" stroke="rgba(90,59,36,0.14)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="2400" height="1400" fill="url(#map-grid)" />
          <path d="${pathD}" fill="none" stroke="#B5852A" stroke-width="4" stroke-dasharray="10 8" stroke-linecap="round" />
          ${pts
            .map(
              ([x, y], i) =>
                `<g transform="translate(${x},${y})"><circle r="16" fill="#EFE3CC" stroke="#8C6219" stroke-width="3" /><circle r="5" fill="#382315" /><text x="24" y="6" font-family="IBM Plex Mono, monospace" font-size="16" fill="#5A3B24">SITE 0${i + 1}</text></g>`,
            )
            .join('')}
        </svg>
        <div class="s04-nodes"></div>
      </div>
    </div>
  `;

  const map = stage.querySelector<HTMLElement>('.s04-map')!;
  const nodesWrap = stage.querySelector<HTMLElement>('.s04-nodes')!;
  const hudPin = stage.querySelector<HTMLElement>('.s04-hud-pin')!;
  const hudName = stage.querySelector<HTMLElement>('.s04-hud-name')!;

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
  pin(e, stage, () => Math.round(e.vh * 3.0), (p) => {
    const seg = p * (pts.length - 1);
    const i0 = Math.min(pts.length - 2, Math.floor(seg));
    const frac = ease(seg - i0);
    const camX = pts[i0][0] + (pts[i0 + 1][0] - pts[i0][0]) * frac;
    const camY = pts[i0][1] + (pts[i0 + 1][1] - pts[i0][1]) * frac;

    const cx = e.vw * 0.5 - camX;
    const cy = e.vh * 0.52 - camY;
    map.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0) rotateX(15deg)`;

    frames.forEach((node, i) => {
      const dist = Math.abs(i - seg);
      const pop = ease(clamp(1 - dist / 1.15));
      const tz = pop * 110;
      const sc = 0.72 + pop * 0.34;
      const topCut = (1 - pop) * 92;
      node.style.transform = `translate3d(-50%,-108%,${tz.toFixed(1)}px) rotateX(${(-15 * pop).toFixed(1)}deg) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
      node.style.opacity = (0.18 + pop * 0.82).toFixed(3);
      node.style.clipPath = `polygon(0% ${topCut.toFixed(1)}%, 22% ${(topCut * 0.92).toFixed(1)}%, 48% ${topCut.toFixed(1)}%, 76% ${(topCut * 0.9).toFixed(1)}%, 100% ${topCut.toFixed(1)}%, 100% 100%, 0% 100%)`;
    });

    const cur = Math.round(seg);
    if (cur !== lastIdx) {
      lastIdx = cur;
      const cfg = sec.frames[cur];
      hudPin.textContent = `ĐIỂM 0${cur + 1} / 08 · ${cfg.date}`;
      hudName.textContent = cfg.caption;
    }
  });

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
    const radius = Math.min(480, e.vw * 0.36);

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
  wrap.appendChild(buildS04(e, secs[3], mk));
  wrap.appendChild(buildS05(e, secs[4], mk));
  return wrap;
}
