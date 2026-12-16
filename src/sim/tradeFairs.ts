import {
  DEEP_TRADE_RULES,
  RARE_GOODS_CONFIG,
  TRADE_CONTRACTS_CONFIG,
  type RareGoodId,
  type TradeContractId,
} from '../data/deepTradeConfig';
import { DAYS_PER_SEASON, type SeasonId } from '../data/worldConfig';
import { appendDynastyChronicle } from './dynastyTypes';
import { getCourtBonuses } from './court';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import { getDeepTradeState } from './deepTrade';
import type { JahrmarktState } from './deepTradeTypes';
import type { SettlementState } from './settlement';

export interface TradeFairActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly summary?: string;
  readonly settlement: SettlementState;
}

export function buyMarktrechtCharter(
  settlement: SettlementState,
  grantor: 'duke' | 'bishop',
  dayNumber: number,
  year: number,
): TradeFairActionResult {
  const dt = getDeepTradeState(settlement);
  if (dt.hasMarktrecht) {
    return { ok: false, reason: 'Грамота Marktrecht уже получена', settlement };
  }
  if (settlement.settlementTier < DEEP_TRADE_RULES.marktrechtDukeMinTier) {
    return { ok: false, reason: 'Требуется Тир ≥ 2 (Укреплённый двор)', settlement };
  }
  const d = settlement.dynasty;
  if (!d) return { ok: false, reason: 'Нет активной династии', settlement };

  if (grantor === 'duke') {
    if (d.prestige < DEEP_TRADE_RULES.marktrechtDukeMinPrestige) {
      return { ok: false, reason: `Нужно Престижа ≥ ${DEEP_TRADE_RULES.marktrechtDukeMinPrestige}`, settlement };
    }
    if (settlement.resources.pfennigs < DEEP_TRADE_RULES.marktrechtDukeCostPf) {
      return { ok: false, reason: `Нужно ${DEEP_TRADE_RULES.marktrechtDukeCostPf} пф.`, settlement };
    }
  } else {
    if ((d.piety ?? 0) < DEEP_TRADE_RULES.marktrechtBishopMinPiety) {
      return { ok: false, reason: `Нужно Благочестия ≥ ${DEEP_TRADE_RULES.marktrechtBishopMinPiety}`, settlement };
    }
    if (settlement.resources.pfennigs < DEEP_TRADE_RULES.marktrechtBishopCostPf) {
      return { ok: false, reason: `Нужно ${DEEP_TRADE_RULES.marktrechtBishopCostPf} пф.`, settlement };
    }
  }

  const cost = grantor === 'duke' ? DEEP_TRADE_RULES.marktrechtDukeCostPf : DEEP_TRADE_RULES.marktrechtBishopCostPf;
  const text = `Получена грамота «Право рынка» (Marktrecht) от ${grantor === 'duke' ? 'герцога' : 'епископа'} (−${cost} пф.). Сезонные ярмарки открыты!`;
  return {
    ok: true,
    summary: text,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - cost) },
      deepTrade: { ...dt, hasMarktrecht: true, marktrechtGrantedBy: grantor },
      dynasty: {
        ...d,
        chronicle: appendDynastyChronicle(d.chronicle, { id: `chr-mkt-${dayNumber}`, year, day: dayNumber, kind: 'event', text }),
      },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `mkt-${dayNumber}`, day: dayNumber, kind: 'trade', text }]),
    },
  };
}

