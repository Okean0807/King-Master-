import type { SeasonId } from '../data/worldConfig';

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface SeasonalDaySchedule {
  readonly dawnEnd: number;
  readonly duskStart: number;
  readonly nightStart: number;
  readonly daylightFraction: number;
  readonly nightFraction: number;
}

export interface DayNightState {
  readonly phase: DayPhase;
  readonly label: string;
  readonly icon: '🌅' | '☀️' | '🌙';
  readonly isNight: boolean;
  readonly daylightFraction: number;
  readonly nightFraction: number;
  readonly darkness: number;
  readonly warmTintAlpha: number;
  readonly hearthGlowIntensity: number;
  readonly outdoorColdMultiplier: number;
  readonly winterNightFirewoodMultiplier: number;
  readonly nightSleepRecoveryMultiplier: number;
}

/**
 * Seasonal daylight schedules for Northern Saxony (52°N):
 * - Summer: short night (~22% of day), long daylight (~78%).
 * - Spring / Autumn: balanced (~26% night, ~74% daylight — matches baseline sleep schedule).
 * - Winter: long night (~45% of day), short daylight (~55%).
 */
export const SEASON_DAYLIGHT_SCHEDULE: Record<SeasonId, SeasonalDaySchedule> = {
  spring: {
    dawnEnd: 0.08,
    duskStart: 0.68,
    nightStart: 0.74,
    daylightFraction: 0.74,
    nightFraction: 0.26,
  },
  summer: {
    dawnEnd: 0.06,
    duskStart: 0.72,
    nightStart: 0.78,
    daylightFraction: 0.78,
    nightFraction: 0.22,
  },
  autumn: {
    dawnEnd: 0.08,
    duskStart: 0.68,
    nightStart: 0.74,
    daylightFraction: 0.74,
    nightFraction: 0.26,
  },
  winter: {
    dawnEnd: 0.1,
    duskStart: 0.47,
    nightStart: 0.55,
    daylightFraction: 0.55,
    nightFraction: 0.45,
  },
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function getDayNightState(season: SeasonId, dayProgress: number): DayNightState {
  const p = clamp01(dayProgress);
  const sched = SEASON_DAYLIGHT_SCHEDULE[season];

  let phase: DayPhase;
  let label: string;
  let icon: '🌅' | '☀️' | '🌙';
  let darkness = 0;
  let warmTintAlpha = 0;

  if (p < sched.dawnEnd) {
    phase = 'dawn';
    label = 'Рассвет';
    icon = '🌅';
    const t = p / Math.max(0.01, sched.dawnEnd);
    darkness = (1 - t) * 0.55;
    warmTintAlpha = Math.sin(t * Math.PI) * 0.18;
  } else if (p < sched.duskStart) {
    phase = 'day';
    label = 'День';
    icon = '☀️';
    darkness = 0;
    warmTintAlpha = 0;
  } else if (p < sched.nightStart) {
    phase = 'dusk';
    label = 'Закат';
    icon = '🌅';
    const t = (p - sched.duskStart) / Math.max(0.01, sched.nightStart - sched.duskStart);
    darkness = t * 0.65;
    warmTintAlpha = Math.sin(t * Math.PI) * 0.22;
  } else {
    phase = 'night';
    label = 'Ночь';
    icon = '🌙';
    const nightLen = Math.max(0.05, 1 - sched.nightStart);
    const t = (p - sched.nightStart) / nightLen;
    // Deepest twilight in mid-night, easing slightly near dawn
    const arch = Math.sin(t * Math.PI);
    darkness = 0.65 + arch * 0.35;
    warmTintAlpha = 0;
  }

  const isNight = phase === 'night';
  const hearthGlowIntensity = isNight ? 1 : phase === 'dusk' || phase === 'dawn' ? clamp01(darkness * 1.1) : 0;
  const outdoorColdMultiplier = isNight ? 1.35 : phase === 'dawn' || phase === 'dusk' ? 1.12 : 1;
  const winterNightFirewoodMultiplier = season === 'winter' && isNight ? 1.25 : 1;
  const nightSleepRecoveryMultiplier = isNight ? 1.25 : 1;

  return {
    phase,
    label,
    icon,
    isNight,
    daylightFraction: sched.daylightFraction,
    nightFraction: sched.nightFraction,
    darkness: Math.round(darkness * 1000) / 1000,
    warmTintAlpha: Math.round(warmTintAlpha * 1000) / 1000,
    hearthGlowIntensity: Math.round(hearthGlowIntensity * 1000) / 1000,
    outdoorColdMultiplier,
    winterNightFirewoodMultiplier,
    nightSleepRecoveryMultiplier,
  };
}

export function getTargetDayProgressForPhase(season: SeasonId, target: 'day' | 'night'): number {
  const sched = SEASON_DAYLIGHT_SCHEDULE[season];
  if (target === 'day') {
    return Math.round(((sched.dawnEnd + sched.duskStart) * 0.5) * 1000) / 1000;
  }
  return Math.round(((sched.nightStart + 1) * 0.5) * 1000) / 1000;
}
