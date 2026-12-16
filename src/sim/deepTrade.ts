import { DEEP_TRADE_RULES, RARE_GOODS_CONFIG } from '../data/deepTradeConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import { SAXONY_NODE_BY_ID, type SaxonyRegionId } from '../data/saxonyMapConfig';
import { TRADE_GOODS, getMerchantLotPrices, type MerchantChannelId, type TradeGoodId } from '../data/tradeConfig';
import type { SeasonId } from '../data/worldConfig';
import { getAiWarPriceMultiplier } from './aiWars';
import { appendEventLogs, round2 } from './economyHelpers';
import type { SettlementState } from './settlement';
import { createInitialDeepTradeState, type DeepTradeState, type RegionalPriceMultipliers } from './deepTradeTypes';
import type { MerchantVisitState } from './trade';

export type BarterGiveId = TradeGoodId | 'amber';
export type BarterTakeId = TradeGoodId | 'wine';

export interface BarterDealResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly netPfennigs: number;
  readonly settlement: SettlementState;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getDeepTradeState(settlement: SettlementState): DeepTradeState {
  return settlement.deepTrade ?? createInitialDeepTradeState();
}

export function isRoadUnsafeForCaravans(settlement: SettlementState): boolean {
  const wm = settlement.worldMap;
  if (!wm) return false;
  const banditCamps = ['heide_bandits', 'lippe_bandits', 'harz_bandits'];
  const activeCamps = banditCamps.filter((id) => {
    const n = wm.nodes[id];
    return n && n.garrison > 0 && n.clearedUntilDay <= (wm.lastTickDay || 0);
  }).length;
  return activeCamps >= 3 && (wm.nodes.heide_bandits?.garrison ?? 0) >= 6;
}

export function getDynamicPriceMult(
  settlement: SettlementState,
  region: SaxonyRegionId,
  goodId: string,
): number {
  const dt = getDeepTradeState(settlement);
  const rp = dt.regionalPrices[region];
  if (!rp) return 1;
  if (goodId === 'salt') return rp.salt;
  if (goodId === 'grain' || goodId === 'flour') return rp.grain;
  if (goodId === 'iron' || goodId === 'tools') return rp.iron;
  return 1;
}

export function getNodePriceDistortionLabels(
  settlement: SettlementState,
  nodeId: string,
): readonly string[] {
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  if (!cfg) return [];
  const dt = getDeepTradeState(settlement);
  const rp = dt.regionalPrices[cfg.region];
  if (!rp) return [];
  const labels: string[] = [];
  if (rp.salt >= 1.35) labels.push(`Дефицит соли ×${rp.salt.toFixed(1)}`);
  if (rp.grain >= 1.35) labels.push(`Дефицит зерна ×${rp.grain.toFixed(1)}`);
  if (rp.iron >= 1.35) labels.push(`Дефицит железа ×${rp.iron.toFixed(1)}`);
  return labels;
}

export function getBarterUnitPrices(
  settlement: SettlementState,
  channel: MerchantChannelId,
  season: SeasonId,
  goodId: BarterGiveId | BarterTakeId,
): { readonly givePf: number; readonly takePf: number; readonly lotSize: number; readonly weightKg: number; readonly label: string } {
  const dt = getDeepTradeState(settlement);
  const dynMult = getDynamicPriceMult(settlement, 'engern', goodId);
  const unsafeMult = dt.roadUnsafe ? 1 + DEEP_TRADE_RULES.banditUnsafeMarkupBonus : 1;

  if (goodId === 'amber') {
    const base = RARE_GOODS_CONFIG.amber.basePricePf;
    return { givePf: Math.round(base * 0.85), takePf: Math.round(base * unsafeMult), lotSize: 1, weightKg: 1, label: 'Янтарь (1 кг)' };
  }
  if (goodId === 'wine') {
    const base = RARE_GOODS_CONFIG.wine.basePricePf;
    return { givePf: Math.round(base * 0.8), takePf: Math.round(base * unsafeMult), lotSize: 1, weightKg: 1, label: 'Рейнское вино (1 л)' };
  }
  const cfg = TRADE_GOODS[goodId];
  const basePrices = getMerchantLotPrices(goodId, channel, season);
  return {
    givePf: Math.max(1, Math.round(basePrices.sellPfennigs * dynMult)),
    takePf: Math.max(1, Math.round(basePrices.buyPfennigs * dynMult * unsafeMult)),
    lotSize: cfg.lotSize,
    weightKg: cfg.unitWeightKg,
    label: `${cfg.label} (${cfg.lotLabel})`,
  };
}

