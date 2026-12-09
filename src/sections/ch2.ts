import { SECTIONS, type SectionCfg } from '../data';
import { clamp, ease, pin, range, ScrollTrigger, type Engine } from '../engine';
import { buildBreathingInterlude, createMediaScope, mountSvgPathDraw } from '../motion';
import { chapterShell, sectionHeader, type MakeFrame } from './shared';

const S06_STORIES = [
  'Những phòng học tranh tre nứa lá đầu tiên giữa khu sơ tán — nơi thầy cô và học trò khóa I đặt viên gạch mở đầu cho Cấp III Việt-Ba B.',
  'Những dãy nhà cấp bốn tường vôi vàng, ngói đỏ nối dài — bước chuyển mình bền bỉ từ thời sơ tán sang mái trường ổn định.',
  'Khu phòng học kiên cố đầu tiên hoàn thành, mở rộng quy mô trường lớp và bồi đắp truyền thống hiếu học giữa Thủ đô.',
  'Khối nhà hai tầng khang trang in bóng hàng phượng sân trường, gắn bó với bao thế hệ học trò cuối thế kỷ XX.',
  'Hệ thống phòng thí nghiệm thực hành và thư viện chuẩn mới đi vào hoạt động, khơi dậy tinh thần nghiên cứu khoa học.',
  'Nhà đa năng và không gian tập thể hiện đại ra đời, tạo sân chơi toàn diện về văn hóa, thể thao và nghệ thuật.',
  'Lớp học thông minh cùng hạ tầng chuyển đổi số được triển khai đồng bộ, kết nối tri thức nhà trường với kỷ nguyên số.',
  'Hướng tới dấu mốc 60 năm thành lập — mái trường THPT Hoàng Văn Thụ hội tụ bề dày truyền thống và khát vọng tương lai.',
];

