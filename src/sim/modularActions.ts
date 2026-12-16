import { BLUEPRINTS_CONFIG, computeBlueprintCost, type BlueprintId } from '../data/blueprintsConfig';
import {
  MODULAR_FLOORS,
  MODULAR_FURNITURE,
  MODULAR_ROOFS,
  MODULAR_WALLS,
  type ModularCost,
} from '../data/modularBuildConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import { getTerrainAt, type WorldMap } from './mapGen';
import {
  addModularCost,
  hasPendingModularWork,
  tileKey,
  type ModularTile,
  type ModularToolMode,
} from './modularGrid';
import { autoCoverCompletedRoomRoofs, recomputeModularRooms } from './roomSystem';
import { getBuildingAtTile, type SettlementState } from './settlement';

export interface ModularActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
  readonly completedCount?: number;
}

const ZERO_COST: Required<ModularCost> = { logs: 0, stone: 0, clay: 0, iron: 0, hides: 0, pfennigs: 0 };

function hasModularResources(res: ResourceInventory, cost: Required<ModularCost>): { ok: boolean; reason?: string } {
  if (res.logs < cost.logs) return { ok: false, reason: `Не хватает брёвен (${Math.floor(res.logs)}/${cost.logs})` };
  if (res.stone < cost.stone) return { ok: false, reason: `Не хватает камня (${Math.floor(res.stone)}/${cost.stone} кг)` };
  if (res.clay < cost.clay) return { ok: false, reason: `Не хватает глины (${Math.floor(res.clay)}/${cost.clay} кг)` };
  if (res.iron < cost.iron) return { ok: false, reason: `Не хватает железа (${Math.floor(res.iron)}/${cost.iron} кг)` };
  if (res.hides < cost.hides) return { ok: false, reason: `Не хватает шкур (${Math.floor(res.hides)}/${cost.hides} шт.)` };
  if (res.pfennigs < cost.pfennigs) return { ok: false, reason: `Не хватает монет (${Math.floor(res.pfennigs)}/${cost.pfennigs} пф.)` };
  return { ok: true };
}

function spendModularResources(res: ResourceInventory, cost: Required<ModularCost>): ResourceInventory {
  return {
    ...res,
    logs: Math.max(0, Math.round((res.logs - cost.logs) * 100) / 100),
    stone: Math.max(0, Math.round((res.stone - cost.stone) * 100) / 100),
    clay: Math.max(0, Math.round((res.clay - cost.clay) * 100) / 100),
    iron: Math.max(0, Math.round((res.iron - cost.iron) * 100) / 100),
    hides: Math.max(0, Math.round((res.hides - cost.hides) * 100) / 100),
    pfennigs: Math.max(0, Math.round((res.pfennigs - cost.pfennigs) * 100) / 100),
  };
}

function refundHalfResources(res: ResourceInventory, cost: Required<ModularCost>): ResourceInventory {
  return {
    ...res,
    logs: res.logs + Math.floor(cost.logs * 0.5),
    stone: res.stone + Math.floor(cost.stone * 0.5),
    clay: res.clay + Math.floor(cost.clay * 0.5),
    iron: res.iron + Math.floor(cost.iron * 0.5),
    hides: res.hides + Math.floor(cost.hides * 0.5),
    pfennigs: res.pfennigs + Math.floor(cost.pfennigs * 0.5),
  };
}

function isModularTileValid(map: WorldMap, settlement: SettlementState, x: number, y: number): boolean {
  if (x < 1 || y < 1 || x >= map.width - 1 || y >= map.height - 1) return false;
  const t = getTerrainAt(map, x, y);
  if (t === 'river' || t === 'swamp') return false;
  if (getBuildingAtTile(settlement.buildings, x, y)) return false;
  return true;
}

