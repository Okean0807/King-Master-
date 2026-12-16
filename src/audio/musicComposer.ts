import type { AudioAssetLoader } from './audioAssetLoader';
import type { MusicThemeId } from './audioConfig';

const DORIAN_D = [293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33];
const MINOR_D = [220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0];
const FEAST_G = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99];
const TRIUMPH_C = [261.63, 329.63, 392.0, 523.25, 659.25];

export class MusicComposer {
  private currentTheme: MusicThemeId | null = null;
  private stepIdx = 0;
  private timerId: number | null = null;
  private activeLayerGain: GainNode | null = null;
  private activeBufferSrc: AudioBufferSourceNode | null = null;

  public getCurrentTheme(): MusicThemeId | null {
    return this.currentTheme;
  }

  public setTheme(
    ctx: AudioContext,
    musicBus: GainNode,
    theme: MusicThemeId,
    loader: AudioAssetLoader,
  ): void {
    if (this.currentTheme === theme && this.timerId !== null) return;
    this.currentTheme = theme;
    this.stepIdx = 0;

    // 2-second crossfade out of previous theme layer
    const now = ctx.currentTime;
    if (this.activeLayerGain) {
      const oldGain = this.activeLayerGain;
      const oldSrc = this.activeBufferSrc;
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setValueAtTime(oldGain.gain.value, now);
      oldGain.gain.linearRampToValueAtTime(0.0001, now + 2.0);
      window.setTimeout(() => {
        try { oldSrc?.stop(); } catch { /* ignore */ }
        oldGain.disconnect();
      }, 2150);
    }
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }

    const layerGain = ctx.createGain();
    layerGain.gain.setValueAtTime(0.0001, now);
    layerGain.gain.linearRampToValueAtTime(1.0, now + 2.0);
    layerGain.connect(musicBus);
    this.activeLayerGain = layerGain;
    this.activeBufferSrc = null;

    const extUrl = loader.getBufferUrlForMusic(theme);
    if (extUrl) {
      void loader.getOrFetchBuffer(ctx, extUrl).then((buf) => {
        if (!buf || this.currentTheme !== theme || this.activeLayerGain !== layerGain) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(layerGain);
        src.start();
        this.activeBufferSrc = src;
        if (this.timerId !== null) {
          window.clearInterval(this.timerId);
          this.timerId = null;
        }
      });
    }

    const intervalMs = theme === 'combat' ? 380 : theme === 'fair_feast' ? 340 : theme === 'winter_night' ? 850 : 540;
    this.playStep(ctx, layerGain, theme);
    this.timerId = window.setInterval(() => {
      if (ctx.state === 'running' && this.activeLayerGain === layerGain) {
        this.playStep(ctx, layerGain, theme);
      }
    }, intervalMs);
  }

  public stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    try { this.activeBufferSrc?.stop(); } catch { /* ignore */ }
    this.activeLayerGain?.disconnect();
    this.activeLayerGain = null;
    this.activeBufferSrc = null;
    this.currentTheme = null;
  }

  private playNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    dur: number,
    peak: number,
    type: OscillatorType = 'triangle',
  ): void {
    const t = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private playStep(ctx: AudioContext, dest: AudioNode, theme: MusicThemeId): void {
    const step = this.stepIdx;
    this.stepIdx += 1;

    if (theme === 'peace_day') {
      if (step % 8 === 0) this.playNote(ctx, dest, 146.83, 3.6, 0.08, 'sine'); // soft D3 bourdon
      const note = DORIAN_D[(step * 3 + (step % 4)) % DORIAN_D.length];
      if (step % 2 === 0 || step % 5 === 0) this.playNote(ctx, dest, note, 0.75, 0.09, 'triangle');
      if (step % 12 === 4) this.playNote(ctx, dest, note * 2, 1.1, 0.04, 'sine'); // flute accent
    } else if (theme === 'winter_night') {
      if (step % 6 === 0) this.playNote(ctx, dest, 110.0, 4.2, 0.09, 'sine'); // deep A2 drone
      if (step % 3 === 0) {
        const note = MINOR_D[(step * 2) % MINOR_D.length];
        this.playNote(ctx, dest, note, 1.4, 0.06, 'sine');
      }
    } else if (theme === 'combat') {
      const accent = step % 4 === 0 ? 0.22 : step % 2 === 0 ? 0.14 : 0.08;
      this.playNote(ctx, dest, step % 4 === 0 ? 78 : 96, 0.22, accent, 'sine'); // war drum
      if (step % 16 === 0) this.playNote(ctx, dest, 146.83, 0.9, 0.09, 'sawtooth'); // horn accent
    } else if (theme === 'fair_feast') {
      if (step % 4 === 0) this.playNote(ctx, dest, 196.0, 0.5, 0.11, 'triangle');
      const note = FEAST_G[(step * 2 + (step % 3)) % FEAST_G.length];
      this.playNote(ctx, dest, note, 0.32, 0.10, 'triangle');
    } else if (theme === 'triumph') {
      const note = TRIUMPH_C[step % TRIUMPH_C.length];
      this.playNote(ctx, dest, note, 0.95, 0.12, 'triangle');
      if (step % 4 === 0) this.playNote(ctx, dest, 130.81, 1.8, 0.10, 'sine');
    }
  }
}
