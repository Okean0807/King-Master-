import {
  EQUIPMENT_CONFIG, EQUIPMENT_ORDER, MERCHANT_EQUIPMENT_ORDER, createEmptyEquipmentStock,
  createEmptyVillagerEquipment, getEquipmentTradePrices, type EquipmentCraftCost,
  type EquipmentItemId, type EquipmentSlot, type EquipmentStock, type VillagerEquipment,
} from '../data/equipmentConfig';
import { ESTATES_CONFIG } from '../data/estatesConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import type { MerchantChannelId } from '../data/tradeConfig';
import type { SeasonId } from '../data/worldConfig';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { isOnMilitaryDuty } from './squads';
import { computeWorkSpeedMultiplier, type Villager } from './villagers';

export interface ArmoryCraftJob {
  readonly itemId: EquipmentItemId;
  readonly progressDays: number;
  readonly requiredDays: number;
}

export interface ArmoryActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export function normalizeEquipmentStock(raw: unknown): EquipmentStock {
  const out = createEmptyEquipmentStock();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  const rec = raw as Record<string, unknown>;
  for (const id of EQUIPMENT_ORDER) {
    const val = rec[id];
    out[id] = typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  }
  return out;
}

export function normalizeVillagerEquipment(raw: unknown): VillagerEquipment {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return createEmptyVillagerEquipment();
  }
  const rec = raw as Record<string, unknown>;
  const pick = (slot: EquipmentSlot): EquipmentItemId | null => {
    const val = rec[slot];
    if (typeof val !== 'string') return null;
    const cfg = EQUIPMENT_CONFIG[val as EquipmentItemId];
    return cfg && cfg.slot === slot ? cfg.id : null;
  };
  return { weapon: pick('weapon'), shield: pick('shield'), armor: pick('armor'), helmet: pick('helmet') };
}

export function createMerchantEquipmentStock(
  channel: MerchantChannelId,
): Record<EquipmentItemId, number> {
  const stock = createEmptyEquipmentStock();
  for (const id of MERCHANT_EQUIPMENT_ORDER) {
    const cfg = EQUIPMENT_CONFIG[id];
    stock[id] = channel === 'overland' ? cfg.overlandStock : cfg.riverStock;
  }
  return stock;
}

const CRAFT_KEYS = ['iron', 'logs', 'bones', 'charcoal', 'leather', 'cloth'] as const;

function hasMaterialsForCraft(res: Readonly<ResourceInventory>, cost: EquipmentCraftCost): boolean {
  return CRAFT_KEYS.every((k) => (cost[k] ?? 0) <= res[k]);
}

function applyCostDelta(res: ResourceInventory, cost: EquipmentCraftCost, sign: 1 | -1): void {
  for (const k of CRAFT_KEYS) {
    const amt = cost[k];
    if (amt) res[k] = round2(Math.max(0, res[k] + sign * amt));
  }
}

export function queueArmoryOrder(
  settlement: SettlementState,
  itemId: EquipmentItemId,
  dayNumber: number,
): ArmoryActionResult {
  if (!hasCompletedBuilding(settlement.buildings, 'armory')) {
    return { ok: false, reason: 'Нет достроенной Оружейной и Бронника', settlement };
  }
  const cfg = EQUIPMENT_CONFIG[itemId];
  if (!hasMaterialsForCraft(settlement.resources, cfg.craftCost)) {
    return { ok: false, reason: 'Недостаточно материалов для ковки', settlement };
  }
  if (settlement.armoryQueue.length >= 8) {
    return { ok: false, reason: 'Очередь оружейной заполнена (макс. 8)', settlement };
  }

  const nextRes = { ...settlement.resources };
  applyCostDelta(nextRes, cfg.craftCost, -1);

  if (!settlement.armoryActiveJob) {
    const job: ArmoryCraftJob = { itemId, progressDays: 0, requiredDays: cfg.craftDays };
    const log: SettlementEventLogEntry = {
      id: `armory-start-${dayNumber}-${itemId}`,
      day: dayNumber,
      kind: 'craft',
      text: `Оружейная: начато изготовление — ${cfg.label}`,
    };
    return {
      ok: true,
      settlement: {
        ...settlement,
        resources: nextRes,
        armoryActiveJob: job,
        eventLog: appendEventLogs(settlement.eventLog, [log]),
      },
    };
  }

  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: nextRes,
      armoryQueue: [...settlement.armoryQueue, itemId],
    },
  };
}

