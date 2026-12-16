import {
  SEASON_PALETTES,
  TERRAIN_TO_ID,
  TILE_SIZE,
  type SeasonId,
  type SeasonPalette,
} from '../data/worldConfig';
import type { WorldMap } from '../sim/mapGen';
import { spriteAtlas } from './spriteLoader';
import { hashCoords, hexToRgba, type CachedSurface, type Render2DContext } from './terrainBaker';

export const CHUNK_TILES = 16;
export const CHUNK_PX = CHUNK_TILES * TILE_SIZE;

const chunkCache = new Map<string, CachedSurface>();
const dirtyChunkKeys = new Set<string>();

spriteAtlas.subscribe(() => {
  chunkCache.clear();
  dirtyChunkKeys.clear();
});

export function clearChunkTerrainCache(): void {
  chunkCache.clear();
  dirtyChunkKeys.clear();
}

export function invalidateTerrainChunk(cx: number, cy: number): void {
  dirtyChunkKeys.add(`${cx},${cy}`);
}

export function invalidateTerrainTile(tx: number, ty: number): void {
  invalidateTerrainChunk(Math.floor(tx / CHUNK_TILES), Math.floor(ty / CHUNK_TILES));
}

function createChunkSurface(width: number, height: number): {
  surface: CachedSurface;
  ctx: Render2DContext;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      const surface = new OffscreenCanvas(width, height);
      const ctx = surface.getContext('2d', { alpha: false });
      if (ctx) return { surface, ctx };
    } catch {
      // Fallback to HTMLCanvasElement
    }
  }
  const fallback = document.createElement('canvas');
  fallback.width = width;
  fallback.height = height;
  const ctx = fallback.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('2D context unavailable for chunk cache');
  return { surface: fallback, ctx };
}

