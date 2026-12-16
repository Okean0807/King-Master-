import { AmbienceSynth } from './ambienceSynth';
import { AudioAssetLoader } from './audioAssetLoader';
import {
  AUDIO_STORAGE_KEY,
  type AmbienceContextInput,
  type AudioSettings,
  clampAudioGain,
  computeAmbienceMix,
  DEFAULT_AUDIO_SETTINGS,
  type MusicContextInput,
  type MusicThemeId,
  parseAudioSettings,
  selectMusicTheme,
  serializeAudioSettings,
  type SfxId,
  shouldThrottleSfx,
} from './audioConfig';
import { MusicComposer } from './musicComposer';
import { playProceduralSfx } from './sfxLibrary';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private readonly loader = new AudioAssetLoader();
  private readonly music = new MusicComposer();
  private readonly ambience = new AmbienceSynth();
  private readonly lastPlayedMs = new Map<SfxId, number>();

  private settings: AudioSettings = this.loadInitialSettings();
  private unlockBound = false;
  private isHidden = false;
  private manualThemeOverride: MusicThemeId | null = null;
  private lastWorldMusic: MusicContextInput | null = null;
  private lastWorldAmbience: AmbienceContextInput | null = null;

  private loadInitialSettings(): AudioSettings {
    if (typeof window === 'undefined') return DEFAULT_AUDIO_SETTINGS;
    try {
      const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) return parseAudioSettings(raw);
      // Migrate legacy v1 settings if present
      const legacy = window.localStorage.getItem('king-master-audio-v1');
      if (legacy) return parseAudioSettings(legacy);
    } catch {
      /* ignore storage errors */
    }
    return DEFAULT_AUDIO_SETTINGS;
  }

  private persistSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(AUDIO_STORAGE_KEY, serializeAudioSettings(this.settings));
    } catch {
      /* ignore storage errors */
    }
  }

  public getSettings(): AudioSettings {
    return this.settings;
  }

  public setMuted(muted: boolean): AudioSettings {
    this.settings = { ...this.settings, muted };
    this.persistSettings();
    this.applyGains();
    return this.settings;
  }

  public setVolume(volume: number): AudioSettings {
    this.settings = { ...this.settings, volume: clampAudioGain(volume, this.settings.volume) };
    this.persistSettings();
    this.applyGains();
    return this.settings;
  }

  public setMusicVolume(musicVolume: number): AudioSettings {
    this.settings = {
      ...this.settings,
      musicVolume: clampAudioGain(musicVolume, this.settings.musicVolume),
    };
    this.persistSettings();
    this.applyGains();
    return this.settings;
  }

  public setAmbienceVolume(ambienceVolume: number): AudioSettings {
    this.settings = {
      ...this.settings,
      ambienceVolume: clampAudioGain(ambienceVolume, this.settings.ambienceVolume),
    };
    this.persistSettings();
    this.applyGains();
    return this.settings;
  }

  public setSfxVolume(sfxVolume: number): AudioSettings {
    this.settings = {
      ...this.settings,
      sfxVolume: clampAudioGain(sfxVolume, this.settings.sfxVolume),
    };
    this.persistSettings();
    this.applyGains();
    return this.settings;
  }

  public bindUnlockHandlers(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;

    const unlock = (): void => {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().then(() => {
          this.syncActiveAudioAfterUnlock();
        });
      } else {
        this.syncActiveAudioAfterUnlock();
      }
      void this.loader.loadManifest();
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        this.isHidden = document.visibilityState === 'hidden';
        this.applyGains();
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.15;

    const master = ctx.createGain();
    const music = ctx.createGain();
    const ambience = ctx.createGain();
    const sfx = ctx.createGain();

    music.connect(master);
    ambience.connect(master);
    sfx.connect(master);
    master.connect(compressor);
    compressor.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = master;
    this.musicGain = music;
    this.ambienceGain = ambience;
    this.sfxGain = sfx;
    this.noiseBuffer = this.createNoiseBuffer(ctx);
    this.applyGains();
    return ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.ambienceGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const masterTarget = this.settings.muted || this.isHidden ? 0 : this.settings.volume;
    this.masterGain.gain.setTargetAtTime(masterTarget, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, now, 0.05);
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambienceVolume, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.05);
  }

  private syncActiveAudioAfterUnlock(): void {
    if (!this.ctx || !this.musicGain || !this.ambienceGain || !this.noiseBuffer) return;
    if (this.manualThemeOverride) {
      this.music.setTheme(this.ctx, this.musicGain, this.manualThemeOverride, this.loader);
    } else if (this.lastWorldMusic) {
      const theme = selectMusicTheme(this.lastWorldMusic);
      this.music.setTheme(this.ctx, this.musicGain, theme, this.loader);
    }
    if (this.lastWorldAmbience) {
      const mix = computeAmbienceMix(this.lastWorldAmbience);
      this.ambience.update(this.ctx, this.ambienceGain, this.noiseBuffer, mix);
    }
  }

  public syncWorldAudio(musicInput: MusicContextInput, ambienceInput: AmbienceContextInput): void {
    this.lastWorldMusic = musicInput;
    this.lastWorldAmbience = ambienceInput;

    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.musicGain) {
      const theme = this.manualThemeOverride ?? selectMusicTheme(musicInput);
      this.music.setTheme(this.ctx, this.musicGain, theme, this.loader);
    }
    if (this.ambienceGain && this.noiseBuffer) {
      const mix = computeAmbienceMix(ambienceInput);
      this.ambience.update(this.ctx, this.ambienceGain, this.noiseBuffer, mix);
    }
  }

  public setThemeOverride(theme: MusicThemeId | null): void {
    this.manualThemeOverride = theme;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const target = theme ?? (this.lastWorldMusic ? selectMusicTheme(this.lastWorldMusic) : 'peace_day');
    this.music.setTheme(ctx, this.musicGain, target, this.loader);
  }

  public getCurrentTheme(): MusicThemeId | null {
    return this.music.getCurrentTheme();
  }

  public playSfx(id: SfxId): void {
    if (this.settings.muted || this.settings.volume <= 0 || this.settings.sfxVolume <= 0) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (shouldThrottleSfx(this.lastPlayedMs, id, nowMs)) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const extUrl = this.loader.getBufferUrlForSfx(id);
    if (extUrl) {
      const sfxGain = this.sfxGain;
      const noiseBuf = this.noiseBuffer;
      void this.loader.getOrFetchBuffer(ctx, extUrl).then((buf) => {
        if (buf) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = 0.95 + Math.random() * 0.1;
          src.connect(sfxGain);
          src.start();
        } else {
          playProceduralSfx(ctx, sfxGain, noiseBuf, id);
        }
      });
      return;
    }

    playProceduralSfx(ctx, this.sfxGain, this.noiseBuffer, id);
  }

  public dispose(): void {
    this.ambience.dispose();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioEngine = new AudioEngine();
