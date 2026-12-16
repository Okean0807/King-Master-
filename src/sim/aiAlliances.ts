import { AI_ALLIANCE_RULES } from '../data/intrigueConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs } from './economyHelpers';
import type { SettlementState } from './settlement';
import type { WorldMapState, WorldNodeRuntimeState } from './worldTick';

export interface AiMarriageAlliance {
  readonly id: string;
  readonly nodeAId: string;
  readonly nodeAName: string;
  readonly nodeBId: string;
  readonly nodeBName: string;
  readonly formedDay: number;
}

function detRoll(seed: number, salt: number): number {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function getNodeMarriageAllies(
  worldMap: WorldMapState | undefined,
  nodeId: string,
): readonly { readonly id: string; readonly name: string }[] {
  const list = worldMap?.aiAlliances ?? [];
  const res: { id: string; name: string }[] = [];
  for (const al of list) {
    if (al.nodeAId === nodeId) res.push({ id: al.nodeBId, name: al.nodeBName });
    else if (al.nodeBId === nodeId) res.push({ id: al.nodeAId, name: al.nodeAName });
  }
  return res;
}

export function formAiMarriageAlliance(
  settlement: SettlementState,
  dayNumber: number,
  seed: number,
): SettlementState {
  const wm = settlement.worldMap;
  if (!wm) return settlement;
  const existing = wm.aiAlliances ?? [];
  if (existing.length >= AI_ALLIANCE_RULES.maxActiveAlliances) return settlement;

  const candidates = SAXONY_NODES.filter(
    (c) =>
      c.id !== 'player_capital' &&
      c.kind !== 'bandit_camp' &&
      c.tier >= 3 &&
      !wm.nodes[c.id]?.vassalized,
  );
  if (candidates.length < 2) return settlement;

  const startIdx = Math.floor(detRoll(seed + dayNumber, 17) * candidates.length);
  for (let i = 0; i < candidates.length; i += 1) {
    const a = candidates[(startIdx + i) % candidates.length];
    const b = candidates.find(
      (c) =>
        c.id !== a.id &&
        (c.faction === a.faction || c.region === a.region) &&
        !existing.some((al) => (al.nodeAId === a.id && al.nodeBId === c.id) || (al.nodeAId === c.id && al.nodeBId === a.id)),
    );
    if (!b) continue;
    const alliance: AiMarriageAlliance = {
      id: `ai-ally-${a.id}-${b.id}-${dayNumber}`,
      nodeAId: a.id,
      nodeAName: a.name,
      nodeBId: b.id,
      nodeBName: b.name,
      formedDay: dayNumber,
    };
    const msg = `Брачный союз ИИ-домов: ${a.name} и ${b.name} скрепили родство.`;
    return {
      ...settlement,
      worldMap: {
        ...wm,
        aiAlliances: [...existing, alliance],
        lastReport: msg,
      },
      dynasty: settlement.dynasty
        ? {
            ...settlement.dynasty,
            chronicle: appendDynastyChronicle(settlement.dynasty.chronicle, {
              id: `chr-${alliance.id}`,
              year: Math.floor((dayNumber - 1) / 180) + 1,
              day: dayNumber,
              kind: 'marriage',
              text: msg,
            }),
          }
        : settlement.dynasty,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: alliance.id, day: dayNumber, kind: 'trade', text: msg }]),
    };
  }
  return settlement;
}

export function stepAiAlliancesDaily(
  settlement: SettlementState,
  dayNumber: number,
  seed: number,
): SettlementState {
  const wm = settlement.worldMap;
  if (!wm) return settlement;
  const nextCheck = wm.nextAiAllianceCheckDay ?? 32;
  if (dayNumber < nextCheck) return settlement;

  const delay = Math.round(
    AI_ALLIANCE_RULES.minIntervalDays +
      detRoll(seed, dayNumber) * (AI_ALLIANCE_RULES.maxIntervalDays - AI_ALLIANCE_RULES.minIntervalDays),
  );
  const formed = formAiMarriageAlliance(settlement, dayNumber, seed);
  if (!formed.worldMap) return formed;
  return {
    ...formed,
    worldMap: {
      ...formed.worldMap,
      nextAiAllianceCheckDay: dayNumber + delay,
    },
  };
}

export function applyAllianceAttackPenalty(
  wm: WorldMapState | undefined,
  nodes: Record<string, WorldNodeRuntimeState>,
  targetNodeId: string,
): void {
  const allies = getNodeMarriageAllies(wm, targetNodeId);
  for (const al of allies) {
    const n = nodes[al.id];
    if (n) {
      nodes[al.id] = {
        ...n,
        relations: Math.max(-100, n.relations + AI_ALLIANCE_RULES.allyAttackRelationsPenalty),
      };
    }
  }
}

export function grantMarriageClaimChance(
  settlement: SettlementState,
  seed: number,
  dayNumber: number,
): SettlementState {
  if (detRoll(seed + dayNumber, 91) >= AI_ALLIANCE_RULES.marriageClaimChance) return settlement;
  const existing = settlement.playerClaims ?? [];
  const pool = SAXONY_NODES.filter(
    (c) => c.id !== 'player_capital' && c.kind !== 'bandit_camp' && c.tier >= 2 && !existing.includes(c.id),
  );
  if (pool.length === 0) return settlement;
  const picked = pool[Math.floor(detRoll(seed, dayNumber + 7) * pool.length)] ?? pool[0];
  const cfg = SAXONY_NODE_BY_ID[picked.id] ?? picked;
  return {
    ...settlement,
    playerClaims: [...existing, cfg.id],
    eventLog: appendEventLogs(settlement.eventLog, [
      { id: `mar-claim-${cfg.id}-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Династический брак принёс роду претензию на ${cfg.name}!` },
    ]),
  };
}

export function normalizeAiAlliances(raw: unknown): readonly AiMarriageAlliance[] {
  if (!Array.isArray(raw)) return [];
  const out: AiMarriageAlliance[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.nodeAId !== 'string' || typeof r.nodeBId !== 'string') continue;
    out.push({
      id: r.id,
      nodeAId: r.nodeAId,
      nodeAName: typeof r.nodeAName === 'string' ? r.nodeAName : r.nodeAId,
      nodeBId: r.nodeBId,
      nodeBName: typeof r.nodeBName === 'string' ? r.nodeBName : r.nodeBId,
      formedDay: typeof r.formedDay === 'number' && Number.isFinite(r.formedDay) ? Math.max(1, Math.floor(r.formedDay)) : 1,
    });
  }
  return out.slice(0, AI_ALLIANCE_RULES.maxActiveAlliances);
}
