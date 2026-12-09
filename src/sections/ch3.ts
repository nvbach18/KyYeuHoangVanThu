import { SECTIONS, type SectionCfg } from '../data';
import { clamp, ease, pin, type Engine } from '../engine';
import { buildBreathingInterlude, prepareSvgDraw } from '../motion';
import { chapterShell, sectionHeader, type MakeFrame } from './shared';

/** Section 11: True 3D Z-Axis Optical Corridor (with deterministic zIndex + solid card fill) */
function buildS11(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s11';
  el.appendChild(sectionHeader(sec));

  const stage = document.createElement('div');
  stage.className = 'stage s11-stage';
  stage.innerHTML = `
    <div class="s11-corridor">
      <div class="s11-focal-ring" aria-hidden="true"><span>FOCAL PLANE · Z = 000</span></div>
      <div class="s11-hud"><span id="s11-tel">Z-AXIS // 000 · NODE 11.01</span></div>
      <div class="s11-space"></div>
    </div>
  `;
  const space = stage.querySelector<HTMLElement>('.s11-space')!;
  const tel = stage.querySelector<HTMLElement>('#s11-tel')!;

  const offsets = [
    [-210, -55], [220, 48], [-190, 62], [205, -48],
    [-215, -35], [195, 58], [-185, 45], [0, 0],
  ];

  const nodes = sec.frames.map((cfg, i) => {
    const v = mk(cfg, { cls: 's11-frame gpu', scrim: 'frost' });
    space.appendChild(v.root);
    return { view: v, ox: offsets[i][0], oy: offsets[i][1] };
  });

  el.appendChild(stage);

  let lastFocus = -1;
  pin(e, stage, () => Math.round(e.vh * 3.2), (p) => {
    const spacing = 520;
    const span = (nodes.length - 1) * spacing + 1900;
    let best = 0;
    let bestAbs = Infinity;

    nodes.forEach((n, i) => {
      const z = -1600 + p * span - i * spacing;
      const absZ = Math.abs(z);
      if (absZ < bestAbs) {
        bestAbs = absZ;
        best = i;
      }
      const inRange = z > -1750 && z < 520;
      if (!inRange) {
        n.view.root.style.opacity = '0';
        n.view.root.style.visibility = 'hidden';
        n.view.root.style.pointerEvents = 'none';
        return;
      }
      const focus = ease(clamp(1 - absZ / 420));
      const fadeOut = z > 180 ? clamp(1 - (z - 180) / 300) : 1;
      const fadeIn = clamp((z + 1700) / 600);
      const peakAlpha = focus > 0.72 ? 1 : 0.34 + focus * 0.66;
      const alpha = clamp(fadeIn * fadeOut * peakAlpha);
      const mob = e.vw < 900;
      const xyScale = mob ? 0.08 : 1;
      const x = n.ox * xyScale * (1 - focus * (mob ? 0.92 : 0.65));
      const y = n.oy * xyScale * (1 - focus * (mob ? 0.92 : 0.65));
      n.view.root.style.visibility = 'visible';
      n.view.root.style.zIndex = String(Math.round(2500 + z));
      n.view.root.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px)`;
      n.view.root.style.opacity = alpha.toFixed(3);
      n.view.root.style.pointerEvents = focus > 0.45 ? 'auto' : 'none';
      if (n.view.scrimEl) n.view.scrimEl.style.opacity = (0.48 * (1 - focus)).toFixed(3);
    });

    if (best !== lastFocus) {
      lastFocus = best;
      const cfg = nodes[best].view.cfg;
      tel.textContent = `Z-AXIS // 000 · ${cfg.fig} · ${cfg.caption.toUpperCase()}`;
    }
  });

  e.cull(el, nodes.map((n) => n.view.root));
  return el;
}

