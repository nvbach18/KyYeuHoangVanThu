import { CHAPTERS, type Ch, type FrameCfg, type SectionCfg } from '../data';
import { clamp, ease, range, type Engine } from '../engine';
import { createFrame, type FrameHandlers, type FrameOpts, type FrameView } from '../frame';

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
    <div class="br-inner">
      <div class="br-paper gpu" aria-hidden="true"></div>
      <div class="br-line gpu" aria-hidden="true"></div>
      <div class="br-copy gpu">
        <span class="br-tag">CHUYỂN CHƯƠNG · I → II</span>
        <p class="br-text">Từ trang giấy lưu trữ 1967 sang đường kẻ kiến trúc 60 năm tiếp nối.</p>
      </div>
    </div>
  `;
  const paper = el.querySelector<HTMLElement>('.br-paper')!;
  const line = el.querySelector<HTMLElement>('.br-line')!;
  const copy = el.querySelector<HTMLElement>('.br-copy')!;

  range(e, el, (p) => {
    const t = ease(clamp(p));
    paper.style.transform = `translate3d(0,${(-t * 90).toFixed(1)}px,0) rotate3d(1,0,0,${(t * 28).toFixed(1)}deg) scale3d(${(1 - t * 0.14).toFixed(3)},${(1 - t * 0.35).toFixed(3)},1)`;
    paper.style.opacity = (1 - t * 0.85).toFixed(3);
    line.style.transform = `scale3d(${(0.15 + t * 0.85).toFixed(3)},1,1)`;
    line.style.opacity = (0.2 + t * 0.8).toFixed(3);
    copy.style.transform = `translate3d(0,${((0.5 - t) * 40).toFixed(1)}px,0)`;
  });

  e.cull(el, [paper, line, copy]);
  return el;
}

export function buildBridge23(e: Engine): HTMLElement {
  const el = document.createElement('section');
  el.id = 'bridge-23';
  el.className = 'bridge bridge-23';
  el.innerHTML = `
    <div class="br-inner br-persp">
      <div class="br-plane gpu" aria-hidden="true">
        <span></span><span></span><span></span><span></span>
      </div>
      <div class="br-beam gpu" aria-hidden="true"></div>
      <div class="br-copy gpu">
        <span class="br-tag">CHUYỂN CHƯƠNG · II → III</span>
        <p class="br-text">Mặt phẳng biên tập mở nghiêng thành không gian ánh sáng hướng về 2027.</p>
      </div>
    </div>
  `;
  const plane = el.querySelector<HTMLElement>('.br-plane')!;
  const beam = el.querySelector<HTMLElement>('.br-beam')!;
  const copy = el.querySelector<HTMLElement>('.br-copy')!;

  range(e, el, (p) => {
    const t = ease(clamp(p));
    plane.style.transform = `translate3d(0,0,${(t * 140 - 60).toFixed(1)}px) rotateX(${(t * 68).toFixed(1)}deg) scale3d(${(0.86 + t * 0.28).toFixed(3)},${(0.86 + t * 0.28).toFixed(3)},1)`;
    plane.style.opacity = (0.25 + Math.sin(t * Math.PI) * 0.75).toFixed(3);
    beam.style.transform = `translate3d(0,${((0.5 - t) * 60).toFixed(1)}px,0) scale3d(${(0.4 + t * 0.6).toFixed(3)},1,1)`;
    beam.style.opacity = (0.15 + t * 0.85).toFixed(3);
    copy.style.transform = `translate3d(0,${((0.5 - t) * 36).toFixed(1)}px,0)`;
  });

  e.cull(el, [plane, beam, copy]);
  return el;
}
