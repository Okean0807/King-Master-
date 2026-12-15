import { TERRAIN_TO_ID } from '../data/worldConfig';
import { getTerrainAt, type TileCoord, type WorldMap } from './mapGen';
import type { BuildingInstance, SettlementState } from './settlement';
import type { BurningTileState } from './disasterTypes';

export interface LandslideArea {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface RiverBankProfile {
  readonly westBank: Float32Array;
  readonly eastBank: Float32Array;
  readonly hasRiver: boolean;
}

const riverBankCache = new WeakMap<WorldMap, RiverBankProfile>();

function hash01(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function smoothArray(src: Float32Array, radius: number): Float32Array {
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 1) {
    let sum = 0;
    let count = 0;
    for (let k = -radius; k <= radius; k += 1) {
      const idx = Math.max(0, Math.min(src.length - 1, i + k));
      sum += src[idx];
      count += 1;
    }
    out[i] = sum / count;
  }
  return out;
}

export function getRiverBankProfile(map: WorldMap): RiverBankProfile {
  const cached = riverBankCache.get(map);
  if (cached) return cached;

  const rawW = new Float32Array(map.height);
  const rawE = new Float32Array(map.height);
  let foundAny = false;
  const mainChannelMinX = Math.floor(map.width * 0.72);

  for (let y = 0; y < map.height; y += 1) {
    const row = y * map.width;
    let rMin = map.width;
    let rMax = -1;
    for (let x = mainChannelMinX; x < map.width; x += 1) {
      if (map.tiles[row + x] === TERRAIN_TO_ID.river) {
        if (x < rMin) rMin = x;
        if (x > rMax) rMax = x;
      }
    }
    if (rMax >= 0) {
      foundAny = true;
      rawW[y] = rMin;
      rawE[y] = rMax + 1;
    } else {
      rawW[y] = map.width - 3;
      rawE[y] = map.width;
    }
  }

  const profile: RiverBankProfile = {
    westBank: smoothArray(smoothArray(rawW, 3), 3),
    eastBank: smoothArray(smoothArray(rawE, 3), 3),
    hasRiver: foundAny,
  };
  riverBankCache.set(map, profile);
  return profile;
}

export function getFloodWestEdgeX(map: WorldMap, ty: number, floodDepthTiles: number): number {
  const y = Math.max(0, Math.min(map.height - 1, Math.round(ty)));
  const profile = getRiverBankProfile(map);
  const baseBank = profile.westBank[y];
  const organic =
    Math.sin(y * 0.13 + map.seed * 0.013) * 1.9 +
    Math.cos(y * 0.065 + map.seed * 0.029) * 1.3;
  const distToPortY = Math.abs(y - map.landmarks.portSite.y);
  const lowlandSwell = Math.max(0, 1 - distToPortY / 22) * 2.8;
  return Math.max(
    map.landmarks.clearingCenter.x + 5.5,
    baseBank - floodDepthTiles - lowlandSwell + organic,
  );
}

export function isTileFlooded(
  map: WorldMap,
  settlement: SettlementState,
  tx: number,
  ty: number,
): boolean {
  const d = settlement.environment?.activeDisaster ?? null;
  if (!d || d.id !== 'flood') return false;
  if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return false;
  const depth = d.floodDepthTiles ?? 15;
  const westEdge = getFloodWestEdgeX(map, ty, depth);
  const profile = getRiverBankProfile(map);
  const eastEdge = profile.eastBank[ty] + 3.5;
  return tx + 0.5 >= westEdge && tx + 0.5 <= eastEdge;
}

export function isBuildingFlooded(
  map: WorldMap,
  settlement: SettlementState,
  b: BuildingInstance,
): boolean {
  if (b.typeId === 'river_pier' || b.typeId === 'river_shipyard' || b.typeId === 'guild_port') return true;
  for (let ty = b.y; ty < b.y + b.height; ty += 1) {
    for (let tx = b.x; tx < b.x + b.width; tx += 1) {
      if (isTileFlooded(map, settlement, tx, ty)) return true;
    }
  }
  return false;
}

export function findNearestDryRefugePoint(
  map: WorldMap,
  settlement: SettlementState,
  home: BuildingInstance | null,
  shelterHouse: BuildingInstance | null,
  x: number,
  y: number,
): { readonly x: number; readonly y: number; readonly buildingId: string | null } {
  const depth = settlement.environment?.activeDisaster?.floodDepthTiles ?? 15;
  const clampedY = Math.max(2, Math.min(map.height - 3, y));
  const dryEdgeX = Math.max(2.5, Math.floor(getFloodWestEdgeX(map, Math.round(clampedY), depth)) - 1.5);
  const dryEdge = { x: dryEdgeX, y: clampedY, buildingId: null as string | null };

  const refuge = home ?? shelterHouse;
  if (refuge && !isBuildingFlooded(map, settlement, refuge)) {
    const rx = refuge.x + refuge.width * 0.5;
    const ry = refuge.y + refuge.height + 0.35;
    if (!isTileFlooded(map, settlement, Math.floor(rx), Math.floor(ry))) {
      const distHome = Math.hypot(rx - x, ry - y);
      const distEdge = Math.hypot(dryEdge.x - x, dryEdge.y - y);
      if (distHome <= distEdge + 5) {
        return { x: rx, y: ry, buildingId: refuge.id };
      }
    }
  }
  return dryEdge;
}

export function getActiveLandslideArea(settlement: SettlementState): LandslideArea | null {
  const d = settlement.environment?.activeDisaster ?? null;
  if (!d || d.id !== 'landslide') return null;
  if (d.landslideArea) return d.landslideArea;
  if (!d.landslideTile) return null;
  return { x: d.landslideTile.x - 2, y: d.landslideTile.y - 2, width: 4, height: 4 };
}

export function isTileInsideLandslide(
  settlement: SettlementState,
  tx: number,
  ty: number,
): boolean {
  const area = getActiveLandslideArea(settlement);
  if (!area) return false;
  return tx >= area.x && tx < area.x + area.width && ty >= area.y && ty < area.y + area.height;
}

export function getDisasterFocusTile(map: WorldMap, settlement: SettlementState): TileCoord | null {
  const d = settlement.environment?.activeDisaster ?? null;
  if (!d) return null;
  if (d.id === 'wildfire' && d.burningTiles.length > 0) {
    return { x: d.burningTiles[0].x, y: d.burningTiles[0].y };
  }
  if (d.id === 'landslide') {
    const area = getActiveLandslideArea(settlement);
    if (area) return { x: Math.round(area.x + area.width * 0.5), y: Math.round(area.y + area.height * 0.5) };
    if (d.landslideTile) return d.landslideTile;
  }
  if (d.id === 'flood') {
    if (d.floodFocusTile) return d.floodFocusTile;
    const depth = d.floodDepthTiles ?? 15;
    const fy = map.landmarks.portSite.y;
    return { x: Math.round(getFloodWestEdgeX(map, fy, depth) + 3), y: fy };
  }
  return map.landmarks.clearingCenter;
}

function rectOverlapsBuildingOrRiver(
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  if (rx < 2 || ry < 2 || rx + rw >= map.width - 2 || ry + rh >= map.height - 2) return true;
  for (const b of buildings) {
    if (rx < b.x + b.width + 1 && rx + rw + 1 > b.x && ry < b.y + b.height + 1 && ry + rh + 1 > b.y) {
      return true;
    }
  }
  for (let ty = ry; ty < ry + rh; ty += 1) {
    for (let tx = rx; tx < rx + rw; tx += 1) {
      if (getTerrainAt(map, tx, ty) === 'river') return true;
    }
  }
  return false;
}

export function findLandslideArea(
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  seed: number,
): LandslideArea {
  const c = map.landmarks.clearingCenter;
  const size = hash01(seed + 193) > 0.5 ? 5 : 4;
  const half = Math.floor(size / 2);

  let bestStone: LandslideArea | null = null;
  let bestStoneDist = Infinity;
  for (let ty = 4; ty < map.height - 4 - size; ty += 1) {
    for (let tx = 4; tx < map.width - 4 - size; tx += 1) {
      if (getTerrainAt(map, tx + half, ty + half) !== 'stone') continue;
      const dist = Math.hypot(tx + half - c.x, ty + half - c.y);
      if (dist < 7 || dist > 28 || dist >= bestStoneDist) continue;
      if (rectOverlapsBuildingOrRiver(map, buildings, tx, ty, size, size)) continue;
      bestStoneDist = dist;
      bestStone = { x: tx, y: ty, width: size, height: size };
    }
  }
  if (bestStone) return bestStone;

  for (let r = 8; r <= 18; r += 1) {
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const rx = c.x + dx - half;
        const ry = c.y + dy - half;
        const centerT = getTerrainAt(map, rx + half, ry + half);
        if (centerT !== 'forest' && centerT !== 'shore' && centerT !== 'meadow') continue;
        if (!rectOverlapsBuildingOrRiver(map, buildings, rx, ry, size, size)) {
          return { x: rx, y: ry, width: size, height: size };
        }
      }
    }
  }
  return { x: Math.max(3, c.x + 8), y: Math.max(3, c.y - 6), width: size, height: size };
}

export function findWildfireSpots(map: WorldMap, seed: number): readonly BurningTileState[] {
  const c = map.landmarks.clearingCenter;
  const spots: BurningTileState[] = [];
  for (let r = 8; r <= 24 && spots.length < 3; r += 1) {
    for (let dy = -r; dy <= r && spots.length < 3; dy += 2) {
      for (let dx = -r; dx <= r && spots.length < 3; dx += 2) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const tx = c.x + dx;
        const ty = c.y + dy;
        if (getTerrainAt(map, tx, ty) !== 'forest') continue;
        if (spots.length === 0 || Math.hypot(tx - spots[0].x, ty - spots[0].y) <= 4) {
          spots.push({ x: tx, y: ty, intensity: 0.9 + hash01(seed + tx * 31 + ty) * 0.1, buildingId: null });
        }
      }
    }
  }
  if (spots.length === 0) {
    spots.push({ x: Math.max(2, c.x - 10), y: Math.max(2, c.y - 6), intensity: 0.95, buildingId: null });
  }
  return spots;
}
