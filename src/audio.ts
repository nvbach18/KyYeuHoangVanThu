import type { Engine } from './engine';
import { appLog } from './logger';

/**
 * Self-contained Web Audio API Ambient Felt-Piano & Warm Pad Synthesizer.
 * Muted by default; fades smoothly in/out when toggled by the user.
 * Zero external audio files — immune to 404s, CORS issues, or slow networks on GitHub Pages.
 */
class AmbientSoundtrack {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private stepTimer: number | null = null;
  private stepIdx = 0;
  private playing = false;
  private chapter = 0;

  // Nostalgic warm pentatonic chord progressions (frequencies in Hz)
  private readonly chords: readonly (readonly number[])[] = [
    [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
    [220.0, 261.63, 329.63, 392.0, 493.88],  // Am9
    [174.61, 220.0, 261.63, 329.63, 392.0],  // Fmaj7(9)
    [196.0, 246.94, 293.66, 392.0, 440.0],   // G6
  ];

  get isPlaying(): boolean {
    return this.playing;
  }

  setChapter(ch: number) {
    this.chapter = ch;
    if (!this.ctx || !this.filter || !this.playing) return;
    // Gently adapt tonal brightness per chapter: warm sepia -> deep indigo -> luminous dawn
    const cutoff = ch === 3 ? 1650 : ch === 2 ? 1120 : 1280;
    this.filter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.8);
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1280;
    filter.Q.value = 0.7;

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    filter.connect(master);
    master.connect(ctx.destination);

    this.ctx = ctx;
    this.filter = filter;
    this.master = master;
    return ctx;
  }

  private playNote(freq: number, delaySec: number, durationSec: number, vol: number, type: OscillatorType = 'triangle') {
    const ctx = this.ctx;
    const dest = this.filter;
    if (!ctx || !dest) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    // Soft felt-piano hammer attack + gentle nostalgic decay
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + durationSec + 0.05);
  }

  private triggerBar() {
    if (!this.playing || !this.ctx) return;
    const chord = this.chords[this.stepIdx % this.chords.length];
    this.stepIdx++;

    // Warm low-octave pad root
    this.playNote(chord[0] * 0.5, 0, 4.4, 0.14, 'sine');
    // Soft broken felt-piano arpeggio
    chord.forEach((hz, i) => {
      const jitter = i === 0 ? 0 : 0.42 * i + (i % 2) * 0.08;
      this.playNote(hz, jitter, 3.2, 0.068 - i * 0.006, 'triangle');
    });
    // Occasional delicate high bell overtone in Chapter III dawn
    if (this.chapter === 3) {
      this.playNote(chord[chord.length - 1] * 2, 1.5, 2.4, 0.025, 'sine');
    }
  }

  async toggle(): Promise<boolean> {
    if (this.playing) {
      this.stop();
      return false;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.master) {
      appLog.warn('AUDIO', 'Trình duyệt không hỗ trợ Web Audio API');
      return false;
    }
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    this.playing = true;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.exponentialRampToValueAtTime(0.32, now + 1.2);
    this.setChapter(this.chapter);

    this.triggerBar();
    this.stepTimer = window.setInterval(() => this.triggerBar(), 4200);
    appLog.ok('AUDIO', 'Đã bật nhạc nền piano không lời');
    return true;
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
      const ctxRef = this.ctx;
      window.setTimeout(() => {
        if (!this.playing && ctxRef.state === 'running') {
          ctxRef.suspend().catch(() => {});
        }
      }, 820);
    }
    appLog.info('AUDIO', 'Đã tắt nhạc nền');
  }
}

export function mountAudioToggle(e: Engine) {
  const btn = document.getElementById('audio-toggle') as HTMLButtonElement | null;
  if (!btn) return;

  const synth = new AmbientSoundtrack();
  btn.innerHTML = `
    <span class="au-bars" aria-hidden="true"><span></span><span></span><span></span></span>
    <span class="au-lbl">Âm thanh</span>
  `;

  btn.addEventListener('click', async () => {
    const on = await synth.toggle();
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Tắt nhạc nền piano nhẹ' : 'Bật nhạc nền piano nhẹ';
  });

  let lastCh = -1;
  e.subscribe((eng) => {
    if (eng.chapter !== lastCh) {
      lastCh = eng.chapter;
      synth.setChapter(eng.chapter);
    }
  });

  // Pause gracefully when browser tab becomes hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && synth.isPlaying) {
      synth.stop();
      btn.classList.remove('is-on');
      btn.setAttribute('aria-pressed', 'false');
    }
  });
}
