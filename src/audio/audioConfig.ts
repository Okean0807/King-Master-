import type { SeasonId } from '../data/worldConfig';

export type MusicThemeId = 'peace_day' | 'winter_night' | 'combat' | 'fair_feast' | 'triumph';

export type SfxId =
  | 'ui_click_wood'
  | 'ui_tab_iron'
  | 'ui_parchment'
  | 'ui_seal'
  | 'ui_error'
  | 'build_place'
  | 'build_complete'
  | 'coin_trade'
  | 'forge_anvil'
  | 'wood_chop'
  | 'decree_enact'
  | 'war_horn'
  | 'sword_clash'
  | 'shield_block'
  | 'arrow_volley'
  | 'cavalry_charge'
  | 'war_cry'
  | 'retreat_horn'
  | 'victory_fanfare'
  | 'defeat_toll'
  | 'church_bell'
  | 'pagan_drum'
  | 'disaster_alarm'
  | 'spy_caught'
  | 'achievement_unlock'
  | 'livestock_call';

export interface AudioSettings {
  readonly muted: boolean;
  readonly volume: number;
  readonly musicVolume: number;
  readonly ambienceVolume: number;
  readonly sfxVolume: number;
}

export const AUDIO_STORAGE_KEY = 'king-master-audio-v2';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  muted: false,
  volume: 0.6,
  musicVolume: 0.45,
  ambienceVolume: 0.5,
  sfxVolume: 0.7,
};

export const SFX_COOLDOWNS_MS: Readonly<Record<SfxId, number>> = {
  ui_click_wood: 80,
  ui_tab_iron: 85,
  ui_parchment: 120,
  ui_seal: 140,
  ui_error: 140,
  build_place: 100,
  build_complete: 150,
  coin_trade: 110,
  forge_anvil: 120,
  wood_chop: 120,
  decree_enact: 150,
  war_horn: 150,
  sword_clash: 110,
  shield_block: 110,
  arrow_volley: 130,
  cavalry_charge: 140,
  war_cry: 140,
  retreat_horn: 150,
  victory_fanfare: 150,
  defeat_toll: 150,
  church_bell: 150,
  pagan_drum: 130,
  disaster_alarm: 150,
  spy_caught: 150,
  achievement_unlock: 150,
  livestock_call: 140,
};

export const ALL_SFX_IDS: readonly SfxId[] = Object.keys(SFX_COOLDOWNS_MS) as SfxId[];

export function clampAudioGain(v: unknown, fallback = 0.6): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, Math.round(v * 100) / 100));
}

export function parseAudioSettings(raw: string | null): AudioSettings {
  if (!raw) return DEFAULT_AUDIO_SETTINGS;
  try {
    const p = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      muted: Boolean(p.muted),
      volume: clampAudioGain(p.volume, DEFAULT_AUDIO_SETTINGS.volume),
      musicVolume: clampAudioGain(p.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
      ambienceVolume: clampAudioGain(p.ambienceVolume, DEFAULT_AUDIO_SETTINGS.ambienceVolume),
      sfxVolume: clampAudioGain(p.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
    };
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

export function serializeAudioSettings(settings: AudioSettings): string {
  return JSON.stringify({
    muted: Boolean(settings.muted),
    volume: clampAudioGain(settings.volume, DEFAULT_AUDIO_SETTINGS.volume),
    musicVolume: clampAudioGain(settings.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
    ambienceVolume: clampAudioGain(settings.ambienceVolume, DEFAULT_AUDIO_SETTINGS.ambienceVolume),
    sfxVolume: clampAudioGain(settings.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
  });
}

export interface MusicContextInput {
  readonly inCombat: boolean;
  readonly isTriumph: boolean;
  readonly isFairOrFeast: boolean;
  readonly season: SeasonId;
  readonly isNight: boolean;
}

export function selectMusicTheme(ctx: MusicContextInput): MusicThemeId {
  if (ctx.inCombat) return 'combat';
  if (ctx.isTriumph) return 'triumph';
  if (ctx.isFairOrFeast) return 'fair_feast';
  if (ctx.season === 'winter' || ctx.isNight) return 'winter_night';
  return 'peace_day';
}

export interface AmbienceContextInput {
  readonly weather: import('../data/disastersConfig').WeatherId | 'storm' | 'blizzard' | 'snow';
  readonly season: SeasonId;
  readonly isNight: boolean;
  readonly hasWater: boolean;
  readonly isWildfire: boolean;
}

export interface AmbienceLayerLevels {
  readonly rain: number;
  readonly storm: number;
  readonly blizzard: number;
  readonly fire: number;
  readonly birds: number;
  readonly crickets: number;
  readonly water: number;
}

export function computeAmbienceMix(ctx: AmbienceContextInput): AmbienceLayerLevels {
  const rain = ctx.weather === 'rain' ? 0.55 : ctx.weather === 'storm' ? 0.75 : 0;
  const storm = ctx.weather === 'storm' || ctx.weather === 'snowstorm' ? 0.8 : 0;
  const blizzard =
    ctx.weather === 'blizzard' || ctx.weather === 'snow' || ctx.weather === 'snowstorm' ? 0.7 : 0;
  const fire = ctx.isWildfire ? 0.75 : 0;
  const calmWeather = rain === 0 && blizzard === 0 && !ctx.isWildfire;
  const birds = calmWeather && !ctx.isNight && (ctx.season === 'spring' || ctx.season === 'summer') ? 0.42 : 0;
  const crickets = calmWeather && ctx.isNight && ctx.season !== 'winter' ? 0.45 : 0;
  const water = ctx.hasWater ? 0.35 : 0;
  return { rain, storm, blizzard, fire, birds, crickets, water };
}

export function shouldThrottleSfx(
  lastPlayedMs: Map<SfxId, number>,
  id: SfxId,
  nowMs: number,
): boolean {
  const prev = lastPlayedMs.get(id) ?? -Infinity;
  const cooldown = SFX_COOLDOWNS_MS[id] ?? 100;
  if (nowMs - prev < cooldown) return true;
  lastPlayedMs.set(id, nowMs);
  return false;
}
