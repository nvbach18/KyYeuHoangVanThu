import { CHAPTERS, type Ch, type FrameCfg, type SectionCfg } from '../data';
import { clamp, ease, range, type Engine } from '../engine';
import { createFrame, type FrameHandlers, type FrameOpts, type FrameView } from '../frame';
import { mountClipExpandParallax, mountDirectionMarquee, mountKineticReveal } from '../motion';

export type MakeFrame = (cfg: FrameCfg, opts?: FrameOpts) => FrameView;

export function makeFactory(handlers: FrameHandlers, registry: Map<string, FrameView>): MakeFrame {
  return (cfg, opts) => {
    const view = createFrame(cfg, handlers, opts);
    registry.set(cfg.id, view);
    return view;
  };
}

export function chapterShell(ch: Ch): HTMLElement {
  const info = CHAPTERS[ch - 1];
  const wrap = document.createElement('div');
  wrap.id = `chapter${ch}`;
  wrap.className = `chapter chapter-${ch}`;
  wrap.dataset.chapter = String(ch);
  wrap.innerHTML = `
    <header class="ch-head">
      <div class="ch-head-grid">
        <div class="ch-head-main">
          <div class="ch-kicker">
            <span class="ch-badge">CHƯƠNG ${info.roman}</span>
            <span class="ch-year">${info.year}</span>
            <span class="ch-label">${info.label}</span>
          </div>
          <h2 class="ch-title">${info.name}</h2>
        </div>
        <div class="ch-head-aside">
          <div class="ch-span">MỤC ${info.span}</div>
          <p class="ch-summary">${info.summary}</p>
        </div>
      </div>
      <div class="ch-rule" aria-hidden="true"></div>
    </header>
  `;
  const head = wrap.querySelector<HTMLElement>('.ch-head')!;
  const summary = wrap.querySelector<HTMLElement>('.ch-summary')!;
  mountKineticReveal(summary, { trigger: head, start: 'top 86%', end: 'top 38%', minOpacity: 0.34 });
  return wrap;
}

export function sectionHeader(sec: SectionCfg, snap = false): HTMLElement {
  const head = document.createElement('header');
  head.className = `sec-head${snap ? ' snap-head' : ''}`;
  head.innerHTML = `
    <div class="sec-head-main">
      <div class="sec-meta">
        <span class="sec-no">${String(sec.no).padStart(2, '0')} / 15</span>
        <span class="sec-mech">${sec.mech}</span>
      </div>
      <h3 class="sec-title">${sec.title}</h3>
    </div>
    <p class="sec-note">${sec.note}</p>
  `;
  return head;
}

export function buildBridge12(e: Engine): HTMLElement {
  const el = document.createElement('section');
  el.id = 'bridge-12';
  el.className = 'bridge bridge-12';
  el.innerHTML = `
    <div class="br-portal gpu">
      <div class="br-bg-layer gpu" aria-hidden="true">
        <div class="br-paper gpu"></div>
      </div>
      <div class="br-marquee gpu" aria-hidden="true">
        <div class="br-marquee-track gpu">
          <span>KHỞI NGUỒN 1967</span><span class="mq-sep">✦</span>
          <span>CHUYỂN CHƯƠNG I → II</span><span class="mq-sep">✦</span>
          <span>TIẾP NỐI 60 NĂM</span><span class="mq-sep">✦</span>
          <span>HOÀNG VĂN THỤ</span><span class="mq-sep">✦</span>
        </div>
      </div>
      <div class="br-inner">
        <div class="br-line gpu" aria-hidden="true"></div>
        <div class="br-copy gpu">
          <span class="br-tag">CHUYỂN CHƯƠNG · I → II</span>
          <p class="br-text">Từ trang giấy lưu trữ 1967 sang đường kẻ kiến trúc 60 năm tiếp nối.</p>
        </div>
      </div>
    </div>
  `;
  const portal = el.querySelector<HTMLElement>('.br-portal')!;
  const bgLayer = el.querySelector<HTMLElement>('.br-bg-layer')!;
  const paper = el.querySelector<HTMLElement>('.br-paper')!;
  const marquee = el.querySelector<HTMLElement>('.br-marquee')!;
  const mqTrack = el.querySelector<HTMLElement>('.br-marquee-track')!;
  const line = el.querySelector<HTMLElement>('.br-line')!;
  const copy = el.querySelector<HTMLElement>('.br-copy')!;
  const text = el.querySelector<HTMLElement>('.br-text')!;

  mountClipExpandParallax({
    trigger: el,
    clipTarget: portal,
    insetX: 8,
    insetY: 11,
    radius: 26,
    scrub: 1,
    layers: [
      { el: bgLayer, yDesk: -64, yMob: -24, scaleFrom: 0.94, scaleTo: 1.05 },
      { el: marquee, yDesk: 36, yMob: 14 },
      { el: copy, yDesk: -28, yMob: -12 },
    ],
  });

  mountDirectionMarquee({ container: el, track: mqTrack, baseSpeed: 46 });
  mountKineticReveal(text, { trigger: el, start: 'top 78%', end: 'center 46%', minOpacity: 0.25 });

  range(e, el, (p) => {
    const t = ease(clamp(p));
    paper.style.transform = `rotate3d(1,0,0,${(t * 22).toFixed(1)}deg) scale3d(${(1 - t * 0.08).toFixed(3)},${(1 - t * 0.22).toFixed(3)},1)`;
    paper.style.opacity = (0.95 - t * 0.72).toFixed(3);
    line.style.transform = `scale3d(${(0.15 + t * 0.85).toFixed(3)},1,1)`;
    line.style.opacity = (0.2 + t * 0.8).toFixed(3);
  });

  e.cull(el, [portal, bgLayer, paper, marquee, mqTrack, line, copy]);
  return el;
}

