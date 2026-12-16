import { BIOMES_CONFIG } from '../data/biomesConfig';
import type { TerrainType } from '../data/worldConfig';
import { getTerrainAt, type TileCoord, type WorldMap } from './mapGen';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';
import type { DestinationChoice, WorldPoint } from './villagerMovement';
import type { FallbackTaskId } from './workerAi';

export type VillagerWorkPhase = 'to_site' | 'working' | 'hauling' | 'resting';

export function findSpreadTerrainTile(
  map: WorldMap,
  center: TileCoord,
  terrains: readonly TerrainType[],
  slotIdx: number,
  maxRadius = 36,
): WorldPoint | null {
  const candidates: WorldPoint[] = [];
  for (let r = 3; r <= maxRadius; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = center.x + dx;
        const ty = center.y + dy;
        if (tx < 2 || ty < 2 || tx >= map.width - 2 || ty >= map.height - 2) continue;
        const t = getTerrainAt(map, tx, ty);
        if (terrains.includes(t)) {
          candidates.push({ x: tx + 0.5, y: ty + 0.5 });
          if (candidates.length >= 14) {
            return candidates[slotIdx % candidates.length]!;
          }
        }
      }
    }
  }
  if (candidates.length === 0) return null;
  return candidates[slotIdx % candidates.length]!;
}

export function resolveDayOneOrFallbackDestination(
  map: WorldMap,
  settlement: SettlementState,
  villager: Villager,
  baseDest: DestinationChoice,
  fallbackTask: FallbackTaskId | null,
  slotIdx: number,
  isFloodForbidden?: (tx: number, ty: number) => boolean,
): DestinationChoice {
  const isGenericHubFallback =
    baseDest.activity === 'idle' ||
    baseDest.label === 'Готовит брёвна у амбара' ||
    baseDest.label === 'Помогает по хозяйству';
  if (!isGenericHubFallback && !fallbackTask) return baseDest;

  const center = map.landmarks.clearingCenter;
  const biomeCfg = BIOMES_CONFIG[settlement.biomeId ?? 'river_valley'];
  const hasWater = biomeCfg.hasRiver || biomeCfg.hasCoast;

  const safePoint = (pt: WorldPoint | null, label: string): DestinationChoice => {
    if (pt && (!isFloodForbidden || !isFloodForbidden(Math.floor(pt.x), Math.floor(pt.y)))) {
      return { target: pt, activity: 'working', targetBuildingId: null, label };
    }
    const angle = ((slotIdx * 0.92) % (Math.PI * 2));
    return {
      target: { x: center.x + 0.5 + Math.cos(angle) * 6.5, y: center.y + 0.5 + Math.sin(angle) * 6.5 },
      activity: 'working',
      targetBuildingId: null,
      label: 'Патрулирует окрестности',
    };
  };

  if (fallbackTask === 'patrol_border' || villager.role === 'retainer') {
    const angle = ((slotIdx * 0.88) % (Math.PI * 2));
    return {
      target: { x: center.x + 0.5 + Math.cos(angle) * 7.2, y: center.y + 0.5 + Math.sin(angle) * 7.2 },
      activity: 'working',
      targetBuildingId: null,
      label: 'Патрулирует границы',
    };
  }

  if (villager.role === 'fisher' && hasWater) {
    const shoreSpot = findSpreadTerrainTile(map, center, ['shore'], slotIdx);
    return safePoint(shoreSpot, 'Рыбачит с берега');
  }

  if (
    fallbackTask === 'haul_stone' ||
    villager.role === 'builder' ||
    villager.role === 'laborer'
  ) {
    const rockSpot = findSpreadTerrainTile(map, center, ['stone', 'clay'], slotIdx);
    if (rockSpot) return safePoint(rockSpot, 'Добывает камень и глину');
  }

  if (villager.role === 'hunter') {
    const forestSpot = findSpreadTerrainTile(map, center, ['forest'], slotIdx + 3);
    return safePoint(forestSpot, 'Выслеживает дичь');
  }

  const forestSpot = findSpreadTerrainTile(map, center, ['forest'], slotIdx);
  return safePoint(forestSpot, 'Рубит лес и собирает хворост');
}

export interface WorkCycleStepResult {
  readonly workPhase: VillagerWorkPhase;
  readonly workPhaseTimer: number;
  readonly carriedBatch: number;
  readonly nextTargetX: number;
  readonly nextTargetY: number;
  readonly labelOverride: string | null;
}

export function computeNextWorkCycleTarget(
  v: Villager,
  workTargetX: number,
  workTargetY: number,
  speicherSpot: WorldPoint,
  isCycleJob: boolean,
): { readonly phase: VillagerWorkPhase; readonly targetX: number; readonly targetY: number; readonly hauling: boolean } {
  if (!isCycleJob) {
    return { phase: 'resting', targetX: workTargetX, targetY: workTargetY, hauling: false };
  }
  const curPhase: VillagerWorkPhase =
    v.workPhase === 'working' || v.workPhase === 'hauling' ? v.workPhase : 'to_site';
  if (curPhase === 'hauling') {
    return { phase: 'hauling', targetX: speicherSpot.x, targetY: speicherSpot.y, hauling: true };
  }
  return { phase: curPhase, targetX: workTargetX, targetY: workTargetY, hauling: false };
}

export function advanceWorkCycleAfterMove(
  curPhase: VillagerWorkPhase,
  curTimer: number,
  curBatch: number,
  movedX: number,
  movedY: number,
  targetX: number,
  targetY: number,
  dtSimSeconds: number,
  slotIdx: number,
  isCycleJob: boolean,
): {
  readonly workPhase: VillagerWorkPhase;
  readonly workPhaseTimer: number;
  readonly carriedBatch: number;
  readonly labelOverride: string | null;
} {
  if (!isCycleJob) {
    return { workPhase: 'resting', workPhaseTimer: 0, carriedBatch: curBatch, labelOverride: null };
  }
  const dist = Math.hypot(movedX - targetX, movedY - targetY);
  if (curPhase === 'hauling') {
    if (dist <= 1.1) {
      return { workPhase: 'to_site', workPhaseTimer: 0, carriedBatch: 0, labelOverride: null };
    }
    return { workPhase: 'hauling', workPhaseTimer: 0, carriedBatch: curBatch, labelOverride: 'Несёт партию добычи на склад' };
  }
  if (curPhase === 'working') {
    const nextTimer = curTimer - dtSimSeconds;
    const nextBatch = Math.min(100, curBatch + dtSimSeconds * 3.4);
    if (nextTimer <= 0) {
      return { workPhase: 'hauling', workPhaseTimer: 0, carriedBatch: Math.max(25, Math.round(nextBatch)), labelOverride: 'Несёт партию добычи на склад' };
    }
    return { workPhase: 'working', workPhaseTimer: nextTimer, carriedBatch: nextBatch, labelOverride: null };
  }
  // curPhase === 'to_site' -> start long 24..38s work shift
  if (dist <= 1.0) {
    const shiftSec = 24 + ((slotIdx * 5) % 15);
    return { workPhase: 'working', workPhaseTimer: shiftSec, carriedBatch: 0, labelOverride: null };
  }
  return { workPhase: 'to_site', workPhaseTimer: 0, carriedBatch: curBatch, labelOverride: null };
}
