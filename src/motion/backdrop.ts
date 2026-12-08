import type { Engine } from '../engine';
import { clamp, ease } from './scroll';

type RGB = readonly [number, number, number];

interface OrbSpec {
  x: number; // 0..1 normalized viewport X
  y: number; // 0..1 normalized viewport Y
  r: number; // radius relative to max(w, h)
  color: RGB;
  alpha: number;
}

interface PaletteStop {
  selector: string;
  anchorBias?: number; // 0 = top of element, 0.5 = center, 1 = bottom
  top: RGB;
  mid: RGB;
  bot: RGB;
  angle: number; // degrees
  orbs: readonly [OrbSpec, OrbSpec, OrbSpec];
}

interface MeasuredStop extends PaletteStop {
  y: number;
}

/**
 * 22-stop continuous atmospheric palette spanning all 3 chapters and transitions:
 * - Prologue + Ch I (1967): Vintage Vietnamese school yellow, sunlit ochre, roof-tile terracotta red (AAA dark ink)
 * - Bridge I→II: Organic sunlit ivory → pearl sky transition
 * - Ch II (1967–2027): Vivid red accents, crisp luminous white, pastel & ocean blue (AAA navy ink)
 * - Bridge II→III: Royal twilight azure → deep cosmic indigo transition
 * - Ch III (2027→): Futuristic deep-space slate, neon cyan & electric violet aurora (AAA light ink)
 */