export function cancelArmoryOrder(
  settlement: SettlementState,
  queueIndex: number,
): ArmoryActionResult {
  const nextRes = { ...settlement.resources };
  if (queueIndex === -1 && settlement.armoryActiveJob) {
    applyCostDelta(nextRes, EQUIPMENT_CONFIG[settlement.armoryActiveJob.itemId].craftCost, 1);
    const [nextItem, ...restQueue] = settlement.armoryQueue;
    const nextJob = nextItem
      ? { itemId: nextItem, progressDays: 0, requiredDays: EQUIPMENT_CONFIG[nextItem].craftDays }
      : null;
    return {
      ok: true,
      settlement: { ...settlement, resources: nextRes, armoryActiveJob: nextJob, armoryQueue: restQueue },
    };
  }
  if (queueIndex < 0 || queueIndex >= settlement.armoryQueue.length) {
    return { ok: false, reason: 'Заказ не найден', settlement };
  }
  const removed = settlement.armoryQueue[queueIndex];
  applyCostDelta(nextRes, EQUIPMENT_CONFIG[removed].craftCost, 1);
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: nextRes,
      armoryQueue: settlement.armoryQueue.filter((_, i) => i !== queueIndex),
    },
  };
}

export function stepArmoryProduction(
  settlement: SettlementState,
  villagers: readonly Villager[],
  dayNumber: number,
): {
  readonly equipmentStock: EquipmentStock;
  readonly armoryActiveJob: ArmoryCraftJob | null;
  readonly armoryQueue: readonly EquipmentItemId[];
  readonly logs: readonly SettlementEventLogEntry[];
} {
  const hasArmory = hasCompletedBuilding(settlement.buildings, 'armory');
  let activeJob = settlement.armoryActiveJob;
  let queue = [...settlement.armoryQueue];
  const stock = { ...settlement.equipmentStock };
  const logs: SettlementEventLogEntry[] = [];

  if (!hasArmory) {
    return { equipmentStock: stock, armoryActiveJob: activeJob, armoryQueue: queue, logs };
  }

  let smithWorkDays = 0;
  for (const v of villagers) {
    if (v.role === 'smith' && !isOnMilitaryDuty(settlement, v)) smithWorkDays += computeWorkSpeedMultiplier(v, villagers, settlement.relationships);
  }
  if (smithWorkDays <= 0) {
    return { equipmentStock: stock, armoryActiveJob: activeJob, armoryQueue: queue, logs };
  }

  if (!activeJob && queue.length > 0) {
    const nextId = queue.shift()!;
    activeJob = { itemId: nextId, progressDays: 0, requiredDays: EQUIPMENT_CONFIG[nextId].craftDays };
  }

  let remainingWork = smithWorkDays;
  while (activeJob && remainingWork > 0) {
    const needed = Math.max(0.01, activeJob.requiredDays - activeJob.progressDays);
    if (remainingWork >= needed) {
      remainingWork = round2(remainingWork - needed);
      const finishedId = activeJob.itemId;
      stock[finishedId] = (stock[finishedId] ?? 0) + 1;
      logs.push({
        id: `armory-done-${dayNumber}-${finishedId}-${stock[finishedId]}`,
        day: dayNumber,
        kind: 'craft',
        text: `Оружейная: выковано +1 «${EQUIPMENT_CONFIG[finishedId].label}»`,
      });
      const nextId = queue.shift();
      activeJob = nextId
        ? { itemId: nextId, progressDays: 0, requiredDays: EQUIPMENT_CONFIG[nextId].craftDays }
        : null;
    } else {
      activeJob = { ...activeJob, progressDays: round2(activeJob.progressDays + remainingWork) };
      remainingWork = 0;
    }
  }

  return { equipmentStock: stock, armoryActiveJob: activeJob, armoryQueue: queue, logs };
}

export function equipVillagerItem(
  settlement: SettlementState,
  villagerId: string,
  itemId: EquipmentItemId,
): ArmoryActionResult {
  const target = settlement.villagers.find((v) => v.id === villagerId);
  if (!target) return { ok: false, reason: 'Житель не найден', settlement };
  if (!ESTATES_CONFIG[target.estate].canEquipWeaponsArmor) {
    return { ok: false, reason: 'Кнехтам запрещено носить оружие и броню', settlement };
  }
  if ((settlement.equipmentStock[itemId] ?? 0) < 1) {
    return { ok: false, reason: 'Нет на складе оружейной', settlement };
  }
  const slot = EQUIPMENT_CONFIG[itemId].slot;
  const nextStock = { ...settlement.equipmentStock };
  const prevItem = target.equipment[slot];
  if (prevItem) nextStock[prevItem] = (nextStock[prevItem] ?? 0) + 1;
  nextStock[itemId] = Math.max(0, (nextStock[itemId] ?? 0) - 1);

  return {
    ok: true,
    settlement: {
      ...settlement,
      equipmentStock: nextStock,
      villagers: settlement.villagers.map((v) =>
        v.id === villagerId ? { ...v, equipment: { ...v.equipment, [slot]: itemId } } : v,
      ),
    },
  };
}

