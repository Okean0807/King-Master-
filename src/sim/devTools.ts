import { LIVESTOCK_CONFIG, type LivestockSpeciesId } from '../data/livestockConfig';
import { MERCHANT_CHANNELS, type MerchantChannelId } from '../data/tradeConfig';
import { DAYS_PER_SEASON, type SeasonId } from '../data/worldConfig';
import { createMerchantEquipmentStock } from './armory';
import {
  addDevEquipmentKitState,
  assembleDevTestRetinueState,
  DEV_EQUIPMENT_KIT,
  forceUnlockTier3State,
} from './devToolsTier3';
import { createAnimalRecord, livestockKeyToAnimalSpecies, nextAnimalId } from './animalBreeding';
import { appendEventLogs, round2 } from './economyHelpers';
import { syncFieldPlots } from './farming';
import { getBarnCapacitySlots, getUsedLivestockSlots } from './livestock';
import type { WorldMap } from './mapGen';
import { createImmigrantVillager, nextVillagerOrdinal } from './progression';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';
import { createMerchantStock, type MerchantVisitState } from './trade';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';

import { addDevKennelDogsState } from './kennel';
import { forceUnlockTier4State } from './tier4';

export { addDevEquipmentKitState, addDevKennelDogsState, assembleDevTestRetinueState, DEV_EQUIPMENT_KIT, forceUnlockTier3State, forceUnlockTier4State };
export type DevMerchantTarget = 'road' | 'river';

export const DEV_TEST_HERD_SPECIES: readonly LivestockSpeciesId[] = ['cow', 'ox', 'sheep', 'pig', 'chickens'];
export const DEV_BUILDING_RESOURCES = { logs: 100, stone: 2000, clay: 1500, iron: 50, tools: 10 } as const;
export const DEV_SURVIVAL_RESOURCES = { grain: 500, meatSalted: 300, salt: 50, firewood: 3000, charcoal: 200, hides: 20 } as const;