function paintChunkTerrain(
  ctx: Render2DContext,
  map: WorldMap,
  palette: SeasonPalette,
  cx: number,
  cy: number,
  chunkW: number,
  chunkH: number,
): void {
  const startTx = cx * CHUNK_TILES;
  const startTy = cy * CHUNK_TILES;
  const endTx = Math.min(map.width, startTx + CHUNK_TILES);
  const endTy = Math.min(map.height, startTy + CHUNK_TILES);

  ctx.fillStyle = palette.meadow[0];
  ctx.fillRect(0, 0, chunkW, chunkH);

  const hill = map.castleHillBounds;

  for (let ty = startTy; ty < endTy; ty += 1) {
    const rowOffset = ty * map.width;
    const py = (ty - startTy) * TILE_SIZE;
    for (let tx = startTx; tx < endTx; tx += 1) {
      const px = (tx - startTx) * TILE_SIZE;
      const idx = rowOffset + tx;
      const tid = map.tiles[idx];
      const v = map.variants[idx] ?? 0;

      // Subtle meadow variation
      const mTone = v % 3;
      if (mTone > 0) {
        ctx.fillStyle = palette.meadow[mTone];
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }

      if (tid === TERRAIN_TO_ID.forest) {
        ctx.fillStyle = palette.forestGround;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        const cxTree = px + 16 + ((v & 3) - 1.5) * 2.5;
        const cyTree = py + 17 + (((v >> 2) & 3) - 1.5) * 2.2;
        ctx.fillStyle = 'rgba(12, 16, 10, 0.28)';
        ctx.beginPath();
        ctx.ellipse(cxTree + 3, cyTree + 6, 11, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.treeTrunk;
        ctx.fillRect(cxTree - 2, cyTree - 2, 4, 8);
        ctx.fillStyle = palette.treeCanopy[v % palette.treeCanopy.length];
        ctx.beginPath();
        ctx.arc(cxTree, cyTree - 5, 10.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (tid === TERRAIN_TO_ID.river) {
        ctx.fillStyle = palette.river[v & 1];
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      } else if (tid === TERRAIN_TO_ID.shore) {
        ctx.fillStyle = palette.shore[v & 1];
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      } else if (tid === TERRAIN_TO_ID.swamp) {
        ctx.fillStyle = palette.swamp[v & 1];
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        if ((v & 3) === 0) {
          ctx.fillStyle = hexToRgba(palette.river[0], 0.45);
          ctx.beginPath();
          ctx.ellipse(px + 16, py + 18, 9, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (tid === TERRAIN_TO_ID.stone) {
        ctx.fillStyle = palette.stone[v & 1];
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo(px + 7, py + 22);
        ctx.lineTo(px + 14, py + 9);
        ctx.lineTo(px + 25, py + 19);
        ctx.closePath();
        ctx.fill();
      } else if (tid === TERRAIN_TO_ID.clay) {
        ctx.fillStyle = palette.clay[v & 1];
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      } else if (tid === TERRAIN_TO_ID.road) {
        ctx.fillStyle = palette.road[v & 1];
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      } else if (hashCoords(tx, ty, 31) > 0.72) {
        ctx.fillStyle = 'rgba(255, 248, 210, 0.08)';
        ctx.fillRect(px + (v % 22) + 4, py + ((v >> 3) % 20) + 5, 2, 3);
      }

      // Castle Hill plateau elevation highlight & rim shadow
      if (
        hill &&
        tx >= hill.x &&
        tx < hill.x + hill.width &&
        ty >= hill.y &&
        ty < hill.y + hill.height
      ) {
        const onLeft = tx === hill.x;
        const onTop = ty === hill.y;
        const onRight = tx === hill.x + hill.width - 1;
        const onBottom = ty === hill.y + hill.height - 1;
        ctx.fillStyle = 'rgba(222, 206, 152, 0.09)';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        if (onBottom || onRight) {
          ctx.fillStyle = 'rgba(22, 16, 10, 0.24)';
          if (onBottom) ctx.fillRect(px, py + TILE_SIZE - 6, TILE_SIZE, 6);
          if (onRight) ctx.fillRect(px + TILE_SIZE - 6, py, 6, TILE_SIZE);
        }
        if (onLeft || onTop) {
          ctx.fillStyle = 'rgba(244, 232, 192, 0.18)';
          if (onTop) ctx.fillRect(px, py, TILE_SIZE, 4);
          if (onLeft) ctx.fillRect(px, py, 4, TILE_SIZE);
        }
      }
    }
  }
}

export function drawVisibleTerrainChunks(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  season: SeasonId,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
): void {
  const palette = SEASON_PALETTES[season];
  const maxChunkX = Math.max(0, Math.ceil(map.width / CHUNK_TILES) - 1);
  const maxChunkY = Math.max(0, Math.ceil(map.height / CHUNK_TILES) - 1);
  const minCx = Math.max(0, Math.floor(minTx / CHUNK_TILES));
  const maxCx = Math.min(maxChunkX, Math.floor(maxTx / CHUNK_TILES));
  const minCy = Math.max(0, Math.floor(minTy / CHUNK_TILES));
  const maxCy = Math.min(maxChunkY, Math.floor(maxTy / CHUNK_TILES));

  const mapPrefix = `${map.biomeId}:${map.seed}:${map.width}x${map.height}:${season}`;

  for (let cy = minCy; cy <= maxCy; cy += 1) {
    const tilesH = Math.min(CHUNK_TILES, map.height - cy * CHUNK_TILES);
    const chunkH = tilesH * TILE_SIZE;
    for (let cx = minCx; cx <= maxCx; cx += 1) {
      const tilesW = Math.min(CHUNK_TILES, map.width - cx * CHUNK_TILES);
      const chunkW = tilesW * TILE_SIZE;
      const dirtyId = `${cx},${cy}`;
      const key = `${mapPrefix}:${dirtyId}`;

      let surface = chunkCache.get(key);
      if (!surface || dirtyChunkKeys.has(dirtyId)) {
        const created = createChunkSurface(chunkW, chunkH);
        paintChunkTerrain(created.ctx, map, palette, cx, cy, chunkW, chunkH);
        surface = created.surface;
        chunkCache.set(key, surface);
        dirtyChunkKeys.delete(dirtyId);
      }

      ctx.drawImage(surface, cx * CHUNK_PX, cy * CHUNK_PX);
    }
  }
}
