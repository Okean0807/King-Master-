import { useEffect, useState } from 'react';
import type { CalendarState } from '../sim/engine';
import type { SettlementState } from '../sim/settlement';
import { playSound, soundEngine, type AudioSettings } from './soundEngine';

export function useAudioSettings(): {
  readonly muted: boolean;
  readonly volume: number;
  readonly toggleMuted: () => void;
  readonly setVolume: (next: number) => void;
} {
  const [settings, setSettings] = useState<AudioSettings>(() => soundEngine.getSettings());

  useEffect(() => {
    setSettings(soundEngine.getSettings());
    return soundEngine.subscribe(setSettings);
  }, []);

  return {
    muted: settings.muted,
    volume: settings.volume,
    toggleMuted: () => {
      soundEngine.unlock();
      const next = soundEngine.toggleMuted();
      if (!next.muted) playSound('uiClick');
    },
    setVolume: (next: number) => {
      soundEngine.unlock();
      soundEngine.setVolume(next);
    },
  };
}

export function playTickAudioCues(
  prevCal: CalendarState,
  nextCal: CalendarState,
  prevSettlement: SettlementState,
  nextSettlement: SettlementState,
  completionIncreased: boolean,
  autoOpenSlaughter: boolean,
): void {
  if (nextCal.season !== prevCal.season) {
    playSound('seasonChange');
  }
  if ((nextSettlement.activeEvent && !prevSettlement.activeEvent) || autoOpenSlaughter) {
    playSound('eventBell');
  }
  const raidStarted = Boolean(nextSettlement.activeRaid && !prevSettlement.activeRaid);
  const raidWarned = Boolean(nextSettlement.pendingRaidWarning && !prevSettlement.pendingRaidWarning);
  if (raidStarted || raidWarned) {
    playSound('raidHorn');
  } else if (nextSettlement.activeRaid?.phase === 'battle') {
    playSound('combatClash');
  }
  if (completionIncreased) {
    playSound('buildComplete');
  }
  if (nextSettlement.resources.pfennigs - prevSettlement.resources.pfennigs >= 15) {
    playSound('coinTrade');
  }
}
