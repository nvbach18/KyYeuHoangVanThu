import { clamp, createMediaScope, ScrollTrigger } from './scroll';

export interface SvgDrawHandle {
  length: number;
  refresh(): number;
  setProgress(t: number): void;
}

function measureSvgLength(el: SVGGeometryElement): number {
  try {
    const l = el.getTotalLength();
    if (Number.isFinite(l) && l > 1) return l;
  } catch {
    // fallback below
  }
  if (el.tagName.toLowerCase() === 'line') {
    const x1 = parseFloat(el.getAttribute('x1') || '0');
    const y1 = parseFloat(el.getAttribute('y1') || '0');
    const x2 = parseFloat(el.getAttribute('x2') || '0');
    const y2 = parseFloat(el.getAttribute('y2') || '0');
    const d = Math.hypot(x2 - x1, y2 - y1);
    if (d > 1) return d;
  }
  return 1000;
}

/**
 * Prepares an SVG geometry element (path, polyline, line, circle) for GPU-friendly
 * stroke-dashoffset drawing. Immediately shows final drawn state when reduced motion is preferred.
 */
export function prepareSvgDraw(el: SVGGeometryElement): SvgDrawHandle {
  let len = measureSvgLength(el);
  let lastT = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;

  const apply = (t: number) => {
    lastT = clamp(t);
    el.style.strokeDasharray = `${len.toFixed(1)}`;
    el.style.strokeDashoffset = (len * (1 - lastT)).toFixed(1);
  };

  apply(lastT);

  const handle: SvgDrawHandle = {
    get length() {
      return len;
    },
    refresh() {
      const next = measureSvgLength(el);
      if (next > 1) len = next;
      apply(lastT);
      return len;
    },
    setProgress(t: number) {
      apply(t);
    },
  };

  return handle;
}

export interface SvgPathDrawOpts {
  trigger: HTMLElement;
  path: SVGGeometryElement;
  start?: string;
  end?: string;
  scrub?: number | boolean;
  onProgress?: (p: number) => void;
}

/**
 * Scrubs an SVG path drawing directly to ScrollTrigger progress.
 * Automatically renders fully drawn under prefers-reduced-motion.
 */
export function mountSvgPathDraw(opts: SvgPathDrawOpts) {
  const handle = prepareSvgDraw(opts.path);

  return createMediaScope(({ isReduced }) => {
    if (isReduced) {
      handle.refresh();
      handle.setProgress(1);
      opts.onProgress?.(1);
      return;
    }

    handle.setProgress(0);
    opts.onProgress?.(0);

    const st = ScrollTrigger.create({
      trigger: opts.trigger,
      start: opts.start ?? 'top 80%',
      end: opts.end ?? 'bottom 35%',
      scrub: opts.scrub ?? 0.8,
      invalidateOnRefresh: true,
      onRefreshInit: () => {
        handle.refresh();
      },
      onUpdate: (self) => {
        handle.setProgress(self.progress);
        opts.onProgress?.(self.progress);
      },
      onRefresh: (self) => {
        handle.refresh();
        handle.setProgress(self.progress);
        opts.onProgress?.(self.progress);
      },
    });

    return () => st.kill();
  });
}
