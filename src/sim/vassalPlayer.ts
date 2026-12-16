import { PLAYER_VASSAL_RULES } from '../data/courtConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import type { RaidTypeId } from '../data/raidsConfig';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs, round2 } from './economyHelpers';
import type { SettlementState } from './settlement';
import { createInitialWorldMapState } from './worldTick';

export interface PendingBendKneeOffer {
  readonly id: string;
  readonly overlordNodeId: string;
  readonly overlordName: string;
  readonly raidType: RaidTypeId;
  readonly dayNumber: number;
}

export interface PlayerVassalState {
  readonly overlordNodeId: string | null;
  readonly overlordName: string | null;
  readonly vassalSinceDay: number;
  readonly lastTributeDay: number;
  readonly pendingBendKnee: PendingBendKneeOffer | null;
  readonly rebellionActive: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function createInitialPlayerVassalState(): PlayerVassalState {
  return {
    overlordNodeId: null,
    overlordName: null,
    vassalSinceDay: 0,
    lastTributeDay: 0,
    pendingBendKnee: null,
    rebellionActive: false,
  };
}

export function pickOverlordNodeForRaid(settlement: SettlementState, raidType: RaidTypeId): { id: string; name: string } {
  const wm = settlement.worldMap;
  if (raidType === 'danes') {
    const hedeby = SAXONY_NODE_BY_ID['hedeby'];
    if (hedeby) return { id: hedeby.id, name: hedeby.name };
  }
  const bishop = SAXONY_NODES.find((c) => c.isBishopric);
  if (wm) {
    const hostile = SAXONY_NODES.find((c) => c.id !== 'player_capital' && c.kind !== 'bandit_camp' && (wm.nodes[c.id]?.relations ?? 0) <= -15);
    if (hostile) return { id: hostile.id, name: hostile.name };
  }
  const fallback = bishop ?? SAXONY_NODES[1];
  return { id: fallback.id, name: fallback.name };
}

export function triggerBendKneeOffer(
  settlement: SettlementState,
  raidType: RaidTypeId,
  dayNumber: number,
): SettlementState {
  const pv = settlement.playerVassal ?? createInitialPlayerVassalState();
  if (pv.overlordNodeId || pv.pendingBendKnee) return settlement;
  const lord = pickOverlordNodeForRaid(settlement, raidType);
  return {
    ...settlement,
    playerVassal: {
      ...pv,
      pendingBendKnee: {
        id: `bk-${dayNumber}-${lord.id}`,
        overlordNodeId: lord.id,
        overlordName: lord.name,
        raidType,
        dayNumber,
      },
    },
  };
}

export function resolveBendKneeChoice(
  settlement: SettlementState,
  choice: 'bend' | 'fight_to_end',
  dayNumber: number,
  year: number,
): { readonly ok: boolean; readonly settlement: SettlementState } {
  const pv = settlement.playerVassal ?? createInitialPlayerVassalState();
  const offer = pv.pendingBendKnee;
  if (!offer) return { ok: false, settlement };

  if (choice === 'fight_to_end') {
    return {
      ok: true,
      settlement: {
        ...settlement,
        playerVassal: { ...pv, pendingBendKnee: null },
        outcome: { status: 'defeat', dayReached: dayNumber, cause: `Правитель отказался склонить голову перед ${offer.overlordName} и пал в бою.` },
      },
    };
  }

  const d = settlement.dynasty;
  const nextPrestige = Math.max(0, (d?.prestige ?? 0) + PLAYER_VASSAL_RULES.bendKneePrestigePenalty);
  const text = `Принесена вассальная присяга сюзерену (${offer.overlordName}): династия спасена (−25 Престижа, сезонная дань).`;
  return {
    ok: true,
    settlement: {
      ...settlement,
      activeRaid: null,
      dynasty: d
        ? {
            ...d,
            prestige: nextPrestige,
            chronicle: appendDynastyChronicle(d.chronicle, {
              id: `chr-bk-${dayNumber}-${d.chronicle.length}`,
              year,
              day: dayNumber,
              kind: 'event',
              text,
            }),
          }
        : d,
      playerVassal: {
        overlordNodeId: offer.overlordNodeId,
        overlordName: offer.overlordName,
        vassalSinceDay: dayNumber,
        lastTributeDay: dayNumber,
        pendingBendKnee: null,
        rebellionActive: false,
      },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `bk-sworn-${dayNumber}`, day: dayNumber, kind: 'warning', text }]),
    },
  };
}