export function queueModularPlacement(
  settlement: SettlementState,
  map: WorldMap,
  tool: ModularToolMode,
  coords: ReadonlyArray<{ readonly x: number; readonly y: number }>,
): ModularActionResult {
  if (tool.kind === 'upgrade_stone') return queueUpgradeToStone(settlement, coords);
  if (tool.kind === 'demolish') return queueModularDemolish(settlement, map, coords);
  if (tool.kind === 'blueprint') {
    const first = coords[0];
    if (!first) return { ok: false, reason: 'Не выбрана точка чертежа', settlement };
    return applyBlueprint(settlement, map, tool.blueprintId, first.x, first.y);
  }

  const cfg =
    tool.kind === 'wall'
      ? MODULAR_WALLS[tool.id]
      : tool.kind === 'floor'
        ? MODULAR_FLOORS[tool.id]
        : tool.kind === 'roof'
          ? MODULAR_ROOFS[tool.id]
          : MODULAR_FURNITURE[tool.id];

  if (cfg.minTier > settlement.settlementTier) {
    return { ok: false, reason: `Требуется Тир ${cfg.minTier} поселения`, settlement };
  }

  const nextMap: Record<string, ModularTile> = { ...(settlement.modularTiles ?? {}) };
  let totalCost = { ...ZERO_COST };
  let placedAny = false;

  for (const pt of coords) {
    if (!isModularTileValid(map, settlement, pt.x, pt.y)) continue;
    const k = tileKey(pt.x, pt.y);
    const cur = nextMap[k] ?? { x: pt.x, y: pt.y, buildProgress: 1 };
    if (tool.kind === 'wall' && cur.wall === tool.id) continue;
    if (tool.kind === 'floor' && cur.floor === tool.id) continue;
    if (tool.kind === 'roof' && cur.roof === tool.id) continue;
    if (tool.kind === 'furniture' && cur.furniture === tool.id) continue;

    totalCost = addModularCost(totalCost, cfg.cost);
    nextMap[k] = {
      ...cur,
      ...(tool.kind === 'wall' ? { wall: tool.id } : {}),
      ...(tool.kind === 'floor' ? { floor: tool.id } : {}),
      ...(tool.kind === 'roof' ? { roof: tool.id } : {}),
      ...(tool.kind === 'furniture' ? { furniture: tool.id } : {}),
      buildProgress: 0,
    };
    placedAny = true;
  }

  if (!placedAny) return { ok: false, reason: 'Нет подходящих свободных тайлов', settlement };
  const check = hasModularResources(settlement.resources, totalCost);
  if (!check.ok) return { ok: false, reason: check.reason, settlement };

  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: spendModularResources(settlement.resources, totalCost),
      modularTiles: nextMap,
    },
  };
}

export function previewUpgradeToStoneCost(
  settlement: SettlementState,
  coords: ReadonlyArray<{ readonly x: number; readonly y: number }>,
): { readonly count: number; readonly cost: Required<ModularCost> } {
  const tiles = settlement.modularTiles ?? {};
  let cost = { ...ZERO_COST };
  let count = 0;

  for (const pt of coords) {
    const t = tiles[tileKey(pt.x, pt.y)];
    if (!t) continue;
    let upgraded = false;
    if ((t.wall === 'wattle' || t.wall === 'log') && t.upgradeWallTo !== 'stone') {
      cost = addModularCost(cost, MODULAR_WALLS.stone.cost);
      upgraded = true;
    }
    if ((t.floor === 'packed_earth' || t.floor === 'timber') && t.upgradeFloorTo !== 'stone_slab') {
      cost = addModularCost(cost, MODULAR_FLOORS.stone_slab.cost);
      upgraded = true;
    }
    if ((t.roof === 'thatch' || t.roof === 'shingle') && t.upgradeRoofTo !== 'tile') {
      cost = addModularCost(cost, MODULAR_ROOFS.tile.cost);
      upgraded = true;
    }
    if (upgraded) count += 1;
  }
  return { count, cost };
}

export function queueUpgradeToStone(
  settlement: SettlementState,
  coords: ReadonlyArray<{ readonly x: number; readonly y: number }>,
): ModularActionResult {
  const preview = previewUpgradeToStoneCost(settlement, coords);
  if (preview.count === 0) {
    return { ok: false, reason: 'Нет деревянных или плетнёвых элементов для перекладки', settlement };
  }
  const check = hasModularResources(settlement.resources, preview.cost);
  if (!check.ok) return { ok: false, reason: check.reason, settlement };

  const nextMap: Record<string, ModularTile> = { ...(settlement.modularTiles ?? {}) };
  for (const pt of coords) {
    const k = tileKey(pt.x, pt.y);
    const t = nextMap[k];
    if (!t) continue;
    const upgradeWallTo = (t.wall === 'wattle' || t.wall === 'log') ? 'stone' as const : t.upgradeWallTo;
    const upgradeFloorTo = (t.floor === 'packed_earth' || t.floor === 'timber') ? 'stone_slab' as const : t.upgradeFloorTo;
    const upgradeRoofTo = (t.roof === 'thatch' || t.roof === 'shingle') ? 'tile' as const : t.upgradeRoofTo;
    nextMap[k] = { ...t, upgradeWallTo, upgradeFloorTo, upgradeRoofTo };
  }

  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: spendModularResources(settlement.resources, preview.cost),
      modularTiles: nextMap,
    },
  };
}

export function queueModularDemolish(
  settlement: SettlementState,
  map: WorldMap,
  coords: ReadonlyArray<{ readonly x: number; readonly y: number }>,
): ModularActionResult {
  const nextMap: Record<string, ModularTile> = { ...(settlement.modularTiles ?? {}) };
  let refund = { ...ZERO_COST };
  let removed = 0;

  for (const pt of coords) {
    const k = tileKey(pt.x, pt.y);
    const t = nextMap[k];
    if (!t) continue;
    if (t.wall) refund = addModularCost(refund, MODULAR_WALLS[t.wall].cost);
    if (t.floor) refund = addModularCost(refund, MODULAR_FLOORS[t.floor].cost);
    if (t.roof) refund = addModularCost(refund, MODULAR_ROOFS[t.roof].cost);
    if (t.furniture) refund = addModularCost(refund, MODULAR_FURNITURE[t.furniture].cost);
    delete nextMap[k];
    removed += 1;
  }

  if (removed === 0) return { ok: false, reason: 'Нечего разбирать', settlement };
  const rooms = recomputeModularRooms(nextMap, map.width, map.height);
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: refundHalfResources(settlement.resources, refund),
      modularTiles: nextMap,
      modularRooms: rooms,
    },
  };
}