export function forceUnlockTier2State(
  settlement: SettlementState,
  dayNumber: number,
): SettlementState {
  if (settlement.settlementTier >= 2) {
    return settlement;
  }
  const log: SettlementEventLogEntry = {
    id: `dev-tier2-${dayNumber}`,
    day: dayNumber,
    kind: 'feast',
    text: '[DEV] Мгновенно открыт Тир 2: Укреплённый двор (Herrenhof).',
  };
  return {
    ...settlement,
    settlementTier: 2,
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}

export function finishBuildingByIdState(
  settlement: SettlementState,
  buildingId: string,
  dayNumber: number,
): SettlementState {
  let completedOne = false;
  let completedLabel = '';
  const nextBuildings: BuildingInstance[] = settlement.buildings.map((b) => {
    if (b.id !== buildingId || b.status === 'completed') return b;
    completedOne = true;
    completedLabel = b.label;
    return { ...b, status: 'completed', progress: 1 };
  });
  if (!completedOne) return settlement;

  const synced = reassignHomesAndSyncOccupants(settlement.villagers, nextBuildings);
  const fieldPlots = syncFieldPlots(synced.buildings, settlement.fieldPlots);
  const log: SettlementEventLogEntry = {
    id: `dev-instant-build-${buildingId}-${dayNumber}`,
    day: dayNumber,
    kind: 'craft',
    text: `[DEV] Мгновенно завершена постройка: ${completedLabel}.`,
  };
  return {
    ...settlement,
    buildings: synced.buildings,
    villagers: synced.villagers,
    fieldPlots,
    stats: {
      ...settlement.stats,
      buildingsBuiltCount: settlement.stats.buildingsBuiltCount + 1,
    },
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}

export function finishAllConstructionsState(
  settlement: SettlementState,
  dayNumber: number,
): { readonly settlement: SettlementState; readonly completedCount: number } {
  let completedCount = 0;
  const nextBuildings: BuildingInstance[] = settlement.buildings.map((b) => {
    if (b.status !== 'under_construction') return b;
    completedCount += 1;
    return { ...b, status: 'completed', progress: 1 };
  });
  if (completedCount === 0) {
    return { settlement, completedCount: 0 };
  }

  const synced = reassignHomesAndSyncOccupants(settlement.villagers, nextBuildings);
  const fieldPlots = syncFieldPlots(synced.buildings, settlement.fieldPlots);
  const log: SettlementEventLogEntry = {
    id: `dev-finish-all-${dayNumber}-${completedCount}`,
    day: dayNumber,
    kind: 'craft',
    text: `[DEV] Мгновенно завершены все стройки (${completedCount} шт.).`,
  };
  return {
    completedCount,
    settlement: {
      ...settlement,
      buildings: synced.buildings,
      villagers: synced.villagers,
      fieldPlots,
      stats: {
        ...settlement.stats,
        buildingsBuiltCount: settlement.stats.buildingsBuiltCount + completedCount,
      },
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function addPfennigsState(settlement: SettlementState, amount: number, dayNumber: number): SettlementState {
  if (!Number.isFinite(amount) || amount <= 0) return settlement;
  const log: SettlementEventLogEntry = {
    id: `dev-pfennigs-${dayNumber}-${Math.round(settlement.resources.pfennigs + amount)}`,
    day: dayNumber, kind: 'trade', text: `[DEV] Казна пополнена на +${amount} пф.`,
  };
  return { ...settlement, resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs + amount) }, eventLog: appendEventLogs(settlement.eventLog, [log]) };
}

export function addBuildingResourcesState(settlement: SettlementState, dayNumber: number): SettlementState {
  const r = settlement.resources;
  const log: SettlementEventLogEntry = {
    id: `dev-build-res-${dayNumber}-${Math.round(r.logs + DEV_BUILDING_RESOURCES.logs)}`,
    day: dayNumber, kind: 'craft', text: '[DEV] Выданы стройматериалы (+100 брёвен, +2000 камня, +1500 глины, +50 железа, +10 инстр.).',
  };
  return {
    ...settlement,
    resources: {
      ...r, logs: round2(r.logs + DEV_BUILDING_RESOURCES.logs), stone: round2(r.stone + DEV_BUILDING_RESOURCES.stone),
      clay: round2(r.clay + DEV_BUILDING_RESOURCES.clay), iron: round2(r.iron + DEV_BUILDING_RESOURCES.iron), tools: round2(r.tools + DEV_BUILDING_RESOURCES.tools),
    },
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}

export function addSurvivalResourcesState(settlement: SettlementState, dayNumber: number): SettlementState {
  const r = settlement.resources;
  const log: SettlementEventLogEntry = {
    id: `dev-surv-res-${dayNumber}-${Math.round(r.grain + DEV_SURVIVAL_RESOURCES.grain)}`,
    day: dayNumber, kind: 'farm', text: '[DEV] Выданы запасы выживания (+500 зерна, +300 солёного мяса, +50 соли, +3000 дров, +200 угля, +20 шкур).',
  };
  return {
    ...settlement,
    resources: {
      ...r, grain: round2(r.grain + DEV_SURVIVAL_RESOURCES.grain), meatSalted: round2(r.meatSalted + DEV_SURVIVAL_RESOURCES.meatSalted),
      salt: round2(r.salt + DEV_SURVIVAL_RESOURCES.salt), firewood: round2(r.firewood + DEV_SURVIVAL_RESOURCES.firewood),
      charcoal: round2(r.charcoal + DEV_SURVIVAL_RESOURCES.charcoal), hides: round2(r.hides + DEV_SURVIVAL_RESOURCES.hides),
    },
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}

export function refillVillagerNeedsState(settlement: SettlementState, dayNumber: number): SettlementState {
  const nextVillagers: Villager[] = settlement.villagers.map((v) => ({ ...v, health: 100, needs: { hunger: 100, warmth: 100, energy: 100, mood: 100 } }));
  const log: SettlementEventLogEntry = {
    id: `dev-refill-${dayNumber}-${nextVillagers.length}`, day: dayNumber, kind: 'feast', text: '[DEV] Потребности и здоровье всех жителей восстановлены до 100%.',
  };
  return { ...settlement, villagers: nextVillagers, eventLog: appendEventLogs(settlement.eventLog, [log]) };
}

export function spawnDevVillagersState(
  map: WorldMap,
  settlement: SettlementState,
  count: number,
  dayNumber: number,
): SettlementState {
  const safeCount = Math.max(1, Math.min(10, Math.floor(count)));
  const startOrdinal = nextVillagerOrdinal(settlement.villagers);
  const combined = [...settlement.villagers];
  const created: Villager[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const newcomer = createImmigrantVillager(
      map,
      combined,
      startOrdinal + i,
      dayNumber * 17 + startOrdinal * 13 + i * 7,
      i,
    );
    created.push(newcomer);
    combined.push(newcomer);
  }

  const synced = reassignHomesAndSyncOccupants(combined, settlement.buildings);
  const names = created.map((v) => v.name).join(', ');
  const log: SettlementEventLogEntry = {
    id: `dev-spawn-vil-${dayNumber}-${startOrdinal}`,
    day: dayNumber,
    kind: 'feast',
    text: `[DEV] Добавлены жители (+${safeCount}): ${names}.`,
  };
  return {
    ...settlement,
    population: synced.villagers.length,
    villagers: synced.villagers,
    buildings: synced.buildings,
    lastImmigrantDay: dayNumber,
    lastImmigrantVillagerId: created[0]?.id ?? settlement.lastImmigrantVillagerId,
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}

export function spawnDevMerchantState(
  settlement: SettlementState,
  target: DevMerchantTarget,
  year: number,
  season: SeasonId,
  dayOfYear: number,
  dayNumber: number,
): SettlementState {
  const channel: MerchantChannelId = target === 'road' ? 'overland' : 'river';
  const cfg = MERCHANT_CHANNELS[channel];
  const isWinterSled = channel === 'overland' && season === 'winter';
  const visitKey = `dev-${channel}-y${year}-d${dayOfYear}-${dayNumber}`;
  const visit: MerchantVisitState = {
    channel, visitKey, arrivalDayOfYear: dayOfYear, departDayOfYear: dayOfYear + cfg.stayDays,
    daysRemaining: cfg.stayDays, isWinterSled, pfennigs: cfg.initialPursePfennigs,
    cargoCapacityKg: cfg.cargoCapacityKg, cargoUsedKg: 0, stockLots: createMerchantStock(channel),
    equipmentStock: createMerchantEquipmentStock(channel),
  };
  const label = channel === 'overland' ? (isWinterSled ? 'зимние сани купца' : 'сухопутный обоз') : 'речная торговая ладья';
  const log: SettlementEventLogEntry = {
    id: `dev-merchant-${visitKey}`, day: dayNumber, kind: 'trade',
    text: `[DEV] Вне расписания вызван купец: ${label} (${cfg.stayDays} дн.).`,
  };
  return { ...settlement, merchants: { ...settlement.merchants, [channel]: visit }, eventLog: appendEventLogs(settlement.eventLog, [log]) };
}

export function computeDaysUntilNextSeason(dayInSeason: number): number {
  return Math.max(1, DAYS_PER_SEASON - dayInSeason + 1);
}

export function addHayState(
  settlement: SettlementState,
  amount: number,
  dayNumber: number,
): SettlementState {
  if (!Number.isFinite(amount) || amount <= 0) return settlement;
  const log: SettlementEventLogEntry = {
    id: `dev-hay-${dayNumber}-${Math.round(settlement.resources.hay + amount)}`,
    day: dayNumber,
    kind: 'farm',
    text: `[DEV] Добавлено сена: +${amount} кг в амбар/сенник.`,
  };
  return {
    ...settlement,
    resources: {
      ...settlement.resources,
      hay: round2(settlement.resources.hay + amount),
    },
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}

export function jumpToStMartinsSlaughterState(
  settlement: SettlementState,
  currentTotalDays: number,
): { readonly settlement: SettlementState; readonly targetTotalDays: number } {
  const DAYS_PER_YEAR = 180;
  const currentYearZero = Math.floor(currentTotalDays / DAYS_PER_YEAR);
  // Autumn starts at yearStart + 2 * 45 = yearStart + 90. Day 35 of autumn = yearStart + 90 + 34 = yearStart + 124.
  const targetTotalDays = currentYearZero * DAYS_PER_YEAR + 90 + 34;
  const log: SettlementEventLogEntry = {
    id: `dev-st-martin-${currentTotalDays}`,
    day: currentTotalDays + 1,
    kind: 'feast',
    text: '[DEV] Переход к Мартынову дню (Осень, День 35).',
  };
  return {
    targetTotalDays,
    settlement: {
      ...settlement,
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function populateBarnTestHerdState(
  settlement: SettlementState,
  dayNumber: number,
): { readonly settlement: SettlementState; readonly addedCount: number; readonly reason?: string } {
  const totalSlots = getBarnCapacitySlots(settlement.buildings);
  if (totalSlots <= 0) {
    return { settlement, addedCount: 0, reason: 'Сначала постройте Хлев и Сенник (Тир 2)' };
  }
  let usedSlots = getUsedLivestockSlots(settlement.livestock);
  if (usedSlots >= totalSlots) {
    return { settlement, addedCount: 0, reason: `В хлеву нет свободных мест (${usedSlots}/${totalSlots})` };
  }

  const nextLivestock = { ...settlement.livestock };
  const nextAnimals = [...(settlement.animals ?? [])];
  let addedCount = 0;
  for (const species of DEV_TEST_HERD_SPECIES) {
    const costSlots = LIVESTOCK_CONFIG[species].slots;
    if (usedSlots + costSlots <= totalSlots) {
      nextLivestock[species] = (nextLivestock[species] ?? 0) + 1;
      nextAnimals.push(createAnimalRecord(nextAnimalId(nextAnimals, 'an'), livestockKeyToAnimalSpecies(species), addedCount % 2 === 0 ? 'male' : 'female', 'adult', dayNumber + addedCount));
      usedSlots += costSlots;
      addedCount += 1;
    }
  }
  if (addedCount === 0) {
    return { settlement, addedCount: 0, reason: `Недостаточно свободных мест в хлеву (${usedSlots}/${totalSlots})` };
  }
  const log: SettlementEventLogEntry = {
    id: `dev-herd-${dayNumber}-${usedSlots}`, day: dayNumber, kind: 'farm',
    text: `[DEV] Хлев заселён тест-стадом (+${addedCount} вид., занято ${usedSlots}/${totalSlots} мест).`,
  };
  return {
    addedCount,
    settlement: { ...settlement, livestock: nextLivestock, animals: nextAnimals, eventLog: appendEventLogs(settlement.eventLog, [log]) },
  };
}