/** Section 12: Tilted 3D Orbital Trajectory (Explicit matrix3d) */
function buildS12(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s12';
  el.appendChild(sectionHeader(sec));

  const stage = document.createElement('div');
  stage.className = 'stage s12-stage';
  stage.innerHTML = `
    <div class="s12-orbit">
      <svg class="s12-rings" viewBox="0 0 1200 720" aria-hidden="true">
        <ellipse cx="600" cy="360" rx="460" ry="185" fill="none" stroke="rgba(59,91,219,0.34)" stroke-width="1.2" transform="rotate(-8 600 360)" />
        <ellipse cx="600" cy="360" rx="330" ry="128" fill="none" stroke="rgba(224,109,59,0.36)" stroke-width="1.2" stroke-dasharray="4 6" transform="rotate(-8 600 360)" />
      </svg>
      <div class="s12-nodes"></div>
      <div class="s12-readout">
        <span class="s12-ro-tag">QUỸ ĐẠO ĐỔI MỚI</span>
        <strong class="s12-ro-title">${sec.frames[0].caption}</strong>
      </div>
    </div>
  `;
  const nodesWrap = stage.querySelector<HTMLElement>('.s12-nodes')!;
  const roTitle = stage.querySelector<HTMLElement>('.s12-ro-title')!;

  const items = sec.frames.map((cfg) => {
    const v = mk(cfg, { cls: 's12-node gpu' });
    nodesWrap.appendChild(v.root);
    return v;
  });

  el.appendChild(stage);

  let lastApex = -1;
  pin(e, stage, () => Math.round(e.vh * 3.0), (p) => {
    const n = items.length;
    const mob = e.vw < 900;
    const rx = Math.min(440, e.vw * (mob ? 0.36 : 0.34));
    const rz = mob ? 190 : 320;
    const baseAngle = p * Math.PI * 2;
    let apexIdx = 0;
    let maxCos = -2;

    items.forEach((v, i) => {
      const th = (i / n) * Math.PI * 2 - baseAngle;
      const sinT = Math.sin(th);
      const cosT = Math.cos(th);
      if (cosT > maxCos) {
        maxCos = cosT;
        apexIdx = i;
      }

      const tx = rx * sinT;
      const tz = rz * cosT;
      const ty = rx * 0.24 * sinT - cosT * (mob ? 28 : 42);
      const depth = (cosT + 1) * 0.5; // 0 back .. 1 front apex
      const k = 0.62 + depth * 0.44;
      // Gently face viewer at apex (rotY approaches 0 as cosT -> 1)
      const yaw = sinT * 0.32 * (1 - depth * 0.85);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);

      // Column-major matrix3d combining uniform scale k, Y rotation yaw, and translation (tx, ty, tz)
      const m = [
        (k * cy).toFixed(4), '0', (k * -sy).toFixed(4), '0',
        '0', k.toFixed(4), '0', '0',
        (k * sy).toFixed(4), '0', (k * cy).toFixed(4), '0',
        tx.toFixed(1), ty.toFixed(1), tz.toFixed(1), '1',
      ];
      v.root.style.transform = `matrix3d(${m.join(',')})`;
      v.root.style.opacity = (0.28 + depth * 0.72).toFixed(3);
      v.root.style.zIndex = String(Math.round(10 + depth * 40));
    });

    if (apexIdx !== lastApex) {
      lastApex = apexIdx;
      roTitle.textContent = `${items[apexIdx].cfg.fig} · ${items[apexIdx].cfg.caption}`;
    }
  });

  e.cull(el, items.map((v) => v.root));
  return el;
}

