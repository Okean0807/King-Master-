import {
  RELATIONSHIP_THRESHOLDS,
  SOCIAL_RULES,
  type RelationshipEdge,
  type RelationshipMap,
  type RelationshipStatus,
} from '../data/socialConfig';
import type { SeasonId } from '../data/worldConfig';
import { hashGeneticsSeed } from './genetics';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';

export function makePairKey(id1: string, id2: string): string {
  return id1 < id2 ? `${id1}|${id2}` : `${id2}|${id1}`;
}

export function clampRelScore(score: number): number {
  return Math.max(RELATIONSHIP_THRESHOLDS.minScore, Math.min(RELATIONSHIP_THRESHOLDS.maxScore, Math.round(score)));
}

export function resolveRelationshipStatus(
  score: number,
  currentStatus: RelationshipStatus = 'neutral',
): RelationshipStatus {
  if (currentStatus === 'spouse' && score > RELATIONSHIP_THRESHOLDS.rivalMax) return 'spouse';
  if (currentStatus === 'lover' && score > RELATIONSHIP_THRESHOLDS.rivalMax) return 'lover';
  if (score <= RELATIONSHIP_THRESHOLDS.bloodEnemyMax) return 'blood_enemy';
  if (score <= RELATIONSHIP_THRESHOLDS.rivalMax) return 'rival';
  if (score >= RELATIONSHIP_THRESHOLDS.friendMin) return 'friend';
  return 'neutral';
}

export function getRelationshipEdge(
  relationships: RelationshipMap | undefined,
  id1: string,
  id2: string,
): RelationshipEdge | null {
  if (!relationships || id1 === id2) return null;
  return relationships[makePairKey(id1, id2)] ?? null;
}

export function getRelationshipScore(
  relationships: RelationshipMap | undefined,
  id1: string,
  id2: string,
): number {
  return getRelationshipEdge(relationships, id1, id2)?.score ?? 0;
}

export function getRelationshipStatus(
  relationships: RelationshipMap | undefined,
  id1: string,
  id2: string,
): RelationshipStatus {
  return getRelationshipEdge(relationships, id1, id2)?.status ?? 'neutral';
}

export function setRelationshipEdge(
  relationships: RelationshipMap | undefined,
  id1: string,
  id2: string,
  score: number,
  dayNumber: number,
  forcedStatus?: RelationshipStatus,
): Record<string, RelationshipEdge> {
  const next: Record<string, RelationshipEdge> = { ...(relationships ?? {}) };
  if (id1 === id2) return next;
  const key = makePairKey(id1, id2);
  const [a, b] = id1 < id2 ? [id1, id2] : [id2, id1];
  const clamped = clampRelScore(score);
  const prevStatus = next[key]?.status ?? 'neutral';
  const status = forcedStatus ?? resolveRelationshipStatus(clamped, prevStatus);
  next[key] = { a, b, score: clamped, status, lastInteractionDay: dayNumber };
  return next;
}

export function adjustRelationshipScore(
  relationships: RelationshipMap | undefined,
  id1: string,
  id2: string,
  delta: number,
  dayNumber: number,
): Record<string, RelationshipEdge> {
  const prev = getRelationshipEdge(relationships, id1, id2);
  const baseScore = prev?.score ?? 0;
  return setRelationshipEdge(relationships, id1, id2, baseScore + delta, dayNumber);
}

export function listPersonRelationships(
  relationships: RelationshipMap | undefined,
  personId: string,
): Array<{ readonly otherId: string; readonly edge: RelationshipEdge }> {
  if (!relationships) return [];
  const out: Array<{ readonly otherId: string; readonly edge: RelationshipEdge }> = [];
  for (const edge of Object.values(relationships)) {
    if (edge.a === personId) out.push({ otherId: edge.b, edge });
    else if (edge.b === personId) out.push({ otherId: edge.a, edge });
  }
  return out.sort((x, y) => Math.abs(y.edge.score) - Math.abs(x.edge.score));
}

export function initializeStartingRelationships(
  villagers: readonly Villager[],
  seed: number,
): Record<string, RelationshipEdge> {
  let map: Record<string, RelationshipEdge> = {};
  for (let i = 0; i < villagers.length; i += 1) {
    const a = villagers[i];
    for (let j = i + 1; j < villagers.length; j += 1) {
      const b = villagers[j];
      const h = hashGeneticsSeed(`rel:${seed}:${a.id}:${b.id}`);
      let score = 0;
      if (a.homeId && a.homeId === b.homeId) score += 16;
      if (a.clanId && a.clanId === b.clanId) score += 18;
      if (a.traits.includes('grumpy') || b.traits.includes('grumpy')) score -= 18;
      if (a.traits.includes('loyal') || b.traits.includes('hardworking')) score += 6;
      if (h % 9 === 0) score += 35;
      else if (h % 13 === 0) score -= 40;
      if (Math.abs(score) >= 12) {
        map = setRelationshipEdge(map, a.id, b.id, score, 1);
      }
    }
  }
  return map;
}