export function applyBlueprint(
  settlement: SettlementState,
  map: WorldMap,
  blueprintId: BlueprintId,
  originX: number,
  originY: number,
): ModularActionResult {
  const bp = BLUEPRINTS_CONFIG[blueprintId];
  if (bp.minTier && settlement.settlementTier < bp.minTier) {
    return { ok: false, reason: `Чертёж «${bp.name}» доступен с Тира ${bp.minTier}`, settlement };
  }
  const nextMap: Record<string, ModularTile> = { ...(settlement.modularTiles ?? {}) };

  for (const spec of bp.tiles) {
    const tx = originX + spec.dx;
    const ty = originY + spec.dy;
    if (!isModularTileValid(map, settlement, tx, ty)) {
      return { ok: false, reason: 'Чертёж пересекает реку, болото, край или здание', settlement };
    }
    nextMap[tileKey(tx, ty)] = {
      x: tx,
      y: ty,
      ...(spec.wall ? { wall: spec.wall } : {}),
      ...(spec.floor ? { floor: spec.floor } : {}),
      ...(spec.roof ? { roof: spec.roof } : {}),
      ...(spec.furniture ? { furniture: spec.furniture } : {}),
      buildProgress: 0,
    };
  }

  const cost = computeBlueprintCost(bp);
  const check = hasModularResources(settlement.resources, cost);
  if (!check.ok) return { ok: false, reason: check.reason, settlement };

  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: spendModularResources(settlement.resources, cost),
      modularTiles: nextMap,
    },
  };
}

function finalizeTileWork(t: ModularTile): ModularTile {
  return {
    ...t,
    wall: t.upgradeWallTo ?? t.wall,
    floor: t.upgradeFloorTo ?? t.floor,
    roof: t.upgradeRoofTo ?? t.roof,
    buildProgress: 1,
    upgradeWallTo: undefined,
    upgradeFloorTo: undefined,
    upgradeRoofTo: undefined,
  };
}

export function stepModularWorkAtPosition(
  settlement: SettlementState,
  map: WorldMap,
  vx: number,
  vy: number,
  workDays: number,
): { readonly settlement: SettlementState; readonly completedAny: boolean } {
  const tiles = settlement.modularTiles;
  if (!tiles) return { settlement, completedAny: false };

  let targetKey: string | null = null;
  let bestDist = 2.6;
  for (const [k, t] of Object.entries(tiles)) {
    if (!hasPendingModularWork(t)) continue;
    const d = Math.hypot(t.x + 0.5 - vx, t.y + 0.5 - vy);
    if (d <= bestDist) {
      bestDist = d;
      targetKey = k;
    }
  }
  if (!targetKey) return { settlement, completedAny: false };

  const cur = tiles[targetKey]!;
  const nextMap: Record<string, ModularTile> = { ...tiles };
  const nextProgress = cur.buildProgress < 1 ? cur.buildProgress + workDays / 0.25 : 1;
  const completedAny = nextProgress >= 1;
  nextMap[targetKey] = completedAny ? finalizeTileWork(cur) : { ...cur, buildProgress: nextProgress };
  if (!completedAny) return { settlement: { ...settlement, modularTiles: nextMap }, completedAny: false };
  const rooms = recomputeModularRooms(nextMap, map.width, map.height);
  autoCoverCompletedRoomRoofs(nextMap, rooms);
  return { settlement: { ...settlement, modularTiles: nextMap, modularRooms: rooms }, completedAny: true };
}

export function instantCompleteModularBuild(settlement: SettlementState, map: WorldMap): ModularActionResult {
  const tiles = settlement.modularTiles;
  if (!tiles) return { ok: true, settlement, completedCount: 0 };
  const nextMap: Record<string, ModularTile> = {};
  let completedCount = 0;

  for (const [k, t] of Object.entries(tiles)) {
    if (hasPendingModularWork(t)) {
      nextMap[k] = finalizeTileWork(t);
      completedCount += 1;
    } else {
      nextMap[k] = t;
    }
  }
  const rooms = recomputeModularRooms(nextMap, map.width, map.height);
  autoCoverCompletedRoomRoofs(nextMap, rooms);
  return {
    ok: true,
    completedCount,
    settlement: { ...settlement, modularTiles: nextMap, modularRooms: rooms },
  };
}
