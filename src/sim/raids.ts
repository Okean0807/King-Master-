import {
  COMBAT_RULES,
  RAIDS_CONFIG,
  RAID_ENEMY_ARCHETYPES,
  RAID_TYPE_ORDER,
  computeScaledRaidCount,
  type RaidEnemyArchetypeId,
  type RaidTypeId,
} from '../data/raidsConfig';
import { BIOMES_CONFIG, type BiomeId } from '../data/biomesConfig';
import type { EquipmentItemId } from '../data/equipmentConfig';
import type { SeasonId } from '../data/worldConfig';
import { evaluateDeserterWaveArrival } from './deserters';
import { appendEventLogs } from './economyHelpers';
import { getTerrainAt, type WorldMap } from './mapGen';
import { beginManualRaidBattle, dismissBattleReport, resolveRaidPrisoners } from './raidPrisoners';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { syncSquadBannerBearers } from './squads';
import { isPointPassable, type WorldPoint } from './villagerMovement';
import { getWatchtowerEffects } from './watchtower';

export { beginManualRaidBattle, dismissBattleReport, resolveRaidPrisoners };

export interface RaidEnemy {
  readonly id: string;
  readonly archetypeId: RaidEnemyArchetypeId;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly attack: number;
  readonly defense: number;
  readonly speed: number;
  readonly range: number;
  readonly attackIntervalSec: number;
  readonly attackCooldown: number;
  readonly isRanged: boolean;
  readonly isWolf: boolean;
  readonly isLeader: boolean;
  readonly routing: boolean;
  readonly facing: 1 | -1;
}

export interface RaidProjectile {
  readonly id: string;
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
  readonly progress: number;
  readonly color: string;
  readonly isEnemy: boolean;
}

export interface ActiveRaidState {
  readonly id: string;
  readonly type: RaidTypeId;
  readonly phase: 'alert' | 'battle';
  readonly spawnDay: number;
  readonly originLabel: string;
  readonly spawnPoint: WorldPoint;
  readonly enemies: readonly RaidEnemy[];
  readonly initialEnemyCount: number;
  readonly enemyMorale: number;
  readonly projectiles: readonly RaidProjectile[];
  readonly elapsedSec: number;
  readonly lootedPfennigs: number;
  readonly lootedGrainKg: number;
  readonly playerDeadNames: readonly string[];
  readonly playerWoundedNames: readonly string[];
  readonly battleLog: readonly string[];
  readonly hasSiegeRam?: boolean;
  readonly ramBurned?: boolean;
}

export interface PendingRaidWarning {
  readonly type: RaidTypeId;
  readonly arrivalDay: number;
  readonly estimatedCount: number;
  readonly originLabel: string;
  readonly hasSiegeRam?: boolean;
  readonly ramBurned?: boolean;
}

export interface BattleReport {
  readonly raidId: string;
  readonly type: RaidTypeId;
  readonly mode: 'manual' | 'auto';
  readonly outcome: 'victory' | 'defeat';
  readonly day: number;
  readonly enemiesTotal: number;
  readonly enemiesDefeated: number;
  readonly enemiesRouted: number;
  readonly playerDeadNames: readonly string[];
  readonly playerWoundedNames: readonly string[];
  readonly lootPfennigs: number;
  readonly lootHides: number;
  readonly lootEquipment: readonly EquipmentItemId[];
  readonly lostPfennigs: number;
  readonly lostGrainKg: number;
  readonly prisonersCount: number;
  readonly prisonersResolved: boolean;
  readonly phases: readonly string[];
}

