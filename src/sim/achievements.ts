import { ACHIEVEMENTS_CONFIG, ACHIEVEMENT_ORDER, type AchievementId } from '../data/achievementsConfig';
import { DESERTER_STIGMA_RULES } from '../data/traitsPerksConfig';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs } from './economyHelpers';
import type { SettlementState } from './settlement';

export interface AchievementsState {
  readonly unlocked: Readonly<Partial<Record<AchievementId, number>>>;
  readonly recentToastId: AchievementId | null;
  readonly triumphOffered: boolean;
  readonly triumphDismissed: boolean;
}

export function createInitialAchievementsState(): AchievementsState {
  return {
    unlocked: {},
    recentToastId: null,
    triumphOffered: false,
    triumphDismissed: false,
  };
}

function isAchievementEarned(s: SettlementState, id: AchievementId, dayNumber: number): boolean {
  const r = s.resources;
  const built = s.buildings.filter((b) => b.status === 'completed');
  switch (id) {
    case 'first_winter':
      return dayNumber >= 181 && s.population >= 6;
    case 'full_granary':
      return r.grain >= 600 && (r.meatSalted + r.meatFresh + r.flour + r.dairy) >= 200;
    case 'iron_forge':
      return built.some((b) => b.typeId === 'smithy') && r.tools >= 1;
    case 'marktrecht_charter':
      return Boolean(s.deepTrade?.hasMarktrecht);
    case 'shield_wall_victory':
      return (s.stats.raidsRepelled ?? 0) >= 1;
    case 'panzerreiter_charge':
      return (s.animals ?? []).some((a) => a.species === 'warhorse' && a.stage !== 'young');
    case 'three_generations':
      return (s.dynasty?.generation ?? 1) >= 3;
    case 'redeemed_deserter':
      return s.villagers.some((v) => v.nickname === DESERTER_STIGMA_RULES.redeemedNickname);
    case 'spy_network': {
      const hasInfiltrated = Object.values(s.worldMap?.intelByNode ?? {}).some((n) => n.infiltratedUntilDay >= dayNumber);
      return hasInfiltrated || (s.counterIntel?.totalCaught ?? 0) >= 1;
    }
    case 'royal_court': {
      const adv = s.court?.advisors;
      return Boolean(adv?.marshal && adv?.steward && adv?.spymaster && adv?.chaplain);
    }
    case 'break_chains':
      return Boolean(s.playerVassal?.rebellionActive);
    case 'faith_pillar':
      return (s.dynasty?.piety ?? 0) >= 100 || Boolean(s.paganApostate);
    case 'burgstadt_tier4':
      return s.settlementTier >= 4;
    case 'duke_of_saxony':
      return s.settlementTier >= 5 && built.some((b) => b.typeId === 'mint' || b.typeId === 'cathedral');
  }
}

export function evaluateAchievementsDaily(
  settlement: SettlementState,
  dayNumber: number,
  year: number,
): SettlementState {
  const cur = settlement.achievements ?? createInitialAchievementsState();
  const nextUnlocked: Partial<Record<AchievementId, number>> = { ...cur.unlocked };
  let newlyUnlocked: AchievementId | null = null;
  let dynasty = settlement.dynasty;
  const logs: { id: string; day: number; kind: 'feast'; text: string }[] = [];

  for (const id of ACHIEVEMENT_ORDER) {
    if (nextUnlocked[id] !== undefined) continue;
    if (!isAchievementEarned(settlement, id, dayNumber)) continue;
    nextUnlocked[id] = dayNumber;
    newlyUnlocked = id;
    const cfg = ACHIEVEMENTS_CONFIG[id];
    const text = `Веха рода «${cfg.title}»: ${cfg.description}`;
    logs.push({ id: `ach-${dayNumber}-${id}`, day: dayNumber, kind: 'feast', text });
    if (dynasty) {
      dynasty = {
        ...dynasty,
        chronicle: appendDynastyChronicle(dynasty.chronicle, {
          id: `chr-ach-${dayNumber}-${dynasty.chronicle.length}`,
          year,
          day: dayNumber,
          kind: 'event',
          text,
        }),
      };
    }
  }

  if (!newlyUnlocked) return settlement;

  const triumphNow = nextUnlocked.duke_of_saxony !== undefined && !cur.triumphDismissed;
  return {
    ...settlement,
    dynasty,
    achievements: {
      unlocked: nextUnlocked,
      recentToastId: newlyUnlocked,
      triumphOffered: cur.triumphOffered || triumphNow,
      triumphDismissed: cur.triumphDismissed,
    },
    eventLog: appendEventLogs(settlement.eventLog, logs),
  };
}

export function dismissAchievementToast(settlement: SettlementState): SettlementState {
  const cur = settlement.achievements;
  if (!cur || !cur.recentToastId) return settlement;
  return { ...settlement, achievements: { ...cur, recentToastId: null } };
}

export function continueAfterTriumph(settlement: SettlementState): SettlementState {
  const cur = settlement.achievements ?? createInitialAchievementsState();
  return { ...settlement, achievements: { ...cur, triumphOffered: false, triumphDismissed: true } };
}
