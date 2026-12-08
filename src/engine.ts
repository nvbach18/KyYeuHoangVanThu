import { appLog } from './logger';
import {
  clamp,
  createMediaScope,
  createSmoothScroll,
  DESK,
  ease,
  gsap,
  Lenis,
  scheduleScrollRefresh,
  ScrollTrigger,
} from './motion/scroll';

export { clamp, ease, DESK };

const CHAPTER_LABELS = ['Bìa kỷ yếu', 'Chương I · Khởi nguồn', 'Chương II · Tiếp nối', 'Chương III · Vươn xa'];

interface Box { el: HTMLElement; nodes: HTMLElement[]; top: number; bottom: number; on: boolean }
interface Span { top: number; bottom: number }

/** Per-chapter scroll physics ("Trọng lực ký ức"): weighted archive → crisp editorial → zero-gravity glide. */
const PHYSICS = [
  { lerp: 0.06, wheel: 0.72 },
  { lerp: 0.06, wheel: 0.72 },
  { lerp: 0.13, wheel: 1.0 },
  { lerp: 0.045, wheel: 1.22 },
];

/**
 * Single unified game loop: Lenis + GSAP ticker + ScrollTrigger + frustum culling + theme blend + thread.
 * All DOM reads happen in measure() (init / ResizeObserver / ScrollTrigger refresh); tick() only does math and GPU writes.
 */
export class Engine {
  readonly motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly finePointer = matchMedia('(hover: hover)').matches;
  lenis: Lenis | null = null;
  y = 0;
  vel = 0;
  vh = innerHeight;
  vw = innerWidth;
  docH = 1;
  chapter = 0;
  chTop = [0, 0, 0, 0];
  autoScroll = false;
  autoSpeed = 1;
  private boxes: Box[] = [];
  private b12: Span = { top: 0, bottom: 1 };
  private b23: Span = { top: 0, bottom: 1 };
  private snaps: number[] = [];
  private subs = new Set<(e: Engine) => void>();
  private measureSubs = new Set<() => void>();
  private autoSubs = new Set<(on: boolean, speed: number) => void>();
  private idle = 0;
  private lastTime = 0;
  private phys = { ...PHYSICS[0] };
  private layers: HTMLElement[] = [];
  private lastBlend = '';

  /** Register a section for frustum culling; `nodes` get will-change only while in [viewport ± 1.5vh]. */
  cull(el: HTMLElement, nodes: HTMLElement[] = []) {
    el.dataset.frustum = 'sleeping';
    this.boxes.push({ el, nodes, top: 0, bottom: 0, on: false });
  }
  isOn(el: HTMLElement) {
    return el.dataset.frustum === 'active';
  }
  subscribe(fn: (e: Engine) => void) {
    this.subs.add(fn);
  }
  onMeasure(fn: () => void) {
    this.measureSubs.add(fn);
  }
  onAutoScroll(fn: (on: boolean, speed: number) => void) {
    this.autoSubs.add(fn);
    fn(this.autoScroll, this.autoSpeed);
  }

  private emitAuto() {
    this.autoSubs.forEach((fn) => fn(this.autoScroll, this.autoSpeed));
  }

  setAutoScroll(on: boolean, reason?: string) {
    if (on && this.y >= this.docH - 4) {
      if (this.lenis) this.lenis.scrollTo(0, { immediate: true, force: true });
      else window.scrollTo(0, 0);
      this.y = 0;
    }
    if (this.autoScroll === on) return;
    this.autoScroll = on;
    this.lastTime = 0;
    this.emitAuto();
    if (on) {
      appLog.ok('SCROLL', reason || `Bật tự động cuộn (${this.autoSpeed}×)`);
    } else {
      appLog.info('SCROLL', reason || 'Đã dừng tự động cuộn');
    }
  }

  setAutoSpeed(speed: number) {
    if (this.autoSpeed === speed) return;
    this.autoSpeed = speed;
    this.emitAuto();
    appLog.info('SCROLL', `Tốc độ tự cuộn: ${speed}×`);
  }

  toggleAutoScroll() {
    this.setAutoScroll(!this.autoScroll);
  }