export function launchJahrmarkt(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
): TradeFairActionResult {
  const dt = getDeepTradeState(settlement);
  if (!dt.hasMarktrecht) {
    return { ok: false, reason: 'Сначала получите грамоту Marktrecht', settlement };
  }
  const hasCustoms = hasCompletedBuilding(settlement.buildings, 'customs_post');
  const repBonus = Math.round((dt.tradeReputation - 50) * 0.25);
  const rawToll =
    DEEP_TRADE_RULES.fairBaseTollPf +
    settlement.settlementTier * 7 +
    (hasCustoms ? 18 : 0) +
    repBonus;
  const tollMult = getCourtBonuses(settlement).stewardFairIncomeMult;
  const tollPf = Math.max(
    DEEP_TRADE_RULES.fairBaseTollPf,
    Math.min(Math.round(DEEP_TRADE_RULES.fairMaxTollPf * 1.25), Math.round(rawToll * tollMult)),
  );
  const seasonLabel = season === 'summer' ? 'Летняя ярмарка' : season === 'autumn' ? 'Осенняя ярмарка' : 'Внеочередная ярмарка';
  const fair: JahrmarktState = {
    active: true,
    seasonLabel,
    startDay: dayNumber,
    daysRemaining: DEEP_TRADE_RULES.fairDurationDays,
    tollCollectedPf: tollPf,
    rareStock: {
      wine: RARE_GOODS_CONFIG.wine.fairStock,
      frisian_cloth: RARE_GOODS_CONFIG.frisian_cloth.fairStock,
      ulfberht_blade: RARE_GOODS_CONFIG.ulfberht_blade.fairStock,
      amber: RARE_GOODS_CONFIG.amber.fairStock,
    },
    horseAvailable: true,
  };
  const nextVillagers = settlement.villagers.map((v) => ({
    ...v,
    needs: { ...v.needs, mood: Math.min(100, Math.round(v.needs.mood + DEEP_TRADE_RULES.fairMoodBonus)) },
  }));
  const text = `${seasonLabel} (Jahrmarkt, 5 дн.) открыта! Ярмарочная пошлина +${tollPf} пф., +${DEEP_TRADE_RULES.fairMoodBonus} Настроя.`;
  return {
    ok: true,
    summary: text,
    settlement: {
      ...settlement,
      villagers: nextVillagers,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs + tollPf) },
      deepTrade: { ...dt, activeFair: fair, lastFairStartDay: dayNumber },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `fair-${dayNumber}`, day: dayNumber, kind: 'trade', text }]),
    },
  };
}

export function buyFairRareGood(
  settlement: SettlementState,
  goodId: RareGoodId,
  dayNumber: number,
): TradeFairActionResult {
  const dt = getDeepTradeState(settlement);
  const fair = dt.activeFair;
  if (!fair || !fair.active) {
    return { ok: false, reason: 'Ярмарка сейчас не идёт', settlement };
  }
  const avail = fair.rareStock[goodId] ?? 0;
  if (avail <= 0) {
    return { ok: false, reason: 'Товар распродан на этой ярмарке', settlement };
  }
  const cfg = RARE_GOODS_CONFIG[goodId];
  if (settlement.resources.pfennigs < cfg.basePricePf) {
    return { ok: false, reason: `Недостаточно средств (нужно ${cfg.basePricePf} пф.)`, settlement };
  }
  const nextRes = { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - cfg.basePricePf) };
  let nextEquip = settlement.equipmentStock;
  if (goodId === 'ulfberht_blade') {
    nextEquip = { ...nextEquip, ulfberht_blade: (nextEquip.ulfberht_blade ?? 0) + 1 };
  } else {
    nextRes[goodId] = round2(nextRes[goodId] + 1);
  }
  const nextFair: JahrmarktState = {
    ...fair,
    rareStock: { ...fair.rareStock, [goodId]: avail - 1 },
  };
  const text = `Куплено на ярмарке: ${cfg.label} (1 ${cfg.unit}) за ${cfg.basePricePf} пф.`;
  return {
    ok: true,
    summary: text,
    settlement: {
      ...settlement,
      resources: nextRes,
      equipmentStock: nextEquip,
      deepTrade: { ...dt, activeFair: nextFair },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `fair-buy-${dayNumber}-${goodId}`, day: dayNumber, kind: 'trade', text }]),
    },
  };
}

