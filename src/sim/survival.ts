import { ECONOMY_RULES, getNonGrainFoodKg } from '../data/resourcesConfig';
import {
  DAYS_PER_SEASON,
  DAYS_PER_YEAR,
  SEASON_ORDER,
  type SeasonId,
} from '../data/worldConfig';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { calculateDailyDemand } from './settlement';
import { appendEventLogs } from './economyHelpers';
import { returnVillagerEquipmentToStock } from './estates';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';

export interface SettlementYearStats {
  readonly totalGrainHarvestedKg: number;
  readonly totalCarcassesHunted: number;
  readonly deathsCount: number;
  readonly buildingsBuiltCount: number;
  readonly lastDeathCause: 'starvation' | 'freezing' | null;
}

export type GameOutcomeState =
  | { readonly status: 'playing'; readonly victoryAcknowledged: boolean }
  | { readonly status: 'victory'; readonly dayReached: number; readonly victoryAcknowledged: boolean }
  | { readonly status: 'defeat'; readonly dayReached: number; readonly cause: string; readonly dynastyExtinct?: boolean };

export interface WinterForecast {
  readonly isWinterNow: boolean;
  readonly daysUntilWinterStart: number;
  readonly daysUntilWinterEnd: number;
  readonly winterDaysLeft: number;
  readonly firewoodNeededKg: number;
  readonly foodNeededKg: number;
  readonly firewoodStockKg: number;
  readonly foodStockKg: number;
  readonly firewoodDeficitKg: number;
  readonly foodDeficitKg: number;
}

export const INITIAL_YEAR_STATS: SettlementYearStats = {
  totalGrainHarvestedKg: 0,
  totalCarcassesHunted: 0,
  deathsCount: 0,
  buildingsBuiltCount: 0,
  lastDeathCause: null,
};

export const INITIAL_OUTCOME: GameOutcomeState = {
  status: 'playing',
  victoryAcknowledged: false,
};

const STARVATION_HEALTH_DRAIN_PER_DAY = 34;
const FREEZING_HEALTH_DRAIN_PER_DAY = 40;
const HEALTH_RECOVERY_PER_DAY = 24;

export function updateVillagerHealth(
  v: Villager,
  hunger: number,
  warmth: number,
  deltaDays: number,
): { readonly health: number; readonly fatalCause: 'starvation' | 'freezing' | null } {
  const prev = typeof v.health === 'number' ? v.health : 100;
  let delta = 0;
  let cause: 'starvation' | 'freezing' | null = null;

  if (hunger <= 0.5) {
    delta -= STARVATION_HEALTH_DRAIN_PER_DAY * deltaDays;
    cause = 'starvation';
  }
  if (warmth <= 0.5) {
    delta -= FREEZING_HEALTH_DRAIN_PER_DAY * deltaDays;
    if (!cause || FREEZING_HEALTH_DRAIN_PER_DAY >= STARVATION_HEALTH_DRAIN_PER_DAY) {
      cause = 'freezing';
    }
  }
  if (delta === 0 && hunger >= 25 && warmth >= 25) {
    delta = HEALTH_RECOVERY_PER_DAY * deltaDays;
  }

  const next = Math.max(0, Math.min(100, prev + delta));
  return { health: next, fatalCause: next <= 0 ? cause ?? 'starvation' : null };
}

export function applyMortalityAndReassign(
  settlement: SettlementState,
  evaluatedVillagers: readonly Villager[],
  deaths: ReadonlyArray<{ readonly villager: Villager; readonly cause: 'starvation' | 'freezing' }>,
  dayNumber: number,
): SettlementState {
  if (deaths.length === 0) {
    return settlement;
  }

  const synced = reassignHomesAndSyncOccupants(evaluatedVillagers, settlement.buildings);
  const logs: SettlementEventLogEntry[] = deaths.map((d, idx) => ({
    id: `death-${dayNumber}-${d.villager.id}-${idx}`,
    day: dayNumber,
    kind: 'warning',
    text:
      d.cause === 'freezing'
        ? `${d.villager.name} погиб от сильного обморожения`
        : `${d.villager.name} погиб от длительного голода`,
  }));

  const lastCause = deaths[deaths.length - 1]?.cause ?? settlement.stats.lastDeathCause;
  const warmCount = synced.villagers.filter((v) => v.hasWarmClothes).length;
  let nextStock = { ...settlement.equipmentStock };
  for (const d of deaths) {
    nextStock = returnVillagerEquipmentToStock(nextStock, d.villager);
  }

  return {
    ...settlement,
    population: synced.villagers.length,
    villagers: synced.villagers,
    buildings: synced.buildings,
    equipmentStock: nextStock,
    resources: { ...settlement.resources, warmClothes: warmCount },
    stats: {
      ...settlement.stats,
      deathsCount: settlement.stats.deathsCount + deaths.length,
      lastDeathCause: lastCause,
    },
    eventLog: appendEventLogs(settlement.eventLog, logs),
  };
}

