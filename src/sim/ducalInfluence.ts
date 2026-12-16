import { HOFTAG_RULES } from '../data/intrigueConfig';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs, round2 } from './economyHelpers';
import type { SettlementState } from './settlement';

export interface DucalInfluenceState {
  readonly influence: number;
  readonly royalProtectionUntilDay: number;
}

export function createInitialDucalInfluenceState(): DucalInfluenceState {
  return {
    influence: HOFTAG_RULES.initialInfluence,
    royalProtectionUntilDay: 0,
  };
}

export function getDucalInfluence(settlement: SettlementState): DucalInfluenceState {
  return settlement.ducalInfluence ?? createInitialDucalInfluenceState();
}

export function adjustDucalInfluence(settlement: SettlementState, delta: number): SettlementState {
  const cur = getDucalInfluence(settlement);
  const nextVal = Math.max(0, Math.min(HOFTAG_RULES.maxInfluence, Math.round(cur.influence + delta)));
  return {
    ...settlement,
    ducalInfluence: { ...cur, influence: nextVal },
  };
}

export function stepDucalInfluenceSeasonal(settlement: SettlementState): SettlementState {
  const court = settlement.court ?? { advisors: {} };
  let gain = settlement.settlementTier >= 3 ? 1 : 0;
  if (court.advisors.chaplain && court.advisors.chaplain.loyalty >= 30) {
    gain += HOFTAG_RULES.advisorSeasonGain;
  }
  if (court.advisors.steward && court.advisors.steward.loyalty >= 30) {
    gain += HOFTAG_RULES.advisorSeasonGain;
  }
  if (gain <= 0) return settlement;
  return adjustDucalInfluence(settlement, gain);
}

export function hasActiveRoyalProtection(settlement: SettlementState, dayNumber: number): boolean {
  return getDucalInfluence(settlement).royalProtectionUntilDay >= dayNumber;
}

export function enactImperialClaim(
  settlement: SettlementState,
  targetNodeId: string,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly summary: string; readonly settlement: SettlementState } {
  const inf = getDucalInfluence(settlement);
  const cfg = SAXONY_NODE_BY_ID[targetNodeId];
  if (!cfg || cfg.id === 'player_capital' || cfg.kind === 'bandit_camp') {
    return { ok: false, reason: 'Выберите соседний властный узел', summary: 'Неверный узел', settlement };
  }
  const claims = settlement.playerClaims ?? [];
  if (claims.includes(targetNodeId)) {
    return { ok: false, reason: 'У вашего рода уже есть претензия на эти земли', summary: 'Уже есть претензия', settlement };
  }
  if (inf.influence < HOFTAG_RULES.claimInfluenceCost) {
    return { ok: false, reason: `Нужно ${HOFTAG_RULES.claimInfluenceCost} Влияния при дворе`, summary: 'Мало влияния', settlement };
  }
  if (settlement.resources.pfennigs < HOFTAG_RULES.claimPfCost) {
    return { ok: false, reason: `Нужно ${HOFTAG_RULES.claimPfCost} пф. на гербовую пошлину`, summary: 'Мало пфеннигов', settlement };
  }
  const summary = `Имперская грамота закрепляет законную претензию вашего рода на ${cfg.name}.`;
  const nextPrestigeClaim = Math.max(0, (settlement.dynasty?.prestige ?? 0) + 5);
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - HOFTAG_RULES.claimPfCost) },
      ducalInfluence: { ...inf, influence: inf.influence - HOFTAG_RULES.claimInfluenceCost },
      playerClaims: [...claims, targetNodeId],
      dynasty: settlement.dynasty
        ? {
            ...settlement.dynasty,
            prestige: nextPrestigeClaim,
            peakPrestige: Math.max(settlement.dynasty.peakPrestige, nextPrestigeClaim),
            chronicle: appendDynastyChronicle(settlement.dynasty.chronicle, {
              id: `chr-claim-${targetNodeId}-${dayNumber}`,
              year: Math.floor((dayNumber - 1) / 180) + 1,
              day: dayNumber,
              kind: 'event',
              text: summary,
            }),
          }
        : settlement.dynasty,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `hoftag-claim-${targetNodeId}-${dayNumber}`, day: dayNumber, kind: 'trade', text: summary }]),
    },
  };
}