/** Section 6: Split-Screen Pinned Storytelling (Desktop) & Clean Stacked Timeline (Mobile / Reduced Motion) */
function buildS06(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s06';
  el.appendChild(sectionHeader(sec, true));

  const wrap = document.createElement('div');
  wrap.className = 's06-split';
  wrap.innerHTML = `
    <div class="s06-sticky-col">
      <div class="s06-sticky-card">
        <div class="s06-sticky-head">
          <div class="s06-st-meta">
            <span class="s06-st-no">01 / 08</span>
            <span class="s06-st-year">${sec.frames[0].date}</span>
            <span class="s06-st-era">${sec.frames[0].place}</span>
          </div>
          <h4 class="s06-st-title">${sec.frames[0].caption}</h4>
        </div>
        <div class="s06-sticky-stage"></div>
        <div class="s06-sticky-dots" role="tablist" aria-label="Chọn mốc thập niên"></div>
      </div>
    </div>
    <div class="s06-story-col">
      <div class="s06-rail-wrap" aria-hidden="true">
        <span class="s06-cap-top">1967</span>
        <svg class="s06-svg-rail" viewBox="0 0 24 1000" preserveAspectRatio="none">
          <line x1="12" y1="8" x2="12" y2="992" stroke="rgba(245, 206, 126, 0.25)" stroke-width="2" stroke-dasharray="6 6" />
          <line class="s06-rail-live" x1="12" y1="8" x2="12" y2="992" stroke="#F5B749" stroke-width="3" stroke-linecap="round" />
        </svg>
        <span class="s06-cap-bot">2027</span>
      </div>
      <div class="s06-beats"></div>
    </div>
  `;

  const stickyCard = wrap.querySelector<HTMLElement>('.s06-sticky-card')!;
  const stickyStage = wrap.querySelector<HTMLElement>('.s06-sticky-stage')!;
  const stickyDots = wrap.querySelector<HTMLElement>('.s06-sticky-dots')!;
  const stNo = wrap.querySelector<HTMLElement>('.s06-st-no')!;
  const stYear = wrap.querySelector<HTMLElement>('.s06-st-year')!;
  const stEra = wrap.querySelector<HTMLElement>('.s06-st-era')!;
  const stTitle = wrap.querySelector<HTMLElement>('.s06-st-title')!;
  const storyCol = wrap.querySelector<HTMLElement>('.s06-story-col')!;
  const railLive = wrap.querySelector<SVGLineElement>('.s06-rail-live')!;
  const beatsWrap = wrap.querySelector<HTMLElement>('.s06-beats')!;

  const gpuNodes: HTMLElement[] = [];
  const slots: HTMLElement[] = [];
  const dots: HTMLButtonElement[] = [];
  const beats: HTMLElement[] = [];
  const beatMedias: HTMLElement[] = [];
  const beatNodes: HTMLElement[] = [];
  const views = sec.frames.map((cfg, i) => {
    const v = mk(cfg, { cls: 's06-frame' });

    const slot = document.createElement('div');
    slot.className = `s06-slot gpu${i === 0 ? ' is-active' : ''}`;
    stickyStage.appendChild(slot);
    slots.push(slot);

    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = `s06-dot-btn${i === 0 ? ' is-active' : ''}`;
    dot.textContent = cfg.date;
    dot.setAttribute('aria-label', `Tới mốc ${cfg.date} — ${cfg.caption}`);
    stickyDots.appendChild(dot);
    dots.push(dot);

    const beat = document.createElement('article');
    beat.className = `s06-beat${i === 0 ? ' is-active' : ''}`;
    beat.dataset.index = String(i);
    beat.innerHTML = `
      <span class="s06-beat-node" aria-hidden="true"></span>
      <div class="s06-beat-card gpu">
        <div class="s06-beat-meta">
          <span class="s06-beat-idx">0${i + 1} / 08</span>
          <span class="s06-beat-year">${cfg.date}</span>
          <span class="s06-beat-era">${cfg.place}</span>
        </div>
        <h4 class="s06-beat-title">${cfg.caption}</h4>
        <p class="s06-beat-desc">${S06_STORIES[i] || ''}</p>
        <div class="s06-beat-media gpu"></div>
      </div>
    `;
    const mediaSlot = beat.querySelector<HTMLElement>('.s06-beat-media')!;
    const nodeEl = beat.querySelector<HTMLElement>('.s06-beat-node')!;
    const cardEl = beat.querySelector<HTMLElement>('.s06-beat-card')!;
    mediaSlot.appendChild(v.root);
    beatsWrap.appendChild(beat);

    beats.push(beat);
    beatMedias.push(mediaSlot);
    beatNodes.push(nodeEl);
    gpuNodes.push(slot, cardEl, mediaSlot);

    return v;
  });

  el.appendChild(wrap);

  let activeIdx = 0;
  const activate = (idx: number) => {
    activeIdx = idx;
    const cfg = sec.frames[idx];
    stNo.textContent = `0${idx + 1} / 08`;
    stYear.textContent = cfg.date;
    stEra.textContent = cfg.place;
    stTitle.textContent = cfg.caption;
    slots.forEach((sl, i) => sl.classList.toggle('is-active', i === idx));
    dots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
    beats.forEach((b, i) => b.classList.toggle('is-active', i === idx));
  };

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      activate(i);
      e.scrollTo(beats[i], 0.85);
    });
  });

  // Vertical SVG timeline spine draws continuously with scroll (desktop + mobile)
  mountSvgPathDraw({
    trigger: storyCol,
    path: railLive,
    start: 'top 72%',
    end: 'bottom 68%',
    scrub: 0.7,
    onProgress: (p) => {
      const n = beatNodes.length;
      beatNodes.forEach((node, i) => {
        node.classList.toggle('is-lit', p >= i / Math.max(1, n - 1) - 0.04);
      });
    },
  });

  // Responsive Split-Screen Pinned Storytelling via gsap.matchMedia()
  createMediaScope(({ isDesktop, isReduced }) => {
    if (isDesktop) {
      // Mount single-instance frames into the pinned left stage on desktop
      views.forEach((v, i) => slots[i].appendChild(v.root));
      activate(activeIdx);

      const triggers: ScrollTrigger[] = [];
      const pinSt = ScrollTrigger.create({
        trigger: wrap,
        start: 'top 88px',
        end: () => `+=${Math.max(1, storyCol.offsetHeight - stickyCard.offsetHeight)}`,
        pin: stickyCard,
        pinSpacing: false,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      });
      triggers.push(pinSt);

      beats.forEach((beat, i) => {
        const card = beat.querySelector<HTMLElement>('.s06-beat-card')!;
        const st = ScrollTrigger.create({
          trigger: beat,
          start: 'top 58%',
          end: 'bottom 42%',
          invalidateOnRefresh: true,
          onEnter: () => activate(i),
          onEnterBack: () => activate(i),
        });
        const revSt = ScrollTrigger.create({
          trigger: beat,
          start: 'top 90%',
          end: 'top 52%',
          scrub: 0.5,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const k = ease(clamp(self.progress));
            card.style.opacity = (0.38 + k * 0.62).toFixed(3);
            card.style.transform = `translate3d(0,${((1 - k) * 22).toFixed(1)}px,0)`;
          },
          onRefresh: (self) => {
            const k = ease(clamp(self.progress));
            card.style.opacity = (0.38 + k * 0.62).toFixed(3);
            card.style.transform = `translate3d(0,${((1 - k) * 22).toFixed(1)}px,0)`;
          },
        });
        triggers.push(st, revSt);
      });

      return () => {
        triggers.forEach((t) => t.kill());
        views.forEach((v, i) => beatMedias[i].appendChild(v.root));
        beats.forEach((beat) => {
          const card = beat.querySelector<HTMLElement>('.s06-beat-card')!;
          card.style.opacity = '';
          card.style.transform = '';
        });
      };
    }

    // Mobile (< 900px) or Reduced Motion: clean vertical stacked cards with inline frames
    views.forEach((v, i) => beatMedias[i].appendChild(v.root));
    if (isReduced) {
      beats.forEach((b) => b.classList.add('is-active'));
      beatMedias.forEach((m) => {
        m.style.clipPath = 'none';
        m.style.opacity = '1';
        m.style.transform = 'none';
      });
      return;
    }

    const mobTriggers = beatMedias.map((media, i) =>
      ScrollTrigger.create({
        trigger: beats[i],
        start: 'top 90%',
        end: 'top 44%',
        scrub: 0.6,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const open = ease(clamp(self.progress));
          const cut = (1 - open) * 14;
          const sc = 0.94 + open * 0.06;
          media.style.clipPath = `inset(${(cut * 0.5).toFixed(1)}% ${cut.toFixed(1)}% round ${((1 - open) * 14).toFixed(1)}px)`;
          media.style.transform = `translate3d(0,0,0) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
          media.style.opacity = (0.28 + open * 0.72).toFixed(3);
        },
        onRefresh: (self) => {
          const open = ease(clamp(self.progress));
          const cut = (1 - open) * 14;
          const sc = 0.94 + open * 0.06;
          media.style.clipPath = `inset(${(cut * 0.5).toFixed(1)}% ${cut.toFixed(1)}% round ${((1 - open) * 14).toFixed(1)}px)`;
          media.style.transform = `translate3d(0,0,0) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
          media.style.opacity = (0.28 + open * 0.72).toFixed(3);
        },
      }),
    );

    return () => {
      mobTriggers.forEach((t) => t.kill());
      beatMedias.forEach((m) => {
        m.style.clipPath = '';
        m.style.transform = '';
        m.style.opacity = '';
      });
    };
  });

  e.cull(el, gpuNodes);
  return el;
}

