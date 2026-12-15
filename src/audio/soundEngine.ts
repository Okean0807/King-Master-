export type SoundEventId =
  | 'uiClick'
  | 'buildPlace'
  | 'buildComplete'
  | 'coinTrade'
  | 'raidHorn'
  | 'combatClash'
  | 'seasonChange'
  | 'eventBell';

export interface AudioSettings {
  readonly muted: boolean;
  readonly volume: number;
}

export interface AudioStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const AUDIO_STORAGE_KEY = 'king-master-audio-v1';

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  muted: false,
  volume: 0.55,
};

const EVENT_COOLDOWN_MS: Readonly<Record<SoundEventId, number>> = {
  uiClick: 35,
  buildPlace: 90,
  buildComplete: 220,
  coinTrade: 110,
  raidHorn: 1200,
  combatClash: 1500,
  seasonChange: 800,
  eventBell: 500,
};

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_AUDIO_SETTINGS.volume;
  return Math.max(0, Math.min(1, Math.round(v * 100) / 100));
}

function getDefaultStorage(): AudioStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function resolveAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as WebkitWindow;
  return typeof AudioContext !== 'undefined'
    ? AudioContext
    : typeof w.webkitAudioContext !== 'undefined'
      ? w.webkitAudioContext
      : null;
}

export class SoundEngine {
  private readonly storage: AudioStorageLike | null;
  private settings: AudioSettings;
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly lastPlayedAt = new Map<SoundEventId, number>();
  private readonly listeners = new Set<(next: AudioSettings) => void>();

  public constructor(storage?: AudioStorageLike | null) {
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.settings = this.readSettings();
  }

