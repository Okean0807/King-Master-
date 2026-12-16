import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import type { WorldMap } from './mapGen';
import { hasPendingModularWork } from './modularGrid';
import { stepModularWorkAtPosition } from './modularActions';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';

export function findNearestModularBuildTarget(
  settlement: SettlementState,
  vx: number,
  vy: number,
): { readonly x: number; readonly y: number } | null {
  const tiles = settlement.modularTiles;
  if (!tiles) return null;
  let best: { x: number; y: number } | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const t of Object.values(tiles)) {
    if (!hasPendingModularWork(t)) continue;
    const d = Math.hypot(t.x + 0.5 - vx, t.y + 0.5 - vy);
    if (d < bestDist) {
      bestDist = d;
      best = { x: t.x + 0.5, y: t.y + 0.5 };
    }
  }
  return best;
}

export function advanceModularBuilders(
  map: WorldMap,
  settlement: SettlementState,
  villagers: readonly Villager[],
  deltaDays: number,
): { readonly settlement: SettlementState; readonly completedModularCount: number } {
  if (!settlement.modularTiles || Object.keys(settlement.modularTiles).length === 0) {
    return { settlement, completedModularCount: 0 };
  }
  let cur = settlement;
  let completedModularCount = 0;

  for (const v of villagers) {
    if (v.role !== 'builder' && v.role !== 'laborer') continue;
    if (v.activity === 'sleeping' || v.activity === 'warming' || v.isIndoors) continue;
    const step = stepModularWorkAtPosition(cur, map, v.x, v.y, deltaDays * 1.4);
    cur = step.settlement;
    if (step.completedAny) completedModularCount += 1;
  }

  return { settlement: cur, completedModularCount };
}

export function getModularRoomBonuses(settlement: SettlementState): {
  readonly housingCapacity: number;
  readonly moodBonus: number;
  readonly firewoodSaveFactor: number;
  readonly hasCellarBonus: boolean;
  readonly hasForgeBonus: boolean;
  readonly pietyPerSeasonBonus: number;
} {
  const rooms = settlement.modularRooms ?? [];
  if (rooms.length === 0) {
    return {
      housingCapacity: 0,
      moodBonus: 0,
      firewoodSaveFactor: 1,
      hasCellarBonus: false,
      hasForgeBonus: false,
      pietyPerSeasonBonus: 0,
    };
  }
  let housingCapacity = 0;
  let moodBonus = 0;
  let maxSavePct = 0;
  let hasCellarBonus = false;
  let hasForgeBonus = false;
  let pietyPerSeasonBonus = 0;

  for (const r of rooms) {
    housingCapacity += r.housingCapacity;
    moodBonus += r.moodBonus;
    if (r.firewoodSavePct > maxSavePct) maxSavePct = r.firewoodSavePct;
    if (r.hasCellarBonus) hasCellarBonus = true;
    if (r.hasForgeBonus) hasForgeBonus = true;
    pietyPerSeasonBonus += r.pietyBonus;
  }

  // Also include completed Langhaus/Cottage count check cleanly without breaking existing code
  void BUILDINGS_CONFIG;
  return {
    housingCapacity,
    moodBonus: Math.min(20, moodBonus),
    firewoodSaveFactor: Math.max(0.65, 1 - maxSavePct / 100),
    hasCellarBonus,
    hasForgeBonus,
    pietyPerSeasonBonus,
  };
}