export function getWorkSocialModifiers(
  v: Villager,
  allVillagers: readonly Villager[] | undefined,
  relationships: RelationshipMap | undefined,
): number {
  if (!allVillagers || !relationships) return 1;
  let nearFriend = false;
  let nearRival = false;
  for (const other of allVillagers) {
    if (other.id === v.id) continue;
    if (Math.hypot(other.x - v.x, other.y - v.y) > SOCIAL_RULES.nearbyRadiusTiles) continue;
    const status = getRelationshipStatus(relationships, v.id, other.id);
    if (status === 'friend' || status === 'spouse' || status === 'lover') nearFriend = true;
    else if (status === 'rival' || status === 'blood_enemy') nearRival = true;
  }
  let mult = 1;
  if (nearFriend) mult *= SOCIAL_RULES.friendWorkSpeedMult;
  if (nearRival) mult *= SOCIAL_RULES.rivalWorkSpeedMult;
  return mult;
}

export function hasCombatBrotherhood(
  v: Villager,
  squadMembers: readonly Villager[],
  relationships: RelationshipMap | undefined,
): boolean {
  for (const mate of squadMembers) {
    if (mate.id === v.id) continue;
    const status = getRelationshipStatus(relationships, v.id, mate.id);
    if (status === 'friend' || status === 'spouse' || status === 'lover') return true;
    if (
      (v.fatherId && (mate.id === v.fatherId || mate.fatherId === v.fatherId)) ||
      (v.motherId && (mate.id === v.motherId || mate.motherId === v.motherId)) ||
      mate.fatherId === v.id ||
      mate.motherId === v.id
    ) {
      return true;
    }
  }
  return false;
}

export function stepSocialRelationshipsDaily(
  settlement: SettlementState,
  dayNumber: number,
  _season: SeasonId,
): SettlementState {
  const villagers = settlement.villagers;
  let rels: Record<string, RelationshipEdge> = { ...(settlement.relationships ?? {}) };
  const hasAle = settlement.resources.ale >= 1;
  const brawlers = new Set<string>();
  const logTexts: string[] = [];

  for (let i = 0; i < villagers.length; i += 1) {
    const a = villagers[i];
    for (let j = i + 1; j < villagers.length; j += 1) {
      const b = villagers[j];
      if ((hashGeneticsSeed(`soc:${dayNumber}:${a.id}:${b.id}`) % 4) !== 0) continue;
      let delta = 0;
      const sameHouse = Boolean(a.homeId && a.homeId === b.homeId);
      const nearby = Math.hypot(a.x - b.x, a.y - b.y) <= SOCIAL_RULES.nearbyRadiusTiles;
      if (sameHouse) delta += 2;
      if (nearby && a.role === b.role) delta += 2;
      if (hasAle && (sameHouse || nearby)) delta += 1;
      if (a.traits.includes('grumpy') || b.traits.includes('grumpy')) delta -= 2;
      if (a.needs.hunger < 30 || b.needs.hunger < 30) delta -= 3;
      if (
        (a.estate === 'edeling' && b.estate === 'knecht') ||
        (b.estate === 'edeling' && a.estate === 'knecht')
      ) {
        delta -= 1;
      }
      if (delta !== 0) {
        rels = adjustRelationshipScore(rels, a.id, b.id, delta, dayNumber);
        const edge = rels[makePairKey(a.id, b.id)];
        if (
          edge &&
          (edge.status === 'rival' || edge.status === 'blood_enemy') &&
          nearby &&
          hashGeneticsSeed(`brawl:${dayNumber}:${a.id}:${b.id}`) % 18 === 0 &&
          logTexts.length === 0
        ) {
          brawlers.add(a.id);
          brawlers.add(b.id);
          rels = adjustRelationshipScore(rels, a.id, b.id, -8, dayNumber);
          logTexts.push(`Стычка между соперниками: ${a.name} и ${b.name} подрались (отношения ухудшились).`);
        }
      }
    }
  }

  const nextVillagers = villagers.map((v) => {
    const nextGrief = Math.max(0, (v.griefDaysLeft ?? 0) - 1);
    const bruised = brawlers.has(v.id);
    if (nextGrief === (v.griefDaysLeft ?? 0) && !bruised) return v;
    return {
      ...v,
      ...(nextGrief !== (v.griefDaysLeft ?? 0) ? { griefDaysLeft: nextGrief } : {}),
      ...(bruised
        ? {
            health: Math.max(20, v.health - SOCIAL_RULES.brawlDamageHp),
            needs: { ...v.needs, mood: Math.max(5, v.needs.mood - 8) },
          }
        : {}),
    };
  });

  const nextLogs = logTexts.map((text, idx) => ({
    id: `soc-brawl-${dayNumber}-${idx}`,
    day: dayNumber,
    kind: 'warning' as const,
    text,
  }));
  return {
    ...settlement,
    villagers: nextVillagers,
    relationships: rels,
    eventLog: nextLogs.length > 0 ? [...settlement.eventLog, ...nextLogs].slice(-36) : settlement.eventLog,
  };
}

