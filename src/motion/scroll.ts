import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { appLog } from '../logger';

gsap.registerPlugin(ScrollTrigger);
gsap.config({ force3D: true, nullTargetWarn: false });
ScrollTrigger.config({ ignoreMobileResize: true });

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const ease = (t: number) => t * t * (3 - 2 * t);
export const DESK = '(min-width: 900px)';

export const MEDIA_QUERIES = {
  isDesktop: '(min-width: 900px) and (prefers-reduced-motion: no-preference)',
  isMobile: '(max-width: 899px) and (prefers-reduced-motion: no-preference)',
  isMotion: '(prefers-reduced-motion: no-preference)',
  isReduced: '(prefers-reduced-motion: reduce)',
} as const;

export interface SmoothScrollOpts {
  lerp: number;
  wheelMultiplier: number;
}

/** Creates a Lenis instance synchronized with GSAP ScrollTrigger (driven by a single gsap.ticker loop). */
export function createSmoothScroll(opts: SmoothScrollOpts): Lenis {
  const lenis = new Lenis({
    lerp: opts.lerp,
    wheelMultiplier: opts.wheelMultiplier,
    smoothWheel: true,
    autoRaf: false,
  });
  lenis.on('scroll', ScrollTrigger.update);
  return lenis;
}

/**
 * Reusable gsap.matchMedia() helper for responsive desktop/mobile/reduced-motion choreography.
 * Automatically reverts timelines, pins, and DOM cleanup hooks when crossing breakpoints.
 */
export function createMediaScope(
  setup: (cond: { isDesktop: boolean; isMobile: boolean; isMotion: boolean; isReduced: boolean }) => void | (() => void),
  scope?: Element,
): gsap.MatchMedia {
  const mm = gsap.matchMedia(scope);
  mm.add(MEDIA_QUERIES, (ctx) => {
    const c = ctx.conditions ?? {};
    return setup({
      isDesktop: Boolean(c.isDesktop),
      isMobile: Boolean(c.isMobile),
      isMotion: Boolean(c.isMotion),
      isReduced: Boolean(c.isReduced),
    });
  });
  return mm;
}

let refreshTimer = 0;
let pendingReason = '';

/**
 * Debounced ScrollTrigger.refresh() used after Google Drive manifest hydration, image decoding, or font load
 * so pinned section coordinates remain exact with zero layout drift.
 */
export function scheduleScrollRefresh(reason?: string, delayMs = 160) {
  if (reason) pendingReason = reason;
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => {
    ScrollTrigger.refresh();
    if (pendingReason) {
      appLog.info('SCROLL', pendingReason);
      pendingReason = '';
    }
  }, delayMs);
}

export { gsap, ScrollTrigger, Lenis };
