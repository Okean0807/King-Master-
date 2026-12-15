import { DEEP_TRADE_RULES } from '../data/deepTradeConfig';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { appendEventLogs, round2 } from './economyHelpers';
import { getDeepTradeState } from './deepTrade';
import type { CaravanEscortMission, CaravanEscortOffer } from './deepTradeTypes';
import type { SettlementState } from './settlement';

export interface EscortActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly summary?: string;
  readonly settlement: SettlementState;
}

const ESCORT_TARGETS = ['celle', 'verden', 'hildesheim', 'luneburg', 'bremen'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 31.17 + 19.43) * 43758.5453;
  return x - Math.floor(x);
}

export function createCaravanEscortOffer(dayNumber: number, seed: number): CaravanEscortOffer {
  const r1 = hash01(dayNumber * 13 + seed);
  const r2 = hash01(dayNumber * 29 + seed);
  const targetNodeId = ESCORT_TARGETS[Math.floor(r1 * ESCORT_TARGETS.length)] ?? 'celle';
  const cfg = SAXONY_NODE_BY_ID[targetNodeId];
  const requiredFighters =
    DEEP_TRADE_RULES.escortMinFighters +
    Math.floor(r2 * (DEEP_TRADE_RULES.escortMaxFighters - DEEP_TRADE_RULES.escortMinFighters + 1));
  const durationDays =
    DEEP_TRADE_RULES.escortMinDays +
    Math.floor(r1 * (DEEP_TRADE_RULES.escortMaxDays - DEEP_TRADE_RULES.escortMinDays + 1));
  const rewardPf = Math.round(
    DEEP_TRADE_RULES.escortRewardMinPf +
      r2 * (DEEP_TRADE_RULES.escortRewardMaxPf - DEEP_TRADE_RULES.escortRewardMinPf),
  );
  return {
    id: `escort-${dayNumber}`,
    targetNodeId,
    targetName: cfg?.name ?? targetNodeId,
    requiredFighters,
    durationDays,
    rewardPf,
    expiresOnDay: dayNumber + 3,
  };
}

export function acceptCaravanEscort(
  settlement: SettlementState,
  dayNumber: number,
  fighterIds?: readonly string[],
): EscortActionResult {
  const dt = getDeepTradeState(settlement);
  const offer = dt.activeEscortOffer;
  if (!offer) {
    return { ok: false, reason: 'Нет активного запроса на охрану каравана', settlement };
  }
  if (dt.activeEscortMission) {
    return { ok: false, reason: 'Отряд уже сопровождает другой караван', settlement };
  }
  const availableFighters = settlement.villagers.filter(
    (v) => (v.role === 'retainer' || v.isMercenary) && v.health > 25,
  );
  const chosen = fighterIds
    ? availableFighters.filter((v) => fighterIds.includes(v.id))
    : availableFighters.slice(0, offer.requiredFighters);

  if (chosen.length < offer.requiredFighters) {
    return {
      ok: false,
      reason: `Нужно минимум ${offer.requiredFighters} бойцов дружины/наёмников (доступно ${availableFighters.length})`,
      settlement,
    };
  }
  const avgCombat = chosen.reduce((s, v) => s + v.skills.combat, 0) / chosen.length;
  const baseRisk = dt.roadUnsafe ? 0.35 : 0.16;
  const riskFactor = clamp(baseRisk - avgCombat * 0.018, 0.04, 0.45);
  const mission: CaravanEscortMission = {
    id: offer.id,
    targetNodeId: offer.targetNodeId,
    targetName: offer.targetName,
    fighterIds: chosen.slice(0, offer.requiredFighters).map((v) => v.id),
    daysRemaining: offer.durationDays,
    rewardPf: offer.rewardPf,
    riskFactor,
  };
  const text = `Конвой (Geleitrecht): ${mission.fighterIds.length} бойцов сопровождают караван в ${offer.targetName} (${offer.durationDays} дн., награда ${offer.rewardPf} пф.).`;
  return {
    ok: true,
    summary: text,
    settlement: {
      ...settlement,
      deepTrade: { ...dt, activeEscortOffer: null, activeEscortMission: mission },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `esc-acc-${dayNumber}`, day: dayNumber, kind: 'trade', text }]),
    },
  };
}

