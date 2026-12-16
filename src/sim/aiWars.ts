import { AI_WAR_RULES } from '../data/courtConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID, type SaxonyRegionId } from '../data/saxonyMapConfig';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs, round2 } from './economyHelpers';
import type { SettlementState } from './settlement';
import { createInitialWorldMapState, type WorldNodeRuntimeState } from './worldTick';

export interface AiWarRecord {
  readonly id: string;
  readonly attackerNodeId: string;
  readonly defenderNodeId: string;
  readonly attackerName: string;
  readonly defenderName: string;
  readonly startDay: number;
  readonly endDay: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function detRoll(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt, 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function getActiveAiWars(settlement: SettlementState): readonly AiWarRecord[] {
  return settlement.worldMap?.aiWars ?? [];
}

export function isNodeAtAiWar(settlement: SettlementState, nodeId: string): AiWarRecord | undefined {
  return getActiveAiWars(settlement).find(
    (w) => w.attackerNodeId === nodeId || w.defenderNodeId === nodeId,
  );
}

export function getAiWarPriceMultiplier(settlement: SettlementState, regionId: SaxonyRegionId): number {
  const wars = getActiveAiWars(settlement);
  for (const w of wars) {
    const aCfg = SAXONY_NODE_BY_ID[w.attackerNodeId];
    const dCfg = SAXONY_NODE_BY_ID[w.defenderNodeId];
    if (aCfg?.region === regionId || dCfg?.region === regionId) {
      return 1.35;
    }
  }
  return 1;
}

export function startRandomAiWar(
  settlement: SettlementState,
  dayNumber: number,
  seed: number,
): SettlementState {
  const wm = settlement.worldMap ?? createInitialWorldMapState(seed);
  const active = wm.aiWars ?? [];
  if (active.length >= AI_WAR_RULES.maxActiveWars) return settlement;

  const busyNodes = new Set<string>();
  for (const w of active) {
    busyNodes.add(w.attackerNodeId);
    busyNodes.add(w.defenderNodeId);
  }

  const candidates = SAXONY_NODES.filter(
    (c) => c.id !== 'player_capital' && c.kind !== 'bandit_camp' && !busyNodes.has(c.id) && (wm.nodes[c.id]?.garrison ?? 0) >= 6,
  );
  if (candidates.length < 2) return settlement;

  const idxA = Math.floor(detRoll(seed + dayNumber, 11) * candidates.length);
  const att = candidates[idxA];
  const opponents = candidates.filter((c) => c.id !== att.id && c.faction !== att.faction);
  if (opponents.length === 0) return settlement;

  const idxB = Math.floor(detRoll(seed + dayNumber, 29) * opponents.length);
  const def = opponents[idxB];
  const duration = Math.round(
    AI_WAR_RULES.minWarDays + detRoll(seed + dayNumber, 43) * (AI_WAR_RULES.maxWarDays - AI_WAR_RULES.minWarDays),
  );
  const war: AiWarRecord = {
    id: `aiwar-${dayNumber}-${att.id}-${def.id}`,
    attackerNodeId: att.id,
    defenderNodeId: def.id,
    attackerName: att.name,
    defenderName: def.name,
    startDay: dayNumber,
    endDay: dayNumber + duration,
  };
  const msg = `Усобица в Саксонии: ${att.name} пошёл войной на ${def.name} (${duration} дн.).`;
  return {
    ...settlement,
    worldMap: { ...wm, aiWars: [...active, war], lastReport: msg },
    eventLog: appendEventLogs(settlement.eventLog, [{ id: war.id, day: dayNumber, kind: 'warning', text: msg }]),
  };
}

export function stepAiWarsDaily(
  settlement: SettlementState,
  dayNumber: number,
  year: number,
  seed: number,
): SettlementState {
  const wm = settlement.worldMap;
  if (!wm) return settlement;

  const nextNodes: Record<string, WorldNodeRuntimeState> = { ...wm.nodes };
  const survivingWars: AiWarRecord[] = [];
  const logs: { id: string; day: number; kind: 'warning' | 'trade'; text: string }[] = [];
  let dynasty = settlement.dynasty;

  for (const w of wm.aiWars ?? []) {
    const att = nextNodes[w.attackerNodeId];
    const def = nextNodes[w.defenderNodeId];
    if (!att || !def) continue;

    if (dayNumber >= w.endDay) {
      const attWon = att.garrison >= def.garrison;
      const winner = attWon ? att : def;
      const loser = attWon ? def : att;
      const winnerId = attWon ? w.attackerNodeId : w.defenderNodeId;
      const loserId = attWon ? w.defenderNodeId : w.attackerNodeId;
      const winnerName = attWon ? w.attackerName : w.defenderName;
      const loserName = attWon ? w.defenderName : w.attackerName;
      const contrib = Math.min(Math.round(loser.treasuryPf * 0.35), 90);
      nextNodes[winnerId] = { ...winner, treasuryPf: winner.treasuryPf + contrib };
      nextNodes[loserId] = { ...loser, treasuryPf: Math.max(20, loser.treasuryPf - contrib), garrison: Math.max(3, loser.garrison - 2) };
      const text = `Мир в Саксонии: ${winnerName} одержал верх над ${loserName} и взял контрибуцию ${contrib} пф.`;
      logs.push({ id: `aiwar-end-${dayNumber}-${w.id}`, day: dayNumber, kind: 'trade', text });
      if (dynasty) {
        dynasty = {
          ...dynasty,
          chronicle: appendDynastyChronicle(dynasty.chronicle, {
            id: `chr-war-${dayNumber}-${dynasty.chronicle.length}`,
            year,
            day: dayNumber,
            kind: 'event',
            text,
          }),
        };
      }
      continue;
    }

    // Attrition every 4 days
    if (dayNumber % 4 === 0) {
      nextNodes[w.attackerNodeId] = { ...att, garrison: Math.max(3, att.garrison - 1) };
      nextNodes[w.defenderNodeId] = { ...def, garrison: Math.max(3, def.garrison - 1) };
    }
    survivingWars.push(w);
  }

  let next: SettlementState = {
    ...settlement,
    dynasty,
    worldMap: { ...wm, nodes: nextNodes, aiWars: survivingWars },
    eventLog: logs.length > 0 ? appendEventLogs(settlement.eventLog, logs) : settlement.eventLog,
  };

  const nextCheck = wm.nextAiWarCheckDay ?? AI_WAR_RULES.checkMinDays;
  if (dayNumber >= nextCheck) {
    const delay = Math.round(AI_WAR_RULES.checkMinDays + detRoll(seed, dayNumber) * (AI_WAR_RULES.checkMaxDays - AI_WAR_RULES.checkMinDays));
    next = startRandomAiWar(next, dayNumber, seed);
    if (next.worldMap) {
      next = { ...next, worldMap: { ...next.worldMap, nextAiWarCheckDay: dayNumber + delay } };
    }
  }
  return next;
}

export function supportAiWarFaction(
  settlement: SettlementState,
  nodeId: string,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const war = isNodeAtAiWar(settlement, nodeId);
  if (!war) return { ok: false, reason: 'Этот узел сейчас не воюет', settlement };
  if (settlement.resources.pfennigs < AI_WAR_RULES.supportGiftPf) {
    return { ok: false, reason: `Нужно ${AI_WAR_RULES.supportGiftPf} пф.`, settlement };
  }
  const wm = settlement.worldMap!;
  const node = wm.nodes[nodeId];
  if (!node) return { ok: false, reason: 'Узел не найден', settlement };

  const nextNodes = {
    ...wm.nodes,
    [nodeId]: {
      ...node,
      relations: clamp(node.relations + AI_WAR_RULES.supportRelationsGain, -100, 100),
      garrison: node.garrison + 2,
    },
  };
  const d = settlement.dynasty;
  const nextPrestige = (d?.prestige ?? 0) + AI_WAR_RULES.supportPrestigeGain;
  const name = SAXONY_NODE_BY_ID[nodeId]?.name ?? nodeId;
  const text = `Поддержка в войне для ${name} (−${AI_WAR_RULES.supportGiftPf} пф.): отношения +${AI_WAR_RULES.supportRelationsGain}, Престиж +${AI_WAR_RULES.supportPrestigeGain}.`;
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - AI_WAR_RULES.supportGiftPf) },
      dynasty: d ? { ...d, prestige: nextPrestige, peakPrestige: Math.max(d.peakPrestige, nextPrestige) } : d,
      worldMap: { ...wm, nodes: nextNodes },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `war-sup-${dayNumber}-${nodeId}`, day: dayNumber, kind: 'trade', text }]),
    },
  };
}