export function toggleTradeContract(
  settlement: SettlementState,
  contractId: TradeContractId,
  dayNumber: number,
): TradeFairActionResult {
  const dt = getDeepTradeState(settlement);
  const cfg = TRADE_CONTRACTS_CONFIG[contractId];
  if (settlement.settlementTier < cfg.minTier) {
    return { ok: false, reason: `Долгосрочные контракты доступны с Тира ${cfg.minTier}`, settlement };
  }
  const exists = dt.activeContracts.includes(contractId);
  if (exists) {
    return {
      ok: true,
      summary: `Контракт «${cfg.title}» расторгнут.`,
      settlement: { ...settlement, deepTrade: { ...dt, activeContracts: dt.activeContracts.filter((c) => c !== contractId) } },
    };
  }
  if (dt.activeContracts.length >= DEEP_TRADE_RULES.maxActiveContracts) {
    return { ok: false, reason: `Максимум ${DEEP_TRADE_RULES.maxActiveContracts} активных контракта`, settlement };
  }
  return {
    ok: true,
    summary: `Заключён контракт: ${cfg.title}.`,
    settlement: {
      ...settlement,
      deepTrade: { ...dt, activeContracts: [...dt.activeContracts, contractId] },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `ctr-add-${dayNumber}-${contractId}`, day: dayNumber, kind: 'trade', text: `Заключён ${cfg.title}.` }]),
    },
  };
}

export function stepTradeFairsDaily(
  settlement: SettlementState,
  season: SeasonId,
  dayOfYear: number,
  dayNumber: number,
  isSeasonRollover: boolean,
): SettlementState {
  let next = settlement;
  let dt = getDeepTradeState(next);

  // Tick down active Jahrmarkt
  if (dt.activeFair?.active) {
    const rem = dt.activeFair.daysRemaining - 1;
    dt = { ...dt, activeFair: rem > 0 ? { ...dt.activeFair, daysRemaining: rem } : null };
    next = { ...next, deepTrade: dt };
  }

  // Auto-start seasonal Jahrmarkt (mid-Summer day 67 & mid-Autumn day 112)
  const isFairDay = dayOfYear === DEEP_TRADE_RULES.fairSummerStartDay || dayOfYear === DEEP_TRADE_RULES.fairAutumnStartDay;
  if (dt.hasMarktrecht && isFairDay && dt.lastFairStartDay !== dayNumber) {
    const res = launchJahrmarkt(next, season, dayNumber);
    if (res.ok) {
      next = res.settlement;
      dt = getDeepTradeState(next);
    }
  }

  // Execute Tier 4-5 seasonal contracts
  const seasonKey = Math.floor(Math.max(0, dayNumber - 1) / DAYS_PER_SEASON) + 1;
  if (isSeasonRollover && seasonKey > dt.lastContractSeason && dt.activeContracts.length > 0) {
    let nextRes = { ...next.resources };
    const logs: Array<{ id: string; day: number; kind: 'trade'; text: string }> = [];
    for (const cId of dt.activeContracts) {
      const cfg = TRADE_CONTRACTS_CONFIG[cId];
      if (nextRes.pfennigs >= cfg.costPfPerSeason) {
        nextRes.pfennigs = round2(nextRes.pfennigs - cfg.costPfPerSeason);
        nextRes[cfg.resourceId] = round2(nextRes[cfg.resourceId] + cfg.amountPerSeason);
        logs.push({
          id: `ctr-${dayNumber}-${cId}`,
          day: dayNumber,
          kind: 'trade',
          text: `${cfg.title}: +${cfg.amountPerSeason} ${cfg.unit} (−${cfg.costPfPerSeason} пф.).`,
        });
      }
    }
    next = {
      ...next,
      resources: nextRes,
      deepTrade: { ...dt, lastContractSeason: seasonKey },
      eventLog: logs.length > 0 ? appendEventLogs(next.eventLog, logs) : next.eventLog,
    };
  }
  return next;
}