const STOPS: PaletteStop[] = [
  // Prologue — Archival sunlit heritage cover
  {
    selector: '#prologue',
    anchorBias: 0.25,
    top: [252, 242, 206],
    mid: [242, 221, 152],
    bot: [231, 198, 118],
    angle: 164,
    orbs: [
      { x: 0.20, y: 0.18, r: 0.58, color: [255, 250, 228], alpha: 0.62 },
      { x: 0.84, y: 0.80, r: 0.54, color: [188, 56, 36], alpha: 0.14 },
      { x: 0.72, y: 0.22, r: 0.44, color: [242, 196, 86], alpha: 0.26 },
    ],
  },
  // S01 — Dấu mốc khởi nguồn (1967 warm desk ochre + brick roof glow)
  {
    selector: '#s01',
    anchorBias: 0.35,
    top: [248, 233, 180],
    mid: [240, 217, 144],
    bot: [228, 194, 112],
    angle: 170,
    orbs: [
      { x: 0.50, y: 0.44, r: 0.55, color: [255, 247, 218], alpha: 0.56 },
      { x: 0.86, y: 0.76, r: 0.52, color: [179, 48, 31], alpha: 0.16 },
      { x: 0.14, y: 0.24, r: 0.46, color: [224, 152, 68], alpha: 0.18 },
    ],
  },
  // S02 — Những người đặt nền móng (warm amber-gold 35mm darkroom light)
  {
    selector: '#s02',
    anchorBias: 0.35,
    top: [245, 225, 162],
    mid: [236, 204, 128],
    bot: [224, 180, 104],
    angle: 178,
    orbs: [
      { x: 0.50, y: 0.38, r: 0.52, color: [255, 245, 210], alpha: 0.52 },
      { x: 0.18, y: 0.82, r: 0.56, color: [176, 46, 30], alpha: 0.17 },
      { x: 0.84, y: 0.24, r: 0.48, color: [242, 190, 82], alpha: 0.24 },
    ],
  },
  // S03 — Postcard 1967 (sun-baked terracotta cream & vintage parchment)
  {
    selector: '#s03',
    anchorBias: 0.35,
    top: [249, 232, 182],
    mid: [242, 214, 146],
    bot: [232, 190, 124],
    angle: 186,
    orbs: [
      { x: 0.26, y: 0.26, r: 0.56, color: [255, 248, 226], alpha: 0.56 },
      { x: 0.78, y: 0.68, r: 0.56, color: [194, 62, 42], alpha: 0.17 },
      { x: 0.16, y: 0.78, r: 0.46, color: [236, 178, 86], alpha: 0.22 },
    ],
  },
  // Breathing Interlude I — Luminous serene buttermilk ivory
  {
    selector: '.interlude-ch1',
    anchorBias: 0.5,
    top: [253, 246, 218],
    mid: [247, 233, 180],
    bot: [240, 218, 152],
    angle: 176,
    orbs: [
      { x: 0.50, y: 0.48, r: 0.62, color: [255, 252, 238], alpha: 0.62 },
      { x: 0.82, y: 0.22, r: 0.44, color: [188, 54, 36], alpha: 0.10 },
      { x: 0.18, y: 0.82, r: 0.48, color: [240, 198, 96], alpha: 0.18 },
    ],
  },
  // S04 — Địa điểm trường & Bản đồ 1967 (cartographic honey-sand & ochre)
  {
    selector: '#s04',
    anchorBias: 0.35,
    top: [247, 230, 174],
    mid: [238, 211, 138],
    bot: [228, 192, 118],
    angle: 168,
    orbs: [
      { x: 0.32, y: 0.22, r: 0.52, color: [255, 248, 220], alpha: 0.50 },
      { x: 0.76, y: 0.78, r: 0.56, color: [179, 48, 31], alpha: 0.15 },
      { x: 0.20, y: 0.72, r: 0.48, color: [224, 166, 74], alpha: 0.20 },
    ],
  },
  // S05 — Tủ phiếu truyền thống (golden schoolyard dusk softening into ivory)
  {
    selector: '#s05',
    anchorBias: 0.35,
    top: [249, 234, 188],
    mid: [244, 222, 164],
    bot: [244, 228, 190],
    angle: 182,
    orbs: [
      { x: 0.54, y: 0.30, r: 0.56, color: [255, 250, 232], alpha: 0.56 },
      { x: 0.22, y: 0.78, r: 0.52, color: [198, 52, 38], alpha: 0.14 },
      { x: 0.86, y: 0.74, r: 0.50, color: [214, 234, 248], alpha: 0.20 },
    ],
  },
  // Bridge I→II — Warm ivory dawn melting into bright sky mist
  {
    selector: '#bridge-12',
    anchorBias: 0.5,
    top: [252, 247, 232],
    mid: [246, 250, 255],
    bot: [228, 243, 254],
    angle: 174,
    orbs: [
      { x: 0.18, y: 0.24, r: 0.54, color: [248, 222, 146], alpha: 0.30 },
      { x: 0.82, y: 0.78, r: 0.58, color: [122, 198, 246], alpha: 0.32 },
      { x: 0.52, y: 0.48, r: 0.46, color: [224, 38, 45], alpha: 0.08 },
    ],
  },
  // S06 — Sáu mươi năm phát triển (crisp porcelain white → pastel ocean blue)
  {
    selector: '#s06',
    anchorBias: 0.28,
    top: [252, 254, 255],
    mid: [236, 247, 255],
    bot: [213, 237, 253],
    angle: 168,
    orbs: [
      { x: 0.84, y: 0.16, r: 0.58, color: [108, 194, 248], alpha: 0.28 },
      { x: 0.12, y: 0.84, r: 0.50, color: [224, 38, 45], alpha: 0.09 },
      { x: 0.46, y: 0.42, r: 0.56, color: [255, 255, 255], alpha: 0.72 },
    ],
  },
  // S07 — Ba trụ cột (luminous white-blush & vivid pastel cerulean weave)
  {
    selector: '#s07',
    anchorBias: 0.42,
    top: [255, 249, 250],
    mid: [239, 247, 255],
    bot: [210, 235, 252],
    angle: 158,
    orbs: [
      { x: 0.16, y: 0.22, r: 0.54, color: [224, 38, 45], alpha: 0.12 },
      { x: 0.84, y: 0.76, r: 0.60, color: [36, 154, 232], alpha: 0.24 },
      { x: 0.54, y: 0.36, r: 0.52, color: [255, 255, 255], alpha: 0.66 },
    ],
  },
  // S08 — Tám tổ chuyên môn (crisp architectural azure-white)
  {
    selector: '#s08',
    anchorBias: 0.35,
    top: [244, 250, 255],
    mid: [226, 243, 254],
    bot: [200, 230, 251],
    angle: 176,
    orbs: [
      { x: 0.78, y: 0.24, r: 0.58, color: [56, 174, 244], alpha: 0.26 },
      { x: 0.20, y: 0.78, r: 0.50, color: [224, 38, 45], alpha: 0.09 },
      { x: 0.42, y: 0.18, r: 0.54, color: [255, 255, 255], alpha: 0.68 },
    ],
  },
  // Breathing Interlude II — Pure airy cloud-white into gentle aqua
  {
    selector: '.interlude-ch2',
    anchorBias: 0.5,
    top: [255, 255, 255],
    mid: [243, 250, 255],
    bot: [224, 242, 254],
    angle: 180,
    orbs: [
      { x: 0.50, y: 0.48, r: 0.64, color: [255, 255, 255], alpha: 0.76 },
      { x: 0.86, y: 0.82, r: 0.48, color: [96, 188, 246], alpha: 0.24 },
      { x: 0.14, y: 0.18, r: 0.44, color: [224, 38, 45], alpha: 0.08 },
    ],
  },
  // S09 — Bức tường Thanh xuân (fresh coastal cerulean & sunlit sky glow)
  {
    selector: '#s09',
    anchorBias: 0.35,
    top: [237, 248, 255],
    mid: [215, 238, 253],
    bot: [192, 226, 250],
    angle: 192,
    orbs: [
      { x: 0.50, y: 0.46, r: 0.56, color: [255, 255, 255], alpha: 0.58 },
      { x: 0.18, y: 0.28, r: 0.54, color: [14, 146, 228], alpha: 0.22 },
      { x: 0.84, y: 0.78, r: 0.48, color: [224, 38, 45], alpha: 0.10 },
    ],
  },
  // S10 — Trở về mái trường xưa (luminous white-sky cooling subtly toward twilight)
  {
    selector: '#s10',
    anchorBias: 0.4,
    top: [244, 250, 255],
    mid: [224, 240, 254],
    bot: [204, 228, 250],
    angle: 184,
    orbs: [
      { x: 0.26, y: 0.20, r: 0.56, color: [255, 255, 255], alpha: 0.66 },
      { x: 0.76, y: 0.84, r: 0.58, color: [76, 142, 232], alpha: 0.22 },
      { x: 0.86, y: 0.22, r: 0.44, color: [224, 38, 45], alpha: 0.08 },
    ],
  },
  // Bridge II→III (top) — Electric twilight sky (prevents flat gray dip)
  {
    selector: '#bridge-23',
    anchorBias: 0.05,
    top: [164, 206, 244],
    mid: [82, 128, 198],
    bot: [34, 58, 118],
    angle: 176,
    orbs: [
      { x: 0.50, y: 0.16, r: 0.58, color: [212, 236, 255], alpha: 0.42 },
      { x: 0.78, y: 0.76, r: 0.58, color: [34, 211, 238], alpha: 0.28 },
      { x: 0.22, y: 0.72, r: 0.56, color: [129, 140, 248], alpha: 0.26 },
    ],
  },
  // Bridge II→III (bottom) — Deep cosmos entry
  {
    selector: '#bridge-23',
    anchorBias: 0.88,
    top: [12, 22, 54],
    mid: [9, 17, 42],
    bot: [7, 11, 26],
    angle: 172,
    orbs: [
      { x: 0.76, y: 0.22, r: 0.56, color: [34, 211, 238], alpha: 0.24 },
      { x: 0.22, y: 0.80, r: 0.58, color: [129, 140, 248], alpha: 0.24 },
      { x: 0.52, y: 0.48, r: 0.46, color: [56, 189, 248], alpha: 0.14 },
    ],
  },
  // S11 — Diện mạo hôm nay (deep sapphire obsidian + optical neon cyan glow)
  {
    selector: '#s11',
    anchorBias: 0.35,
    top: [7, 12, 29],
    mid: [11, 24, 54],
    bot: [8, 17, 42],
    angle: 166,
    orbs: [
      { x: 0.74, y: 0.24, r: 0.58, color: [34, 211, 238], alpha: 0.26 },
      { x: 0.22, y: 0.78, r: 0.56, color: [99, 102, 241], alpha: 0.22 },
      { x: 0.50, y: 0.50, r: 0.44, color: [14, 165, 233], alpha: 0.16 },
    ],
  },
  // S12 — Đổi mới để phát triển (cosmic midnight indigo + electric violet orbital nebula)
  {
    selector: '#s12',
    anchorBias: 0.35,
    top: [10, 14, 38],
    mid: [18, 24, 62],
    bot: [11, 16, 46],
    angle: 194,
    orbs: [
      { x: 0.26, y: 0.28, r: 0.60, color: [167, 139, 250], alpha: 0.26 },
      { x: 0.80, y: 0.74, r: 0.56, color: [34, 211, 238], alpha: 0.22 },
      { x: 0.52, y: 0.46, r: 0.48, color: [129, 140, 248], alpha: 0.18 },
    ],
  },
  // Breathing Interlude III — Calm deep starfield navy
  {
    selector: '.interlude-ch3',
    anchorBias: 0.5,
    top: [6, 10, 24],
    mid: [10, 19, 44],
    bot: [7, 14, 34],
    angle: 180,
    orbs: [
      { x: 0.50, y: 0.50, r: 0.58, color: [34, 211, 238], alpha: 0.16 },
      { x: 0.18, y: 0.24, r: 0.48, color: [129, 140, 248], alpha: 0.14 },
      { x: 0.82, y: 0.78, r: 0.46, color: [56, 189, 248], alpha: 0.14 },
    ],
  },
  // S13 — Bồi dưỡng học sinh giỏi (prismatic teal-sapphire ascent)
  {
    selector: '#s13',
    anchorBias: 0.35,
    top: [7, 16, 36],
    mid: [10, 29, 58],
    bot: [13, 24, 58],
    angle: 160,
    orbs: [
      { x: 0.78, y: 0.20, r: 0.58, color: [20, 216, 224], alpha: 0.26 },
      { x: 0.20, y: 0.82, r: 0.56, color: [129, 140, 248], alpha: 0.24 },
      { x: 0.52, y: 0.44, r: 0.48, color: [56, 189, 248], alpha: 0.16 },
    ],
  },
  // S14 — Phóng sự Khát vọng (deep cinema obsidian + violet/cyan theater backlight)
  {
    selector: '#s14',
    anchorBias: 0.35,
    top: [6, 9, 23],
    mid: [14, 17, 45],
    bot: [9, 13, 35],
    angle: 174,
    orbs: [
      { x: 0.50, y: 0.48, r: 0.54, color: [34, 211, 238], alpha: 0.22 },
      { x: 0.16, y: 0.32, r: 0.54, color: [192, 92, 246], alpha: 0.20 },
      { x: 0.84, y: 0.70, r: 0.54, color: [99, 102, 241], alpha: 0.22 },
    ],
  },
  // S15 — Postcard Khát vọng & Phần kết (radiant horizon aurora 1967 → 2027 → Tương lai)
  {
    selector: '#s15',
    anchorBias: 0.55,
    top: [7, 12, 30],
    mid: [14, 27, 64],
    bot: [20, 38, 86],
    angle: 180,
    orbs: [
      { x: 0.50, y: 0.56, r: 0.64, color: [34, 211, 238], alpha: 0.28 },
      { x: 0.20, y: 0.78, r: 0.56, color: [129, 140, 248], alpha: 0.26 },
      { x: 0.82, y: 0.74, r: 0.54, color: [167, 139, 250], alpha: 0.24 },
    ],
  },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const mixRgb = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(lerp(a[0], b[0], t)),
  Math.round(lerp(a[1], b[1], t)),
  Math.round(lerp(a[2], b[2], t)),
];

