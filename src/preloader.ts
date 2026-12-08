import { appLog } from './logger';

export interface PreloaderCtrl {
  setProgress(fraction: number, status?: string): void;
  finish(): void;
}

const START_YEAR = 1967;
const END_YEAR = 2027;

/**
 * Chronological Preloader (1967 → 2027):
 * Non-blocking archival reveal with animated year counter, hairline progress bar,
 * and a hard safety timeout so slow/rate-limited Drive requests never stall entry.
 */
export function mountPreloader(): PreloaderCtrl {
  const el = document.getElementById('preloader');
  if (!el) {
    return { setProgress() {}, finish() {} };
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const yearEl = el.querySelector<HTMLElement>('#pre-year');
  const barEl = el.querySelector<HTMLElement>('#pre-bar-fill');
  const statusEl = el.querySelector<HTMLElement>('#pre-status');

  let targetP = 0.08;
  let currentP = 0;
  let done = false;
  let finishing = false;
  let rafId = 0;
  const startedAt = performance.now();

  const paint = (p: number) => {
    const yr = Math.round(START_YEAR + (END_YEAR - START_YEAR) * p);
    if (yearEl) yearEl.textContent = String(yr);
    if (barEl) barEl.style.transform = `scale3d(${p.toFixed(4)},1,1)`;
  };

  const dismiss = () => {
    if (done) return;
    done = true;
    window.cancelAnimationFrame(rafId);
    paint(1);
    el.classList.add('is-done');
    el.setAttribute('aria-hidden', 'true');
    window.setTimeout(() => {
      el.remove();
    }, reduced ? 20 : 620);
  };

  if (reduced) {
    paint(1);
    return {
      setProgress(_f, status) {
        if (status && statusEl) statusEl.textContent = status;
      },
      finish() {
        dismiss();
      },
    };
  }

  const tick = (now: number) => {
    if (done) return;
    const elapsed = now - startedAt;
    // Gentle baseline crawl so counter feels alive while Drive manifest fetches
    const minAuto = Math.min(0.84, elapsed / 1350);
    const desired = finishing ? 1 : Math.max(targetP, minAuto);
    currentP += (desired - currentP) * (finishing ? 0.18 : 0.11);
    if (finishing && 1 - currentP < 0.008) {
      currentP = 1;
      paint(1);
      window.setTimeout(dismiss, 140);
      return;
    }
    paint(Math.min(1, currentP));
    rafId = window.requestAnimationFrame(tick);
  };

  paint(0);
  rafId = window.requestAnimationFrame(tick);

  // Hard safety ceiling (2.2s) so slow networks never block viewing
  const safetyTimer = window.setTimeout(() => {
    if (!done) {
      appLog.info('INIT', 'Mở trang ngay (tư liệu Drive tiếp tục tải nền)');
      finishing = true;
      targetP = 1;
    }
  }, 2200);

  return {
    setProgress(fraction: number, status?: string) {
      targetP = Math.max(targetP, Math.min(1, Math.max(0, fraction)));
      if (status && statusEl) statusEl.textContent = status;
    },
    finish() {
      window.clearTimeout(safetyTimer);
      if (done) return;
      targetP = 1;
      if (statusEl) statusEl.textContent = '1967 – 2027 · Sẵn sàng mở trang đầu';
      const minShowMs = 680;
      const wait = Math.max(0, minShowMs - (performance.now() - startedAt));
      window.setTimeout(() => {
        finishing = true;
      }, wait);
    },
  };
}