export function previewBarterDeal(
  settlement: SettlementState,
  channel: MerchantChannelId,
  season: SeasonId,
  giveLots: Readonly<Partial<Record<BarterGiveId, number>>>,
  takeLots: Readonly<Partial<Record<BarterTakeId, number>>>,
): { readonly giveValuePf: number; readonly takeValuePf: number; readonly netPf: number; readonly cargoDeltaKg: number } {
  let giveValuePf = 0;
  let takeValuePf = 0;
  let cargoDeltaKg = 0;
  for (const [id, rawLots] of Object.entries(giveLots)) {
    const lots = Math.max(0, Math.floor(rawLots ?? 0));
    if (lots <= 0) continue;
    const p = getBarterUnitPrices(settlement, channel, season, id as BarterGiveId);
    giveValuePf += p.givePf * lots;
    cargoDeltaKg += p.weightKg * lots;
  }
  for (const [id, rawLots] of Object.entries(takeLots)) {
    const lots = Math.max(0, Math.floor(rawLots ?? 0));
    if (lots <= 0) continue;
    const p = getBarterUnitPrices(settlement, channel, season, id as BarterTakeId);
    takeValuePf += p.takePf * lots;
    cargoDeltaKg -= p.weightKg * lots;
  }
  return { giveValuePf, takeValuePf, netPf: takeValuePf - giveValuePf, cargoDeltaKg };
}

export function executeBarterDeal(
  settlement: SettlementState,
  channel: MerchantChannelId,
  season: SeasonId,
  giveLots: Readonly<Partial<Record<BarterGiveId, number>>>,
  takeLots: Readonly<Partial<Record<BarterTakeId, number>>>,
  dayNumber: number,
): BarterDealResult {
  const visit = settlement.merchants[channel];
  if (!visit) {
    return { ok: false, reason: 'Купец сейчас не в поселении', netPfennigs: 0, settlement };
  }
  const preview = previewBarterDeal(settlement, channel, season, giveLots, takeLots);
  if (preview.giveValuePf === 0 && preview.takeValuePf === 0) {
    return { ok: false, reason: 'Выберите товары для обмена', netPfennigs: 0, settlement };
  }
  if (preview.netPf > 0 && settlement.resources.pfennigs < preview.netPf) {
    return { ok: false, reason: `Не хватает ${preview.netPf} пф. доплаты`, netPfennigs: preview.netPf, settlement };
  }
  if (preview.netPf < 0 && visit.pfennigs < -preview.netPf) {
    return { ok: false, reason: 'У купца не хватает пфеннигов для сдачи', netPfennigs: preview.netPf, settlement };
  }
  if (visit.cargoUsedKg + preview.cargoDeltaKg > visit.cargoCapacityKg) {
    return { ok: false, reason: 'У купца не хватает места в возу/трюме', netPfennigs: preview.netPf, settlement };
  }

  const nextRes: ResourceInventory = { ...settlement.resources };
  const nextStock = { ...visit.stockLots };

  for (const [id, rawLots] of Object.entries(giveLots)) {
    const lots = Math.max(0, Math.floor(rawLots ?? 0));
    if (lots <= 0) continue;
    const gId = id as BarterGiveId;
    const p = getBarterUnitPrices(settlement, channel, season, gId);
    const resKey = gId === 'amber' ? 'amber' : TRADE_GOODS[gId].resourceId;
    const qty = lots * p.lotSize;
    const avail = resKey === 'grain' && settlement.seedReserveLocked
      ? Math.max(0, nextRes.grain - settlement.seedReserveKg)
      : nextRes[resKey];
    if (avail < qty) {
      return { ok: false, reason: `Недостаточно ресурса для бартера (${p.label})`, netPfennigs: preview.netPf, settlement };
    }
    nextRes[resKey] = round2(nextRes[resKey] - qty);
    if (gId !== 'amber') nextStock[gId] = (nextStock[gId] ?? 0) + lots;
  }

  for (const [id, rawLots] of Object.entries(takeLots)) {
    const lots = Math.max(0, Math.floor(rawLots ?? 0));
    if (lots <= 0) continue;
    const tId = id as BarterTakeId;
    const p = getBarterUnitPrices(settlement, channel, season, tId);
    const resKey = tId === 'wine' ? 'wine' : TRADE_GOODS[tId].resourceId;
    if (tId !== 'wine' && (nextStock[tId] ?? 0) < lots) {
      return { ok: false, reason: `У купца нет столько товара (${p.label})`, netPfennigs: preview.netPf, settlement };
    }
    if (tId === 'wine' && lots > 6) {
      return { ok: false, reason: 'Заезжий купец везёт не более 6 л вина', netPfennigs: preview.netPf, settlement };
    }
    if (tId !== 'wine') nextStock[tId] = (nextStock[tId] ?? 0) - lots;
    nextRes[resKey] = round2(nextRes[resKey] + lots * p.lotSize);
  }

  nextRes.pfennigs = round2(nextRes.pfennigs - preview.netPf);
  const nextVisit: MerchantVisitState = {
    ...visit,
    pfennigs: round2(visit.pfennigs + preview.netPf),
    cargoUsedKg: Math.max(0, round2(visit.cargoUsedKg + preview.cargoDeltaKg)),
    stockLots: nextStock,
  };
  const logText = `Бартер (${channel === 'river' ? 'ладья' : 'обоз'}): обмен на ${preview.takeValuePf} пф., доплата ${preview.netPf >= 0 ? `−${preview.netPf}` : `+${-preview.netPf}`} пф.`;
  return {
    ok: true,
    netPfennigs: preview.netPf,
    settlement: {
      ...settlement,
      resources: nextRes,
      merchants: { ...settlement.merchants, [channel]: nextVisit },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `barter-${dayNumber}-${channel}`, day: dayNumber, kind: 'trade', text: logText }]),
    },
  };
}

