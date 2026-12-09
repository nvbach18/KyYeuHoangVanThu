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

const FRAME_TEXT_EXCLUSION =
  '.frame, .f-stage, .f-meta, .f-empty, .s14-cinema-bar, #lightbox, #preloader, #dock, #quick-menu, #rail, #mob-jump';

/**
 * Applies smooth, zero-CLS scroll-reveal animations (fade-in + subtle upward translate3d)
 * to all primary editorial typography across the page (headings, kickers, paragraphs, descriptions)
 * while strictly excluding any text, captions, badges, or overlays inside image frames.
 */
export function mountTypographyReveals(root: HTMLElement | Document = document) {
  const groupSelectors = [
    '.cov-mid',
    '.ch-head',
    '.sec-head',
    '.s06-beat-card',
    '.s07-band-head',
    '.intl-inner',
    '.br-copy',
  ];

  const targetSelector = [
    '.cov-cls',
    '.cov-title',
    '.cov-school',
    '.cov-motto',
    '.ch-kicker',
    '.ch-title',
    '.ch-span',
    '.sec-meta',
    '.sec-title',
    '.sec-note',
    '.s06-beat-meta',
    '.s06-beat-title',
    '.s06-beat-desc',
    '.s07-band-lbl',
    '.s07-era-chip',
    '.intl-tag',
    '.intl-credit',
    '.br-tag',
  ].join(', ');

  const groups: { trigger: HTMLElement; targets: HTMLElement[] }[] = [];
  const seen = new Set<HTMLElement>();

  root.querySelectorAll<HTMLElement>(groupSelectors.join(', ')).forEach((group) => {
    if (group.closest(FRAME_TEXT_EXCLUSION)) return;
    const targets = [...group.querySelectorAll<HTMLElement>(targetSelector)].filter((el) => {
      if (seen.has(el)) return false;
      if (el.closest(FRAME_TEXT_EXCLUSION)) return false;
      // Skip nodes already handled word-by-word by mountKineticReveal
      if (el.querySelector('.kin-w')) return false;
      seen.add(el);
      return true;
    });
    if (targets.length) groups.push({ trigger: group, targets });
  });

  if (!groups.length) return null;

  return createMediaScope(({ isReduced }) => {
    if (isReduced) {
      groups.forEach(({ targets }) => {
        targets.forEach((el) => {
          el.dataset.textReveal = 'done';
          el.style.opacity = '';
          el.style.transform = '';
        });
      });
      return;
    }

    const triggers: ScrollTrigger[] = [];

    groups.forEach(({ trigger, targets }) => {
      const rect = trigger.getBoundingClientRect();
      const alreadyInView = rect.top < window.innerHeight * 0.92;

      if (alreadyInView) {
        gsap.fromTo(
          targets,
          { opacity: 0, y: 16, force3D: true },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity,willChange',
            onComplete: () => {
              targets.forEach((el) => {
                el.dataset.textReveal = 'done';
              });
            },
          },
        );
        return;
      }

      gsap.set(targets, { opacity: 0, y: 18, force3D: true });
      targets.forEach((el) => {
        el.dataset.textReveal = 'pending';
      });

      const play = () => {
        gsap.to(targets, {
          opacity: 1,
          y: 0,
          duration: 0.68,
          stagger: 0.08,
          ease: 'power3.out',
          force3D: true,
          overwrite: 'auto',
          clearProps: 'transform,opacity,willChange',
          onComplete: () => {
            targets.forEach((el) => {
              el.dataset.textReveal = 'done';
            });
          },
        });
      };

      const st = ScrollTrigger.create({
        trigger,
        start: 'top 88%',
        once: true,
        invalidateOnRefresh: true,
        onEnter: play,
        onRefresh: (self) => {
          if (self.progress > 0) {
            play();
            self.kill();
          }
        },
      });
      triggers.push(st);
    });

    return () => {
      triggers.forEach((t) => t.kill());
      groups.forEach(({ targets }) => {
        gsap.killTweensOf(targets);
        targets.forEach((el) => {
          el.style.opacity = '';
          el.style.transform = '';
        });
      });
    };
  });
}
