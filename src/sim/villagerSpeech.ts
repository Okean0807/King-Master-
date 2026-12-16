import type { SeasonId } from '../data/worldConfig';
import type { WeatherId } from '../data/disastersConfig';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';

export function pickVillagerBark(
  villager: Villager,
  settlement: SettlementState,
  weather: WeatherId,
  season: SeasonId,
): string | null {
  if (villager.activity === 'sleeping') return null;

  if (villager.needs.hunger < 25) return 'Живот сводит, хоть бы похлёбки…';
  if (villager.needs.warmth < 25 || (season === 'winter' && weather === 'snowstorm')) {
    return 'Дров бы до весны хватило…';
  }
  if (weather === 'rain') {
    return 'Опять ливень, сено сгниёт…';
  }
  if ((settlement.activeRites?.some((r) => r.kind === 'fair_tents')) || settlement.merchants.overland || settlement.merchants.river) {
    return 'Слыхали, купец соль привёз?';
  }
  if (villager.dream?.fulfilledDay !== undefined && (villager.memories ?? []).some((m) => m.id === 'dream_fulfilled')) {
    return 'Сбылась мечта — не зря трудился!';
  }
  const hasDisloyal = Object.values(settlement.court?.advisors ?? {}).some((a) => a && a.loyalty < 30);
  if (hasDisloyal) return 'При дворе неладное шепчутся…';
  if (villager.needs.mood >= 80) return 'Добр нынче эль в зале!';
  if (villager.activity === 'idle') return 'Передохнём чуток у колодца.';
  return null;
}