export function enactMediateAiWar(
  settlement: SettlementState,
  warId: string,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly summary: string; readonly settlement: SettlementState } {
  const inf = getDucalInfluence(settlement);
  const wm = settlement.worldMap;
  const wars = wm?.aiWars ?? [];
  const war = wars.find((w) => w.id === warId);
  if (!wm || !war) {
    return { ok: false, reason: 'Нет выбранной активной войны ИИ', summary: 'Война не найдена', settlement };
  }
  if (inf.influence < HOFTAG_RULES.mediateInfluenceCost) {
    return { ok: false, reason: `Нужно ${HOFTAG_RULES.mediateInfluenceCost} Влияния при дворе`, summary: 'Мало влияния', settlement };
  }
  const nextNodes = { ...wm.nodes };
  for (const id of [war.attackerNodeId, war.defenderNodeId]) {
    const n = nextNodes[id];
    if (n) nextNodes[id] = { ...n, relations: Math.min(100, n.relations + HOFTAG_RULES.mediateRelationsBonus) };
  }
  const summary = `Посредничеством при сейме прекращена война: ${war.attackerName} и ${war.defenderName} (+${HOFTAG_RULES.mediatePrestigeBonus} Престижа).`;
  const nextPrestigePeace = Math.max(0, (settlement.dynasty?.prestige ?? 0) + HOFTAG_RULES.mediatePrestigeBonus);
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      ducalInfluence: { ...inf, influence: inf.influence - HOFTAG_RULES.mediateInfluenceCost },
      worldMap: {
        ...wm,
        nodes: nextNodes,
        aiWars: wars.filter((w) => w.id !== warId),
        lastReport: summary,
      },
      dynasty: settlement.dynasty
        ? {
            ...settlement.dynasty,
            prestige: nextPrestigePeace,
            peakPrestige: Math.max(settlement.dynasty.peakPrestige, nextPrestigePeace),
            chronicle: appendDynastyChronicle(settlement.dynasty.chronicle, {
              id: `chr-peace-${warId}-${dayNumber}`,
              year: Math.floor((dayNumber - 1) / 180) + 1,
              day: dayNumber,
              kind: 'event',
              text: summary,
            }),
          }
        : settlement.dynasty,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `hoftag-peace-${warId}-${dayNumber}`, day: dayNumber, kind: 'trade', text: summary }]),
    },
  };
}

export function enactRoyalProtection(
  settlement: SettlementState,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly summary: string; readonly settlement: SettlementState } {
  const inf = getDucalInfluence(settlement);
  if (inf.influence < HOFTAG_RULES.protectionInfluenceCost) {
    return { ok: false, reason: `Нужно ${HOFTAG_RULES.protectionInfluenceCost} Влияния при дворе`, summary: 'Мало влияния', settlement };
  }
  if (settlement.resources.pfennigs < HOFTAG_RULES.protectionPfCost) {
    return { ok: false, reason: `Нужно ${HOFTAG_RULES.protectionPfCost} пф.`, summary: 'Мало пфеннигов', settlement };
  }
  const until = dayNumber + HOFTAG_RULES.protectionDurationDays;
  const summary = `Королевская грамота защиты действует ${HOFTAG_RULES.protectionDurationDays} дн. (до дня ${until}): −50% угроз набегов и шпионажа.`;
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - HOFTAG_RULES.protectionPfCost) },
      ducalInfluence: {
        influence: inf.influence - HOFTAG_RULES.protectionInfluenceCost,
        royalProtectionUntilDay: until,
      },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `hoftag-prot-${dayNumber}`, day: dayNumber, kind: 'trade', text: summary }]),
    },
  };
}

export function normalizeDucalInfluenceState(raw: unknown): DucalInfluenceState {
  if (!raw || typeof raw !== 'object') return createInitialDucalInfluenceState();
  const r = raw as Record<string, unknown>;
  return {
    influence: typeof r.influence === 'number' && Number.isFinite(r.influence) ? Math.max(0, Math.min(100, Math.round(r.influence))) : HOFTAG_RULES.initialInfluence,
    royalProtectionUntilDay: typeof r.royalProtectionUntilDay === 'number' && Number.isFinite(r.royalProtectionUntilDay) ? Math.max(0, Math.floor(r.royalProtectionUntilDay)) : 0,
  };
}
