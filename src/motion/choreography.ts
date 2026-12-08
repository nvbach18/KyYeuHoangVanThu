import type { Engine } from '../engine';
import { mountKineticReveal } from './kinetic';
import { clamp, createMediaScope, ease, ScrollTrigger } from './scroll';
import { mountSvgPathDraw } from './svgDraw';

export interface ParallaxLayer {
  el: HTMLElement;
  /** Desktop vertical shift in px across the scroll range (positive moves down, negative moves up). */
  yDesk: number;
  /** Mobile vertical shift in px (reduced intensity for mobile comfort). */
  yMob?: number;
  scaleFrom?: number;
  scaleTo?: number;
}

export interface ClipExpandParallaxOpts {
  trigger: HTMLElement;
  /** Element whose clip-path expands from rounded inset card to full frame as scroll advances. */
  clipTarget?: HTMLElement;
  insetX?: number;
  insetY?: number;
  radius?: number;
  layers?: ParallaxLayer[];
  start?: string;
  end?: string;
  scrub?: number;
}

/**
 * Combines Scroll Scrubbing (scrub: 1), GPU clip-path expansion, and multi-layer depth parallax.
 * Uses gsap.matchMedia() to soften parallax on mobile and settle cleanly under prefers-reduced-motion.
 */
export function mountClipExpandParallax(opts: ClipExpandParallaxOpts) {
  const { trigger, clipTarget, layers = [] } = opts;
  const maxX = opts.insetX ?? 10;
  const maxY = opts.insetY ?? 12;
  const maxR = opts.radius ?? 24;

  return createMediaScope(({ isReduced, isMobile }) => {
    if (isReduced) {
      if (clipTarget) clipTarget.style.clipPath = 'inset(0% 0% round 0px)';
      layers.forEach((l) => {
        l.el.style.transform = 'none';
      });
      return;
    }

    const apply = (p: number) => {
      if (clipTarget) {
        // Expand smoothly from rounded portal -> full bleed in the first 58% of travel
        const open = ease(clamp(p / 0.58));
        const ix = (1 - open) * (isMobile ? maxX * 0.55 : maxX);
        const iy = (1 - open) * (isMobile ? maxY * 0.55 : maxY);
        const rad = (1 - open) * (isMobile ? maxR * 0.65 : maxR);
        clipTarget.style.clipPath = `inset(${iy.toFixed(2)}% ${ix.toFixed(2)}% round ${rad.toFixed(1)}px)`;
      }

      const centered = p - 0.5;
      for (const l of layers) {
        const yAmp = isMobile ? (l.yMob ?? l.yDesk * 0.42) : l.yDesk;
        const y = centered * yAmp;
        if (l.scaleFrom !== undefined && l.scaleTo !== undefined) {
          const sc = l.scaleFrom + ease(clamp(p / 0.65)) * (l.scaleTo - l.scaleFrom);
          l.el.style.transform = `translate3d(0,${y.toFixed(1)}px,0) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
        } else {
          l.el.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
        }
      }
    };

    apply(0);

    const st = ScrollTrigger.create({
      trigger,
      start: opts.start ?? 'top bottom',
      end: opts.end ?? 'bottom top',
      scrub: opts.scrub ?? 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => apply(self.progress),
      onRefresh: (self) => apply(self.progress),
    });

    return () => {
      st.kill();
      if (clipTarget) clipTarget.style.clipPath = '';
      layers.forEach((l) => {
        l.el.style.transform = '';
      });
    };
  });
}

export interface InterludeOpts {
  ch: 1 | 2 | 3;
  tag: string;
  quote: string;
  credit: string;
}

/**
 * Editorial Visual-Pacing Interlude: calm, unpinned breathing space between intense 3D pinned stages.
 * Combines generous whitespace, an SVG hairline that draws on scroll, and word-by-word kinetic quote illumination.
 */
export function buildBreathingInterlude(e: Engine, opts: InterludeOpts): HTMLElement {
  const el = document.createElement('section');
  el.className = `interlude interlude-ch${opts.ch}`;
  el.innerHTML = `
    <div class="intl-inner">
      <div class="intl-tag">${opts.tag}</div>
      <svg class="intl-rule" viewBox="0 0 280 8" aria-hidden="true">
        <line class="intl-rule-line" x1="0" y1="4" x2="280" y2="4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
      </svg>
      <blockquote class="intl-quote">${opts.quote}</blockquote>
      <div class="intl-credit">${opts.credit}</div>
    </div>
  `;

  const quoteEl = el.querySelector<HTMLElement>('.intl-quote')!;
  const lineEl = el.querySelector<SVGLineElement>('.intl-rule-line')!;

  mountKineticReveal(quoteEl, { trigger: el, start: 'top 84%', end: 'center 52%', minOpacity: 0.22 });
  mountSvgPathDraw({ trigger: el, path: lineEl, start: 'top 86%', end: 'center 56%', scrub: 0.7 });

  e.cull(el, [quoteEl]);
  return el;
}