export function evaluateGameOutcome(
  settlement: SettlementState,
  year: number,
  season: SeasonId,
  totalDaysElapsed: number,
): { readonly outcome: GameOutcomeState; readonly justEnded: boolean } {
  if (settlement.outcome.status === 'defeat') {
    return { outcome: settlement.outcome, justEnded: false };
  }

  if (settlement.dynasty?.extinct) {
    return {
      outcome: {
        status: 'defeat',
        dayReached: Math.max(1, totalDaysElapsed + 1),
        cause: settlement.dynasty.extinctCause ?? 'Род пресёкся: правитель умер без законного наследника.',
        dynastyExtinct: true,
      },
      justEnded: true,
    };
  }

  if (settlement.villagers.length === 0) {
    const cause =
      settlement.stats.lastDeathCause === 'freezing'
        ? 'Поселенцы не пережили зимних морозов без тепла и дров.'
        : 'Длительный голод унёс всех жителей поселения.';
    return {
      outcome: {
        status: 'defeat',
        dayReached: Math.max(1, totalDaysElapsed + 1),
        cause,
      },
      justEnded: true,
    };
  }

  if (
    year >= 2 &&
    season === 'spring' &&
    !settlement.outcome.victoryAcknowledged &&
    settlement.outcome.status !== 'victory'
  ) {
    return {
      outcome: {
        status: 'victory',
        dayReached: Math.max(DAYS_PER_YEAR, totalDaysElapsed),
        victoryAcknowledged: false,
      },
      justEnded: true,
    };
  }

  return { outcome: settlement.outcome, justEnded: false };
}

export function calculateWinterForecast(
  settlement: SettlementState,
  dayOfYear: number,
): WinterForecast {
  const clampedDay = Math.max(1, Math.min(DAYS_PER_YEAR, Math.round(dayOfYear)));
  const winterStartDay = DAYS_PER_SEASON * 3 + 1; // Day 136
  const isWinterNow = clampedDay >= winterStartDay;
  const daysUntilWinterStart = isWinterNow ? 0 : winterStartDay - clampedDay;
  const daysUntilWinterEnd = DAYS_PER_YEAR - clampedDay + 1;
  const winterDaysLeft = isWinterNow ? daysUntilWinterEnd : DAYS_PER_SEASON;

  const heatedHouses = Math.max(1, calculateDailyDemand(settlement, 'winter').heatedHouses);
  let firewoodNeeded = 0;
  for (let d = clampedDay; d <= DAYS_PER_YEAR; d += 1) {
    const sIdx = Math.min(3, Math.floor((d - 1) / DAYS_PER_SEASON));
    const s = SEASON_ORDER[sIdx] ?? 'winter';
    firewoodNeeded += heatedHouses * ECONOMY_RULES.firewoodPerHouseKgPerDay[s];
  }

  const foodNeeded =
    settlement.population * ECONOMY_RULES.foodPerVillagerKgPerDay * daysUntilWinterEnd;
  const firewoodStock = settlement.resources.firewood;
  const usableGrain = settlement.seedReserveLocked
    ? Math.max(0, settlement.resources.grain - settlement.seedReserveKg)
    : settlement.resources.grain;
  const flourBonus =
    settlement.resources.flour * (ECONOMY_RULES.flourNutritionMultiplier - 1);
  const foodStock = getNonGrainFoodKg(settlement.resources) + flourBonus + usableGrain;

  return {
    isWinterNow,
    daysUntilWinterStart,
    daysUntilWinterEnd,
    winterDaysLeft,
    firewoodNeededKg: Math.round(firewoodNeeded),
    foodNeededKg: Math.round(foodNeeded),
    firewoodStockKg: Math.round(firewoodStock),
    foodStockKg: Math.round(foodStock),
    firewoodDeficitKg: Math.max(0, Math.round(firewoodNeeded - firewoodStock)),
    foodDeficitKg: Math.max(0, Math.round(foodNeeded - foodStock)),
  };
}
