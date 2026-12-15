import {
  SAXONY_FACTIONS,
  SAXONY_NODES,
  SAXONY_NODE_BY_ID,
  WORLD_AGENT_RULES,
  type SaxonyNodeConfig,
} from '../data/saxonyMapConfig';
import type { SeasonId } from '../data/worldConfig';
import type { SettlementState } from './settlement';

export type DiplomacyStatusId = 'war' | 'hostile' | 'neutral' | 'trade_pact' | 'alliance';
export type WorldAgentType = 'trade_caravan' | 'river_boat' | 'envoy' | 'spy' | 'expedition';
export type EnvoyIntentId = 'improve' | 'trade_pact' | 'alliance' | 'peace';
export type WorldTradeBuyGood = 'salt' | 'iron' | 'none';
export type ExpeditionModeId = 'raid' | 'subjugate';

export interface WorldNodeRuntimeState {
  readonly id: string;
  readonly population: number;
  readonly prosperity: number;
  readonly foodKg: number;
  readonly treasuryPf: number;
  readonly garrison: number;
  readonly relations: number;
  readonly hasTradePact: boolean;
  readonly hasAlliance: boolean;
  readonly intelUntilDay: number;
  readonly vassalized: boolean;
  readonly clearedUntilDay: number;
}

export interface WorldAgentMission {
  readonly id: string;
  readonly type: WorldAgentType;
  readonly targetNodeId: string;
  readonly phase: 'outbound' | 'returning';
  readonly departDay: number;
  readonly progressDays: number;
  readonly oneWayDays: number;
  readonly viaRiver: boolean;
  readonly sentFurs: number;
  readonly sentHides: number;
  readonly buyGood: WorldTradeBuyGood;
  readonly budgetPf: number;
  readonly lootPf: number;
  readonly boughtSaltKg: number;
  readonly boughtIronKg: number;
  readonly envoyIntent?: EnvoyIntentId;
  readonly squadId?: string;
  readonly fighterIds?: readonly string[];
  readonly fighterCount?: number;
  readonly expeditionMode?: ExpeditionModeId;
  readonly summary: string;
}

