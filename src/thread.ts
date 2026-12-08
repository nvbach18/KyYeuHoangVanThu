import { clamp, type Engine } from './engine';

type RGB = [number, number, number];
const BRASS: RGB = [156, 98, 34]; // Ch.I — warm archival sepia & muted metallic gold
const NAVY: RGB = [245, 183, 73]; // Ch.II — warm heritage amber over deep heritage navy
const OCEAN: RGB = [245, 206, 126]; // Ch.II — soft warm-gold decade ruler ticks on navy
const SKY: RGB = [59, 91, 219]; // Ch.III — luminous modern dawn cobalt-indigo
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as RGB;
const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/**
 * "Mạch Nguồn" — one continuous vector thread from the 1967 cover to the 2027 horizon.
 * Drawn into a viewport-sized fixed canvas (own compositor layer) only for the visible slice of the document:
 * Ch.I tile-red fountain-pen ink weaving · Ch.II straight vivid-red ruler with ocean-blue decade ticks · Ch.III neon cyan beam.
 */
export function mountThread(e: Engine) {
  const cv = document.getElementById('mach-nguon') as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  let W = 120;
  let H = e.vh;
  let horizontal = false;
  let dpr = 1;
  let lastY = -1;

  const size = () => {
    horizontal = e.vw < 900;
    W = horizontal ? e.vw : 120;
    H = horizontal ? 46 : e.vh;
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.width = horizontal ? '100%' : `${W}px`;
    cv.style.height = `${H}px`;
    lastY = -1;
  };
  e.onMeasure(size);
  size();

  const yearAt = (docY: number) => {
    const [, , t2, t3] = e.chTop;
    if (!t2 || docY < t2) return 1967;
    if (docY >= t3) return 2027;
    return 1967 + 60 * clamp((docY - t2) / Math.max(1, t3 - t2));
  };
  const docYOfYear = (yr: number) => e.chTop[2] + ((yr - 1967) / 60) * (e.chTop[3] - e.chTop[2]);

  const xAt = (docY: number, w2: number) => {
    const weave = Math.sin(docY / 150) * 20 + Math.sin(docY / 61) * 6;
    return 60 + weave * (1 - w2);
  };

  const drawHorizontal = () => {
    const padL = 16;
    const padR = 62; // Clear right slot for the 3-bar Quick Menu button inside the unified bar
    const span = Math.max(1, W - padL - padR);
    const prog = clamp(e.y / Math.max(1, e.docH));
    const headX = padL + prog * span;
    const y0 = 16;
    const dh = e.y + e.vh * 0.5;
    const { w2, w3 } = e.blendAt(dh);
    const col = w3 > 0 ? mix(NAVY, SKY, w3) : mix(BRASS, NAVY, w2);

    // Base hairline track
    ctx.strokeStyle = rgba(col, 0.2);
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(padL, y0);
    ctx.lineTo(W - padR, y0);
    ctx.stroke();

    // Soft chapter III optical aura
    if (w3 > 0.05 && headX > padL) {
      ctx.strokeStyle = rgba(col, 0.24 * w3);
      ctx.lineWidth = 7 * w3;
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(headX, y0);
      ctx.stroke();
    }

    // Active progress thread
    if (headX > padL) {
      ctx.strokeStyle = rgba(col, 0.94);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(headX, y0);
      ctx.stroke();
    }

    // Subtle chapter markers along the track
    for (let c = 1; c <= 3; c++) {
      const top = e.chTop[c];
      if (!top) continue;
      const mx = padL + clamp(top / Math.max(1, e.docH)) * span;
      ctx.fillStyle = rgba(col, mx <= headX ? 0.72 : 0.26);
      ctx.fillRect(mx - 0.5, y0 - 4, 1.2, 8);
    }

    // Glowing progress bead
    ctx.fillStyle = rgba(col, 0.22 + 0.22 * w3);
    ctx.beginPath();
    ctx.arc(headX, y0, 6 + 2.5 * w3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(col, 1);
    ctx.beginPath();
    ctx.arc(headX, y0, 3, 0, Math.PI * 2);
    ctx.fill();

    // Crisp minimal chapter + year readout below the track
    const chTag = ['BÌA', 'CH. I', 'CH. II', 'CH. III'][e.chapter] || 'BÌA';
    const yrTxt = e.chapter === 3 && prog > 0.97 ? '→ ∞' : String(Math.round(yearAt(dh)));
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = rgba(col, 0.92);
    ctx.textAlign = 'left';
    ctx.fillText(`${chTag} · ${yrTxt}`, padL, 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(col, 0.55);
    ctx.fillText(`${Math.round(prog * 100)}%`, W - padR, 36);
    ctx.textAlign = 'left';
  };

  e.subscribe(() => {
    if (Math.abs(e.y - lastY) < 0.5) return;
    lastY = e.y;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (horizontal) {
      drawHorizontal();
      return;
    }

    const head = e.vh * 0.56;
    const step = 6;

    for (let pass = 0; pass < 2; pass++) {
      for (let sy = 0; sy < e.vh; sy += step) {
        const d0 = e.y + sy;
        const d1 = d0 + step;
        const { w2, w3 } = e.blendAt(d0);
        const col = w3 > 0 ? mix(NAVY, SKY, w3) : mix(BRASS, NAVY, w2);
        const drawn = sy < head;
        const pressure = 1.6 + Math.sin(d0 / 47) * 0.9;
        const width = pressure * (1 - w2) + 1.1 * w2 * (1 - w3) + 2 * w3;
        ctx.beginPath();
        ctx.moveTo(xAt(d0, w2), sy);
        ctx.lineTo(xAt(d1, w2), sy + step);
        if (pass === 0) {
          if (w3 < 0.05 || !drawn) continue;
          ctx.strokeStyle = rgba(col, 0.16 * w3);
          ctx.lineWidth = 10 * w3;
        } else {
          ctx.strokeStyle = rgba(col, drawn ? 0.92 : 0.18);
          ctx.lineWidth = drawn ? width : 1;
        }
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    // Chapter II ruler ticks (decades & lustrums)
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    for (let yr = 1967; yr <= 2027; yr += 5) {
      const sy = docYOfYear(yr) - e.y;
      if (sy < -10 || sy > e.vh + 10 || !e.chTop[2]) continue;
      const { w2, w3 } = e.blendAt(docYOfYear(yr));
      const a = w2 * (1 - w3);
      if (a < 0.02) continue;
      const major = (yr - 1967) % 10 === 0;
      ctx.fillStyle = rgba(OCEAN, a * (sy < head ? 0.95 : 0.35));
      ctx.fillRect(60 - (major ? 14 : 7), sy, major ? 28 : 14, 1);
      if (major) ctx.fillText(String(yr), 66, sy - 4);
    }

    // Pen head / light point + year readout
    const dh = e.y + head;
    const { w2, w3 } = e.blendAt(dh);
    const col = w3 > 0 ? mix(NAVY, SKY, w3) : mix(BRASS, NAVY, w2);
    const x = xAt(dh, w2);
    ctx.fillStyle = rgba(col, 0.18 + 0.2 * w3);
    ctx.beginPath();
    ctx.arc(x, head, 9 + 6 * w3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(col, 1);
    ctx.beginPath();
    ctx.arc(x, head, 3.2, 0, Math.PI * 2);
    ctx.fill();
    const yr = Math.round(yearAt(dh));
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.fillText(e.chapter === 3 && dh > e.docH * 0.97 ? '→ ∞' : String(yr), x + 12, head + 4);
  });
}