  private readSettings(): AudioSettings {
    if (!this.storage) return DEFAULT_AUDIO_SETTINGS;
    try {
      const raw = this.storage.getItem(AUDIO_STORAGE_KEY);
      if (!raw) return DEFAULT_AUDIO_SETTINGS;
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        muted: Boolean(parsed.muted),
        volume: clampVolume(typeof parsed.volume === 'number' ? parsed.volume : DEFAULT_AUDIO_SETTINGS.volume),
      };
    } catch {
      return DEFAULT_AUDIO_SETTINGS;
    }
  }

  private persistSettings(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore restricted storage environments
    }
  }

  private emitSettings(): void {
    for (const listener of this.listeners) {
      listener(this.settings);
    }
  }

  public getSettings(): AudioSettings {
    return this.settings;
  }

  public isAudioAvailable(): boolean {
    return resolveAudioContextCtor() !== null;
  }

  public subscribe(listener: (next: AudioSettings) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setMuted(muted: boolean): AudioSettings {
    if (this.settings.muted === muted) return this.settings;
    this.settings = { ...this.settings, muted };
    this.persistSettings();
    this.emitSettings();
    return this.settings;
  }

  public toggleMuted(): AudioSettings {
    return this.setMuted(!this.settings.muted);
  }

  public setVolume(volume: number): AudioSettings {
    const nextVol = clampVolume(volume);
    const nextMuted = nextVol <= 0 ? true : this.settings.muted && nextVol > 0 ? false : this.settings.muted;
    if (this.settings.volume === nextVol && this.settings.muted === nextMuted) return this.settings;
    this.settings = { muted: nextMuted, volume: nextVol };
    this.persistSettings();
    this.emitSettings();
    return this.settings;
  }

  public unlock(): boolean {
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return false;
    try {
      if (!this.ctx) {
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Ignore autoplay restriction rejections prior to user gesture
        });
      }
      return true;
    } catch {
      return false;
    }
  }

  public dispose(): void {
    this.listeners.clear();
    this.lastPlayedAt.clear();
    this.noiseBuffer = null;
    const target = this.ctx;
    this.ctx = null;
    if (target && target.state !== 'closed') void target.close().catch(() => {});
  }

  public play(event: SoundEventId): boolean {
    if (this.settings.muted || this.settings.volume <= 0) return false;
    const nowMs = Date.now();
    if (nowMs - (this.lastPlayedAt.get(event) ?? 0) < EVENT_COOLDOWN_MS[event]) return false;
    if (!this.ctx && !this.unlock()) return false;
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return false;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});

    this.lastPlayedAt.set(event, nowMs);
    const vol = this.settings.volume;
    const t = ctx.currentTime + 0.004;
    try {
      switch (event) {
        case 'uiClick': this.synthUiClick(ctx, t, vol); break;
        case 'buildPlace': this.synthBuildPlace(ctx, t, vol); break;
        case 'buildComplete': this.synthBuildComplete(ctx, t, vol); break;
        case 'coinTrade': this.synthCoinTrade(ctx, t, vol); break;
        case 'raidHorn': this.synthRaidHorn(ctx, t, vol); break;
        case 'combatClash': this.synthCombatClash(ctx, t, vol); break;
        case 'seasonChange': this.synthBell(ctx, t, vol * 0.24, 330, 495, 0.85); break;
        case 'eventBell': this.synthBell(ctx, t, vol * 0.22, 440, 659, 0.62); break;
      }
      return true;
    } catch {
      return false;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 0x51a7c3d1;
    for (let i = 0; i < len; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    filterHz?: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (filterHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    peakGain: number,
    filterType: BiquadFilterType,
    freqHz: number,
    q = 1.2,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqHz, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private synthUiClick(ctx: AudioContext, t: number, vol: number): void {
    this.playTone(ctx, 'triangle', 185, 92, t, 0.045, vol * 0.14, 650);
    this.playNoiseBurst(ctx, t, 0.03, vol * 0.07, 'bandpass', 720, 1.4);
  }

  private synthBuildPlace(ctx: AudioContext, t: number, vol: number): void {
    this.playTone(ctx, 'triangle', 142, 66, t, 0.09, vol * 0.22, 520);
    this.playNoiseBurst(ctx, t, 0.075, vol * 0.14, 'lowpass', 950, 0.9);
  }

  private synthBuildComplete(ctx: AudioContext, t: number, vol: number): void {
    this.playTone(ctx, 'triangle', 165, 84, t, 0.08, vol * 0.2, 700);
    this.playNoiseBurst(ctx, t, 0.05, vol * 0.11, 'bandpass', 1100, 1.6);
    this.playTone(ctx, 'triangle', 220, 118, t + 0.11, 0.11, vol * 0.22, 920);
    this.playTone(ctx, 'sine', 440, 440, t + 0.11, 0.18, vol * 0.08);
  }

  private synthCoinTrade(ctx: AudioContext, t: number, vol: number): void {
    this.playTone(ctx, 'sine', 2480, 2410, t, 0.14, vol * 0.11);
    this.playTone(ctx, 'sine', 3720, 3640, t + 0.045, 0.16, vol * 0.085);
  }

  private synthRaidHorn(ctx: AudioContext, t: number, vol: number): void {
    this.playTone(ctx, 'sawtooth', 116, 110, t, 0.72, vol * 0.16, 420);
    this.playTone(ctx, 'triangle', 174, 165, t + 0.03, 0.66, vol * 0.1, 480);
  }

  private synthCombatClash(ctx: AudioContext, t: number, vol: number): void {
    this.playNoiseBurst(ctx, t, 0.095, vol * 0.09, 'bandpass', 2350, 3.2);
    this.playTone(ctx, 'triangle', 1380, 920, t, 0.11, vol * 0.07, 2600);
  }

  private synthBell(
    ctx: AudioContext,
    t: number,
    peakGain: number,
    baseHz: number,
    overtoneHz: number,
    duration: number,
  ): void {
    this.playTone(ctx, 'sine', baseHz, baseHz * 0.996, t, duration, peakGain);
    this.playTone(ctx, 'sine', overtoneHz, overtoneHz * 0.995, t, duration * 0.72, peakGain * 0.45);
  }
}

export const soundEngine = new SoundEngine();

export function playSound(event: SoundEventId): boolean {
  return soundEngine.play(event);
}
