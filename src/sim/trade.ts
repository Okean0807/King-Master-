import type { EquipmentItemId } from '../data/equipmentConfig';
import {
  MERCHANT_CHANNELS,
  TRADE_GOODS,
  TRADE_GOOD_ORDER,
  getMerchantLotPrices,
  type MerchantChannelId,
  type TradeGoodId,
} from '../data/tradeConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import { DAYS_PER_YEAR, type SeasonId } from '../data/worldConfig';
import { createMerchantEquipmentStock } from './armory';
import { appendEventLogs } from './economy';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';

export interface MerchantVisitState {
  readonly channel: MerchantChannelId;
  readonly visitKey: string;
  readonly arrivalDayOfYear: number;
  readonly departDayOfYear: number;
  readonly daysRemaining: number;
  readonly isWinterSled: boolean;
  readonly pfennigs: number;
  readonly cargoCapacityKg: number;
  readonly cargoUsedKg: number;
  readonly stockLots: Readonly<Record<TradeGoodId, number>>;
  readonly equipmentStock: Readonly<Record<EquipmentItemId, number>>;
}

export interface TradeChannelsState {
  readonly overland: MerchantVisitState | null;
  readonly river: MerchantVisitState | null;
}

export interface NextMerchantScheduleInfo {
  readonly available: boolean;
  readonly reason: string | null;
  readonly nextDayOfYear: number | null;
  readonly daysUntilArrival: number | null;
}

export interface TradeDealResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function createInitialTradeChannels(): TradeChannelsState {
  return { overland: null, river: null };
}

function hasCompletedPier(buildings: readonly BuildingInstance[]): boolean {
  return buildings.some((b) => b.typeId === 'river_pier' && b.status === 'completed');
}

export function createMerchantStock(channel: MerchantChannelId): Record<TradeGoodId, number> {
  const stock = {} as Record<TradeGoodId, number>;
  for (const id of TRADE_GOOD_ORDER) {
    stock[id] =
      channel === 'overland'
        ? TRADE_GOODS[id].overlandBaseLots
        : TRADE_GOODS[id].riverBaseLots;
  }
  return stock;
}

function findActiveArrivalDay(
  schedule: readonly number[],
  dayOfYear: number,
  stayDays: number,
): number | null {
  for (const start of schedule) {
    if (dayOfYear >= start && dayOfYear < start + stayDays) {
      return start;
    }
  }
  return null;
}

export function syncMerchantsForDay(
  state: SettlementState,
  year: number,
  season: SeasonId,
  dayOfYear: number,
  totalDayNumber: number,
): SettlementState {
  const pierReady = hasCompletedPier(state.buildings);
  const logs: SettlementEventLogEntry[] = [];

  const updateChannel = (
    channel: MerchantChannelId,
    current: MerchantVisitState | null,
  ): MerchantVisitState | null => {
    const cfg = MERCHANT_CHANNELS[channel];
    if (current && current.visitKey.startsWith('dev-')) {
      const elapsed =
        dayOfYear >= current.arrivalDayOfYear
          ? dayOfYear - current.arrivalDayOfYear
          : DAYS_PER_YEAR - current.arrivalDayOfYear + dayOfYear;
      if (elapsed < cfg.stayDays) {
        return {
          ...current,
          daysRemaining: Math.max(1, cfg.stayDays - elapsed),
          isWinterSled: channel === 'overland' && season === 'winter',
        };
      }
      return null;
    }
    if (channel === 'river' && (!pierReady || season === 'winter')) {
      return null;
    }
    const arrivalDay = findActiveArrivalDay(cfg.scheduleDaysOfYear, dayOfYear, cfg.stayDays);
    if (arrivalDay === null) {
      return null;
    }
    const visitKey = `${channel}-y${year}-d${arrivalDay}`;
    const departDay = arrivalDay + cfg.stayDays;
    const daysRemaining = Math.max(1, departDay - dayOfYear);

    if (current && current.visitKey === visitKey) {
      return {
        ...current,
        daysRemaining,
        isWinterSled: channel === 'overland' && season === 'winter',
      };
    }

    const isWinterSled = channel === 'overland' && season === 'winter';
    logs.push({
      id: `merchant-arrive-${visitKey}`,
      day: totalDayNumber,
      kind: 'trade',
      text:
        channel === 'overland'
          ? isWinterSled
            ? 'По дороге прибыли зимние сани купца (4 дня)'
            : 'По торговому тракту прибыл сухопутный обоз (4 дня)'
          : 'К речной пристани причалила торговая ладья (5 дней)',
    });

    return {
      channel,
      visitKey,
      arrivalDayOfYear: arrivalDay,
      departDayOfYear: departDay,
      daysRemaining,
      isWinterSled,
      pfennigs: cfg.initialPursePfennigs,
      cargoCapacityKg: cfg.cargoCapacityKg,
      cargoUsedKg: 0,
      stockLots: createMerchantStock(channel),
      equipmentStock: createMerchantEquipmentStock(channel),
    };
  };

  const nextOverland = updateChannel('overland', state.merchants.overland);
  const nextRiver = updateChannel('river', state.merchants.river);

  if (
    nextOverland === state.merchants.overland &&
    nextRiver === state.merchants.river &&
    logs.length === 0
  ) {
    return state;
  }

  return {
    ...state,
    merchants: {
      overland: nextOverland,
      river: nextRiver,
    },
    eventLog: appendEventLogs(state.eventLog, logs),
  };
}