const rgbStr = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;
const rgbaStr = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

/**
 * Renders a silky, GPU-upscaled continuous multi-stop atmospheric gradient across the entire page.
 * Interpolates smoothly between every section's bespoke color stops on scroll while strictly
 * preserving the 3 chapter identities and high text contrast.
 */
export function mountBackdropFlow(e: Engine) {
  const canvas = document.getElementById('bg-flow') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  // Low-res offscreen buffer upscaled cleanly by the GPU compositor (0 banding, <0.15ms per draw)
  const W = 180;
  const H = 110;
  canvas.width = W;
  canvas.height = H;

  let measured: MeasuredStop[] = [];
  let lastKey = '';
  let phase = 0;

  const measureStops = () => {
    const sy = scrollY;
    const list: MeasuredStop[] = [];
    for (const s of STOPS) {
      const el = document.querySelector(s.selector);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const bias = s.anchorBias ?? 0.35;
      const y = r.top + sy + r.height * bias;
      list.push({ ...s, y });
    }
    // Enforce monotonically increasing stop Y so interpolation never jumps backward
    for (let i = 1; i < list.length; i++) {
      if (list[i].y <= list[i - 1].y) list[i].y = list[i - 1].y + 80;
    }
    measured = list;
    lastKey = '';
  };

  const renderAt = (midY: number, drift: number) => {
    if (!measured.length) return;

    let a = measured[0];
    let b = measured[0];
    let t = 0;

    if (midY <= measured[0].y) {
      a = b = measured[0];
      t = 0;
    } else if (midY >= measured[measured.length - 1].y) {
      a = b = measured[measured.length - 1];
      t = 0;
    } else {
      for (let i = 0; i < measured.length - 1; i++) {
        if (midY >= measured[i].y && midY <= measured[i + 1].y) {
          a = measured[i];
          b = measured[i + 1];
          t = ease(clamp((midY - a.y) / Math.max(1, b.y - a.y)));
          break;
        }
      }
    }

    const top = mixRgb(a.top, b.top, t);
    const mid = mixRgb(a.mid, b.mid, t);
    const bot = mixRgb(a.bot, b.bot, t);
    const ang = lerp(a.angle, b.angle, t);

    // Subtle organic angle & orb sway only when motion is enabled
    const sway = e.motion ? Math.sin(drift) : 0;
    const sway2 = e.motion ? Math.cos(drift * 0.72) : 0;

    // Draw angled 3-stop base gradient
    const rad = ((ang + sway * 4) * Math.PI) / 180;
    const dx = Math.sin(rad) * W * 0.55;
    const dy = -Math.cos(rad) * H * 0.55;
    const grad = ctx.createLinearGradient(W * 0.5 - dx, H * 0.5 - dy, W * 0.5 + dx, H * 0.5 + dy);
    grad.addColorStop(0, rgbStr(top));
    grad.addColorStop(0.52, rgbStr(mid));
    grad.addColorStop(1, rgbStr(bot));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Layer 3 organic radial atmospheric light washes
    const maxDim = Math.max(W, H);
    for (let i = 0; i < 3; i++) {
      const oa = a.orbs[i];
      const ob = b.orbs[i];
      const ox = (lerp(oa.x, ob.x, t) + (i === 0 ? sway * 0.03 : i === 1 ? -sway2 * 0.03 : sway * 0.02)) * W;
      const oy = (lerp(oa.y, ob.y, t) + (i === 0 ? sway2 * 0.025 : i === 1 ? sway * 0.025 : -sway2 * 0.02)) * H;
      const or = lerp(oa.r, ob.r, t) * maxDim;
      const oc = mixRgb(oa.color, ob.color, t);
      const oAlpha = lerp(oa.alpha, ob.alpha, t);
      if (oAlpha <= 0.005) continue;

      const rg = ctx.createRadialGradient(ox, oy, 0, ox, oy, or);
      rg.addColorStop(0, rgbaStr(oc, oAlpha));
      rg.addColorStop(0.55, rgbaStr(oc, oAlpha * 0.42));
      rg.addColorStop(1, rgbaStr(oc, 0));
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }

    // Expose live sampled center gradient RGB for diagnostics (no style recalc)
    canvas.dataset.stop = t < 0.5 ? a.selector : b.selector;
    canvas.dataset.midRgb = `${mid[0]},${mid[1]},${mid[2]}`;
  };

  e.onMeasure(() => {
    measureStops();
    renderAt(e.y + e.vh * 0.5, phase);
  });

  e.subscribe((eng) => {
    if (eng.motion) phase += 0.004;
    const midY = eng.y + eng.vh * 0.5;
    const key = eng.motion
      ? `${Math.round(midY / 3)}|${Math.round(phase * 12)}`
      : `${Math.round(midY / 4)}`;
    if (key === lastKey) return;
    lastKey = key;
    renderAt(midY, phase);
  });
}
