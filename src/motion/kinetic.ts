import { clamp, createMediaScope, ease, gsap, ScrollTrigger } from './scroll';

export interface KineticRevealOpts {
  trigger?: HTMLElement;
  start?: string;
  end?: string;
  minOpacity?: number;
}

const FRAME_TEXT_EXCLUSION =
  '.frame, .f-stage, .f-meta, .f-empty, .f-cap, .f-place, .f-fig, .f-date, .f-tag, .f-code, .f-stamp, .f-e-num, .f-e-hint, .s05-tab, .s13-riser, .s14-cinema-bar, #lightbox, #preloader, #dock, #quick-menu, #rail, #mob-jump, #admin-modal';

const escHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function wrapWordsInMasks(el: HTMLElement): HTMLElement[] {
  const raw = (el.textContent || '').trim();
  if (!raw) return [];
  if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', raw);
  const words = raw.split(/\s+/);
  el.innerHTML = words
    .map((w) => `<span class="kin-mask" aria-hidden="true"><span class="kin-w">${escHtml(w)}</span></span>`)
    .join(' ');
  return [...el.querySelectorAll<HTMLElement>('.kin-w')];
}

function wrapTitleInMask(el: HTMLElement): HTMLElement {
  const existing = el.querySelector<HTMLElement>('.ty-title-inner');
  if (existing) return existing;
  const html = el.innerHTML;
  el.innerHTML = `<span class="ty-title-mask"><span class="ty-title-inner">${html}</span></span>`;
  return el.querySelector<HTMLElement>('.ty-title-inner')!;
}

/**
 * Scroll-scrubbed word-by-word masked reveal + subtle focus blur for interludes, bridges, and chapter summaries.
 */