export function applyFeastSocialBonus(
  settlement: SettlementState,
  gain: number,
  dayNumber: number,
): SettlementState {
  let rels: Record<string, RelationshipEdge> = { ...(settlement.relationships ?? {}) };
  const vs = settlement.villagers;
  for (let i = 0; i < vs.length; i += 1) {
    for (let j = i + 1; j < vs.length; j += 1) {
      rels = adjustRelationshipScore(rels, vs[i].id, vs[j].id, gain, dayNumber);
    }
  }
  return { ...settlement, relationships: rels };
}

export function applyDeathSocialGrief(
  settlement: SettlementState,
  deadVillagers: readonly Villager[],
  dayNumber: number,
): SettlementState {
  if (deadVillagers.length === 0) return settlement;
  const deadIds = new Set(deadVillagers.map((d) => d.id));
  const grievers = new Set<string>();
  const rels = settlement.relationships;

  for (const d of deadVillagers) {
    for (const v of settlement.villagers) {
      if (deadIds.has(v.id)) continue;
      const status = getRelationshipStatus(rels, d.id, v.id);
      const isFamily =
        v.spouseId === d.id ||
        d.spouseId === v.id ||
        v.loverId === d.id ||
        v.fatherId === d.id ||
        v.motherId === d.id ||
        d.fatherId === v.id ||
        d.motherId === v.id;
      if (isFamily || status === 'friend' || status === 'spouse' || status === 'lover') {
        grievers.add(v.id);
      }
    }
  }

  const nextVillagers = settlement.villagers.map((v) => {
    const widowed = v.spouseId && deadIds.has(v.spouseId);
    const lostLover = v.loverId && deadIds.has(v.loverId);
    const grieving = grievers.has(v.id);
    if (!widowed && !lostLover && !grieving) return v;
    return {
      ...v,
      ...(widowed ? { spouseId: null } : {}),
      ...(lostLover ? { loverId: null } : {}),
      ...(grieving
        ? {
            griefDaysLeft: SOCIAL_RULES.griefDaysOnLoss,
            needs: { ...v.needs, mood: Math.max(5, v.needs.mood - 15) },
          }
        : {}),
    };
  });
  let nextRels = rels ? { ...rels } : undefined;
  if (nextRels) {
    for (const [k, edge] of Object.entries(nextRels)) {
      if ((deadIds.has(edge.a) || deadIds.has(edge.b)) && (edge.status === 'spouse' || edge.status === 'lover')) {
        nextRels[k] = { ...edge, status: 'friend', lastInteractionDay: dayNumber };
      }
    }
  }
  return { ...settlement, villagers: nextVillagers, relationships: nextRels };
}

export function normalizeRelationships(raw: unknown): RelationshipMap | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, RelationshipEdge> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const e = v as Partial<RelationshipEdge>;
    if (typeof e.a === 'string' && typeof e.b === 'string' && typeof e.score === 'number' && Number.isFinite(e.score)) {
      const status: RelationshipStatus =
        e.status === 'friend' || e.status === 'rival' || e.status === 'lover' || e.status === 'spouse' || e.status === 'blood_enemy'
          ? e.status
          : resolveRelationshipStatus(e.score);
      out[k] = { a: e.a, b: e.b, score: clampRelScore(e.score), status, ...(typeof e.lastInteractionDay === 'number' ? { lastInteractionDay: e.lastInteractionDay } : {}) };
    }
  }
  return out;
}