export function stepPlayerVassalSeasonal(
  settlement: SettlementState,
  dayNumber: number,
): SettlementState {
  const pv = settlement.playerVassal;
  if (!pv || !pv.overlordNodeId) return settlement;

  const duePf = Math.max(
    PLAYER_VASSAL_RULES.minSeasonalTributePf,
    Math.round(settlement.resources.pfennigs * PLAYER_VASSAL_RULES.tributeRateRatio),
  );
  const r = { ...settlement.resources };
  let paidText = '';
  if (r.pfennigs >= duePf) {
    r.pfennigs = round2(r.pfennigs - duePf);
    paidText = `${duePf} пф.`;
  } else {
    const grainEquiv = Math.min(r.grain, duePf * 2);
    r.grain = round2(r.grain - grainEquiv);
    const fursEquiv = Math.min(r.furs, Math.max(1, Math.floor((duePf - grainEquiv * 0.5) / 8)));
    r.furs = round2(r.furs - fursEquiv);
    paidText = `${grainEquiv} кг зерна и ${fursEquiv} шк. пушнины`;
  }
  return {
    ...settlement,
    resources: r,
    playerVassal: { ...pv, lastTributeDay: dayNumber },
    eventLog: appendEventLogs(settlement.eventLog, [
      { id: `vassal-trib-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Уплачена сезонная дань сюзерену (${pv.overlordName}): ${paidText}.` },
    ]),
  };
}

export function declareIndependenceRebellion(
  settlement: SettlementState,
  dayNumber: number,
  year: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const pv = settlement.playerVassal;
  if (!pv || !pv.overlordNodeId) {
    return { ok: false, reason: 'Вы не являетесь вассалом', settlement };
  }
  const wm = settlement.worldMap ?? createInitialWorldMapState(104729);
  const lordId = pv.overlordNodeId;
  const lordName = pv.overlordName ?? lordId;
  const nextNodes = { ...wm.nodes };
  if (nextNodes[lordId]) {
    nextNodes[lordId] = {
      ...nextNodes[lordId],
      relations: clamp(nextNodes[lordId].relations + PLAYER_VASSAL_RULES.rebellionRelationsPenalty, -100, 100),
    };
  }
  const d = settlement.dynasty;
  const text = `Поднято восстание за независимость против ${lordName}! На удел движется карательный отряд.`;
  return {
    ok: true,
    settlement: {
      ...settlement,
      worldMap: { ...wm, nodes: nextNodes },
      nextRaidDay: dayNumber + 3,
      dynasty: d
        ? {
            ...d,
            chronicle: appendDynastyChronicle(d.chronicle, {
              id: `chr-reb-${dayNumber}-${d.chronicle.length}`,
              year,
              day: dayNumber,
              kind: 'event',
              text,
            }),
          }
        : d,
      playerVassal: {
        overlordNodeId: null,
        overlordName: null,
        vassalSinceDay: 0,
        lastTributeDay: pv.lastTributeDay,
        pendingBendKnee: null,
        rebellionActive: true,
      },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `reb-start-${dayNumber}`, day: dayNumber, kind: 'warning', text }]),
    },
  };
}

export function applyRaidOutcomeVassalEffect(
  settlement: SettlementState,
  raidType: RaidTypeId,
  outcome: 'victory' | 'defeat',
  hasLiveDefenders: boolean,
  dayNumber: number,
): SettlementState {
  if (outcome === 'victory' && settlement.playerVassal?.rebellionActive && settlement.dynasty) {
    const np = settlement.dynasty.prestige + PLAYER_VASSAL_RULES.rebellionWinPrestigeGain;
    return {
      ...settlement,
      dynasty: { ...settlement.dynasty, prestige: np, peakPrestige: Math.max(settlement.dynasty.peakPrestige, np) },
      playerVassal: { ...settlement.playerVassal, rebellionActive: false },
    };
  }
  if (outcome === 'defeat' && raidType !== 'wolves' && settlement.resources.pfennigs < 10 && settlement.resources.grain < 15 && !hasLiveDefenders) {
    return triggerBendKneeOffer(settlement, raidType, dayNumber);
  }
  return settlement;
}
