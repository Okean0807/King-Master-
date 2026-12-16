import {
  BIOMES_CONFIG,
  DEFAULT_BIOME_ID,
  isValidBiomeId,
  type BiomeId,
} from '../data/biomesConfig';
import {
  DEFAULT_MAP_SEED,
  MAP_HEIGHT,
  MAP_WIDTH,
  TERRAIN_LIST,
  TERRAIN_TO_ID,
  type TerrainType,
} from '../data/worldConfig';
import {
  applyCastleHillTerrain,
  computeCastleHillBounds,
  type CastleHillBounds,
} from './castleHillGen';

export type { CastleHillBounds };

export interface TileCoord {
  readonly x: number;
  readonly y: number;
}

export interface WorldLandmarks {
  readonly clearingCenter: TileCoord;
  readonly portSite: TileCoord;
  readonly roadCenter: TileCoord;
  readonly swampCenter: TileCoord;
}

export interface WorldMap {
  readonly seed: number;
  readonly biomeId: BiomeId;
  readonly width: number;
  readonly height: number;
  readonly tiles: Uint8Array;
  readonly variants: Uint8Array;
  readonly landmarks: WorldLandmarks;
  readonly castleHillBounds?: CastleHillBounds;
}

const SAFE_CLEARING_CORE_RADIUS = 15.5;

const BIOME_SEED_SALTS: Record<BiomeId, number> = {
  river_valley: 0x13579bdf,
  deep_forest: 0x2468ace1,
  rocky_foothills: 0x369cf258,
  border_marsh: 0x48be269d,
  dry_heath: 0x59d03b17,
  mountain_gorge: 0x6ae14c29,
  fertile_plain: 0x7bf25d3b,
  sea_coast: 0x8c036e4d,
};

export function normalizeMapSeed(seed: number): number {
  if (!Number.isFinite(seed)) return DEFAULT_MAP_SEED;
  const n = Math.abs(Math.trunc(seed)) % 1_000_000_000;
  return n === 0 ? DEFAULT_MAP_SEED : n;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smoothstep(x - x0);
  const fy = smoothstep(y - y0);
  const i1 = hash2D(x0, y0, seed) + (hash2D(x0 + 1, y0, seed) - hash2D(x0, y0, seed)) * fx;
  const i2 = hash2D(x0, y0 + 1, seed) + (hash2D(x0 + 1, y0 + 1, seed) - hash2D(x0, y0 + 1, seed)) * fx;
  return i1 + (i2 - i1) * fy;
}

function fbm2D(x: number, y: number, seed: number, octaves = 3): number {
  let total = 0;
  let amplitude = 0.55;
  let frequency = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    total += valueNoise2D(x * frequency, y * frequency, seed + i * 97) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.02;
  }
  return total / norm;
}

function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function riverCenterX(y: number, width: number, phaseOffset: number, meander: number): number {
  const s = width / 96;
  return (
    width * 0.849 +
    Math.sin(y * 0.068 + phaseOffset) * meander * s +
    Math.cos(y * 0.135 + phaseOffset * 0.6) * (meander * 0.45 * s)
  );
}

function marshChannelX(y: number, width: number, phaseOffset: number): number {
  return width * 0.724 + Math.sin(y * 0.085 + phaseOffset + 1.4) * (width * 0.054);
}

function roadCenterX(y: number, width: number, height: number, phaseOffset: number): number {
  const t = y / Math.max(1, height - 1);
  return width * 0.13 + Math.sin(t * Math.PI) * (width * 0.078) + Math.sin(y * 0.11 + phaseOffset) * 1.4;
}

function pickClusters(
  rand: () => number,
  count: number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  clearing: TileCoord,
  minClearingDist: number,
): TileCoord[] {
  const out: TileCoord[] = [];
  for (let i = 0; i < count; i += 1) {
    let chosen: TileCoord = { x: Math.round((xMin + xMax) / 2), y: Math.round((yMin + yMax) / 2) };
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const cx = Math.round(xMin + rand() * (xMax - xMin));
      const cy = Math.round(yMin + rand() * (yMax - yMin));
      if (Math.sqrt(distSq(cx, cy, clearing.x, clearing.y)) >= minClearingDist) {
        chosen = { x: cx, y: cy };
        break;
      }
    }
    out.push(chosen);
  }
  return out;
}

export function getTerrainAt(map: WorldMap, x: number, y: number): TerrainType {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return 'meadow';
  return TERRAIN_LIST[map.tiles[y * map.width + x]] ?? 'meadow';
}

