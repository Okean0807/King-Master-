import { BIOMES_CONFIG, type BiomeId } from '../data/biomesConfig';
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
import { getCultureTradeDiplomacyMult, getSettlementCulture } from './cultureModifiers';
import { appendEventLogs } from './economy';
import { isRiverPortFlooded } from './disasterTypes';
import { computeCustomsTollPfennigs, computeTavernVisitBonusPfennigs, getRiverTradeMultiplier } from './tier4';
import { getDynamicPriceMult } from './deepTrade';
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

const round2 = (v: number): number => Math.round(v * 100) / 100;
export const createInitialTradeChannels = (): TradeChannelsState => ({ overland: null, river: null });
const hasCompletedPier = (buildings: readonly BuildingInstance[]): boolean =>
  buildings.some((b) => b.typeId === 'river_pier' && b.status === 'completed');

export function createMerchantStock(channel: MerchantChannelId, limitMult = 1): Record<TradeGoodId, number> {
  const stock = {} as Record<TradeGoodId, number>;
  for (const id of TRADE_GOOD_ORDER) {
    const base = channel === 'overland' ? TRADE_GOODS[id].overlandBaseLots : TRADE_GOODS[id].riverBaseLots;
    stock[id] = Math.max(base, Math.round(base * limitMult));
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
  const riverMult = getRiverTradeMultiplier(state);
  const logs: SettlementEventLogEntry[] = [];
  let tavernIncomePf = 0;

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
    if (channel === 'river' && (!pierReady || season === 'winter' || isRiverPortFlooded(state))) {
      return null;
    }
    const biomeCfg = BIOMES_CONFIG[state.biomeId ?? 'river_valley'];
    const riverless = !biomeCfg.hasRiver && !biomeCfg.hasCoast;
    const schedule = channel === 'overland' && riverless ? [20, 42, 65, 88, 110, 133, 155] : cfg.scheduleDaysOfYear;
    const arrivalDay = findActiveArrivalDay(schedule, dayOfYear, cfg.stayDays);
    if (arrivalDay === null) return null;
    if (channel === 'overland' && state.deepTrade?.roadUnsafe && (arrivalDay + year * 7) % 5 < 2) return null;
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
    const cultureTradeMult = getCultureTradeDiplomacyMult(getSettlementCulture(state));
    const fairMult = state.deepTrade?.activeFair?.active ? 3 : 1;
    const mult = (channel === 'river' ? riverMult : biomeCfg.caravanCargoMult * cultureTradeMult) * fairMult;
    const bonusPf = computeTavernVisitBonusPfennigs(state, totalDayNumber + (channel === 'river' ? 11 : 3));
    if (bonusPf > 0) {
      tavernIncomePf += bonusPf;
      logs.push({
        id: `tavern-visit-${visitKey}`,
        day: totalDayNumber,
        kind: 'trade',
        text: `Корчма: гости с ${channel === 'river' ? 'ладьи' : 'обоза'} оставили +${bonusPf} пф.`,
      });
    }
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
      pfennigs: Math.round(cfg.initialPursePfennigs * mult),
      cargoCapacityKg: Math.round(cfg.cargoCapacityKg * mult),
      cargoUsedKg: 0,
      stockLots: createMerchantStock(channel, mult),
      equipmentStock: createMerchantEquipmentStock(channel),
    };
  };

  const nextOverland = updateChannel('overland', state.merchants.overland);
  const nextRiver = updateChannel('river', state.merchants.river);

  if (
    nextOverland === state.merchants.overland &&
    nextRiver === state.merchants.river &&
    logs.length === 0 &&
    tavernIncomePf === 0
  ) {
    return state;
  }

  return {
    ...state,
    resources: tavernIncomePf > 0 ? { ...state.resources, pfennigs: round2(state.resources.pfennigs + tavernIncomePf) } : state.resources,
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
  biomeId: BiomeId = 'river_valley',
): NextMerchantScheduleInfo {
  const cfg = MERCHANT_CHANNELS[channel];
  const biomeCfg = BIOMES_CONFIG[biomeId];
  const riverless = !biomeCfg.hasRiver && !biomeCfg.hasCoast;
  if (channel === 'river') {
    if (riverless) {
      return { available: false, reason: 'В безречном крае нет судоходной реки или моря', nextDayOfYear: null, daysUntilArrival: null };
    }
    if (!hasCompletedPier(buildings)) {
      return { available: false, reason: 'Постройте Речную пристань для приёма ладей', nextDayOfYear: null, daysUntilArrival: null };
    }
    if (season === 'winter') {
      const nextSpringDay = cfg.scheduleDaysOfYear[0];
      return { available: false, reason: 'Река замёрзла зимой — навигация возобновится весной', nextDayOfYear: nextSpringDay, daysUntilArrival: DAYS_PER_YEAR - dayOfYear + nextSpringDay };
    }
  }

  const schedule = channel === 'overland' && riverless ? [20, 42, 65, 88, 110, 133, 155] : cfg.scheduleDaysOfYear;
  for (const d of schedule) {
    if (d > dayOfYear) {
      return { available: true, reason: null, nextDayOfYear: d, daysUntilArrival: d - dayOfYear };
    }
  }
  const firstNextYear = schedule[0];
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
  const basePrices = getMerchantLotPrices(goodId, channel, season);
  const dynMult = getDynamicPriceMult(state, 'engern', goodId);
  const unsafeBuyMult = state.deepTrade?.roadUnsafe ? 1.2 : 1;
  const prices = {
    sellPfennigs: Math.max(1, Math.round(basePrices.sellPfennigs * dynMult)),
    buyPfennigs: Math.max(1, Math.round(basePrices.buyPfennigs * dynMult * unsafeBuyMult)),
  };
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

    const tollPf = computeCustomsTollPfennigs(state, prices.sellPfennigs);
    res[good.resourceId] = round2(res[good.resourceId] - good.lotSize);
    res.pfennigs = round2(res.pfennigs + prices.sellPfennigs + tollPf);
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
      text: `Продано: ${good.label} (${good.lotLabel}) за +${prices.sellPfennigs} пф.${tollPf > 0 ? ` (+${tollPf} пф. мыто)` : ''}`,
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

  const tollPf = computeCustomsTollPfennigs(state, prices.buyPfennigs);
  res.pfennigs = round2(res.pfennigs - prices.buyPfennigs + tollPf);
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
    text: `Куплено: ${good.label} (${good.lotLabel}) за −${prices.buyPfennigs} пф.${tollPf > 0 ? ` (+${tollPf} пф. мыто)` : ''}`,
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