export function buildBridge23(e: Engine): HTMLElement {
  const el = document.createElement('section');
  el.id = 'bridge-23';
  el.className = 'bridge bridge-23';
  el.innerHTML = `
    <div class="br-portal br-persp gpu">
      <div class="br-bg-layer gpu" aria-hidden="true">
        <div class="br-plane gpu">
          <span></span><span></span><span></span><span></span>
        </div>
      </div>
      <div class="br-marquee gpu" aria-hidden="true">
        <div class="br-marquee-track gpu">
          <span>TIẾP NỐI 1967 – 2027</span><span class="mq-sep">✦</span>
          <span>CHUYỂN CHƯƠNG II → III</span><span class="mq-sep">✦</span>
          <span>VƯƠN XA TƯƠNG LAI</span><span class="mq-sep">✦</span>
          <span>THPT HOÀNG VĂN THỤ</span><span class="mq-sep">✦</span>
        </div>
      </div>
      <div class="br-inner">
        <div class="br-beam gpu" aria-hidden="true"></div>
        <div class="br-copy gpu">
          <span class="br-tag">CHUYỂN CHƯƠNG · II → III</span>
          <p class="br-text">Mặt phẳng biên tập mở nghiêng thành không gian ánh sáng hướng về 2027.</p>
        </div>
      </div>
    </div>
  `;
  const portal = el.querySelector<HTMLElement>('.br-portal')!;
  const bgLayer = el.querySelector<HTMLElement>('.br-bg-layer')!;
  const plane = el.querySelector<HTMLElement>('.br-plane')!;
  const marquee = el.querySelector<HTMLElement>('.br-marquee')!;
  const mqTrack = el.querySelector<HTMLElement>('.br-marquee-track')!;
  const beam = el.querySelector<HTMLElement>('.br-beam')!;
  const copy = el.querySelector<HTMLElement>('.br-copy')!;
  const text = el.querySelector<HTMLElement>('.br-text')!;

  mountClipExpandParallax({
    trigger: el,
    clipTarget: portal,
    insetX: 8,
    insetY: 11,
    radius: 26,
    scrub: 1,
    layers: [
      { el: bgLayer, yDesk: -56, yMob: -20, scaleFrom: 0.94, scaleTo: 1.06 },
      { el: marquee, yDesk: 38, yMob: 16 },
      { el: copy, yDesk: -26, yMob: -10 },
    ],
  });

  mountDirectionMarquee({ container: el, track: mqTrack, baseSpeed: 50 });
  mountKineticReveal(text, { trigger: el, start: 'top 78%', end: 'center 46%', minOpacity: 0.28 });

  range(e, el, (p) => {
    const t = ease(clamp(p));
    plane.style.transform = `translate3d(0,0,${(t * 140 - 60).toFixed(1)}px) rotateX(${(t * 64).toFixed(1)}deg) scale3d(${(0.88 + t * 0.24).toFixed(3)},${(0.88 + t * 0.24).toFixed(3)},1)`;
    plane.style.opacity = (0.28 + Math.sin(t * Math.PI) * 0.72).toFixed(3);
    beam.style.transform = `scale3d(${(0.35 + t * 0.65).toFixed(3)},1,1)`;
    beam.style.opacity = (0.18 + t * 0.82).toFixed(3);
  });

  e.cull(el, [portal, bgLayer, plane, marquee, mqTrack, beam, copy]);
  return el;
}