/** Section 7: Asymmetric Editorial Bento / Masonry Tri-Pillar Gallery */
function buildS07(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s07';
  el.appendChild(sectionHeader(sec, true));

  const pillars = [
    { label: 'TRỤ CỘT I · CHI BỘ ĐẢNG', era: '1967 – 2027 · ĐỊNH HƯỚNG', slice: sec.frames.slice(0, 3), dir: 1, tilt: -1.2 },
    { label: 'TRỤ CỘT II · CÔNG ĐOÀN NHÀ TRƯỜNG', era: '20.11 · ĐỒNG HÀNH', slice: sec.frames.slice(3, 6), dir: -1, tilt: 1.1 },
    { label: 'TRỤ CỘT III · ĐOÀN TNCS HỒ CHÍ MINH', era: '26.03 · TUỔI TRẺ', slice: sec.frames.slice(6, 8), dir: 1, tilt: -1.0 },
  ];

  const field = document.createElement('div');
  field.className = 's07-field';
  const tracks: { track: HTMLElement; dir: number; tilt: number }[] = [];
  const cards: HTMLElement[] = [];

  pillars.forEach((pil, idx) => {
    const band = document.createElement('div');
    band.className = `s07-band s07-band-${idx + 1}`;
    band.innerHTML = `
      <div class="s07-band-head">
        <div class="s07-band-lbl">${pil.label}</div>
        <span class="s07-era-chip">${pil.era}</span>
      </div>
      <div class="s07-track s07-bento gpu"></div>
    `;
    const track = band.querySelector<HTMLElement>('.s07-track')!;
    pil.slice.forEach((cfg, ci) => {
      const heroCls = ci === 0 ? ' s07-bento-hero' : ` s07-bento-sub s07-bento-sub-${ci}`;
      const v = mk(cfg, { cls: `s07-card${heroCls} gpu` });
      track.appendChild(v.root);
      cards.push(v.root);
    });
    field.appendChild(band);
    tracks.push({ track, dir: pil.dir, tilt: pil.tilt });
  });

  el.appendChild(field);

  let lastP = 0.5;
  range(e, field, (p) => {
    lastP = p;
    const mob = e.vw < 900;
    const amp = mob ? 10 : 64;
    const shift = (p - 0.5) * amp;
    tracks.forEach((t) => {
      const tilt = mob ? 0 : t.tilt;
      t.track.style.transform = `translate3d(${(shift * t.dir).toFixed(1)}px,0,0) rotate3d(0,0,1,${tilt}deg)`;
    });
  });

  let curSkew = 0;
  e.subscribe((eng) => {
    if (!eng.isOn(el) || !eng.motion) return;
    const mob = eng.vw < 900;
    const amp = mob ? 10 : 64;
    const velGain = mob ? 0.07 : 0.16;
    const maxSkew = mob ? 2.2 : 4.5;
    const targetSkew = clamp(eng.vel * velGain, -maxSkew, maxSkew);
    if (Math.abs(targetSkew - curSkew) > 0.02 || Math.abs(curSkew) > 0.02) {
      curSkew += (targetSkew - curSkew) * 0.16;
      if (Math.abs(curSkew) < 0.03 && Math.abs(targetSkew) < 0.03) curSkew = 0;
      const tr = `translate3d(0,0,0) skewY(${curSkew.toFixed(2)}deg) rotate3d(0,1,0,${(curSkew * 0.85).toFixed(2)}deg)`;
      for (const c of cards) c.style.transform = tr;
      const shift = (lastP - 0.5) * amp;
      tracks.forEach((t) => {
        const tilt = mob ? 0 : t.tilt + curSkew * 0.12;
        t.track.style.transform = `translate3d(${(shift * t.dir).toFixed(1)}px,0,0) rotate3d(0,0,1,${tilt.toFixed(2)}deg)`;
      });
    }
  });

  e.cull(el, [...tracks.map((t) => t.track), ...cards]);
  return el;
}

