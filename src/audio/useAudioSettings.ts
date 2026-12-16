import { useEffect, useState } from 'react';
import { BIOMES_CONFIG, DEFAULT_BIOME_ID } from '../data/biomesConfig';
import { getDayNightState } from '../sim/dayNight';
import { getActiveDisaster, getWeather } from '../sim/disasterTypes';
import type { CalendarState } from '../sim/engine';
import type { SettlementState } from '../sim/settlement';
import { audioEngine, playSound, soundEngine, type AudioSettings } from './soundEngine';

export function useAudioSettings(): {
  readonly muted: boolean;
  readonly volume: number;
  readonly musicVolume: number;
  readonly ambienceVolume: number;
  readonly sfxVolume: number;
  readonly toggleMuted: () => void;
  readonly setVolume: (next: number) => void;
  readonly setMusicVolume: (next: number) => void;
  readonly setAmbienceVolume: (next: number) => void;
  readonly setSfxVolume: (next: number) => void;
} {
  const [settings, setSettings] = useState<AudioSettings>(() => soundEngine.getSettings());

  useEffect(() => {
    setSettings(soundEngine.getSettings());
    return soundEngine.subscribe(setSettings);
  }, []);

  return {
    muted: settings.muted,
    volume: settings.volume,
    musicVolume: settings.musicVolume,
    ambienceVolume: settings.ambienceVolume,
    sfxVolume: settings.sfxVolume,
    toggleMuted: () => {
      soundEngine.unlock();
      const next = soundEngine.toggleMuted();
      if (!next.muted) playSound('ui_click_wood');
    },
    setVolume: (next: number) => {
      soundEngine.unlock();
      soundEngine.setVolume(next);
    },
    setMusicVolume: (next: number) => {
      soundEngine.unlock();
      soundEngine.setMusicVolume(next);
    },
    setAmbienceVolume: (next: number) => {
      soundEngine.unlock();
      soundEngine.setAmbienceVolume(next);
    },
    setSfxVolume: (next: number) => {
      soundEngine.unlock();
      soundEngine.setSfxVolume(next);
    },
  };
}

export function syncWorldAudioState(
  calendar: CalendarState,
  settlement: SettlementState,
): void {
  const dayNight = getDayNightState(calendar.season, calendar.dayProgress);
  const weather = getWeather(settlement);
  const biomeCfg = BIOMES_CONFIG[settlement.biomeId ?? DEFAULT_BIOME_ID];
  const hasWater = biomeCfg.hasRiver || biomeCfg.hasCoast;
  const activeDisaster = getActiveDisaster(settlement);

  const inCombat =
    settlement.activeRaid?.phase === 'battle' || Boolean(settlement.activeExpeditionBattle);
  const isTriumph = settlement.settlementTier >= 5 || settlement.outcome?.status === 'victory';
  const isFairOrFeast =
    Boolean(settlement.deepTrade?.activeFair?.active) ||
    Boolean(settlement.nobleVisits?.pendingVisit) ||
    (settlement.lastFeastDay !== null && calendar.totalDaysElapsed - settlement.lastFeastDay <= 2);

  audioEngine.syncWorldAudio(
    {
      inCombat,
      isTriumph,
      isFairOrFeast,
      season: calendar.season,
      isNight: dayNight.isNight,
    },
    {
      weather,
      season: calendar.season,
      isNight: dayNight.isNight,
      hasWater,
      isWildfire: activeDisaster?.id === 'wildfire',
    },
  );
}

export function playTickAudioCues(
  prevCal: CalendarState,
  nextCal: CalendarState,
  prevSettlement: SettlementState,
  nextSettlement: SettlementState,
  completionIncreased: boolean,
  autoOpenSlaughter: boolean,
): void {
  syncWorldAudioState(nextCal, nextSettlement);

  if (nextCal.season !== prevCal.season) {
    playSound('ui_parchment');
  }
  if ((nextSettlement.activeEvent && !prevSettlement.activeEvent) || autoOpenSlaughter) {
    playSound('church_bell');
  }
  const raidStarted = Boolean(nextSettlement.activeRaid && !prevSettlement.activeRaid);
  const raidWarned = Boolean(nextSettlement.pendingRaidWarning && !prevSettlement.pendingRaidWarning);
  const expBattleStarted = Boolean(
    nextSettlement.activeExpeditionBattle && !prevSettlement.activeExpeditionBattle,
  );
  if (raidStarted || raidWarned || expBattleStarted) {
    playSound('war_horn');
  } else if (nextSettlement.activeRaid?.phase === 'battle') {
    playSound('sword_clash');
  }
  if (completionIncreased) {
    playSound('build_complete');
  }
  if (nextSettlement.resources.pfennigs - prevSettlement.resources.pfennigs >= 15) {
    playSound('coin_trade');
  }
  if (nextSettlement.settlementTier > prevSettlement.settlementTier) {
    playSound('victory_fanfare');
  }
  const prevAch = Object.keys(prevSettlement.achievements?.unlocked ?? {}).length;
  const nextAch = Object.keys(nextSettlement.achievements?.unlocked ?? {}).length;
  if (nextAch > prevAch) {
    playSound('achievement_unlock');
  }
  const prevSpies = prevSettlement.capturedSpies?.length ?? 0;
  const nextSpies = nextSettlement.capturedSpies?.length ?? 0;
  if (nextSpies > prevSpies) {
    playSound('spy_caught');
  }
  if (getActiveDisaster(nextSettlement) && !getActiveDisaster(prevSettlement)) {
    playSound('disaster_alarm');
  }
  if ((nextSettlement.sacrificeMoraleUntilDay ?? 0) > (prevSettlement.sacrificeMoraleUntilDay ?? 0)) {
    playSound('pagan_drum');
  }
  if ((nextSettlement.dynasty?.piety ?? 0) - (prevSettlement.dynasty?.piety ?? 0) >= 8) {
    playSound('church_bell');
  }
}
