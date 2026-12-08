import type { Engine } from '../engine';
import { clamp, ease } from './scroll';

type RGB = readonly [number, number, number];

interface OrbSpec {
  x: number;
  y: number;
  r: number;
  color: RGB;
  alpha: number;
}

interface PaletteStop {
  selector: string;
  anchorBias?: number;
  top: RGB;
  mid: RGB;
  bot: RGB;
  angle: number;
  orbs: readonly [OrbSpec, OrbSpec, OrbSpec];
}

interface MeasuredStop extends PaletteStop {
  y: number;
}

/**
 * 22-stop continuous atmospheric gradient palette:
 * - Prologue + Ch I (1967 – Khởi Nguồn): Warm archival sepia, antique parchment & muted metallic gold
 * - Bridge I→II: Organic warm antique parchment dissolving through twilight dusk into heritage navy
 * - Ch II (Thanh Xuân & Dấu Ấn): Deep heritage navy / twilight indigo with subtle warm amber accents
 * - Bridge II→III: Twilight indigo brightening through dawn-rose horizon into modern morning light
 * - Ch III (Hướng Tới 2027): Luminous modern dawn palette with sunlit champagne, rose-pearl & sky-glass highlights
 */
const STOPS: PaletteStop[] = [
  // Prologue — Antique archival parchment & muted metallic gold sheen
  {
    selector: '#prologue',
    anchorBias: 0.25,
    top: [250, 241, 221],
    mid: [238, 220, 184],
    bot: [223, 198, 150],
    angle: 164,
    orbs: [
      { x: 0.22, y: 0.18, r: 0.60, color: [255, 251, 238], alpha: 0.65 },
      { x: 0.84, y: 0.80, r: 0.56, color: [188, 134, 52], alpha: 0.22 },
      { x: 0.74, y: 0.24, r: 0.46, color: [168, 86, 52], alpha: 0.10 },
    ],
  },
  // S01 — Dấu mốc khởi nguồn (warm antique parchment & sepia shadow)
  {
    selector: '#s01',
    anchorBias: 0.35,
    top: [247, 236, 210],
    mid: [235, 214, 174],
    bot: [219, 191, 142],
    angle: 170,
    orbs: [
      { x: 0.50, y: 0.42, r: 0.56, color: [255, 249, 232], alpha: 0.58 },
      { x: 0.86, y: 0.78, r: 0.54, color: [180, 126, 48], alpha: 0.22 },
      { x: 0.14, y: 0.24, r: 0.46, color: [158, 92, 54], alpha: 0.11 },
    ],
  },
  // S02 — Những người đặt nền móng (golden-sepia 35mm darkroom glow)
  {
    selector: '#s02',
    anchorBias: 0.35,
    top: [243, 229, 196],
    mid: [228, 204, 158],
    bot: [212, 182, 132],
    angle: 178,
    orbs: [
      { x: 0.50, y: 0.38, r: 0.54, color: [255, 248, 226], alpha: 0.52 },
      { x: 0.18, y: 0.82, r: 0.56, color: [172, 114, 44], alpha: 0.24 },
      { x: 0.84, y: 0.22, r: 0.48, color: [214, 168, 86], alpha: 0.24 },
    ],
  },
  // S03 — Postcard 1967 (warm archival cream & aged bronze tint)
  {
    selector: '#s03',
    anchorBias: 0.35,
    top: [247, 235, 208],
    mid: [236, 214, 176],
    bot: [221, 192, 148],
    angle: 186,
    orbs: [
      { x: 0.24, y: 0.24, r: 0.58, color: [255, 250, 236], alpha: 0.58 },
      { x: 0.78, y: 0.72, r: 0.56, color: [176, 98, 56], alpha: 0.18 },
      { x: 0.16, y: 0.78, r: 0.48, color: [204, 154, 72], alpha: 0.22 },
    ],
  },
  // Breathing Interlude I — Serene sunlit vellum ivory
  {
    selector: '.interlude-ch1',
    anchorBias: 0.5,
    top: [252, 246, 230],
    mid: [245, 234, 206],
    bot: [234, 216, 178],
    angle: 176,
    orbs: [
      { x: 0.50, y: 0.48, r: 0.64, color: [255, 253, 244], alpha: 0.65 },
      { x: 0.82, y: 0.22, r: 0.46, color: [194, 142, 62], alpha: 0.16 },
      { x: 0.18, y: 0.82, r: 0.48, color: [176, 102, 58], alpha: 0.12 },
    ],
  },
  // S04 — Bản đồ hành trình (cartographic sepia parchment)
  {
    selector: '#s04',
    anchorBias: 0.35,
    top: [245, 232, 200],
    mid: [232, 210, 166],
    bot: [218, 190, 142],
    angle: 168,
    orbs: [
      { x: 0.32, y: 0.20, r: 0.54, color: [255, 249, 232], alpha: 0.52 },
      { x: 0.76, y: 0.78, r: 0.56, color: [178, 122, 48], alpha: 0.22 },
      { x: 0.18, y: 0.74, r: 0.48, color: [168, 86, 52], alpha: 0.14 },
    ],
  },
  // S05 — Tủ phiếu truyền thống (golden dusk warming into evening)
  {
    selector: '#s05',
    anchorBias: 0.35,
    top: [244, 230, 198],
    mid: [232, 210, 170],
    bot: [214, 188, 152],
    angle: 182,
    orbs: [
      { x: 0.52, y: 0.28, r: 0.56, color: [255, 248, 228], alpha: 0.50 },
      { x: 0.24, y: 0.78, r: 0.52, color: [182, 118, 52], alpha: 0.22 },
      { x: 0.84, y: 0.80, r: 0.52, color: [68, 84, 128], alpha: 0.16 },
    ],
  },
  // Bridge I→II (top) — Golden sunset twilight transition into heritage navy
  {
    selector: '#bridge-12',
    anchorBias: 0.08,
    top: [194, 166, 134],
    mid: [96, 98, 134],
    bot: [34, 52, 92],
    angle: 174,
    orbs: [
      { x: 0.22, y: 0.18, r: 0.56, color: [242, 194, 110], alpha: 0.34 },
      { x: 0.80, y: 0.82, r: 0.60, color: [24, 48, 98], alpha: 0.48 },
      { x: 0.50, y: 0.50, r: 0.48, color: [245, 183, 73], alpha: 0.16 },
    ],
  },
  // Bridge I→II (bottom) — Arrival in Deep Heritage Navy
  {
    selector: '#bridge-12',
    anchorBias: 0.88,
    top: [16, 32, 68],
    mid: [12, 26, 56],
    bot: [10, 22, 48],
    angle: 170,
    orbs: [
      { x: 0.78, y: 0.24, r: 0.56, color: [245, 183, 73], alpha: 0.16 },
      { x: 0.22, y: 0.78, r: 0.58, color: [48, 92, 168], alpha: 0.24 },
      { x: 0.52, y: 0.50, r: 0.46, color: [92, 118, 196], alpha: 0.14 },
    ],
  },
  // S06 — Sáu mươi năm phát triển (deep heritage navy + subtle warm amber aura)
  {
    selector: '#s06',
    anchorBias: 0.28,
    top: [12, 25, 54],
    mid: [18, 37, 76],
    bot: [14, 29, 64],
    angle: 166,
    orbs: [
      { x: 0.82, y: 0.18, r: 0.58, color: [245, 183, 73], alpha: 0.16 },
      { x: 0.16, y: 0.82, r: 0.58, color: [52, 98, 178], alpha: 0.26 },
      { x: 0.48, y: 0.44, r: 0.50, color: [34, 68, 134], alpha: 0.22 },
    ],
  },
  // S07 — Ba trụ cột Asymmetric Bento Gallery (twilight navy-indigo + golden warmth)
  {
    selector: '#s07',
    anchorBias: 0.42,
    top: [16, 28, 62],
    mid: [24, 42, 86],
    bot: [16, 30, 68],
    angle: 158,
    orbs: [
      { x: 0.18, y: 0.24, r: 0.56, color: [245, 176, 68], alpha: 0.18 },
      { x: 0.84, y: 0.76, r: 0.60, color: [76, 108, 196], alpha: 0.24 },
      { x: 0.54, y: 0.42, r: 0.50, color: [38, 72, 144], alpha: 0.20 },
    ],
  },
  // S08 — Tám tổ chuyên môn (royal twilight slate-indigo)
  {
    selector: '#s08',
    anchorBias: 0.35,
    top: [14, 24, 54],
    mid: [22, 36, 78],
    bot: [18, 29, 68],
    angle: 176,
    orbs: [
      { x: 0.78, y: 0.24, r: 0.58, color: [240, 174, 72], alpha: 0.16 },
      { x: 0.20, y: 0.78, r: 0.56, color: [96, 114, 206], alpha: 0.22 },
      { x: 0.46, y: 0.20, r: 0.50, color: [48, 86, 162], alpha: 0.20 },
    ],
  },
  // Breathing Interlude II — Calm deep heritage indigo night sky
  {
    selector: '.interlude-ch2',
    anchorBias: 0.5,
    top: [11, 21, 46],
    mid: [17, 32, 68],
    bot: [13, 25, 56],
    angle: 180,
    orbs: [
      { x: 0.50, y: 0.48, r: 0.62, color: [245, 188, 88], alpha: 0.14 },
      { x: 0.86, y: 0.80, r: 0.50, color: [72, 106, 186], alpha: 0.20 },
      { x: 0.14, y: 0.20, r: 0.46, color: [52, 84, 162], alpha: 0.18 },
    ],
  },
  // S09 — Bức tường Thanh xuân (warm lantern amber glow inside twilight indigo)
  {
    selector: '#s09',
    anchorBias: 0.35,
    top: [16, 28, 60],
    mid: [26, 40, 84],
    bot: [22, 34, 76],
    angle: 192,
    orbs: [
      { x: 0.50, y: 0.46, r: 0.56, color: [245, 183, 73], alpha: 0.20 },
      { x: 0.18, y: 0.28, r: 0.56, color: [98, 112, 204], alpha: 0.24 },
      { x: 0.84, y: 0.78, r: 0.50, color: [224, 138, 72], alpha: 0.14 },
    ],
  },
  // S10 — Trở về mái trường xưa (pre-dawn royal indigo warming on the horizon)
  {
    selector: '#s10',
    anchorBias: 0.4,
    top: [18, 30, 66],
    mid: [28, 42, 88],
    bot: [42, 54, 104],
    angle: 184,
    orbs: [
      { x: 0.26, y: 0.20, r: 0.56, color: [106, 126, 212], alpha: 0.24 },
      { x: 0.76, y: 0.84, r: 0.58, color: [242, 178, 118], alpha: 0.22 },
      { x: 0.86, y: 0.22, r: 0.46, color: [245, 183, 73], alpha: 0.14 },
    ],
  },
  // Bridge II→III (top) — First break of dawn (indigo melting into apricot-rose sky)
  {
    selector: '#bridge-23',
    anchorBias: 0.06,
    top: [66, 78, 132],
    mid: [142, 134, 176],
    bot: [226, 192, 174],
    angle: 176,
    orbs: [
      { x: 0.50, y: 0.82, r: 0.60, color: [255, 224, 186], alpha: 0.46 },
      { x: 0.22, y: 0.24, r: 0.56, color: [72, 92, 166], alpha: 0.34 },
      { x: 0.80, y: 0.54, r: 0.52, color: [244, 172, 148], alpha: 0.28 },
    ],
  },
  // Bridge II→III (bottom) — Luminous sunrise horizon opening Chapter III
  {
    selector: '#bridge-23',
    anchorBias: 0.88,
    top: [252, 242, 236],
    mid: [248, 245, 252],
    bot: [232, 242, 254],
    angle: 172,
    orbs: [
      { x: 0.76, y: 0.22, r: 0.58, color: [255, 216, 178], alpha: 0.44 },
      { x: 0.20, y: 0.80, r: 0.58, color: [164, 196, 252], alpha: 0.34 },
      { x: 0.52, y: 0.48, r: 0.52, color: [255, 255, 255], alpha: 0.68 },
    ],
  },
  // S11 — Diện mạo hôm nay (luminous modern dawn: pearl-champagne & morning azure)
  {
    selector: '#s11',
    anchorBias: 0.35,
    top: [255, 248, 242],
    mid: [244, 247, 255],
    bot: [228, 240, 254],
    angle: 166,
    orbs: [
      { x: 0.76, y: 0.22, r: 0.58, color: [252, 206, 168], alpha: 0.38 },
      { x: 0.20, y: 0.78, r: 0.58, color: [148, 192, 254], alpha: 0.34 },
      { x: 0.50, y: 0.46, r: 0.54, color: [255, 255, 255], alpha: 0.72 },
    ],
  },
  // S12 — Đổi mới để phát triển (airy dawn lavender-rose & crystalline sky)
  {
    selector: '#s12',
    anchorBias: 0.35,
    top: [248, 245, 255],
    mid: [240, 246, 255],
    bot: [252, 238, 234],
    angle: 194,
    orbs: [
      { x: 0.26, y: 0.26, r: 0.60, color: [192, 180, 252], alpha: 0.34 },
      { x: 0.80, y: 0.74, r: 0.58, color: [252, 196, 162], alpha: 0.36 },
      { x: 0.52, y: 0.46, r: 0.54, color: [255, 255, 255], alpha: 0.70 },
    ],
  },
  // Breathing Interlude III — Pure luminous morning mist
  {
    selector: '.interlude-ch3',
    anchorBias: 0.5,
    top: [255, 252, 248],
    mid: [246, 249, 255],
    bot: [236, 244, 255],
    angle: 180,
    orbs: [
      { x: 0.50, y: 0.48, r: 0.64, color: [255, 255, 255], alpha: 0.76 },
      { x: 0.18, y: 0.24, r: 0.50, color: [252, 212, 178], alpha: 0.32 },
      { x: 0.82, y: 0.78, r: 0.52, color: [164, 194, 252], alpha: 0.30 },
    ],
  },
  // S13 — Bồi dưỡng học sinh giỏi (crisp sunlit sky-quartz & golden-apricot glow)
  {
    selector: '#s13',
    anchorBias: 0.35,
    top: [242, 248, 255],
    mid: [248, 246, 254],
    bot: [254, 240, 226],
    angle: 160,
    orbs: [
      { x: 0.78, y: 0.20, r: 0.58, color: [134, 196, 252], alpha: 0.34 },
      { x: 0.22, y: 0.82, r: 0.58, color: [252, 200, 152], alpha: 0.38 },
      { x: 0.52, y: 0.44, r: 0.54, color: [255, 255, 255], alpha: 0.68 },
    ],
  },
  // S14 — Phóng sự Khát vọng (warm rose-champagne & soft slate-blue dawn)
  {
    selector: '#s14',
    anchorBias: 0.35,
    top: [254, 244, 238],
    mid: [245, 245, 255],
    bot: [230, 239, 254],
    angle: 174,
    orbs: [
      { x: 0.50, y: 0.48, r: 0.56, color: [255, 255, 255], alpha: 0.68 },
      { x: 0.16, y: 0.32, r: 0.56, color: [248, 192, 176], alpha: 0.34 },
      { x: 0.84, y: 0.70, r: 0.56, color: [164, 184, 252], alpha: 0.34 },
    ],
  },
  // S15 — Postcard Khát vọng & Phần kết (radiant 2027 golden-sky sunrise)
  {
    selector: '#s15',
    anchorBias: 0.55,
    top: [238, 245, 255],
    mid: [252, 244, 238],
    bot: [254, 232, 206],
    angle: 180,
    orbs: [
      { x: 0.50, y: 0.60, r: 0.64, color: [255, 214, 156], alpha: 0.44 },
      { x: 0.20, y: 0.22, r: 0.56, color: [168, 196, 254], alpha: 0.34 },
      { x: 0.82, y: 0.74, r: 0.54, color: [244, 178, 168], alpha: 0.32 },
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

    // Subtle organic sway on desktop hover devices only (locked 60fps on touch)
    const sway = e.motion && e.finePointer ? Math.sin(drift) : 0;
    const sway2 = e.motion && e.finePointer ? Math.cos(drift * 0.72) : 0;

    const rad = ((ang + sway * 4) * Math.PI) / 180;
    const dx = Math.sin(rad) * W * 0.55;
    const dy = -Math.cos(rad) * H * 0.55;
    const grad = ctx.createLinearGradient(W * 0.5 - dx, H * 0.5 - dy, W * 0.5 + dx, H * 0.5 + dy);
    grad.addColorStop(0, rgbStr(top));
    grad.addColorStop(0.52, rgbStr(mid));
    grad.addColorStop(1, rgbStr(bot));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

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

    canvas.dataset.stop = t < 0.5 ? a.selector : b.selector;
    canvas.dataset.midRgb = `${mid[0]},${mid[1]},${mid[2]}`;
  };

  e.onMeasure(() => {
    measureStops();
    renderAt(e.y + e.vh * 0.5, phase);
  });

  e.subscribe((eng) => {
    if (eng.motion && eng.finePointer) phase += 0.004;
    const midY = eng.y + eng.vh * 0.5;
    const key = eng.motion && eng.finePointer
      ? `${Math.round(midY / 3)}|${Math.round(phase * 12)}`
      : `${Math.round(midY / 4)}`;
    if (key === lastKey) return;
    lastKey = key;
    renderAt(midY, phase);
  });
}