export function declineCaravanEscort(
  settlement: SettlementState,
  dayNumber: number,
  reasonLabel = 'Отказ от охраны каравана',
): EscortActionResult {
  const dt = getDeepTradeState(settlement);
  if (!dt.activeEscortOffer) {
    return { ok: false, reason: 'Нет активного запроса на конвой', settlement };
  }
  const nextRep = clamp(dt.tradeReputation + DEEP_TRADE_RULES.escortFailRepPenalty, DEEP_TRADE_RULES.minReputation, DEEP_TRADE_RULES.maxReputation);
  const text = `${reasonLabel} (${dt.activeEscortOffer.targetName}): торговая репутация ${DEEP_TRADE_RULES.escortFailRepPenalty} (итого ${nextRep}).`;
  return {
    ok: true,
    summary: text,
    settlement: {
      ...settlement,
      deepTrade: { ...dt, activeEscortOffer: null, tradeReputation: nextRep },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `esc-dec-${dayNumber}`, day: dayNumber, kind: 'warning', text }]),
    },
  };
}

export function resolveCaravanEscortOutcome(
  settlement: SettlementState,
  mission: CaravanEscortMission,
  forceOutcome: 'success' | 'ambush_fail' | undefined,
  dayNumber: number,
  seed: number,
): SettlementState {
  const dt = getDeepTradeState(settlement);
  const roll = hash01(dayNumber * 41 + seed);
  const failed = forceOutcome === 'ambush_fail' || (forceOutcome !== 'success' && roll < mission.riskFactor);

  if (!failed) {
    const nextRep = clamp(dt.tradeReputation + DEEP_TRADE_RULES.escortSuccessRepBonus, DEEP_TRADE_RULES.minReputation, DEEP_TRADE_RULES.maxReputation);
    const text = `Конвой в ${mission.targetName} успешен! Получено +${mission.rewardPf} пф., +${DEEP_TRADE_RULES.escortSuccessRepBonus} репутации (итого ${nextRep}).`;
    return {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs + mission.rewardPf) },
      deepTrade: { ...dt, activeEscortMission: null, tradeReputation: nextRep },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `esc-ok-${dayNumber}`, day: dayNumber, kind: 'trade', text }]),
    };
  }

  const nextRep = clamp(dt.tradeReputation + DEEP_TRADE_RULES.escortFailRepPenalty, DEEP_TRADE_RULES.minReputation, DEEP_TRADE_RULES.maxReputation);
  const claimPf = Math.min(settlement.resources.pfennigs, DEEP_TRADE_RULES.escortClaimCostPf);
  const text = `Засада разбойников! Конвой в ${mission.targetName} провален: ${DEEP_TRADE_RULES.escortFailRepPenalty} репутации, иск о возмещении −${claimPf} пф.`;
  return {
    ...settlement,
    resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - claimPf) },
    deepTrade: { ...dt, activeEscortMission: null, tradeReputation: nextRep },
    eventLog: appendEventLogs(settlement.eventLog, [{ id: `esc-fail-${dayNumber}`, day: dayNumber, kind: 'warning', text }]),
  };
}

export function stepCaravanEscortDaily(
  settlement: SettlementState,
  dayNumber: number,
  seed: number,
): SettlementState {
  let next = settlement;
  let dt = getDeepTradeState(next);

  if (dt.activeEscortMission) {
    const rem = dt.activeEscortMission.daysRemaining - 1;
    if (rem <= 0) {
      next = resolveCaravanEscortOutcome(next, dt.activeEscortMission, undefined, dayNumber, seed);
      dt = getDeepTradeState(next);
    } else {
      dt = { ...dt, activeEscortMission: { ...dt.activeEscortMission, daysRemaining: rem } };
      next = { ...next, deepTrade: dt };
    }
  }

  if (dt.activeEscortOffer && dayNumber > dt.activeEscortOffer.expiresOnDay) {
    next = declineCaravanEscort(next, dayNumber, 'Истёк срок ожидания конвоя').settlement;
    dt = getDeepTradeState(next);
  }

  if (!dt.activeEscortOffer && !dt.activeEscortMission && dayNumber >= dt.nextEscortDay) {
    const span = DEEP_TRADE_RULES.escortMaxIntervalDays - DEEP_TRADE_RULES.escortMinIntervalDays;
    const nextInterval = DEEP_TRADE_RULES.escortMinIntervalDays + Math.round(hash01(dayNumber + seed) * span);
    const offer = createCaravanEscortOffer(dayNumber, seed);
    next = {
      ...next,
      deepTrade: { ...dt, activeEscortOffer: offer, nextEscortDay: dayNumber + nextInterval },
      eventLog: appendEventLogs(next.eventLog, [
        { id: `esc-offer-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Запрос Geleitrecht: охрана каравана до ${offer.targetName} (${offer.rewardPf} пф.).` },
      ]),
    };
  }
  return next;
}