export function getNextMerchantSchedule(
  channel: MerchantChannelId,
  buildings: readonly BuildingInstance[],
  season: SeasonId,
  dayOfYear: number,
): NextMerchantScheduleInfo {
  const cfg = MERCHANT_CHANNELS[channel];
  if (channel === 'river') {
    if (!hasCompletedPier(buildings)) {
      return {
        available: false,
        reason: 'Постройте Речную пристань для приёма ладей',
        nextDayOfYear: null,
        daysUntilArrival: null,
      };
    }
    if (season === 'winter') {
      const nextSpringDay = cfg.scheduleDaysOfYear[0];
      return {
        available: false,
        reason: 'Река замёрзла зимой — навигация возобновится весной',
        nextDayOfYear: nextSpringDay,
        daysUntilArrival: DAYS_PER_YEAR - dayOfYear + nextSpringDay,
      };
    }
  }

  for (const d of cfg.scheduleDaysOfYear) {
    if (d > dayOfYear) {
      return {
        available: true,
        reason: null,
        nextDayOfYear: d,
        daysUntilArrival: d - dayOfYear,
      };
    }
  }
  const firstNextYear = cfg.scheduleDaysOfYear[0];
  return {
    available: true,
    reason: null,
    nextDayOfYear: firstNextYear,
    daysUntilArrival: DAYS_PER_YEAR - dayOfYear + firstNextYear,
  };
}

export function executeTradeDeal(
  state: SettlementState,
  channel: MerchantChannelId,
  goodId: TradeGoodId,
  side: 'sell' | 'buy',
  season: SeasonId,
  totalDayNumber: number,
): TradeDealResult {
  const visit = state.merchants[channel];
  if (!visit) {
    return { ok: false, reason: 'Купец сейчас отсутствует', settlement: state };
  }

  const good = TRADE_GOODS[goodId];
  const prices = getMerchantLotPrices(goodId, channel, season);
  const res: ResourceInventory = { ...state.resources };
  const nextStock = { ...visit.stockLots };

  if (side === 'sell') {
    const availablePlayer =
      good.resourceId === 'grain' && state.seedReserveLocked
        ? Math.max(0, res.grain - state.seedReserveKg)
        : res[good.resourceId];
    if (availablePlayer < good.lotSize) {
      return {
        ok: false,
        reason:
          good.resourceId === 'grain' && state.seedReserveLocked
            ? 'Недостаточно зерна сверх семенного запаса'
            : `Недостаточно товара (${good.lotLabel})`,
        settlement: state,
      };
    }
    if (visit.cargoUsedKg + good.unitWeightKg > visit.cargoCapacityKg) {
      return { ok: false, reason: 'У купца не хватает грузоподъёмности', settlement: state };
    }
    if (visit.pfennigs < prices.sellPfennigs) {
      return { ok: false, reason: 'У купца кончились пфенниги', settlement: state };
    }

    res[good.resourceId] = round2(res[good.resourceId] - good.lotSize);
    res.pfennigs = round2(res.pfennigs + prices.sellPfennigs);
    nextStock[goodId] = (nextStock[goodId] ?? 0) + 1;

    const updatedVisit: MerchantVisitState = {
      ...visit,
      pfennigs: visit.pfennigs - prices.sellPfennigs,
      cargoUsedKg: round2(visit.cargoUsedKg + good.unitWeightKg),
      stockLots: nextStock,
    };

    const log: SettlementEventLogEntry = {
      id: `trade-sell-${totalDayNumber}-${goodId}-${Date.now()}`,
      day: totalDayNumber,
      kind: 'trade',
      text: `Продано: ${good.label} (${good.lotLabel}) за +${prices.sellPfennigs} пф.`,
    };

    return {
      ok: true,
      settlement: {
        ...state,
        resources: res,
        merchants: { ...state.merchants, [channel]: updatedVisit },
        eventLog: appendEventLogs(state.eventLog, [log]),
      },
    };
  }

  // Buy from merchant
  if ((visit.stockLots[goodId] ?? 0) < 1) {
    return { ok: false, reason: 'Товар у купца закончился', settlement: state };
  }
  if (res.pfennigs < prices.buyPfennigs) {
    return { ok: false, reason: 'Недостаточно пфеннигов в казне', settlement: state };
  }

  res.pfennigs = round2(res.pfennigs - prices.buyPfennigs);
  res[good.resourceId] = round2(res[good.resourceId] + good.lotSize);
  nextStock[goodId] = Math.max(0, (nextStock[goodId] ?? 0) - 1);

  const updatedVisit: MerchantVisitState = {
    ...visit,
    pfennigs: visit.pfennigs + prices.buyPfennigs,
    cargoUsedKg: Math.max(0, round2(visit.cargoUsedKg - good.unitWeightKg)),
    stockLots: nextStock,
  };

  const log: SettlementEventLogEntry = {
    id: `trade-buy-${totalDayNumber}-${goodId}-${Date.now()}`,
    day: totalDayNumber,
    kind: 'trade',
    text: `Куплено: ${good.label} (${good.lotLabel}) за −${prices.buyPfennigs} пф.`,
  };

  return {
    ok: true,
    settlement: {
      ...state,
      resources: res,
      merchants: { ...state.merchants, [channel]: updatedVisit },
      eventLog: appendEventLogs(state.eventLog, [log]),
    },
  };
}