export function mountKineticReveal(el: HTMLElement, opts: KineticRevealOpts = {}) {
  if (el.closest(FRAME_TEXT_EXCLUSION)) return null;
  const spans = wrapWordsInMasks(el);
  if (!spans.length) return null;

  el.dataset.typo = 'lead';
  el.dataset.textReveal = 'done';
  const minOp = opts.minOpacity ?? 0.18;

  const paint = (p: number) => {
    const n = spans.length;
    for (let i = 0; i < n; i++) {
      const start = (i / Math.max(1, n)) * 0.72;
      const local = ease(clamp((p - start) / 0.28));
      const op = minOp + local * (1 - minOp);
      const yPct = (1 - local) * 65;
      const blur = (1 - local) * 3.5;
      spans[i].style.opacity = op.toFixed(3);
      spans[i].style.transform = `translate3d(0,${yPct.toFixed(1)}%,0)`;
      spans[i].style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
    }
  };

  return createMediaScope(({ isReduced }) => {
    if (isReduced) {
      spans.forEach((s) => {
        s.style.opacity = '1';
        s.style.transform = 'none';
        s.style.filter = 'none';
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

type TypoGroup = {
  trigger: HTMLElement;
  titles: { host: HTMLElement; inner: HTMLElement }[];
  leads: { host: HTMLElement; words: HTMLElement[] }[];
  bodies: HTMLElement[];
  stats: { el: HTMLElement; wipe: boolean }[];
};

const TYPEWRITER_WIPE_SELECTOR = '.cov-cls, .cov-years, .ch-year, .ch-span, .s01-sub, .intl-credit';

/**
 * Distinct 4-tier editorial typography choreography (zero CLS, GPU transform/opacity/filter/clip-path only):
 * 1. `title` — Masked Slide-Up (`overflow: hidden`) + Tracking settle + Blur Focus (8px -> 0)
 * 2. `lead`  — Staggered Word Masked Reveal (68ms per word) + soft Blur Focus
 * 3. `body`  — Smooth Slide-Up (20px) + Blur Focus (6px -> 0)
 * 4. `stat`  — Pop-Up / Spring settle (`back.out(1.8)`) + Typewriter `clip-path` wipe for dates/metadata
 *
 * Strictly excludes all text, captions, badges, or overlays placed inside image frames.
 */
export function mountTypographyReveals(root: HTMLElement | Document = document) {
  const groupSelectors = [
    '.cov-mid',
    '.cov-top',
    '.ch-head',
    '.sec-head',
    '.s01-plaque',
    '.s06-beat-card',
    '.s07-band-head',
    '.intl-inner',
    '.br-copy',
  ];

  const titleSel = '.cov-title, .ch-title, .sec-title, .s15-ep-title';
  const leadSel = '.cov-school, .cov-motto, .ch-summary, .intl-quote, .br-text, .s06-beat-title, .s07-band-lbl';
  const bodySel = '.sec-note, .s06-beat-desc';
  const statSel =
    '.cov-badge, .cov-years, .cov-cls, .ch-badge, .ch-year, .ch-label, .ch-span, .sec-no, .sec-mech, .s01-year, .s01-over, .s01-sub, .s06-beat-idx, .s06-beat-year, .s06-beat-era, .s07-era-chip, .intl-tag, .intl-credit, .br-tag, .s15-ep-tag';

  const seen = new Set<HTMLElement>();
  const groups: TypoGroup[] = [];

  const claim = (el: HTMLElement) => {
    if (seen.has(el)) return false;
    if (el.closest(FRAME_TEXT_EXCLUSION)) return false;
    if (el.querySelector('.kin-w')) return false;
    seen.add(el);
    return true;
  };

  root.querySelectorAll<HTMLElement>(groupSelectors.join(', ')).forEach((trigger) => {
    if (trigger.closest(FRAME_TEXT_EXCLUSION)) return;

    const titles = [...trigger.querySelectorAll<HTMLElement>(titleSel)]
      .filter(claim)
      .map((host) => {
        host.dataset.typo = 'title';
        return { host, inner: wrapTitleInMask(host) };
      });

    const leads = [...trigger.querySelectorAll<HTMLElement>(leadSel)]
      .filter(claim)
      .map((host) => {
        host.dataset.typo = 'lead';
        return { host, words: wrapWordsInMasks(host) };
      })
      .filter((item) => item.words.length > 0);

    const bodies = [...trigger.querySelectorAll<HTMLElement>(bodySel)].filter((el) => {
      if (!claim(el)) return false;
      el.dataset.typo = 'body';
      return true;
    });

    const stats = [...trigger.querySelectorAll<HTMLElement>(statSel)]
      .filter((el) => {
        if (!claim(el)) return false;
        el.dataset.typo = 'stat';
        return true;
      })
      .map((el) => ({ el, wipe: el.matches(TYPEWRITER_WIPE_SELECTOR) }));

    if (titles.length || leads.length || bodies.length || stats.length) {
      groups.push({ trigger, titles, leads, bodies, stats });
    }
  });

  if (!groups.length) return null;

  return createMediaScope(({ isReduced }) => {
    const allHosts = (g: TypoGroup) => [
      ...g.titles.map((t) => t.host),
      ...g.leads.map((l) => l.host),
      ...g.bodies,
      ...g.stats.map((s) => s.el),
    ];

    if (isReduced) {
      groups.forEach((g) => {
        allHosts(g).forEach((el) => {
          el.dataset.textReveal = 'done';
        });
        g.titles.forEach((t) => gsap.set(t.inner, { clearProps: 'all' }));
        g.leads.forEach((l) => gsap.set(l.words, { clearProps: 'all' }));
        gsap.set(g.bodies, { clearProps: 'all' });
        gsap.set(
          g.stats.map((s) => s.el),
          { clearProps: 'all' },
        );
      });
      return;
    }

    const triggers: ScrollTrigger[] = [];

    const setInitial = (g: TypoGroup) => {
      g.titles.forEach((t) => {
        gsap.set(t.inner, {
          yPercent: 108,
          opacity: 0,
          filter: 'blur(8px)',
          letterSpacing: '0.035em',
          force3D: true,
        });
      });
      g.leads.forEach((l) => {
        gsap.set(l.words, { yPercent: 112, opacity: 0, filter: 'blur(4px)', force3D: true });
      });
      if (g.bodies.length) {
        gsap.set(g.bodies, { y: 20, opacity: 0, filter: 'blur(6px)', force3D: true });
      }
      g.stats.forEach((s) => {
        if (s.wipe) {
          gsap.set(s.el, { clipPath: 'inset(0 100% 0 0)', opacity: 0, force3D: true });
        } else {
          gsap.set(s.el, { scale: 0.84, y: 10, opacity: 0, force3D: true });
        }
      });
      allHosts(g).forEach((el) => {
        el.dataset.textReveal = 'pending';
      });
    };

    const playGroup = (g: TypoGroup) => {
      const tl = gsap.timeline({
        overwrite: 'auto',
        onComplete: () => {
          allHosts(g).forEach((el) => {
            el.dataset.textReveal = 'done';
          });
        },
      });

      g.stats.forEach((s, idx) => {
        if (s.wipe) {
          tl.to(
            s.el,
            {
              clipPath: 'inset(0 0% 0 0)',
              opacity: 1,
              duration: 0.56,
              ease: 'power2.out',
              force3D: true,
              clearProps: 'clipPath,opacity,willChange',
            },
            idx * 0.05,
          );
        } else {
          tl.to(
            s.el,
            {
              scale: 1,
              y: 0,
              opacity: 1,
              duration: 0.54,
              ease: 'back.out(1.8)',
              force3D: true,
              clearProps: 'transform,opacity,willChange',
            },
            idx * 0.05,
          );
        }
      });

      g.titles.forEach((t) => {
        tl.to(
          t.inner,
          {
            yPercent: 0,
            opacity: 1,
            filter: 'blur(0px)',
            letterSpacing: '0em',
            duration: 0.9,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity,filter,letterSpacing,willChange',
          },
          0.06,
        );
      });

      g.leads.forEach((l) => {
        tl.to(
          l.words,
          {
            yPercent: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.66,
            stagger: 0.068,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity,filter,willChange',
          },
          0.14,
        );
      });

      if (g.bodies.length) {
        tl.to(
          g.bodies,
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.78,
            stagger: 0.08,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity,filter,willChange',
          },
          0.18,
        );
      }
    };

    groups.forEach((g) => {
      setInitial(g);
      const rect = g.trigger.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        playGroup(g);
        return;
      }

      const st = ScrollTrigger.create({
        trigger: g.trigger,
        start: 'top 88%',
        once: true,
        invalidateOnRefresh: true,
        onEnter: () => playGroup(g),
        onRefresh: (self) => {
          if (self.progress > 0) {
            playGroup(g);
            self.kill();
          }
        },
      });
      triggers.push(st);
    });

    return () => {
      triggers.forEach((t) => t.kill());
      groups.forEach((g) => {
        g.titles.forEach((t) => {
          gsap.killTweensOf(t.inner);
          gsap.set(t.inner, { clearProps: 'all' });
        });
        g.leads.forEach((l) => {
          gsap.killTweensOf(l.words);
          gsap.set(l.words, { clearProps: 'all' });
        });
        if (g.bodies.length) {
          gsap.killTweensOf(g.bodies);
          gsap.set(g.bodies, { clearProps: 'all' });
        }
        if (g.stats.length) {
          const statEls = g.stats.map((s) => s.el);
          gsap.killTweensOf(statEls);
          gsap.set(statEls, { clearProps: 'all' });
        }
      });
    };
  });
}