export function stepDynamicPricesDaily(settlement: SettlementState): SettlementState {
  const dt = getDeepTradeState(settlement);
  const wm = settlement.worldMap;
  const luneburg = wm?.nodes.luneburg;
  const harz = wm?.nodes.rammelsberg;
  const env = settlement.environment;
  const isDrought =
    env?.activeDisaster?.id === 'drought' ||
    env?.activeDisaster?.id === 'flood' ||
    env?.activeDisaster?.id === 'locusts';

  const saltCrisis = Boolean(luneburg && (luneburg.relations <= -40 || luneburg.prosperity < 45));
  const ironCrisis = Boolean(harz && (harz.relations <= -40 || harz.prosperity < 45));

  const nextPrices: Record<SaxonyRegionId, RegionalPriceMultipliers> = { ...dt.regionalPrices };
  for (const reg of Object.keys(nextPrices) as SaxonyRegionId[]) {
    const cur = nextPrices[reg];
    const warMult = getAiWarPriceMultiplier(settlement, reg);
    const targetSalt = (saltCrisis ? (reg === 'ostphalia' || reg === 'engern' ? 2.1 : 1.85) : 1.0) * warMult;
    const targetGrain = (isDrought ? (reg === 'engern' || reg === 'westphalia' ? 1.9 : 1.65) : 1.0) * warMult;
    const targetIron = (ironCrisis ? (reg === 'ostphalia' || reg === 'engern' ? 1.7 : 1.55) : 1.0) * warMult;
    const stepVal = (c: number, t: number) => clamp(Math.round((c + (t - c) * 0.35) * 100) / 100, DEEP_TRADE_RULES.priceMinMult, DEEP_TRADE_RULES.priceMaxMult);
    nextPrices[reg] = {
      salt: stepVal(cur.salt, targetSalt),
      grain: stepVal(cur.grain, targetGrain),
      iron: stepVal(cur.iron, targetIron),
    };
  }
  return {
    ...settlement,
    deepTrade: { ...dt, regionalPrices: nextPrices, roadUnsafe: isRoadUnsafeForCaravans(settlement) },
  };
}

export function devTriggerPriceSpikeState(settlement: SettlementState, kind: 'salt' | 'grain' | 'iron'): SettlementState {
  const dt = getDeepTradeState(settlement);
  const nextPrices: Record<SaxonyRegionId, RegionalPriceMultipliers> = { ...dt.regionalPrices };
  for (const reg of Object.keys(nextPrices) as SaxonyRegionId[]) {
    const cur = nextPrices[reg];
    nextPrices[reg] = {
      ...cur,
      ...(kind === 'salt' ? { salt: 2.1 } : kind === 'grain' ? { grain: 1.9 } : { iron: 1.75 }),
    };
  }
  return { ...settlement, deepTrade: { ...dt, regionalPrices: nextPrices } };
}