  measure() {
    const sy = scrollY;
    const abs = (el: Element | null): Span => {
      if (!el) return { top: 0, bottom: 1 };
      const r = el.getBoundingClientRect();
      return { top: r.top + sy, bottom: r.bottom + sy };
    };
    this.vh = innerHeight;
    this.vw = innerWidth;
    this.docH = Math.max(1, document.documentElement.scrollHeight - this.vh);
    for (const b of this.boxes) Object.assign(b, abs(b.el));
    for (let c = 1; c <= 3; c++) this.chTop[c] = abs(document.getElementById(`chapter${c}`)).top;
    this.b12 = abs(document.getElementById('bridge-12'));
    this.b23 = abs(document.getElementById('bridge-23'));
    this.snaps = [...document.querySelectorAll('#chapter2 .snap-head')].map((n) => abs(n).top - this.vh * 0.14);
    this.measureSubs.forEach((f) => f());
  }

  /** Continuous chapter blend at document Y: w2 → editorial, w3 → luminous. Pure math on cached spans. */
  blendAt(docY: number) {
    const w = (s: Span) => ease(clamp((docY - s.top) / Math.max(1, s.bottom - s.top)));
    return { w2: w(this.b12), w3: w(this.b23) };
  }

  scrollTo(target: number | string | HTMLElement, duration = 1.4) {
    if (this.lenis) this.lenis.scrollTo(target as never, { duration });
    else {
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      const top = typeof el === 'number' ? el : (el as HTMLElement).getBoundingClientRect().top + scrollY;
      scrollTo({ top });
    }
  }

  start() {
    this.layers = ['.bd-grain', '.bd-grid', '.bd-light'].map((s) => document.querySelector<HTMLElement>(s)!);
    if (this.motion && this.finePointer) {
      this.lenis = createSmoothScroll({ lerp: this.phys.lerp, wheelMultiplier: this.phys.wheel });
    }
    ScrollTrigger.addEventListener('refresh', () => this.measure());
    const rootEl = document.getElementById('root')!;
    let lastW = innerWidth;
    let lastH = rootEl.offsetHeight;
    const ro = new ResizeObserver(() => {
      const w = innerWidth;
      const h = rootEl.offsetHeight;
      if (w === lastW && Math.abs(h - lastH) < 80) return;
      lastW = w;
      lastH = h;
      scheduleScrollRefresh(undefined, 120);
    });
    ro.observe(rootEl);

    // Politely pause auto-scroll when the reader interacts directly with the page
    const pauseOnUser = (ev: Event) => {
      if (!this.autoScroll) return;
      const target = ev.target as HTMLElement | null;
      if (target?.closest('#quick-menu')) return;
      this.setAutoScroll(false, 'Tạm dừng tự cuộn (người dùng tương tác)');
    };
    window.addEventListener('wheel', pauseOnUser, { passive: true });
    window.addEventListener('touchstart', pauseOnUser, { passive: true });
    window.addEventListener('keydown', (ev) => {
      if (!this.autoScroll) return;
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(ev.key)) {
        const target = ev.target as HTMLElement | null;
        if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
        this.setAutoScroll(false, 'Tạm dừng tự cuộn (phím điều hướng)');
      }
    });