/** Section 8: 3D Isometric Dossier Shelf */
function buildS08(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s08';
  el.appendChild(sectionHeader(sec, true));

  const stage = document.createElement('div');
  stage.className = 'stage s08-stage';
  stage.innerHTML = `
    <div class="s08-shelf">
      <div class="s08-spines" role="tablist" aria-label="Danh sách tổ chuyên môn"></div>
      <div class="s08-deck"></div>
    </div>
  `;
  const spinesEl = stage.querySelector<HTMLElement>('.s08-spines')!;
  const deckEl = stage.querySelector<HTMLElement>('.s08-deck')!;

  const spines: HTMLButtonElement[] = [];
  const plates: HTMLElement[] = [];

  sec.frames.forEach((cfg, i) => {
    const sp = document.createElement('button');
    sp.type = 'button';
    sp.className = 's08-spine gpu';
    sp.innerHTML = `<span class="s08-sp-no">0${i + 1}</span><span class="s08-sp-name">${cfg.caption}</span>`;
    spinesEl.appendChild(sp);
    spines.push(sp);

    const plate = document.createElement('div');
    plate.className = 's08-plate gpu';
    const v = mk(cfg, { cls: 's08-frame' });
    plate.appendChild(v.root);
    deckEl.appendChild(plate);
    plates.push(plate);
  });

  el.appendChild(stage);

  let stRef: ScrollTrigger | null = null;
  spines.forEach((sp, i) => {
    sp.addEventListener('click', () => {
      if (!stRef) return;
      const target = stRef.start + (stRef.end - stRef.start) * (i / Math.max(1, spines.length - 1));
      e.scrollTo(target, 0.9);
    });
  });

  let lastActive = -1;
  pin(
    e,
    stage,
    () => Math.round(e.vh * 2.8),
    (p) => {
      const idxF = p * (plates.length - 1);
      const active = Math.round(idxF);
      if (active !== lastActive) {
        lastActive = active;
        spines.forEach((s, i) => s.classList.toggle('is-active', i === active));
        if (e.vw < 900) {
          const sp = spines[active];
          if (sp) spinesEl.scrollLeft = Math.max(0, sp.offsetLeft - spinesEl.clientWidth / 2 + sp.offsetWidth / 2);
        }
      }

      const mob = e.vw < 900;
      const txStep = mob ? 42 : 110;
      plates.forEach((pl, i) => {
        const rel = i - idxF;
        const focus = ease(clamp(1 - Math.abs(rel) / 0.95));
        const rotY = clamp(rel * (mob ? -58 : -78), -86, 86);
        const tx = rel * txStep;
        const tz = focus * (mob ? 40 : 80) - Math.abs(rel) * (mob ? 90 : 140);
        const sc = (mob ? 0.84 : 0.78) + focus * (mob ? 0.16 : 0.22);
        pl.style.zIndex = String(Math.round(40 - Math.abs(rel) * 5));
        pl.style.transform = `translate3d(${tx.toFixed(1)}px,0,${tz.toFixed(1)}px) rotate3d(0,1,0,${rotY.toFixed(1)}deg) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
        pl.style.opacity = (0.14 + focus * 0.86).toFixed(3);
        pl.style.pointerEvents = focus > 0.55 ? 'auto' : 'none';
      });
    },
    () => {
      stRef = ScrollTrigger.getAll().find((s) => s.trigger === stage) ?? null;
    },
  );

  e.cull(el, plates);
  return el;
}

/** Section 9: 2.5D Infinite Decade Wall Dolly */
function buildS09(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s09';
  el.appendChild(sectionHeader(sec, true));

  const eras = ['1967 – 1977', '1977 – 1987', '1987 – 1997', '1997 – 2007', '2007 – 2017', '2017 – 2027'];
  const stage = document.createElement('div');
  stage.className = 'stage s09-stage';
  stage.innerHTML = `
    <div class="s09-rig">
      <div class="s09-spot gpu" aria-hidden="true"></div>
      <div class="s09-era-hud">
        <span class="s09-era-lbl">CHU KỲ 10 NĂM</span>
        <strong class="s09-era-val">${eras[0]}</strong>
      </div>
      <div class="s09-wall gpu"></div>
    </div>
  `;

  const wall = stage.querySelector<HTMLElement>('.s09-wall')!;
  const spot = stage.querySelector<HTMLElement>('.s09-spot')!;
  const eraVal = stage.querySelector<HTMLElement>('.s09-era-val')!;

  const cards = sec.frames.map((cfg, i) => {
    const col = document.createElement('div');
    col.className = 's09-col gpu';
    col.innerHTML = `<div class="s09-col-year">${cfg.date} · ${cfg.place}</div>`;
    const v = mk(cfg, { cls: 's09-frame' });
    col.appendChild(v.root);
    col.style.setProperty('--row-off', `${(i % 2 === 0 ? -1 : 1) * 24}px`);
    wall.appendChild(col);
    return col;
  });

  el.appendChild(stage);

  let step = 420;
  let lastEra = -1;
  const measureWall = () => {
    const mob = e.vw < 900;
    const colW = cards[0]?.offsetWidth || (mob ? 256 : 360);
    const gap = mob ? 20 : 56;
    wall.style.marginLeft = `-${Math.round(colW / 2)}px`;
    step = colW + gap;
  };

  pin(
    e,
    stage,
    () => Math.round(e.vh * 2.9),
    (p) => {
      const mob = e.vw < 900;
      const idxF = p * (cards.length - 1);
      const frac = idxF - Math.floor(idxF);
      const dollyZ = (mob ? -90 : -210) * Math.sin(Math.PI * frac);
      const panX = -idxF * step;
      const panY = Math.sin(p * Math.PI * 2) * (mob ? 10 : 22);
      wall.style.transform = `translate3d(${panX.toFixed(1)}px,${panY.toFixed(1)}px,${dollyZ.toFixed(1)}px)`;

      spot.style.transform = `translate3d(${(Math.sin(p * Math.PI * 3) * 60).toFixed(1)}px,${(Math.cos(p * Math.PI * 2) * 24).toFixed(1)}px,0)`;
      spot.style.opacity = (0.55 + Math.cos(Math.PI * frac * 2) * 0.2).toFixed(3);

      cards.forEach((c, i) => {
        const dist = Math.abs(i - idxF);
        const focus = ease(clamp(1 - dist / 1.1));
        const tz = focus * (mob ? 44 : 110) - dist * (mob ? 22 : 30);
        const sc = (mob ? 0.88 : 0.86) + focus * (mob ? 0.12 : 0.18);
        const rowY = mob ? '0px' : 'var(--row-off)';
        c.style.transform = `translate3d(0,${rowY},${tz.toFixed(1)}px) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
        c.style.opacity = (0.38 + focus * 0.62).toFixed(3);
      });

      const eraIdx = Math.min(eras.length - 1, Math.floor(p * eras.length));
      if (eraIdx !== lastEra) {
        lastEra = eraIdx;
        eraVal.textContent = eras[eraIdx];
      }
    },
    measureWall,
  );

  e.cull(el, [wall, spot, ...cards]);
  return el;
}

