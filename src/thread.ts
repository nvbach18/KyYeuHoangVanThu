import { clamp, type Engine } from './engine';

type RGB = [number, number, number];
const BRASS: RGB = [181, 133, 42];
const NAVY: RGB = [14, 42, 71];
const SKY: RGB = [14, 165, 233];
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as RGB;
const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/**
 * "Mạch Nguồn" — one continuous vector thread from the 1967 cover to the 2027 horizon.
 * Drawn into a viewport-sized fixed canvas (own compositor layer) only for the visible slice of the document:
 * Ch.I brass fountain-pen ink weaving · Ch.II straight navy ruler with decade ticks · Ch.III luminous sky beam.
 */
export function mountThread(e: Engine) {
  const cv = document.getElementById('mach-nguon') as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  let W = 120;
  let compact = false;
  let dpr = 1;
  let lastY = -1;

  const size = () => {
    compact = e.vw < 900;
    W = compact ? 36 : 120;
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = e.vh * dpr;
    cv.style.width = `${W}px`;
    cv.style.height = `${e.vh}px`;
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
    if (compact) {
      const weave = Math.sin(docY / 150) * 5 + Math.sin(docY / 61) * 1.8;
      return 12 + weave * (1 - w2);
    }
    const weave = Math.sin(docY / 150) * 20 + Math.sin(docY / 61) * 6;
    return 60 + weave * (1 - w2);
  };

  e.subscribe(() => {
    if (Math.abs(e.y - lastY) < 0.5) return;
    lastY = e.y;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, e.vh);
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
        const width = (pressure * (1 - w2) + 1.1 * w2 * (1 - w3) + 2 * w3) * (compact ? 0.85 : 1);
        ctx.beginPath();
        ctx.moveTo(xAt(d0, w2), sy);
        ctx.lineTo(xAt(d1, w2), sy + step);
        if (pass === 0) {
          if (w3 < 0.05 || !drawn) continue;
          ctx.strokeStyle = rgba(col, 0.16 * w3);
          ctx.lineWidth = (compact ? 6 : 10) * w3;
        } else {
          ctx.strokeStyle = rgba(col, drawn ? 0.92 : 0.18);
          ctx.lineWidth = drawn ? width : 1;
        }
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    // Chapter II ruler ticks (decades & lustrums)
    ctx.font = '600 9.5px "IBM Plex Mono", monospace';
    for (let yr = 1967; yr <= 2027; yr += 5) {
      const sy = docYOfYear(yr) - e.y;
      if (sy < -10 || sy > e.vh + 10 || !e.chTop[2]) continue;
      const { w2, w3 } = e.blendAt(docYOfYear(yr));
      const a = w2 * (1 - w3);
      if (a < 0.02) continue;
      const major = (yr - 1967) % 10 === 0;
      ctx.fillStyle = rgba(NAVY, a * (sy < head ? 0.95 : 0.35));
      if (compact) {
        ctx.fillRect(12 - (major ? 6 : 3), sy, major ? 12 : 6, 1);
      } else {
        ctx.fillRect(60 - (major ? 14 : 7), sy, major ? 28 : 14, 1);
        if (major) ctx.fillText(String(yr), 66, sy - 4);
      }
    }

    // Pen head / light point + year readout
    const dh = e.y + head;
    const { w2, w3 } = e.blendAt(dh);
    const col = w3 > 0 ? mix(NAVY, SKY, w3) : mix(BRASS, NAVY, w2);
    const x = xAt(dh, w2);
    ctx.fillStyle = rgba(col, 0.18 + 0.2 * w3);
    ctx.beginPath();
    ctx.arc(x, head, (compact ? 6 : 9) + (compact ? 3 : 6) * w3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(col, 1);
    ctx.beginPath();
    ctx.arc(x, head, compact ? 2.4 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    if (!compact) {
      const yr = Math.round(yearAt(dh));
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.fillText(e.chapter === 3 && dh > e.docH * 0.97 ? '→ ∞' : String(yr), x + 12, head + 4);
    }
  });
}