export function generateMap(
  biomeId: BiomeId = DEFAULT_BIOME_ID,
  rawSeed: number = DEFAULT_MAP_SEED,
  mapWidth: number = MAP_WIDTH,
  mapHeight: number = MAP_HEIGHT,
): WorldMap {
  const safeBiome: BiomeId = isValidBiomeId(biomeId) ? biomeId : DEFAULT_BIOME_ID;
  const seed = normalizeMapSeed(rawSeed);
  const cfg = BIOMES_CONFIG[safeBiome];
  const width = Math.max(96, Math.round(mapWidth));
  const height = Math.max(96, Math.round(mapHeight));
  const sx = width / 96;
  const sy = height / 96;
  const tiles = new Uint8Array(width * height);
  const variants = new Uint8Array(width * height);

  const mixedSeed = (seed ^ BIOME_SEED_SALTS[safeBiome]) >>> 0;
  const rand = mulberry32(mixedSeed);
  const riverPhase = rand() * Math.PI * 2;
  const roadPhase = rand() * Math.PI * 2;
  const clearingCenter: TileCoord = { x: Math.round(width * 0.48), y: Math.round(height * 0.52) };

  const swampClusters = pickClusters(rand, cfg.swampClusters, 23 * sx, 66 * sx, 14 * sy, 84 * sy, clearingCenter, 22);
  const swampCenter = swampClusters[0] ?? { x: Math.round(28 * sx), y: Math.round(76 * sy) };
  const stoneClusters = pickClusters(rand, cfg.stoneClusters, 22 * sx, 68 * sx, 12 * sy, 84 * sy, clearingCenter, 22);
  const clayClusters = pickClusters(rand, cfg.clayClusters, 58 * sx, 72 * sx, 18 * sy, 78 * sy, clearingCenter, 20);

  let portSiteX = cfg.hasRiver || cfg.hasCoast ? Math.round(width * 0.77) : clearingCenter.x;
  const portSiteY = cfg.hasRiver || cfg.hasCoast ? Math.round(height * 0.5) : clearingCenter.y;
  const hasWater = cfg.hasRiver || cfg.hasCoast;

  for (let y = 0; y < height; y += 1) {
    const rCenter = riverCenterX(y, width, riverPhase, cfg.riverMeander);
    const riverHalfWidth = hasWater
      ? cfg.riverHalfWidthBase + fbm2D(1.5, y * 0.08, mixedSeed + 11, 2) * 1.4
      : 0;
    const isPortBay = Math.abs(y - portSiteY) <= 7;
    const westShoreWidth = isPortBay ? 4.4 : 2.4;
    const eastShoreWidth = 2.0;
    const mChanX = cfg.hasMarshChannel ? marshChannelX(y, width, riverPhase) : -999;
    const coastLineX = width * 0.849 + Math.sin(y * 0.065 + riverPhase) * cfg.riverMeander * sx;

    if (hasWater && y === portSiteY) {
      portSiteX = Math.floor((cfg.hasCoast ? coastLineX : rCenter - riverHalfWidth) - 1.5);
    }

    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      const noiseForest = fbm2D(x * 0.085, y * 0.085, mixedSeed + 101, 3);
      const noiseDetail = fbm2D(x * 0.14, y * 0.14, mixedSeed + 307, 2);
      variants[idx] = Math.floor(hash2D(x, y, mixedSeed + 777) * 256);

      // 1. River or Sea Coast shoreline (riverless biomes strictly emit 0 river and 0 shore tiles)
      if (cfg.hasCoast) {
        if (x >= coastLineX) {
          tiles[idx] = TERRAIN_TO_ID.river;
          continue;
        }
        if (coastLineX - x <= westShoreWidth + 0.5) {
          tiles[idx] = TERRAIN_TO_ID.shore;
          continue;
        }
      } else if (cfg.hasRiver) {
        const distFromRiver = x - rCenter;
        if (Math.abs(distFromRiver) <= riverHalfWidth) {
          tiles[idx] = TERRAIN_TO_ID.river;
          continue;
        }
        if (
          (distFromRiver < 0 && -distFromRiver <= riverHalfWidth + westShoreWidth) ||
          (distFromRiver > 0 && distFromRiver <= riverHalfWidth + eastShoreWidth)
        ) {
          tiles[idx] = TERRAIN_TO_ID.shore;
          continue;
        }
        if (cfg.hasMarshChannel && Math.abs(y - portSiteY) > 10 && Math.abs(x - mChanX) <= 1.5) {
          tiles[idx] = TERRAIN_TO_ID.river;
          continue;
        }
      }

      // 2. Guaranteed passable central starting clearing (2 Langhaus + 1 Speicher + room to grow)
      const clearingDist = Math.sqrt(distSq(x, y, clearingCenter.x, clearingCenter.y));
      const clearingRadius = Math.max(
        SAFE_CLEARING_CORE_RADIUS,
        cfg.clearingBaseRadius + (noiseDetail - 0.5) * 6.0,
      );
      if (clearingDist <= clearingRadius) {
        tiles[idx] = TERRAIN_TO_ID.meadow;
        continue;
      }

      // 3. Swamps / bog-iron lowlands
      let isSwamp = false;
      for (const sc of swampClusters) {
        if (Math.sqrt(distSq(x, y, sc.x, sc.y)) <= cfg.swampRadius + (noiseDetail - 0.5) * 3.8 && x > 18) {
          isSwamp = true;
          break;
        }
      }
      if (isSwamp) {
        tiles[idx] = TERRAIN_TO_ID.swamp;
        continue;
      }

      // 4. Stone & ore outcrops
      let isStone = false;
      for (const outcrop of stoneClusters) {
        if (Math.sqrt(distSq(x, y, outcrop.x, outcrop.y)) <= cfg.stoneRadius + (noiseDetail - 0.5) * 2.6) {
          isStone = true;
          break;
        }
      }
      if (isStone) {
        tiles[idx] = TERRAIN_TO_ID.stone;
        continue;
      }

      // 5. Clay deposits
      let isClay = false;
      for (const deposit of clayClusters) {
        if (Math.sqrt(distSq(x, y, deposit.x, deposit.y)) <= cfg.clayRadius + (noiseDetail - 0.5) * 2.2) {
          isClay = true;
          break;
        }
      }
      if (isClay) {
        tiles[idx] = TERRAIN_TO_ID.clay;
        continue;
      }

      // 6. Forest vs. meadow distribution tuned per biome
      const forestThreshold = clearingDist < cfg.clearingBaseRadius + 6 ? cfg.forestThresholdNear : cfg.forestThresholdOuter;
      tiles[idx] = noiseForest > forestThreshold ? TERRAIN_TO_ID.forest : TERRAIN_TO_ID.meadow;
    }
  }

  // 7. Guaranteed overland dirt trade road & Castle Hill plateau
  for (let y = 0; y < height; y += 1) {
    const cx = Math.round(roadCenterX(y, width, height, roadPhase));
    for (let dx = -1; dx <= 0; dx += 1) {
      const rx = cx + dx;
      if (rx >= 0 && rx < width) tiles[y * width + rx] = TERRAIN_TO_ID.road;
    }
    for (const shoulderDx of [-2, 1]) {
      const sx = cx + shoulderDx;
      if (sx >= 0 && sx < width) {
        const sIdx = y * width + sx;
        if (tiles[sIdx] === TERRAIN_TO_ID.forest && (variants[sIdx] & 3) !== 0) tiles[sIdx] = TERRAIN_TO_ID.meadow;
      }
    }
  }
  const castleHillBounds = computeCastleHillBounds(width, height, clearingCenter.x, clearingCenter.y, seed);
  applyCastleHillTerrain(tiles, width, height, castleHillBounds);
  const roadMidX = Math.round(roadCenterX(Math.floor(height / 2), width, height, roadPhase));
  return {
    seed,
    biomeId: safeBiome,
    width,
    height,
    tiles,
    variants,
    castleHillBounds,
    landmarks: {
      clearingCenter,
      portSite: { x: portSiteX, y: portSiteY },
      roadCenter: { x: roadMidX, y: Math.floor(height / 2) },
      swampCenter,
    },
  };
}

export function generateWorldMap(
  seed: number = DEFAULT_MAP_SEED,
  biomeId: BiomeId = DEFAULT_BIOME_ID,
  mapSize: number = MAP_WIDTH,
): WorldMap {
  return generateMap(biomeId, seed, mapSize, mapSize);
}

export function countTerrainTypes(map: WorldMap): Record<TerrainType, number> {
  const counts: Record<TerrainType, number> = {
    meadow: 0, forest: 0, river: 0, shore: 0, swamp: 0, stone: 0, clay: 0, road: 0,
  };
  for (let i = 0; i < map.tiles.length; i += 1) {
    const terrain = TERRAIN_LIST[map.tiles[i]];
    if (terrain) counts[terrain] += 1;
  }
  return counts;
}