export function unequipVillagerSlot(
  settlement: SettlementState,
  villagerId: string,
  slot: EquipmentSlot,
): ArmoryActionResult {
  const target = settlement.villagers.find((v) => v.id === villagerId);
  if (!target) return { ok: false, reason: 'Житель не найден', settlement };
  const prev = target.equipment[slot];
  if (!prev) return { ok: false, reason: 'Слот уже пуст', settlement };
  const nextStock = { ...settlement.equipmentStock, [prev]: (settlement.equipmentStock[prev] ?? 0) + 1 };
  return {
    ok: true,
    settlement: {
      ...settlement,
      equipmentStock: nextStock,
      villagers: settlement.villagers.map((v) =>
        v.id === villagerId ? { ...v, equipment: { ...v.equipment, [slot]: null } } : v,
      ),
    },
  };
}

export function executeEquipmentTradeDeal(
  state: SettlementState,
  channel: MerchantChannelId,
  itemId: EquipmentItemId,
  side: 'sell' | 'buy',
  season: SeasonId,
  totalDayNumber: number,
): ArmoryActionResult {
  const visit = state.merchants[channel];
  if (!visit) return { ok: false, reason: 'Купец сейчас отсутствует', settlement: state };
  const cfg = EQUIPMENT_CONFIG[itemId];
  const prices = getEquipmentTradePrices(itemId, channel, season);
  const nextStock = { ...state.equipmentStock };
  const nextMerchantEq = { ...visit.equipmentStock };

  if (side === 'sell') {
    if ((nextStock[itemId] ?? 0) < 1) return { ok: false, reason: 'Нет такого снаряжения на складе', settlement: state };
    if (visit.cargoUsedKg + cfg.weightKg > visit.cargoCapacityKg) return { ok: false, reason: 'У купца нет места', settlement: state };
    if (visit.pfennigs < prices.sellPfennigs) return { ok: false, reason: 'У купца мало пфеннигов', settlement: state };
    nextStock[itemId] -= 1;
    nextMerchantEq[itemId] = (nextMerchantEq[itemId] ?? 0) + 1;
    const log: SettlementEventLogEntry = {
      id: `eq-sell-${totalDayNumber}-${itemId}-${nextStock[itemId]}`,
      day: totalDayNumber,
      kind: 'trade',
      text: `Продано снаряжение: ${cfg.label} (+${prices.sellPfennigs} пф.)`,
    };
    return {
      ok: true,
      settlement: {
        ...state,
        resources: { ...state.resources, pfennigs: round2(state.resources.pfennigs + prices.sellPfennigs) },
        equipmentStock: nextStock,
        merchants: {
          ...state.merchants,
          [channel]: {
            ...visit,
            pfennigs: visit.pfennigs - prices.sellPfennigs,
            cargoUsedKg: round2(visit.cargoUsedKg + cfg.weightKg),
            equipmentStock: nextMerchantEq,
          },
        },
        eventLog: appendEventLogs(state.eventLog, [log]),
      },
    };
  }

  if ((nextMerchantEq[itemId] ?? 0) < 1) return { ok: false, reason: 'У купца нет этого снаряжения', settlement: state };
  if (state.resources.pfennigs < prices.buyPfennigs) return { ok: false, reason: 'Недостаточно пфеннигов в казне', settlement: state };
  nextMerchantEq[itemId] -= 1;
  nextStock[itemId] = (nextStock[itemId] ?? 0) + 1;
  const log: SettlementEventLogEntry = {
    id: `eq-buy-${totalDayNumber}-${itemId}-${nextStock[itemId]}`,
    day: totalDayNumber,
    kind: 'trade',
    text: `Куплено снаряжение: ${cfg.label} (−${prices.buyPfennigs} пф.)`,
  };
  return {
    ok: true,
    settlement: {
      ...state,
      resources: { ...state.resources, pfennigs: round2(state.resources.pfennigs - prices.buyPfennigs) },
      equipmentStock: nextStock,
      merchants: {
        ...state.merchants,
        [channel]: {
          ...visit,
          pfennigs: visit.pfennigs + prices.buyPfennigs,
          cargoUsedKg: Math.max(0, round2(visit.cargoUsedKg - cfg.weightKg)),
          equipmentStock: nextMerchantEq,
        },
      },
      eventLog: appendEventLogs(state.eventLog, [log]),
    },
  };
}