/** Section 10: Live Typographic Stencil Portal */
function buildS10(e: Engine, sec: SectionCfg, mk: MakeFrame): HTMLElement {
  const el = document.createElement('section');
  el.id = sec.id;
  el.className = 'sec sec-s10';
  el.appendChild(sectionHeader(sec, true));

  const portals = [
    { word: 'TRỞ VỀ', originChar: 0, oy: 0.68, frames: sec.frames.slice(0, 3) },
    { word: 'THANH XUÂN', originChar: 0, oy: 0.68, frames: sec.frames.slice(3, 6) },
    { word: '60 NĂM', originChar: 3, oy: 0.52, frames: sec.frames.slice(6, 8) },
  ];

  const stage = document.createElement('div');
  stage.className = 'stage s10-stage';

  const groups = portals.map((pt, gi) => {
    const layer = document.createElement('div');
    layer.className = `s10-portal s10-portal-${gi + 1} gpu`;

    const gallery = document.createElement('div');
    gallery.className = 's10-gallery gpu';
    pt.frames.forEach((cfg) => {
      const v = mk(cfg, { cls: 's10-frame' });
      gallery.appendChild(v.root);
    });

    const mask = document.createElement('div');
    mask.className = 's10-stencil gpu';
    const wordEl = document.createElement('div');
    wordEl.className = 's10-word';
    wordEl.innerHTML = [...pt.word]
      .map((ch, ci) => `<span class="s10-ch${ci === pt.originChar ? ' is-origin' : ''}">${ch === ' ' ? '&nbsp;' : ch}</span>`)
      .join('');
    mask.appendChild(wordEl);

    layer.appendChild(gallery);
    layer.appendChild(mask);
    stage.appendChild(layer);

    return { layer, gallery, mask, wordEl, oy: pt.oy };
  });

  el.appendChild(stage);

  const measureOrigins = () => {
    groups.forEach((g) => {
      const mRect = g.mask.getBoundingClientRect();
      const chEl = g.wordEl.querySelector<HTMLElement>('.is-origin');
      if (!chEl || !mRect.width || !mRect.height) return;
      const cRect = chEl.getBoundingClientRect();
      const ox = ((cRect.left + cRect.width * 0.5 - mRect.left) / mRect.width) * 100;
      const oy = ((cRect.top + cRect.height * g.oy - mRect.top) / mRect.height) * 100;
      g.mask.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;
    });
  };

  pin(
    e,
    stage,
    () => Math.round(e.vh * 3.4),
    (p) => {
      const n = groups.length;
      const prog = p * n;
      groups.forEach((g, i) => {
        const local = prog - i;
        if (local < -0.15 || local > 1.15) {
          g.layer.style.opacity = '0';
          g.layer.style.pointerEvents = 'none';
          return;
        }
        const enter = ease(clamp((local + 0.15) / 0.2));
        const exit = i === n - 1 ? 1 : ease(clamp((1.15 - local) / 0.18));
        const vis = Math.min(enter, exit);
        g.layer.style.opacity = vis.toFixed(3);
        g.layer.style.pointerEvents = local > 0.35 && local < 0.98 ? 'auto' : 'none';

        // Zoom stencil from 1x → 18x through the measured letter stroke, then fade out to reveal full alumni cards
        const zoomT = ease(clamp((local - 0.08) / 0.55));
        const sc = 1 + Math.pow(zoomT, 2.1) * 18;
        const maskAlpha = clamp(1 - (local - 0.45) / 0.2);
        g.mask.style.transform = `translate3d(0,0,0) scale3d(${sc.toFixed(3)},${sc.toFixed(3)},1)`;
        g.mask.style.opacity = maskAlpha.toFixed(3);

        const gSc = 0.92 + ease(clamp(local / 0.65)) * 0.08;
        g.gallery.style.transform = `translate3d(0,0,0) scale3d(${gSc.toFixed(3)},${gSc.toFixed(3)},1)`;
      });
    },
    measureOrigins,
  );

  e.cull(
    el,
    groups.flatMap((g) => [g.layer, g.gallery, g.mask]),
  );
  return el;
}

export function buildChapter2(e: Engine, mk: MakeFrame): HTMLElement {
  const wrap = chapterShell(2);
  const secs = SECTIONS.filter((s) => s.ch === 2);
  wrap.appendChild(buildS06(e, secs[0], mk));
  wrap.appendChild(buildS07(e, secs[1], mk));
  wrap.appendChild(buildS08(e, secs[2], mk));
  wrap.appendChild(
    buildBreathingInterlude(e, {
      ch: 2,
      tag: 'NHỊP NGHỈ · 60 NĂM TIẾP NỐI',
      quote: 'Sáu mươi mùa phượng đi qua — từng thế hệ thầy và trò bền bỉ nối dài mạch nguồn tri thức.',
      credit: 'Biên niên sử Hoàng Văn Thụ · 1967 – 2027',
    }),
  );
  wrap.appendChild(buildS09(e, secs[3], mk));
  wrap.appendChild(buildS10(e, secs[4], mk));
  return wrap;
}
