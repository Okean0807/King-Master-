import { audioEngine } from './audioEngine';
import {
  AUDIO_STORAGE_KEY,
  type AudioSettings,
  clampAudioGain,
  type MusicThemeId,
  parseAudioSettings,
  serializeAudioSettings,
  type SfxId,
} from './audioConfig';

export type { AudioSettings, MusicThemeId, SfxId };
export { AUDIO_STORAGE_KEY, audioEngine };

export interface AudioStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type SoundEventId =
  | 'uiClick'
  | 'buildPlace'
  | 'buildComplete'
  | 'coinTrade'
  | 'raidHorn'
  | 'combatClash'
  | 'seasonChange'
  | 'eventBell';

const LEGACY_MAP: Record<SoundEventId, SfxId> = {
  uiClick: 'ui_click_wood',
  buildPlace: 'build_place',
  buildComplete: 'build_complete',
  coinTrade: 'coin_trade',
  raidHorn: 'war_horn',
  combatClash: 'sword_clash',
  seasonChange: 'ui_parchment',
  eventBell: 'church_bell',
};

type SettingsListener = (next: AudioSettings) => void;

export class SoundEngine {
  private readonly listeners = new Set<SettingsListener>();
  private readonly customStorage: AudioStorageLike | null;
  private localSettings: AudioSettings;

  public constructor(storage?: AudioStorageLike) {
    this.customStorage = storage ?? null;
    if (this.customStorage) {
      this.localSettings = parseAudioSettings(this.customStorage.getItem(AUDIO_STORAGE_KEY));
    } else {
      this.localSettings = audioEngine.getSettings();
    }
  }

  public isAudioAvailable(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(
      window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext,
    );
  }

  public unlock(): boolean {
    if (!this.isAudioAvailable()) return false;
    audioEngine.bindUnlockHandlers();
    return true;
  }

  public getSettings(): AudioSettings {
    return this.customStorage ? this.localSettings : audioEngine.getSettings();
  }

  public subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(next: AudioSettings): AudioSettings {
    this.localSettings = next;
    if (this.customStorage) {
      this.customStorage.setItem(AUDIO_STORAGE_KEY, serializeAudioSettings(next));
    }
    for (const listener of this.listeners) {
      listener(next);
    }
    return next;
  }

  public toggleMuted(): AudioSettings {
    const cur = this.getSettings();
    const next = this.customStorage
      ? { ...cur, muted: !cur.muted }
      : audioEngine.setMuted(!cur.muted);
    return this.emit(next);
  }

  public setMuted(muted: boolean): AudioSettings {
    const cur = this.getSettings();
    const next = this.customStorage ? { ...cur, muted } : audioEngine.setMuted(muted);
    return this.emit(next);
  }

  public dispose(): void {
    this.listeners.clear();
    if (!this.customStorage) {
      audioEngine.dispose();
    }
  }

  public setVolume(nextVol: number): AudioSettings {
    const cur = this.getSettings();
    const clamped = clampAudioGain(nextVol, cur.volume);
    if (this.customStorage) {
      const next = {
        ...cur,
        volume: clamped,
        muted: clamped <= 0,
      };
      return this.emit(next);
    }
    audioEngine.setMuted(clamped <= 0);
    return this.emit(audioEngine.setVolume(clamped));
  }

  public setMusicVolume(nextVol: number): AudioSettings {
    const cur = this.getSettings();
    const next = this.customStorage
      ? { ...cur, musicVolume: clampAudioGain(nextVol, cur.musicVolume) }
      : audioEngine.setMusicVolume(nextVol);
    return this.emit(next);
  }

  public setAmbienceVolume(nextVol: number): AudioSettings {
    const cur = this.getSettings();
    const next = this.customStorage
      ? { ...cur, ambienceVolume: clampAudioGain(nextVol, cur.ambienceVolume) }
      : audioEngine.setAmbienceVolume(nextVol);
    return this.emit(next);
  }

  public setSfxVolume(nextVol: number): AudioSettings {
    const cur = this.getSettings();
    const next = this.customStorage
      ? { ...cur, sfxVolume: clampAudioGain(nextVol, cur.sfxVolume) }
      : audioEngine.setSfxVolume(nextVol);
    return this.emit(next);
  }

  public setThemeOverride(theme: MusicThemeId | null): void {
    if (!this.isAudioAvailable()) return;
    audioEngine.setThemeOverride(theme);
  }

  public getCurrentTheme(): MusicThemeId | null {
    return audioEngine.getCurrentTheme();
  }

  public play(id: SoundEventId | SfxId): boolean {
    if (!this.isAudioAvailable()) return false;
    const mapped: SfxId = id in LEGACY_MAP ? LEGACY_MAP[id as SoundEventId] : (id as SfxId);
    audioEngine.playSfx(mapped);
    return true;
  }
}

export const soundEngine = new SoundEngine();

export function playSound(id: SoundEventId | SfxId): void {
  soundEngine.play(id);
}
