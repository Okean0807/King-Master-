import {
  DEFAULT_MAP_SEED,
  MAP_HEIGHT,
  MAP_WIDTH,
  TERRAIN_LIST,
  TERRAIN_TO_ID,
  type TerrainType,
} from '../data/worldConfig';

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
  readonly width: number;
  readonly height: number;
  readonly tiles: Uint8Array;
  readonly variants: Uint8Array;
  readonly landmarks: WorldLandmarks;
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

  const v00 = hash2D(x0, y0, seed);
  const v10 = hash2D(x0 + 1, y0, seed);
  const v01 = hash2D(x0, y0 + 1, seed);
  const v11 = hash2D(x0 + 1, y0 + 1, seed);

  const i1 = v00 + (v10 - v00) * fx;
  const i2 = v01 + (v11 - v01) * fx;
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

function riverCenterX(y: number, phaseOffset: number): number {
  return (
    81.5 +
    Math.sin(y * 0.068 + phaseOffset) * 3.8 +
    Math.cos(y * 0.135 + phaseOffset * 0.6) * 1.9
  );
}

function roadCenterX(y: number, phaseOffset: number): number {
  const t = y / (MAP_HEIGHT - 1);
  const bend = Math.sin(t * Math.PI) * 7.5;
  const ripple = Math.sin(y * 0.11 + phaseOffset) * 1.4;
  return 12.5 + bend + ripple;
}

export function getTerrainAt(map: WorldMap, x: number, y: number): TerrainType {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
    return 'meadow';
  }
  const id = map.tiles[y * map.width + x];
  return TERRAIN_LIST[id] ?? 'meadow';
}

export function generateWorldMap(seed: number = DEFAULT_MAP_SEED): WorldMap {
  const width = MAP_WIDTH;
  const height = MAP_HEIGHT;
  const tiles = new Uint8Array(width * height);
  const variants = new Uint8Array(width * height);

  const rand = mulberry32(seed);
  const riverPhase = rand() * Math.PI * 2;
  const roadPhase = rand() * Math.PI * 2;

  const clearingCenter: TileCoord = { x: 46, y: 47 };
  const swampCenter: TileCoord = { x: 28, y: 76 };
  const stoneClusters: readonly TileCoord[] = [
    { x: 28, y: 19 },
    { x: 60, y: 17 },
    { x: 56, y: 78 },
  ];
  const clayClusters: readonly TileCoord[] = [
    { x: 69, y: 31 },
    { x: 67, y: 63 },
  ];

  let portSiteX = 74;
  const portSiteY = 48;

  for (let y = 0; y < height; y += 1) {
    const rCenter = riverCenterX(y, riverPhase);
    const riverHalfWidth = 3.8 + fbm2D(1.5, y * 0.08, seed + 11, 2) * 1.6;
    const isPortBay = Math.abs(y - portSiteY) <= 7;
    const westShoreWidth = isPortBay ? 4.4 : 2.5;
    const eastShoreWidth = 2.1;

    if (y === portSiteY) {
      portSiteX = Math.floor(rCenter - riverHalfWidth - 1.5);
    }

    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      const noiseForest = fbm2D(x * 0.085, y * 0.085, seed + 101, 3);
      const noiseDetail = fbm2D(x * 0.14, y * 0.14, seed + 307, 2);
      variants[idx] = Math.floor(hash2D(x, y, seed + 777) * 256);

      // 1. Wide navigable river along eastern edge + gentle sloping shore for port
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

      // 2. Large central meadow clearing with room for a future town
      const clearingDist = Math.sqrt(distSq(x, y, clearingCenter.x, clearingCenter.y));
      const clearingRadius = 18.5 + (noiseDetail - 0.5) * 7.0;
      if (clearingDist <= clearingRadius) {
        tiles[idx] = TERRAIN_TO_ID.meadow;
        continue;
      }

      // 3. Swamp / bog (bog-iron potential) in the southwest lowland
      const swampDist = Math.sqrt(distSq(x, y, swampCenter.x, swampCenter.y));
      const swampRadius = 8.5 + (noiseDetail - 0.5) * 4.2;
      if (swampDist <= swampRadius && x > 18) {
        tiles[idx] = TERRAIN_TO_ID.swamp;
        continue;
      }

      // 4. Stone outcrops
      let isStone = false;
      for (const outcrop of stoneClusters) {
        const d = Math.sqrt(distSq(x, y, outcrop.x, outcrop.y));
        if (d <= 4.3 + (noiseDetail - 0.5) * 2.8) {
          isStone = true;
          break;
        }
      }
      if (isStone) {
        tiles[idx] = TERRAIN_TO_ID.stone;
        continue;
      }

      // 5. Clay deposits near riverbank meadow transition
      let isClay = false;
      for (const deposit of clayClusters) {
        const d = Math.sqrt(distSq(x, y, deposit.x, deposit.y));
        if (d <= 4.2 + (noiseDetail - 0.5) * 2.4) {
          isClay = true;
          break;
        }
      }
      if (isClay) {
        tiles[idx] = TERRAIN_TO_ID.clay;
        continue;
      }

      // 6. Dense Saxon woods around clearing with natural glades
      const forestThreshold = clearingDist < 24 ? 0.54 : 0.39;
      tiles[idx] = noiseForest > forestThreshold ? TERRAIN_TO_ID.forest : TERRAIN_TO_ID.meadow;
    }
  }

  // 7. Overland dirt trade road running cleanly across the western side of the map
  for (let y = 0; y < height; y += 1) {
    const cx = Math.round(roadCenterX(y, roadPhase));
    for (let dx = -1; dx <= 0; dx += 1) {
      const rx = cx + dx;
      if (rx >= 0 && rx < width) {
        tiles[y * width + rx] = TERRAIN_TO_ID.road;
      }
    }
    // Clear dense trees immediately beside the road shoulder for visibility
    for (const shoulderDx of [-2, 1]) {
      const sx = cx + shoulderDx;
      if (sx >= 0 && sx < width) {
        const sIdx = y * width + sx;
        if (tiles[sIdx] === TERRAIN_TO_ID.forest && (variants[sIdx] & 3) !== 0) {
          tiles[sIdx] = TERRAIN_TO_ID.meadow;
        }
      }
    }
  }

  const roadMidX = Math.round(roadCenterX(Math.floor(height / 2), roadPhase));

  return {
    seed,
    width,
    height,
    tiles,
    variants,
    landmarks: {
      clearingCenter,
      portSite: { x: portSiteX, y: portSiteY },
      roadCenter: { x: roadMidX, y: Math.floor(height / 2) },
      swampCenter,
    },
  };
}

export function countTerrainTypes(map: WorldMap): Record<TerrainType, number> {
  const counts: Record<TerrainType, number> = {
    meadow: 0,
    forest: 0,
    river: 0,
    shore: 0,
    swamp: 0,
    stone: 0,
    clay: 0,
    road: 0,
  };
  for (let i = 0; i < map.tiles.length; i += 1) {
    const terrain = TERRAIN_LIST[map.tiles[i]];
    if (terrain) {
      counts[terrain] += 1;
    }
  }
  return counts;
}
