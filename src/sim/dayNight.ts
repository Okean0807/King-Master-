import type { SeasonId } from '../data/worldConfig';

export type DayPhase =
  | 'dawn'
  | 'morning_shift'
  | 'midday_rest'
  | 'afternoon_shift'
  | 'evening_night';

export interface SeasonalDaySchedule {
  readonly dawnEnd: number;
  readonly morningEnd: number;
  readonly middayEnd: number;
  readonly nightStart: number;
  readonly daylightFraction: number;
  readonly nightFraction: number;
}

export interface DayNightState {
  readonly phase: DayPhase;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: '🌅' | '☀️' | '🌙';
  readonly isNight: boolean;
  readonly isMiddayRest: boolean;
  readonly daylightFraction: number;
  readonly nightFraction: number;
  readonly darkness: number;
  readonly warmTintAlpha: number;
  readonly hearthGlowIntensity: number;
  readonly outdoorColdMultiplier: number;
  readonly winterNightFirewoodMultiplier: number;
  readonly nightSleepRecoveryMultiplier: number;
}

export const SEASON_DAYLIGHT_SCHEDULE: Record<SeasonId, SeasonalDaySchedule> = {
  spring: {
    dawnEnd: 0.14,
    morningEnd: 0.45,
    middayEnd: 0.56,
    nightStart: 0.81,
    daylightFraction: 0.81,
    nightFraction: 0.19,
  },
  summer: {
    dawnEnd: 0.14,
    morningEnd: 0.45,
    middayEnd: 0.56,
    nightStart: 0.81,
    daylightFraction: 0.81,
    nightFraction: 0.19,
  },
  autumn: {
    dawnEnd: 0.14,
    morningEnd: 0.45,
    middayEnd: 0.56,
    nightStart: 0.81,
    daylightFraction: 0.81,
    nightFraction: 0.19,
  },
  winter: {
    dawnEnd: 0.14,
    morningEnd: 0.45,
    middayEnd: 0.56,
    nightStart: 0.62,
    daylightFraction: 0.62,
    nightFraction: 0.38,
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
  let shortLabel: string;
  let icon: '🌅' | '☀️' | '🌙';
  let darkness = 0;
  let warmTintAlpha = 0;

  if (p < 0.14) {
    phase = 'dawn';
    label = 'Рассвет';
    shortLabel = 'Рассвет';
    icon = '🌅';
    const t = p / 0.14;
    darkness = (1 - t) * 0.55;
    warmTintAlpha = Math.sin(t * Math.PI) * 0.18;
  } else if (p < 0.45) {
    phase = 'morning_shift';
    label = 'Утренняя смена';
    shortLabel = 'Утро';
    icon = '☀️';
    darkness = 0;
    warmTintAlpha = 0;
  } else if (p < 0.56) {
    phase = 'midday_rest';
    label = 'Полдень';
    shortLabel = 'Полдень';
    icon = '☀️';
    darkness = 0;
    warmTintAlpha = 0;
  } else if (p < 0.81) {
    phase = 'afternoon_shift';
    label = 'Дневная смена';
    shortLabel = 'День';
    icon = '☀️';
    if (p >= sched.nightStart) {
      const t = (p - sched.nightStart) / Math.max(0.05, 1 - sched.nightStart);
      darkness = 0.55 + Math.sin(t * Math.PI) * 0.35;
      icon = '🌙';
    } else if (p >= 0.74) {
      const t = (p - 0.74) / 0.07;
      darkness = t * 0.42;
      warmTintAlpha = Math.sin(t * Math.PI) * 0.18;
      icon = '🌅';
    }
  } else {
    phase = 'evening_night';
    label = 'Вечер и ночь';
    shortLabel = 'Ночь';
    icon = '🌙';
    const t = (p - 0.81) / 0.19;
    darkness = 0.58 + Math.sin(t * Math.PI) * 0.38;
    warmTintAlpha = p < 0.86 ? (1 - (p - 0.81) / 0.05) * 0.14 : 0;
  }

  const isNight = phase === 'evening_night' || p >= sched.nightStart;
  const isMiddayRest = phase === 'midday_rest';
  const hearthGlowIntensity = isNight ? 1 : phase === 'dawn' ? clamp01(darkness * 1.1) : 0;
  const outdoorColdMultiplier = isNight ? 1.35 : phase === 'dawn' ? 1.12 : 1;
  const winterNightFirewoodMultiplier = season === 'winter' && isNight ? 1.25 : 1;
  const nightSleepRecoveryMultiplier = isNight ? 1.25 : 1;

  return {
    phase,
    label,
    shortLabel,
    icon,
    isNight,
    isMiddayRest,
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

export function getTargetDayProgressForPhase(_season: SeasonId, target: 'day' | 'night'): number {
  return target === 'day' ? 0.3 : 0.88;
}