export interface RaidActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function resolveRaidSpawnPoint(
  map: WorldMap,
  settlement: SettlementState,
  type: RaidTypeId,
): WorldPoint {
  const origin = RAIDS_CONFIG[type].origin;
  const center = map.landmarks.clearingCenter;

  if (origin === 'river') {
    const pier = settlement.buildings.find((b) => b.typeId === 'river_pier' && b.status === 'completed');
    const anchor = pier ? { x: pier.x + pier.width * 0.5, y: pier.y + pier.height * 0.5 } : map.landmarks.portSite;
    for (let r = 1; r <= 12; r += 1) {
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          const tx = Math.floor(anchor.x) + dx;
          const ty = Math.floor(anchor.y) + dy;
          if (tx < 2 || ty < 2 || tx >= map.width - 2 || ty >= map.height - 2) continue;
          const t = getTerrainAt(map, tx, ty);
          if ((t === 'shore' || t === 'meadow') && isPointPassable(map, settlement.buildings, tx + 0.5, ty + 0.5)) {
            return { x: tx + 0.5, y: ty + 0.5 };
          }
        }
      }
    }
    return { x: map.landmarks.portSite.x + 0.5, y: map.landmarks.portSite.y + 0.5 };
  }

  if (origin === 'road') {
    let best: WorldPoint | null = null;
    let bestScore = -Infinity;
    for (let ty = 3; ty < map.height - 3; ty += 2) {
      for (let tx = 3; tx < map.width - 3; tx += 2) {
        if (getTerrainAt(map, tx, ty) !== 'road') continue;
        const distFromVillage = Math.hypot(tx - center.x, ty - center.y);
        if (distFromVillage < 14 || distFromVillage > 34) continue;
        if (!isPointPassable(map, settlement.buildings, tx + 0.5, ty + 0.5)) continue;
        if (distFromVillage > bestScore) {
          bestScore = distFromVillage;
          best = { x: tx + 0.5, y: ty + 0.5 };
        }
      }
    }
    if (best) return best;
    return { x: Math.max(4, map.landmarks.roadCenter.x - 10) + 0.5, y: map.landmarks.roadCenter.y + 0.5 };
  }

  // Forest edge near clearing (14..26 tiles away)
  let bestForest: WorldPoint | null = null;
  let bestDiff = Infinity;
  for (let ty = 4; ty < map.height - 4; ty += 2) {
    for (let tx = 4; tx < map.width - 4; tx += 2) {
      if (getTerrainAt(map, tx, ty) !== 'forest') continue;
      const dist = Math.hypot(tx - center.x, ty - center.y);
      const diff = Math.abs(dist - 18);
      if (diff < bestDiff && isPointPassable(map, settlement.buildings, tx + 0.5, ty + 0.5)) {
        bestDiff = diff;
        bestForest = { x: tx + 0.5, y: ty + 0.5 };
      }
    }
  }
  return bestForest ?? { x: Math.max(4, center.x - 16) + 0.5, y: Math.max(4, center.y - 10) + 0.5 };
}

export function createRaidEnemies(
  type: RaidTypeId,
  tier: 1 | 2 | 3 | 4 | 5,
  population: number,
  spawnPoint: WorldPoint,
  seed: number,
): readonly RaidEnemy[] {
  const count = computeScaledRaidCount(type, tier, population, seed);
  const enemies: RaidEnemy[] = [];
  for (let i = 0; i < count; i += 1) {
    let archId: RaidEnemyArchetypeId = 'wolf';
    if (type === 'bandits') archId = i % 3 === 2 ? 'bandit_archer' : 'bandit_spear';
    else if (type === 'deserters') archId = i % 3 === 2 ? 'deserter_archer' : 'deserter_veteran';
    else if (type === 'danes') archId = i === 0 ? 'dane_jarl' : 'dane_raider';
    const arch = RAID_ENEMY_ARCHETYPES[archId];
    const col = i % 4;
    const row = Math.floor(i / 4);
    const ox = (col - 1.5) * 0.95;
    const oy = (row - 0.5) * 0.95;
    enemies.push({
      id: `raid-${type}-${seed}-${i}`,
      archetypeId: archId,
      name: arch.label,
      x: Math.max(2, Math.min(93, spawnPoint.x + ox)),
      y: Math.max(2, Math.min(93, spawnPoint.y + oy)),
      hp: arch.maxHp,
      maxHp: arch.maxHp,
      attack: arch.attack,
      defense: arch.defense,
      speed: arch.speed,
      range: arch.range,
      attackIntervalSec: arch.attackIntervalSec,
      attackCooldown: 0.25 + (i % 3) * 0.15,
      isRanged: arch.isRanged,
      isWolf: arch.isWolf,
      isLeader: arch.isLeader,
      routing: false,
      facing: spawnPoint.x > 48 ? -1 : 1,
    });
  }
  return enemies;
}

export function spawnRaidState(
  map: WorldMap,
  settlement: SettlementState,
  type: RaidTypeId,
  dayNumber: number,
): RaidActionResult {
  const cfg = RAIDS_CONFIG[type];
  const originLabel = type === 'danes' && map.biomeId === 'sea_coast' ? 'Морской берег / Бухта' : cfg.originLabel;
  const spawnPoint = resolveRaidSpawnPoint(map, settlement, type);
  const enemies = createRaidEnemies(type, settlement.settlementTier, settlement.villagers.length, spawnPoint, dayNumber * 31 + settlement.villagers.length);
  const raid: ActiveRaidState = {
    id: `raid-${dayNumber}-${type}`, type, phase: 'alert', spawnDay: dayNumber, originLabel, spawnPoint,
    enemies, initialEnemyCount: enemies.length,
    enemyMorale: type === 'danes' ? 92 : type === 'bandits' ? 76 : type === 'deserters' ? 46 : 68,
    projectiles: [], elapsedSec: 0, lootedPfennigs: 0, lootedGrainKg: 0,
    playerDeadNames: [], playerWoundedNames: [],
    battleLog: [`${cfg.title} (${enemies.length}) вышли со стороны: ${originLabel}.`],
  };
  const log: SettlementEventLogEntry = {
    id: `raid-arrive-${dayNumber}-${type}`, day: dayNumber, kind: 'warning',
    text: `ТРЕВОГА: ${cfg.title} (${enemies.length}) у границ (${originLabel})!`,
  };
  const synced = syncSquadBannerBearers(settlement);
  const interval = COMBAT_RULES.raidBaseIntervalDays[settlement.settlementTier];
  return {
    ok: true,
    settlement: {
      ...synced, activeRaid: raid, pendingRaidWarning: null, lastBattleReport: null,
      nextRaidDay: dayNumber + interval, eventLog: appendEventLogs(synced.eventLog, [log]),
    },
  };
}