    this.measure();
    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add(this.tick);
  }

  private tick = (time: number) => {
    const dt = this.lastTime ? clamp(time - this.lastTime, 0, 0.05) : 0.016;
    this.lastTime = time;

    const l = this.lenis;
    if (this.autoScroll) {
      const pxPerSec = (this.vw < 900 ? 115 : 155) * this.autoSpeed;
      const nextY = this.y + pxPerSec * dt;
      if (nextY >= this.docH - 1) {
        if (l) l.scrollTo(this.docH, { immediate: true, force: true });
        else window.scrollTo(0, this.docH);
        this.setAutoScroll(false, 'Đã đến cuối hành trình 1967 – 2027');
      } else {
        if (l) l.scrollTo(nextY, { immediate: true, force: true });
        else window.scrollTo(0, nextY);
      }
    }

    if (l) {
      l.raf(time * 1000);
      this.y = l.scroll;
      this.vel += (l.velocity - this.vel) * 0.14;
    } else this.y = scrollY;
    if (Math.abs(this.vel) < 0.01) this.vel = 0;

    // Frustum culling (cached bounds only)
    const lo = this.y - this.vh * 1.5;
    const hi = this.y + this.vh * 2.5;
    for (const b of this.boxes) {
      const on = b.bottom > lo && b.top < hi;
      if (on !== b.on) {
        b.on = on;
        b.el.dataset.frustum = on ? 'active' : 'sleeping';
        for (const n of b.nodes) n.style.willChange = on ? 'transform' : 'auto';
      }
    }

    // Chapter + physics
    const mid = this.y + this.vh * 0.5;
    const ch = mid >= this.chTop[3] && this.chTop[3] ? 3 : mid >= this.chTop[2] && this.chTop[2] ? 2 : mid >= this.chTop[1] && this.chTop[1] ? 1 : 0;
    if (ch !== this.chapter) {
      this.chapter = ch;
      document.body.dataset.chapter = String(ch);
      appLog.info('CHƯƠNG', `Đang xem ${CHAPTER_LABELS[ch]}`);
    }
    if (l) {
      const t = PHYSICS[ch];
      this.phys.lerp += (t.lerp - this.phys.lerp) * 0.06;
      this.phys.wheel += (t.wheel - this.phys.wheel) * 0.06;
      l.options.lerp = this.phys.lerp;
      const vs = (l as unknown as { virtualScroll?: { options: { wheelMultiplier: number } } }).virtualScroll;
      if (vs) vs.options.wheelMultiplier = this.phys.wheel;
      this.snap(l, ch);
    }

    // Compositor-only texture overlay crossfade over the continuous gradient canvas
    const { w2, w3 } = this.blendAt(mid);
    const key = `${w2.toFixed(3)}|${w3.toFixed(3)}`;
    if (key !== this.lastBlend) {
      this.lastBlend = key;
      this.layers[0].style.opacity = (0.32 * (1 - w2)).toFixed(3);
      this.layers[1].style.opacity = (w2 * (1 - w3)).toFixed(3);
      this.layers[2].style.opacity = w3.toFixed(3);
    }

    this.subs.forEach((f) => f(this));
  };

  /** Chapter II magnetic Swiss snap (desktop wheel): once the reader settles near a headline, glide onto its baseline. */
  private snap(l: Lenis, ch: number) {
    if (this.autoScroll || ch !== 2 || l.isScrolling || this.vw < 900) {
      this.idle = 0;
      return;
    }
    if (++this.idle !== 10) return;
    let best = Infinity;
    for (const s of this.snaps) if (Math.abs(s - this.y) < Math.abs(best - this.y)) best = s;
    const d = Math.abs(best - this.y);
    if (d > 3 && d < this.vh * 0.16) l.scrollTo(best, { duration: 0.55, easing: (t) => 1 - Math.pow(1 - t, 3) });
  }
}

/** Pinned, scroll-scrubbed stage (desktop + mobile) managed by gsap.matchMedia(). `len` in px; `fn` receives 0..1. */
export function pin(
  e: Engine,
  stage: HTMLElement,
  len: () => number,
  fn: (p: number) => void,
  refresh?: () => void,
  scrub: boolean | number = true,
) {
  createMediaScope(({ isReduced }) => {
    if (isReduced) {
      refresh?.();
      fn(1);
      return;
    }
    const st = ScrollTrigger.create({
      trigger: stage,
      start: 'top top',
      end: () => `+=${Math.round(len() * (e.vw < 900 ? 0.72 : 1))}`,
      pin: true,
      anticipatePin: 1,
      scrub,
      invalidateOnRefresh: true,
      onRefreshInit: refresh,
      onRefresh: (s) => fn(s.progress),
      onUpdate: (s) => fn(s.progress),
    });
    refresh?.();
    fn(0);
    return () => st.kill();
  });
}

/** Non-pinned scrubbed range (desktop + mobile) managed by gsap.matchMedia(). */
export function range(
  _e: Engine,
  trigger: HTMLElement,
  fn: (p: number) => void,
  start = 'top bottom',
  end = 'bottom top',
  scrub: boolean | number = true,
) {
  createMediaScope(({ isReduced }) => {
    if (isReduced) {
      fn(1);
      return;
    }
    const st = ScrollTrigger.create({
      trigger,
      start,
      end,
      scrub,
      invalidateOnRefresh: true,
      onRefresh: (s) => fn(s.progress),
      onUpdate: (s) => fn(s.progress),
    });
    fn(0);
    return () => st.kill();
  });
}

export { gsap, ScrollTrigger };