/** Section 13: Isometric Ascendant Staircase & Prism Slit */
function buildS13(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s13';
  el.appendChild(sectionHeader(sec));

  const stage = document.createElement('div');
  stage.className = 'stage s13-stage';
  stage.innerHTML = `
    <div class="s13-stair-wrap">
      <div class="s13-axis" aria-hidden="true"><span>ĐỈNH CAO HỌC THUẬT · 01 → 08</span></div>
      <div class="s13-stair gpu"></div>
    </div>
  `;
  const stair = stage.querySelector<HTMLElement>('.s13-stair')!;

  const steps = sec.frames.map((cfg, i) => {
    const step = document.createElement('div');
    step.className = 's13-step gpu';
    step.innerHTML = `<div class="s13-riser"><span>BẬC 0${i + 1}</span><span>${cfg.date}</span></div>`;
    const v = mk(cfg, { cls: 's13-frame gpu' });
    step.appendChild(v.root);
    stair.appendChild(step);
    return { step, frame: v.root };
  });

  el.appendChild(stage);

  pin(e, stage, () => Math.round(e.vh * 2.9), (p) => {
    const n = steps.length;
    const prog = p * (n - 1);
    const mob = e.vw < 900;
    const dxStep = mob ? 145 : 230;
    const dyStep = mob ? -76 : -115;
    const dzStep = mob ? -52 : -75;

    // Camera climbs along the isometric staircase
    const camX = -prog * dxStep;
    const camY = -prog * dyStep;
    const camZ = -prog * dzStep;
    stair.style.transform = `translate3d(${camX.toFixed(1)}px,${camY.toFixed(1)}px,${camZ.toFixed(1)}px) rotateX(10deg) rotateY(-14deg)`;

    steps.forEach((st, i) => {
      const reveal = ease(clamp((prog - (i - 0.85)) / 1.05));
      const x = i * dxStep;
      const y = i * dyStep;
      const z = i * dzStep;
      const focus = ease(clamp(1 - Math.abs(i - prog) / 1.35));
      const sc = 0.88 + focus * 0.16;
      st.step.style.transform = `translate3d(${x}px,${y}px,${z}px) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
      st.step.style.opacity = (0.25 + reveal * 0.75).toFixed(3);

      // Diagonal prism-slit polygon opening from narrow beam to full rectangle
      const half = 6 + reveal * 74;
      const a = 58;
      const b = 42;
      const x1 = clamp(a - half, 0, 100);
      const x2 = clamp(a + half, 0, 100);
      const x3 = clamp(b + half, 0, 100);
      const x4 = clamp(b - half, 0, 100);
      st.frame.style.clipPath = `polygon(${x1.toFixed(1)}% 0%, ${x2.toFixed(1)}% 0%, ${x3.toFixed(1)}% 100%, ${x4.toFixed(1)}% 100%)`;
    });
  });

  e.cull(el, [stair, ...steps.flatMap((s) => [s.step, s.frame])]);
  return el;
}

/** Section 14: Pinned Multi-Screen Spatial Theater (Unclipped Side Streams) */
function buildS14(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s14';
  el.appendChild(sectionHeader(sec));

  const stage = document.createElement('div');
  stage.className = 'stage s14-stage';
  stage.innerHTML = `
    <div class="s14-theater">
      <div class="s14-col s14-col-left"><div class="s14-stream gpu" data-dir="-1"></div></div>
      <div class="s14-center gpu">
        <div class="s14-cinema-bar">
          <span class="s14-rec">REC ● PHÓNG SỰ KHÁT VỌNG</span>
          <span class="s14-dur">03:00 – 05:00 · 4K ARCHIVE</span>
        </div>
        <div class="s14-screen"></div>
      </div>
      <div class="s14-col s14-col-right"><div class="s14-stream gpu" data-dir="1"></div></div>
    </div>
  `;

  const leftStream = stage.querySelector<HTMLElement>('.s14-col-left .s14-stream')!;
  const rightStream = stage.querySelector<HTMLElement>('.s14-col-right .s14-stream')!;
  const center = stage.querySelector<HTMLElement>('.s14-center')!;
  const screen = stage.querySelector<HTMLElement>('.s14-screen')!;

  const mainFrame = mk(sec.frames[0], { cls: 's14-main-frame' });
  screen.appendChild(mainFrame.root);
  const screenStage = mainFrame.root.querySelector<HTMLElement>('.f-stage')!;

  const leftFrames = sec.frames.slice(1, 4).map((cfg) => {
    const v = mk(cfg, { cls: 's14-side-frame' });
    leftStream.appendChild(v.root);
    return v.root;
  });
  const rightFrames = sec.frames.slice(4, 8).map((cfg) => {
    const v = mk(cfg, { cls: 's14-side-frame' });
    rightStream.appendChild(v.root);
    return v.root;
  });

  el.appendChild(stage);

  let hoverL = false;
  let hoverR = false;
  leftStream.addEventListener('pointerenter', () => { hoverL = true; });
  leftStream.addEventListener('pointerleave', () => { hoverL = false; });
  rightStream.addEventListener('pointerenter', () => { hoverR = true; });
  rightStream.addEventListener('pointerleave', () => { hoverR = false; });

  let scrollP = 0;
  let offL = 0;
  let offR = 0;

  pin(e, stage, () => Math.round(e.vh * 2.5), (p) => {
    scrollP = p;
    const mob = e.vw < 900;
    const open = ease(clamp(p / 0.28));
    const ix = (1 - open) * (mob ? 6 : 11);
    const iy = (1 - open) * (mob ? 5 : 9);
    const rad = 10 + (1 - open) * 18;
    const sc = 0.94 + Math.sin(p * Math.PI) * 0.06;
    // Animate clip-path on .f-stage so REC cinema bar and .f-meta stay 100% unclipped
    screenStage.style.clipPath = `inset(${iy.toFixed(1)}% ${ix.toFixed(1)}% round ${rad.toFixed(1)}px)`;
    center.style.transform = `translate3d(0,0,${(Math.sin(p * Math.PI) * 40).toFixed(1)}px) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
  });

  e.subscribe((eng) => {
    if (!eng.isOn(el) || !eng.motion) return;
    const mob = eng.vw < 900;
    // Bounded drift ranges keep every portrait frame cleanly inside 712px+ laptop & mobile viewports
    const targetL = (0.5 - scrollP) * (mob ? 20 : 48);
    const targetR = (scrollP - 0.5) * (mob ? 16 : 48);
    const kL = hoverL ? 0.025 : 0.12;
    const kR = hoverR ? 0.025 : 0.12;
    offL += (targetL - offL) * kL;
    offR += (targetR - offR) * kR;
    if (mob) {
      leftStream.style.transform = `translate3d(${offL.toFixed(1)}px,0,0)`;
      rightStream.style.transform = `translate3d(${offR.toFixed(1)}px,0,0)`;
    } else {
      leftStream.style.transform = `translate3d(0,${offL.toFixed(1)}px,0)`;
      rightStream.style.transform = `translate3d(0,${offR.toFixed(1)}px,0)`;
    }
  });

  e.cull(el, [center, screenStage, leftStream, rightStream, ...leftFrames, ...rightFrames]);
  return el;
}

/** Section 15: Horizon Convergence & Light Constellation */
function buildS15(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s15';
  el.appendChild(sectionHeader(sec));

  const epSubText = 'Sáu mươi năm Lớp học · Trường học · Nhà trường — Mạch nguồn Hoàng Văn Thụ vẫn đang viết tiếp từng ngày.';
  const epWordsHtml = epSubText
    .split(/\s+/)
    .map((w) => `<span class="kin-w" aria-hidden="true">${w}</span>`)
    .join(' ');

  const stage = document.createElement('div');
  stage.className = 'stage s15-stage';
  stage.innerHTML = `
    <div class="s15-sky">
      <div class="s15-horizon gpu" aria-hidden="true"></div>
      <svg class="s15-constellation gpu" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <polyline points="80,150 230,90 380,130 530,70 680,120 830,80 980,115 1120,60" fill="none" stroke="rgba(59,91,219,0.2)" stroke-width="1.4" stroke-dasharray="4 6" />
        <polyline class="s15-line-live" points="80,150 230,90 380,130 530,70 680,120 830,80 980,115 1120,60" fill="none" stroke="#3B5BDB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 2px 6px rgba(59,91,219,0.35))" />
        <line x1="60" y1="186" x2="1140" y2="186" stroke="rgba(224,109,59,0.45)" stroke-width="1" stroke-dasharray="4 6" />
        ${[80, 230, 380, 530, 680, 830, 980, 1120]
          .map(
            (x, i) =>
              `<circle class="s15-star" cx="${x}" cy="${[150, 90, 130, 70, 120, 80, 115, 60][i]}" r="5.5" fill="#E06D3B" stroke="#FFFFFF" stroke-width="1.5" />`,
          )
          .join('')}
        <text x="68" y="210" font-family="JetBrains Mono, monospace" font-size="12" font-weight="600" fill="#2A3E78">1967</text>
        <text x="580" y="210" font-family="JetBrains Mono, monospace" font-size="12" font-weight="600" fill="#2A3E78">2027</text>
        <text x="1065" y="210" font-family="JetBrains Mono, monospace" font-size="12" font-weight="600" fill="#B84B20">TƯƠNG LAI →</text>
      </svg>
      <div class="s15-row"></div>
      <footer class="s15-epilogue gpu">
        <div class="s15-ep-tag">1967 → 2027 → TƯƠNG LAI</div>
        <h4 class="s15-ep-title">Phần kết: Một hành trình còn tiếp nối</h4>
        <p class="s15-ep-sub" aria-label="${epSubText}">${epWordsHtml}</p>
      </footer>
    </div>
  `;

  const row = stage.querySelector<HTMLElement>('.s15-row')!;
  const horizon = stage.querySelector<HTMLElement>('.s15-horizon')!;
  const constel = stage.querySelector<HTMLElement>('.s15-constellation')!;
  const lineLive = stage.querySelector<SVGPolylineElement>('.s15-line-live')!;
  const stars = [...stage.querySelectorAll<SVGCircleElement>('.s15-star')];
  const epilogue = stage.querySelector<HTMLElement>('.s15-epilogue')!;
  const epWords = [...stage.querySelectorAll<HTMLElement>('.s15-ep-sub .kin-w')];
  const constelDraw = prepareSvgDraw(lineLive);

  const scatter = [
    { x: -160, y: -150, z: -260, rx: 18, ry: -24, rz: -12 },
    { x: -90, y: 120, z: -180, rx: -14, ry: 20, rz: 9 },
    { x: -40, y: -130, z: -220, rx: 16, ry: -15, rz: -7 },
    { x: 20, y: 140, z: -300, rx: -18, ry: 12, rz: 8 },
    { x: 60, y: -140, z: -240, rx: 12, ry: -18, rz: -10 },
    { x: 100, y: 110, z: -190, rx: -15, ry: 22, rz: 11 },
    { x: 140, y: -120, z: -250, rx: 14, ry: -20, rz: -8 },
    { x: 180, y: 130, z: -280, rx: -16, ry: 18, rz: 10 },
  ];

  const cards = sec.frames.map((cfg) => {
    const v = mk(cfg, { cls: 's15-card gpu' });
    row.appendChild(v.root);
    return v.root;
  });

  el.appendChild(stage);

  pin(
    e,
    stage,
    () => Math.round(e.vh * 2.5),
    (p) => {
      const converge = ease(clamp(p / 0.58));
      const rem = 1 - converge;
      const scM = e.vw < 900 ? 0.42 : 1;

      cards.forEach((c, i) => {
        const s = scatter[i];
        const tx = s.x * scM * rem;
        const ty = s.y * scM * rem;
        const tz = s.z * scM * rem;
        const sc = 0.8 + converge * 0.2;
        c.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,${tz.toFixed(1)}px) rotateX(${(s.rx * rem).toFixed(1)}deg) rotateY(${(s.ry * rem).toFixed(1)}deg) rotateZ(${(s.rz * rem).toFixed(1)}deg) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
        c.style.opacity = (0.42 + converge * 0.58).toFixed(3);
      });

      horizon.style.transform = `scale3d(${(0.2 + converge * 0.8).toFixed(3)},1,1)`;
      horizon.style.opacity = (0.15 + converge * 0.85).toFixed(3);

      const starT = ease(clamp((p - 0.4) / 0.42));
      constel.style.opacity = (0.15 + starT * 0.85).toFixed(3);
      constel.style.transform = `translate3d(0,${((1 - starT) * 20).toFixed(1)}px,0)`;
      constelDraw.setProgress(starT);
      stars.forEach((stEl, i) => {
        const lit = ease(clamp((starT - (i / stars.length) * 0.82) / 0.18));
        stEl.style.opacity = (0.18 + lit * 0.82).toFixed(3);
      });

      const epT = ease(clamp((p - 0.58) / 0.36));
      epilogue.style.opacity = epT.toFixed(3);
      epilogue.style.transform = `translate3d(0,${((1 - epT) * 24).toFixed(1)}px,0)`;
      const wn = epWords.length;
      for (let i = 0; i < wn; i++) {
        const wStart = (i / Math.max(1, wn)) * 0.7;
        const wLit = ease(clamp((epT - wStart) / 0.3));
        epWords[i].style.opacity = (0.24 + wLit * 0.76).toFixed(3);
        epWords[i].style.transform = `translate3d(0,${((1 - wLit) * 5).toFixed(1)}px,0)`;
      }
    },
    () => {
      constelDraw.refresh();
    },
  );

  e.cull(el, [horizon, constel, epilogue, ...cards]);
  return el;
}

export function buildChapter3(e: Engine, mk: MakeFrame): HTMLElement {
  const wrap = chapterShell(3);
  const secs = SECTIONS.filter((s) => s.ch === 3);
  wrap.appendChild(buildS11(e, secs[0], mk));
  wrap.appendChild(buildS12(e, secs[1], mk));
  wrap.appendChild(
    buildBreathingInterlude(e, {
      ch: 3,
      tag: 'NHỊP NGHỈ · CHÂN TRỜI 2027',
      quote: 'Giữ trọn gốc rễ truyền thống để tự tin bước vào chân trời khoa học, sáng tạo và hội nhập 2027.',
      credit: 'Không gian tương lai · THPT Hoàng Văn Thụ',
    }),
  );
  wrap.appendChild(buildS13(e, secs[2], mk));
  wrap.appendChild(buildS14(e, secs[3], mk));
  wrap.appendChild(buildS15(e, secs[4], mk));
  return wrap;
}