export interface WorldMapState {
  readonly nodes: Readonly<Record<string, WorldNodeRuntimeState>>;
  readonly agents: readonly WorldAgentMission[];
  readonly lastReport: string | null;
  readonly lastTickDay: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function detHash(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt, 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function getDiplomacyStatus(
  node: WorldNodeRuntimeState,
): { readonly id: DiplomacyStatusId; readonly label: string; readonly color: string } {
  if (node.vassalized) return { id: 'alliance', label: 'Вассал', color: '#e6b84c' };
  if (node.hasAlliance) return { id: 'alliance', label: 'Союз', color: '#63b978' };
  if (node.hasTradePact) return { id: 'trade_pact', label: 'Торговый пакт', color: '#6ca8d9' };
  if (node.relations <= -50) return { id: 'war', label: 'Вражда', color: '#d45a4a' };
  if (node.relations <= -15) return { id: 'hostile', label: 'Напряжённость', color: '#d9934a' };
  return { id: 'neutral', label: 'Нейтралитет', color: '#c4b89c' };
}

export function computeNodeDistance(fromId: string, toId: string): number {
  const a = SAXONY_NODE_BY_ID[fromId];
  const b = SAXONY_NODE_BY_ID[toId];
  if (!a || !b) return 200;
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function canReachByRiver(targetNodeId: string): boolean {
  const target = SAXONY_NODE_BY_ID[targetNodeId];
  return Boolean(target && target.id !== 'player_capital' && target.hasRiver);
}

export function computeOneWayDays(
  targetNodeId: string,
  viaRiver: boolean,
  season: SeasonId,
): number {
  const dist = computeNodeDistance('player_capital', targetNodeId);
  const baseSpeed = WORLD_AGENT_RULES.baseLandUnitsPerDay;
  const speed = viaRiver
    ? baseSpeed * WORLD_AGENT_RULES.riverBoatSpeedMult
    : season === 'winter'
      ? baseSpeed * WORLD_AGENT_RULES.winterLandSpeedMult
      : baseSpeed;
  return Math.max(1, Math.ceil(dist / Math.max(10, speed)));
}

function createInitialNode(cfg: SaxonyNodeConfig, seed: number, idx: number): WorldNodeRuntimeState {
  const jitter = (detHash(seed, idx + 17) - 0.5) * 0.14;
  const factionMeta = SAXONY_FACTIONS[cfg.faction];
  return {
    id: cfg.id,
    population: Math.max(8, Math.round(cfg.basePop * (1 + jitter))),
    prosperity: clamp(Math.round(cfg.baseProsperity + jitter * 40), 10, 100),
    foodKg: Math.max(100, Math.round(cfg.baseFoodKg * (1 + jitter))),
    treasuryPf: Math.max(30, Math.round(cfg.baseTreasuryPf * (1 + jitter))),
    garrison: Math.max(2, Math.round(cfg.baseGarrison * (1 + jitter * 0.5))),
    relations: clamp(factionMeta.initialRelations, -100, 100),
    hasTradePact: false,
    hasAlliance: false,
    intelUntilDay: cfg.id === 'player_capital' ? 999999 : 0,
    vassalized: false,
    clearedUntilDay: 0,
  };
}

export function createInitialWorldMapState(seed: number): WorldMapState {
  const nodes: Record<string, WorldNodeRuntimeState> = {};
  SAXONY_NODES.forEach((cfg, idx) => {
    nodes[cfg.id] = createInitialNode(cfg, seed, idx);
  });
  return {
    nodes,
    agents: [],
    lastReport: null,
    lastTickDay: 0,
  };
}

export function syncPlayerCapitalNode(
  settlement: SettlementState,
  current: WorldNodeRuntimeState,
): WorldNodeRuntimeState {
  const foodKg = Math.round(
    settlement.resources.grain +
      settlement.resources.flour +
      settlement.resources.meatFresh +
      settlement.resources.meatSalted +
      settlement.resources.dairy +
      settlement.resources.offal,
  );
  const fighters = settlement.villagers.filter((v) => v.role === 'retainer' || v.isMercenary).length;
  const prosperity = clamp(
    30 + settlement.settlementTier * 14 + Math.min(20, Math.floor(settlement.population / 2)),
    15,
    100,
  );
  return {
    ...current,
    population: settlement.population,
    prosperity,
    foodKg,
    treasuryPf: Math.round(settlement.resources.pfennigs),
    garrison: fighters,
    relations: 100,
    intelUntilDay: 999999,
  };
}

function stepForeignNodeDaily(
  cfg: SaxonyNodeConfig,
  node: WorldNodeRuntimeState,
  season: SeasonId,
  dayNumber: number,
  seed: number,
): WorldNodeRuntimeState {
  const isWinter = season === 'winter';
  const isBandit = cfg.kind === 'bandit_camp';
  if (isBandit && node.clearedUntilDay > dayNumber) {
    return { ...node, garrison: 0, foodKg: 0 };
  }
  if (isBandit && node.clearedUntilDay === dayNumber) {
    return {
      ...node,
      garrison: Math.max(5, cfg.baseGarrison),
      treasuryPf: Math.max(90, Math.round(cfg.baseTreasuryPf * 0.85)),
      foodKg: cfg.baseFoodKg,
      clearedUntilDay: 0,
    };
  }

  const dailyNeed = node.population * (isWinter ? 1.15 : 0.92);
  const seasonProdMult =
    season === 'autumn' ? 1.48 : season === 'summer' ? 1.24 : season === 'spring' ? 1.04 : 0.32;
  const dailyProd = node.population * 0.96 * seasonProdMult * (0.8 + node.prosperity / 250);
  const nextFood = clamp(Math.round(node.foodKg + dailyProd - dailyNeed), 0, cfg.baseFoodKg * 2.2);

  const taxIncome = Math.round(
    (node.population * (node.prosperity / 100) * (isWinter ? 0.03 : 0.06)) +
      (cfg.kind === 'salt_mines' || cfg.kind === 'harz_mines' ? 6 : 0),
  );
  const garrisonUpkeep = Math.round(node.garrison * 0.25);
  const nextTreasury = clamp(node.treasuryPf + taxIncome - garrisonUpkeep, 20, cfg.baseTreasuryPf * 3);

  const foodRatio = nextFood / Math.max(1, node.population * 6);
  let nextProsperity = node.prosperity;
  if (foodRatio < 0.4 && isWinter) nextProsperity = clamp(nextProsperity - 1, 10, 100);
  else if (foodRatio > 1.2 && dayNumber % 10 === 0) nextProsperity = clamp(nextProsperity + 1, 10, 100);

  let nextPop = node.population;
  if (dayNumber % 15 === 0) {
    const roll = detHash(seed + dayNumber, cfg.x + cfg.y);
    if (foodRatio > 1.0 && !isWinter && roll > 0.35) nextPop = Math.min(Math.round(cfg.basePop * 1.4), nextPop + 2);
    else if (nextFood < 60 && isWinter && roll > 0.5) nextPop = Math.max(Math.round(cfg.basePop * 0.65), nextPop - 2);
  }

  let nextGarrison = node.garrison;
  const targetGarrison = Math.max(4, Math.round(cfg.baseGarrison * (0.7 + nextProsperity / 220)));
  if (dayNumber % 12 === 0 && nextGarrison < targetGarrison && nextTreasury > 80) {
    nextGarrison += 1;
  }

  return {
    ...node,
    population: nextPop,
    prosperity: nextProsperity,
    foodKg: nextFood,
    treasuryPf: nextTreasury,
    garrison: nextGarrison,
  };
}

export function stepWorldMapDaily(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  seed = 104729,
): SettlementState {
  const wm = settlement.worldMap ?? createInitialWorldMapState(seed);
  const nextNodes: Record<string, WorldNodeRuntimeState> = {};
  for (const cfg of SAXONY_NODES) {
    const existing = wm.nodes[cfg.id] ?? createInitialNode(cfg, seed, 0);
    nextNodes[cfg.id] =
      cfg.id === 'player_capital'
        ? syncPlayerCapitalNode(settlement, existing)
        : stepForeignNodeDaily(cfg, existing, season, dayNumber, seed);
  }
  return {
    ...settlement,
    worldMap: {
      ...wm,
      nodes: nextNodes,
      lastTickDay: dayNumber,
    },
  };
}

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

export function normalizeWorldMapState(raw: unknown, seed: number): WorldMapState {
  const base = createInitialWorldMapState(seed);
  if (!isRec(raw) || !isRec(raw.nodes)) return base;
  const nodes: Record<string, WorldNodeRuntimeState> = {};
  for (const cfg of SAXONY_NODES) {
    const def = base.nodes[cfg.id];
    const r = raw.nodes[cfg.id];
    if (!isRec(r)) {
      nodes[cfg.id] = def;
      continue;
    }
    nodes[cfg.id] = {
      id: cfg.id,
      population: Math.max(1, Math.round(num(r.population, def.population))),
      prosperity: clamp(Math.round(num(r.prosperity, def.prosperity)), 0, 100),
      foodKg: Math.max(0, Math.round(num(r.foodKg, def.foodKg))),
      treasuryPf: Math.max(0, Math.round(num(r.treasuryPf, def.treasuryPf))),
      garrison: Math.max(0, Math.round(num(r.garrison, def.garrison))),
      relations: clamp(Math.round(num(r.relations, def.relations)), -100, 100),
      hasTradePact: Boolean(r.hasTradePact),
      hasAlliance: Boolean(r.hasAlliance),
      intelUntilDay: Math.max(0, Math.floor(num(r.intelUntilDay, def.intelUntilDay))),
      vassalized: Boolean(r.vassalized),
      clearedUntilDay: Math.max(0, Math.floor(num(r.clearedUntilDay, 0))),
    };
  }
  const agents: WorldAgentMission[] = [];
  if (Array.isArray(raw.agents)) {
    for (const a of raw.agents) {
      if (!isRec(a) || typeof a.id !== 'string' || typeof a.targetNodeId !== 'string') continue;
      if (!SAXONY_NODE_BY_ID[a.targetNodeId]) continue;
      const type = a.type;
      if (
        type !== 'trade_caravan' &&
        type !== 'river_boat' &&
        type !== 'envoy' &&
        type !== 'spy' &&
        type !== 'expedition'
      ) continue;
      agents.push({
        id: a.id,
        type,
        targetNodeId: a.targetNodeId,
        phase: a.phase === 'returning' ? 'returning' : 'outbound',
        departDay: Math.max(1, Math.floor(num(a.departDay, 1))),
        progressDays: Math.max(0, num(a.progressDays, 0)),
        oneWayDays: Math.max(1, Math.floor(num(a.oneWayDays, 2))),
        viaRiver: Boolean(a.viaRiver),
        sentFurs: Math.max(0, Math.floor(num(a.sentFurs, 0))),
        sentHides: Math.max(0, Math.floor(num(a.sentHides, 0))),
        buyGood: a.buyGood === 'salt' || a.buyGood === 'iron' ? a.buyGood : 'none',
        budgetPf: Math.max(0, Math.round(num(a.budgetPf, 0))),
        lootPf: Math.max(0, Math.round(num(a.lootPf, 0))),
        boughtSaltKg: Math.max(0, Math.round(num(a.boughtSaltKg, 0))),
        boughtIronKg: Math.max(0, Math.round(num(a.boughtIronKg, 0))),
        envoyIntent:
          a.envoyIntent === 'improve' || a.envoyIntent === 'trade_pact' || a.envoyIntent === 'alliance' || a.envoyIntent === 'peace'
            ? a.envoyIntent
            : undefined,
        squadId: typeof a.squadId === 'string' ? a.squadId : undefined,
        fighterIds: Array.isArray(a.fighterIds) ? a.fighterIds.filter((x): x is string => typeof x === 'string') : undefined,
        fighterCount: typeof a.fighterCount === 'number' ? Math.max(0, Math.floor(a.fighterCount)) : undefined,
        expeditionMode: a.expeditionMode === 'subjugate' ? 'subjugate' : a.expeditionMode === 'raid' ? 'raid' : undefined,
        summary: typeof a.summary === 'string' ? a.summary : '',
      });
    }
  }
  return {
    nodes,
    agents,
    lastReport: typeof raw.lastReport === 'string' ? raw.lastReport : null,
    lastTickDay: Math.max(0, Math.floor(num(raw.lastTickDay, 0))),
  };
}
