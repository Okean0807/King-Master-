import {
  BUILDINGS_CONFIG,
  type BuildingCost,
  type BuildingTypeId,
} from '../data/buildingsConfig';
import {
  ECONOMY_RULES,
  type ResourceInventory,
} from '../data/resourcesConfig';
import { getEffectiveBuildingCost, isBuildingAllowedInBiome } from './buildingBiomeRules';
import { getEffectiveFootprint, type BuildingPlacementOptions } from './buildingPlacement';
import { getTerrainAt, type WorldMap } from './mapGen';
import { getSettlementReligion, isBuildingAllowedForReligion } from './religion';
import type { BuildingInstance, SettlementState } from './settlement';

export interface ResourceCheckResult {
  readonly ok: boolean;
  readonly missing: BuildingCost;
}

export interface PlacementValidation {
  readonly valid: boolean;
  readonly reason: string | null;
}

export interface SettlementStats {
  readonly housingCapacity: number;
  readonly grainCapacityKg: number;
  readonly hasCellarSmokehouse: boolean;
  readonly spoilageRates: {
    readonly offal: number;
    readonly dairy: number;
    readonly meatFresh: number;
    readonly meatSalted: number;
    readonly grain: number;
  };
}

export type PlaceBuildingResult =
  | { readonly ok: true; readonly settlement: SettlementState; readonly building: BuildingInstance }
  | { readonly ok: false; readonly error: string };

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function hasEnoughResources(resources: Readonly<ResourceInventory>, cost: BuildingCost): ResourceCheckResult {
  const missingLogs = Math.max(0, cost.logs - resources.logs);
  const missingStone = Math.max(0, cost.stone - resources.stone);
  const missingClay = Math.max(0, cost.clay - resources.clay);
  return {
    ok: missingLogs === 0 && missingStone === 0 && missingClay === 0,
    missing: { logs: Math.ceil(missingLogs), stone: Math.ceil(missingStone), clay: Math.ceil(missingClay) },
  };
}

export type PierWaterSide = 'east' | 'west';

export function detectPierWaterSide(
  map: WorldMap,
  x: number,
  y: number,
  width: number,
  height: number,
): PierWaterSide {
  const split = width * 0.5;
  let westRiver = 0;
  let eastRiver = 0;
  for (let dy = 0; dy < height; dy += 1) {
    for (let dx = 0; dx < width; dx += 1) {
      if (getTerrainAt(map, x + dx, y + dy) !== 'river') continue;
      if (dx + 0.5 < split) {
        westRiver += 1;
      } else {
        eastRiver += 1;
      }
    }
  }
  if (westRiver !== eastRiver) {
    return eastRiver > westRiver ? 'east' : 'west';
  }
  // Tie-break by checking immediate neighboring columns
  let adjWest = 0;
  let adjEast = 0;
  for (let dy = 0; dy < height; dy += 1) {
    if (getTerrainAt(map, x - 1, y + dy) === 'river') adjWest += 1;
    if (getTerrainAt(map, x + width, y + dy) === 'river') adjEast += 1;
  }
  return adjEast >= adjWest ? 'east' : 'west';
}