export function pickScheduledRaidType(
  tier: 1 | 2 | 3 | 4 | 5,
  season: SeasonId,
  seed: number,
  biomeId?: BiomeId,
): RaidTypeId {
  const bCfg = biomeId ? BIOMES_CONFIG[biomeId] : null;
  const hasWater = !bCfg || bCfg.hasRiver || bCfg.hasCoast;
  const weightOf = (id: RaidTypeId): number => {
    const base = RAIDS_CONFIG[id].seasonWeights[season];
    return id === 'danes' && bCfg?.hasCoast ? base * 1.5 : base;
  };
  const eligible = RAID_TYPE_ORDER.filter((id) => {
    const cfg = RAIDS_CONFIG[id];
    if (id === 'danes' && !hasWater) return false;
    if (tier < cfg.minTier || (season === 'winter' && !cfg.winterAllowed)) return false;
    return cfg.seasonWeights[season] > 0;
  });
  const totalW = eligible.reduce((sum, id) => sum + weightOf(id), 0);
  let roll = hash01(seed) * totalW;
  for (const id of eligible) {
    roll -= weightOf(id);
    if (roll <= 0) return id;
  }
  return eligible[0] ?? 'wolves';
}

export function stepDailyRaidScheduler(
  map: WorldMap,
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
): { readonly settlement: SettlementState; readonly raidArrived: boolean } {
  // 1. Heal injured villagers by 1 day
  let next = settlement;
  const hasInjured = next.villagers.some((v) => (v.injuredDays ?? 0) > 0);
  if (hasInjured) {
    next = {
      ...next,
      villagers: next.villagers.map((v) =>
        (v.injuredDays ?? 0) > 0 ? { ...v, injuredDays: Math.max(0, (v.injuredDays ?? 0) - 1) } : v,
      ),
    };
  }
  if (next.activeRaid || next.villagers.length === 0) {
    return { settlement: next, raidArrived: false };
  }

  // 2. Arrival of warned raid
  if (next.pendingRaidWarning && dayNumber >= next.pendingRaidWarning.arrivalDay) {
    const spawned = spawnRaidState(map, next, next.pendingRaidWarning.type, dayNumber);
    return { settlement: spawned.settlement, raidArrived: spawned.ok };
  }

  // 2b. Deserter wave from warring neighboring Saxony regions (every 10-15d, 25% chance)
  const wave = evaluateDeserterWaveArrival(next, dayNumber, map.seed);
  if (next.worldMap && wave.nextDeserterWaveDay !== next.worldMap.nextDeserterWaveDay) {
    next = { ...next, worldMap: { ...next.worldMap, nextDeserterWaveDay: wave.nextDeserterWaveDay } };
  }
  if (wave.outcome === 'marauder_raid') {
    const spawned = spawnRaidState(map, next, 'deserters', dayNumber);
    return { settlement: spawned.settlement, raidArrived: spawned.ok };
  }
  if (wave.outcome === 'gate_event') {
    const activeEvent = { id: `event-${dayNumber}-deserter_band`, eventId: 'deserter_band' as const, triggeredDay: dayNumber, season };
    return { settlement: { ...next, activeEvent }, raidArrived: true };
  }

  // 3. Scheduled next raid check
  const nextRaidDay = next.nextRaidDay ?? 22;
  if (dayNumber < nextRaidDay) return { settlement: next, raidArrived: false };

  const type = pickScheduledRaidType(next.settlementTier, season, dayNumber * 17 + map.seed, map.biomeId);
  const wt = getWatchtowerEffects(next);
  if (wt.hasEarlyRaidWarning && !next.pendingRaidWarning) {
    const cfg = RAIDS_CONFIG[type];
    const estimatedCount = computeScaledRaidCount(type, next.settlementTier, next.villagers.length, dayNumber * 31);
    const originLabel = type === 'danes' && map.biomeId === 'sea_coast' ? 'Морской берег / Бухта' : cfg.originLabel;
    const warning: PendingRaidWarning = { type, arrivalDay: dayNumber + 1, estimatedCount, originLabel };
    const log: SettlementEventLogEntry = {
      id: `raid-warn-${dayNumber}-${type}`, day: dayNumber, kind: 'warning',
      text: `Дозор на вышке заметил врага: ${cfg.title} (~${estimatedCount}) прибудут завтра (${originLabel})!`,
    };
    return { settlement: { ...next, pendingRaidWarning: warning, eventLog: appendEventLogs(next.eventLog, [log]) }, raidArrived: false };
  }

  const spawned = spawnRaidState(map, next, type, dayNumber);
  return { settlement: spawned.settlement, raidArrived: spawned.ok };
}
