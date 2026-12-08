import { clamp, createMediaScope, ease, gsap, ScrollTrigger } from './scroll';

export interface KineticRevealOpts {
  trigger?: HTMLElement;
  start?: string;
  end?: string;
  minOpacity?: number;
}

/**
 * Splits a Vietnamese quote/paragraph into word spans while preserving diacritics and screen-reader text,
 * illuminating each word smoothly as the user scrolls through the section (GPU opacity + translate3d only).
 */
export function mountKineticReveal(el: HTMLElement, opts: KineticRevealOpts = {}) {
  const raw = (el.textContent || '').trim();
  if (!raw) return null;

  el.setAttribute('aria-label', raw);
  const words = raw.split(/\s+/);
  el.innerHTML = words
    .map((w) => `<span class="kin-w" aria-hidden="true">${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`)
    .join(' ');

  const spans = [...el.querySelectorAll<HTMLElement>('.kin-w')];
  const minOp = opts.minOpacity ?? 0.2;

  const paint = (p: number) => {
    const n = spans.length;
    for (let i = 0; i < n; i++) {
      const start = (i / Math.max(1, n)) * 0.72;
      const local = ease(clamp((p - start) / 0.28));
      const op = minOp + local * (1 - minOp);
      const ty = (1 - local) * 6;
      spans[i].style.opacity = op.toFixed(3);
      spans[i].style.transform = `translate3d(0,${ty.toFixed(1)}px,0)`;
    }
  };

  return createMediaScope(({ isReduced }) => {
    if (isReduced) {
      spans.forEach((s) => {
        s.style.opacity = '1';
        s.style.transform = 'none';
      });
      return;
    }

    paint(0);
    const st = ScrollTrigger.create({
      trigger: opts.trigger ?? el,
      start: opts.start ?? 'top 86%',
      end: opts.end ?? 'top 34%',
      scrub: 0.75,
      invalidateOnRefresh: true,
      onUpdate: (self) => paint(self.progress),
      onRefresh: (self) => paint(self.progress),
    });

    return () => st.kill();
  });
}

export interface MarqueeOpts {
  container: HTMLElement;
  track: HTMLElement;
  baseSpeed?: number; // px/sec
}

/**
 * GPU-composited infinite horizontal marquee that reverses direction and boosts speed
 * dynamically based on ScrollTrigger direction and scroll velocity.
 * Pauses automatically when its parent section is frustum-culled or under prefers-reduced-motion.
 */
export function mountDirectionMarquee(opts: MarqueeOpts) {
  const { container, track } = opts;
  const baseSpeed = opts.baseSpeed ?? 44;

  // Duplicate content once for seamless loop (-50% wrap)
  const unitHtml = track.innerHTML;
  track.innerHTML = `<div class="mq-seg">${unitHtml}</div><div class="mq-seg" aria-hidden="true">${unitHtml}</div>`;

  return createMediaScope(({ isReduced, isMobile }) => {
    if (isReduced) {
      track.style.transform = 'translate3d(0,0,0)';
      return;
    }

    let dir = 1; // 1 = left (scroll down), -1 = right (scroll up)
    let boost = 0;
    let x = 0;
    let segW = 1;
    let lastTime = 0;
    let inView = false;

    const measure = () => {
      const seg = track.firstElementChild as HTMLElement | null;
      segW = Math.max(1, seg?.offsetWidth || 600);
    };
    measure();

    const st = ScrollTrigger.create({
      trigger: container,
      start: 'top bottom',
      end: 'bottom top',
      onEnter: () => {
        inView = true;
      },
      onEnterBack: () => {
        inView = true;
      },
      onLeave: () => {
        inView = false;
      },
      onLeaveBack: () => {
        inView = false;
      },
      onRefresh: measure,
      onUpdate: (self) => {
        if (self.direction !== 0) dir = self.direction;
        const vel = Math.abs(self.getVelocity());
        const targetBoost = clamp(vel / 18, 0, isMobile ? 95 : 190);
        if (targetBoost > boost) boost = targetBoost;
      },
    });

    const tick = (time: number) => {
      if (!inView) {
        lastTime = time;
        return;
      }
      const dt = lastTime ? clamp(time - lastTime, 0, 0.05) : 0.016;
      lastTime = time;
      boost *= 0.92;
      const speed = (isMobile ? baseSpeed * 0.72 : baseSpeed) + boost;
      x -= dir * speed * dt;
      if (x <= -segW) x += segW;
      else if (x > 0) x -= segW;
      track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    };

    gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      st.kill();
    };
  });
}