export function validateBuildingPlacement(
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  typeId: BuildingTypeId,
  x: number,
  y: number,
  options?: BuildingPlacementOptions,
): PlacementValidation {
  const cfg = BUILDINGS_CONFIG[typeId];
  const biomeCheck = isBuildingAllowedInBiome(typeId, map.biomeId);
  if (!biomeCheck.ok) return { valid: false, reason: biomeCheck.reason };
  const { width, height } = getEffectiveFootprint(typeId, options?.orientation, options?.fieldSize);

  if (x < 1 || y < 1 || x + width > map.width - 1 || y + height > map.height - 1) {
    return { valid: false, reason: 'Слишком близко к краю карты' };
  }

  let shoreCount = 0;
  let riverCount = 0;

  for (let ty = y; ty < y + height; ty += 1) {
    for (let tx = x; tx < x + width; tx += 1) {
      const terrain = getTerrainAt(map, tx, ty);
      if (!cfg.allowedTerrains.includes(terrain)) {
        if (cfg.requiresAdjacentRiver) {
          return { valid: false, reason: 'Допустимы только берег, луг и река' };
        }
        return { valid: false, reason: 'Нужны свободные тайлы луга' };
      }
      if (terrain === 'shore') shoreCount += 1;
      if (terrain === 'river') riverCount += 1;
    }
  }

  if (cfg.requiresAdjacentRiver && (shoreCount < 3 || riverCount < 3)) {
    return { valid: false, reason: 'Нужно ≥3 тайла берега и ≥3 тайла реки' };
  }

  if (cfg.requiresNearRoadOrRiver) {
    let nearTradeRoute = false;
    for (let ty = Math.max(0, y - 3); ty < Math.min(map.height, y + height + 3) && !nearTradeRoute; ty += 1) {
      for (let tx = Math.max(0, x - 3); tx < Math.min(map.width, x + width + 3); tx += 1) {
        const t = getTerrainAt(map, tx, ty);
        if (t === 'road' || t === 'river') {
          nearTradeRoute = true;
          break;
        }
      }
    }
    if (!nearTradeRoute) {
      return { valid: false, reason: 'Нужно разместить рядом с торговым трактом или рекой' };
    }
  }

  for (const b of buildings) {
    const separated =
      x + width <= b.x ||
      b.x + b.width <= x ||
      y + height <= b.y ||
      b.y + b.height <= y;
    if (!separated) {
      return { valid: false, reason: 'Пересечение с другой постройкой' };
    }
  }

  return { valid: true, reason: null };
}

export function findNearestValidPierPlacement(
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  nearTile: { readonly x: number; readonly y: number },
  typeId: 'river_pier' | 'river_shipyard' | 'guild_port' = 'river_pier',
): { readonly x: number; readonly y: number } | null {
  const cfg = BUILDINGS_CONFIG[typeId];
  for (let radius = 0; radius <= 18; radius += 1) {
    let best: { x: number; y: number; distSq: number } | null = null;
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
        const ax = nearTile.x + dx - Math.floor((cfg.width - 1) / 2);
        const ay = nearTile.y + dy - Math.floor((cfg.height - 1) / 2);
        if (!validateBuildingPlacement(map, buildings, typeId, ax, ay).valid) {
          continue;
        }
        const cx = ax + cfg.width * 0.5;
        const cy = ay + cfg.height * 0.5;
        const dSq = (cx - nearTile.x) ** 2 + (cy - nearTile.y) ** 2;
        if (!best || dSq < best.distSq) {
          best = { x: ax, y: ay, distSq: dSq };
        }
      }
    }
    if (best !== null) {
      return { x: best.x, y: best.y };
    }
  }
  return null;
}

export function getSettlementStats(settlement: SettlementState): SettlementStats {
  let housingCapacity = 0;
  let grainCapacityKg = 0;
  let hasCellarSmokehouse = false;

  for (const b of settlement.buildings) {
    if (b.status !== 'completed') continue;
    const cfg = BUILDINGS_CONFIG[b.typeId];
    housingCapacity += cfg.housingCapacity;
    grainCapacityKg += cfg.grainCapacityKg;
    if (b.typeId === 'cellar_smokehouse') {
      hasCellarSmokehouse = true;
    }
  }
  const modRooms = settlement.modularRooms ?? [];
  for (const r of modRooms) {
    housingCapacity += r.housingCapacity;
    if (r.hasCellarBonus) hasCellarSmokehouse = true;
  }

  const rates = hasCellarSmokehouse ? ECONOMY_RULES.cellarSpoilageRates : ECONOMY_RULES.dailySpoilageRates;
  return {
    housingCapacity,
    grainCapacityKg,
    hasCellarSmokehouse,
    spoilageRates: {
      offal: rates.offal,
      dairy: rates.dairy,
      meatFresh: rates.meatFresh,
      meatSalted: rates.meatSalted,
      grain: rates.grain,
    },
  };
}

function nextBuildingId(
  buildings: readonly BuildingInstance[],
  typeId: BuildingTypeId,
): { id: string; ordinal: number } {
  let maxNum = 0;
  const prefix = `${typeId}-`;
  for (const b of buildings) {
    if (b.id.startsWith(prefix)) {
      const parsed = Number.parseInt(b.id.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  const ordinal = maxNum + 1;
  return { id: `${prefix}${ordinal}`, ordinal };
}

export function placeBuildingConstruction(
  map: WorldMap,
  settlement: SettlementState,
  typeId: BuildingTypeId,
  x: number,
  y: number,
  options?: BuildingPlacementOptions,
): PlaceBuildingResult {
  const cfg = BUILDINGS_CONFIG[typeId];
  if (cfg.tier > settlement.settlementTier) {
    const tierMsg =
      cfg.tier === 5
        ? 'Требуется статус «Герцогская столица» (Тир 5)'
        : cfg.tier === 4
          ? 'Требуется статус «Торговый град» (Тир 4)'
          : cfg.tier === 3
            ? 'Требуется статус «Деревянный бург» (Тир 3)'
            : 'Требуется статус «Укреплённый двор» (Тир 2)';
    return { ok: false, error: tierMsg };
  }
  const relCheck = isBuildingAllowedForReligion(typeId, getSettlementReligion(settlement));
  if (!relCheck.ok) return { ok: false, error: relCheck.reason };
  const footprint = getEffectiveFootprint(typeId, options?.orientation, options?.fieldSize);
  const placement = validateBuildingPlacement(map, settlement.buildings, typeId, x, y, options);
  if (!placement.valid) {
    return { ok: false, error: placement.reason ?? 'Недопустимое место для стройки' };
  }
  const cost = getEffectiveBuildingCost(typeId, map.biomeId, settlement.culture);
  if (!hasEnoughResources(settlement.resources, cost).ok) {
    return { ok: false, error: 'Недостаточно материалов для строительства' };
  }
  const { id, ordinal } = nextBuildingId(settlement.buildings, typeId);
  const label = typeId === 'palisade' ? cfg.name : ordinal > 1 ? `${cfg.name} #${ordinal}` : cfg.name;
  const newBuilding: BuildingInstance = {
    id, typeId, x, y, width: footprint.width, height: footprint.height, orientation: footprint.orientation,
    label, occupants: 0, status: 'under_construction', progress: 0,
  };

  const nextResources: ResourceInventory = {
    ...settlement.resources,
    logs: round2(settlement.resources.logs - cost.logs),
    stone: round2(settlement.resources.stone - cost.stone),
    clay: round2(settlement.resources.clay - cost.clay),
  };

  return {
    ok: true,
    building: newBuilding,
    settlement: {
      ...settlement,
      resources: nextResources,
      buildings: [...settlement.buildings, newBuilding],
    },
  };
}

export function cancelBuildingConstruction(
  settlement: SettlementState,
  buildingId: string,
): SettlementState {
  const target = settlement.buildings.find(
    (b) => b.id === buildingId && b.status === 'under_construction',
  );
  if (!target) {
    return settlement;
  }

  const cost = getEffectiveBuildingCost(target.typeId, settlement.biomeId, settlement.culture);
  const nextResources: ResourceInventory = {
    ...settlement.resources,
    logs: round2(settlement.resources.logs + cost.logs),
    stone: round2(settlement.resources.stone + cost.stone),
    clay: round2(settlement.resources.clay + cost.clay),
  };

  return {
    ...settlement,
    resources: nextResources,
    buildings: settlement.buildings.filter((b) => b.id !== buildingId),
  };
}

export function advanceConstructionSites(
  settlement: SettlementState,
  deltaDays: number,
): SettlementState {
  if (deltaDays <= 0) {
    return settlement;
  }
  let changed = false;
  const nextBuildings = settlement.buildings.map((b) => {
    if (b.status !== 'under_construction') {
      return b;
    }
    const cfg = BUILDINGS_CONFIG[b.typeId];
    const nextProgress = Math.min(1, b.progress + deltaDays / Math.max(0.1, cfg.laborDays));
    changed = true;
    if (nextProgress >= 0.9999) {
      return {
        ...b,
        status: 'completed' as const,
        progress: 1,
      };
    }
    return { ...b, progress: nextProgress };
  });
  if (!changed) return settlement;
  return { ...settlement, buildings: nextBuildings };
}
