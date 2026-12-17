import { BIOMES_CONFIG } from '../data/biomesConfig';
import {
  SEASON_PALETTES,
  TERRAIN_TO_ID,
  TILE_SIZE,
  type SeasonId,
  type SeasonPalette,
} from '../data/worldConfig';
import type { WorldMap } from '../sim/mapGen';
import { paintFoliageAndRocks } from './foliageAndRockPainter';
import {
  paintCurvedTradeRoad,
  paintSmoothRiverAndShore,
} from './riverAndRoadPainter';
import type { TileSpriteKey } from '../data/spritesConfig';
import { drawSpriteOrFallback, spriteAtlas } from './spriteLoader';
import { getWorldPattern, onWorldArtLoaded } from './WorldArtAtlas';

export type CachedSurface = OffscreenCanvas | HTMLCanvasElement;
export type Render2DContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

const terrainCache = new Map<string, CachedSurface>();
const TILE_ID_TO_SPRITE_KEY: Readonly<Record<number, TileSpriteKey>> = {
  [TERRAIN_TO_ID.meadow]: 'tile:meadow',
  [TERRAIN_TO_ID.forest]: 'tile:forest',
  [TERRAIN_TO_ID.river]: 'tile:river',
  [TERRAIN_TO_ID.road]: 'tile:road',
  [TERRAIN_TO_ID.stone]: 'tile:stone',
  [TERRAIN_TO_ID.clay]: 'tile:clay',
  [TERRAIN_TO_ID.swamp]: 'tile:swamp',
};
spriteAtlas.subscribe(() => {
  terrainCache.clear();
});
onWorldArtLoaded(() => {
  terrainCache.clear();
});

export function hashCoords(x: number, y: number, salt: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function createSurface(width: number, height: number): {
  surface: CachedSurface;
  ctx: Render2DContext;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      const surface = new OffscreenCanvas(width, height);
      const ctx = surface.getContext('2d', { alpha: false });
      if (ctx) {
        return { surface, ctx };
      }
    } catch {
      // Fallback to HTMLCanvasElement on restricted WebViews/Safari
    }
  }
  const fallback = document.createElement('canvas');
  fallback.width = width;
  fallback.height = height;
  const ctx = fallback.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('2D context unavailable for terrain cache');
  }
  return { surface: fallback, ctx };
}

export function clearTerrainCache(): void {
  terrainCache.clear();
}

export function getOrBakeTerrainCanvas(
  map: WorldMap,
  season: SeasonId,
): CachedSurface {
  const key = `${map.biomeId}:${map.seed}:${season}`;
  const cached = terrainCache.get(key);
  if (cached) {
    return cached;
  }

  const width = map.width * TILE_SIZE;
  const height = map.height * TILE_SIZE;
  const { surface, ctx } = createSurface(width, height);
  const palette = SEASON_PALETTES[season];

  paintOrganicMeadow(ctx, map, season, palette, width, height);
  paintSoftBiomes(ctx, map, palette);
  paintSmoothRiverAndShore(ctx, map, palette);
  if (!BIOMES_CONFIG[map.biomeId].hasRiver && !BIOMES_CONFIG[map.biomeId].hasCoast) {
    paintVisualDryPonds(ctx, map, palette);
  }
  paintCurvedTradeRoad(ctx, map, palette);
  paintFoliageAndRocks(ctx, map, palette, season);
  if (spriteAtlas.hasLoadedCategory('tiles')) {
    paintTileSprites(ctx, map);
  }

  terrainCache.set(key, surface);
  return surface;
}

function paintVisualDryPonds(ctx: Render2DContext, map: WorldMap, palette: SeasonPalette): void {
  const spots = [{ tx: 16, ty: 18, rx: 14, ry: 9 }, { tx: 64, ty: 78, rx: 16, ry: 10 }];
  for (const s of spots) {
    if (map.tiles[s.ty * map.width + s.tx] !== TERRAIN_TO_ID.meadow) continue;
    const cx = (s.tx + 0.5) * TILE_SIZE;
    const cy = (s.ty + 0.5) * TILE_SIZE;
    ctx.fillStyle = palette.isRiverFrozen ? '#a8c6d8' : '#4a7a88';
    ctx.beginPath();
    ctx.ellipse(cx, cy, s.rx, s.ry, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 60, 40, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function paintTileSprites(ctx: Render2DContext, map: WorldMap): void {
  const noop = () => {};
  for (let ty = 0; ty < map.height; ty += 1) {
    const row = ty * map.width;
    for (let tx = 0; tx < map.width; tx += 1) {
      const spriteKey = TILE_ID_TO_SPRITE_KEY[map.tiles[row + tx]];
      if (!spriteKey) continue;
      drawSpriteOrFallback(
        ctx,
        spriteKey,
        tx * TILE_SIZE,
        ty * TILE_SIZE,
        TILE_SIZE,
        TILE_SIZE,
        noop,
      );
    }
  }
}

function paintOrganicMeadow(
  ctx: Render2DContext,
  map: WorldMap,
  season: SeasonId,
  palette: SeasonPalette,
  width: number,
  height: number,
): void {
  const grassPat = getWorldPattern(ctx, 'terrain-grass', TILE_SIZE);
  if (grassPat) {
    ctx.fillStyle = grassPat;
    ctx.fillRect(0, 0, width, height);
    const seasonWash: Record<SeasonId, string> = {
      spring: 'rgba(84, 132, 52, 0.22)',
      summer: 'rgba(128, 136, 48, 0.16)',
      autumn: 'rgba(156, 112, 48, 0.34)',
      winter: 'rgba(214, 226, 236, 0.72)',
    };
    ctx.fillStyle = seasonWash[season];
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = palette.meadow[0];
    ctx.fillRect(0, 0, width, height);
  }

  // Soft large-scale organic meadow tonal blotches (same-hue transparent stop = zero dark rings)
  const patchStep = 5;
  for (let ty = 0; ty < map.height; ty += patchStep) {
    for (let tx = 0; tx < map.width; tx += patchStep) {
      const h1 = hashCoords(tx, ty, map.seed + 19);
      const h2 = hashCoords(tx, ty, map.seed + 53);
      const cx = (tx + h1 * patchStep) * TILE_SIZE;
      const cy = (ty + h2 * patchStep) * TILE_SIZE;
      const radius = (3.4 + hashCoords(tx, ty, map.seed + 89) * 3.8) * TILE_SIZE;
      const tint = h1 > 0.5 ? palette.meadow[1] : palette.meadow[2];
      const grad = ctx.createRadialGradient(cx, cy, radius * 0.12, cx, cy, radius);
      grad.addColorStop(0, hexToRgba(tint, palette.snowDust > 0 ? 0.36 : 0.3));
      grad.addColorStop(1, hexToRgba(tint, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fine scattered grass blades, wildflowers, or gentle snow drifts
  for (let ty = 0; ty < map.height; ty += 1) {
    const row = ty * map.width;
    for (let tx = 0; tx < map.width; tx += 1) {
      if (map.tiles[row + tx] !== TERRAIN_TO_ID.meadow) continue;
      const h = hashCoords(tx, ty, map.seed + 211);
      const jx = (hashCoords(tx, ty, map.seed + 313) - 0.5) * TILE_SIZE * 0.85;
      const jy = (hashCoords(tx, ty, map.seed + 419) - 0.5) * TILE_SIZE * 0.85;
      const px = (tx + 0.5) * TILE_SIZE + jx;
      const py = (ty + 0.5) * TILE_SIZE + jy;

      if (palette.snowDust > 0) {
        if (h < 0.2) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
          ctx.beginPath();
          ctx.ellipse(px, py, 12 + h * 40, 5 + h * 12, (h - 0.1) * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }

      if (h < 0.44) {
        // Hand-drawn 3-blade grass tuft
        ctx.strokeStyle = 'rgba(28, 46, 20, 0.34)';
        ctx.lineWidth = 1.15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px - 1.6, py - 3.6, px - 3.0, py - 5.4);
        ctx.moveTo(px + 1.2, py + 0.4);
        ctx.quadraticCurveTo(px + 0.8, py - 3.4, px + 0.4, py - 6.0);
        ctx.moveTo(px + 2.6, py + 0.5);
        ctx.quadraticCurveTo(px + 4.0, py - 2.6, px + 5.2, py - 4.4);
        ctx.stroke();
      } else if (h >= 0.44 && h < 0.54) {
        // Tiny meadow pebble cluster with soft drop shadow
        const r = 1.4 + (h - 0.44) * 14;
        ctx.fillStyle = 'rgba(22, 26, 16, 0.25)';
        ctx.beginPath();
        ctx.ellipse(px + 0.8, py + 1.0, r + 0.3, r * 0.65, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = h < 0.49 ? '#938f82' : '#7f7868';
        ctx.strokeStyle = 'rgba(34, 28, 20, 0.55)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(px, py, r, r * 0.72, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (h > 0.88 && palette.flowerColors.length > 0) {
        const col = palette.flowerColors[Math.floor(h * 100) % palette.flowerColors.length];
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.arc(px + 3.4, py + 1.8, 1.25, 0, Math.PI * 2);
        ctx.arc(px - 2.5, py + 2.4, 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c89b3b';
        ctx.beginPath();
        ctx.arc(px, py, 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function paintSoftBiomes(
  ctx: Render2DContext,
  map: WorldMap,
  palette: SeasonPalette,
): void {
  // Pass 1: seamless feathered outer blend (same-hue transparent stop = zero rings)
  for (let ty = 0; ty < map.height; ty += 1) {
    const row = ty * map.width;
    for (let tx = 0; tx < map.width; tx += 1) {
      const tid = map.tiles[row + tx];
      if (tid !== TERRAIN_TO_ID.clay && tid !== TERRAIN_TO_ID.swamp) continue;

      const jx = (hashCoords(tx, ty, map.seed + 503) - 0.5) * 10;
      const jy = (hashCoords(tx, ty, map.seed + 547) - 0.5) * 10;
      const cx = (tx + 0.5) * TILE_SIZE + jx;
      const cy = (ty + 0.5) * TILE_SIZE + jy;
      const r = TILE_SIZE * (1.15 + hashCoords(tx, ty, map.seed + 599) * 0.35);
      const baseColor = tid === TERRAIN_TO_ID.clay ? palette.clay[0] : palette.swamp[0];

      const grad = ctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r);
      grad.addColorStop(0, hexToRgba(baseColor, 0.95));
      grad.addColorStop(0.62, hexToRgba(baseColor, 0.72));
      grad.addColorStop(1, hexToRgba(baseColor, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pass 2: inner organic clay veins and swamp peat pools + bog-iron glints
  for (let ty = 0; ty < map.height; ty += 1) {
    const row = ty * map.width;
    for (let tx = 0; tx < map.width; tx += 1) {
      const tid = map.tiles[row + tx];
      const h = hashCoords(tx, ty, map.seed + 631);
      const cx = (tx + 0.5) * TILE_SIZE + (h - 0.5) * 12;
      const cy = (ty + 0.5) * TILE_SIZE + (hashCoords(tx, ty, map.seed + 659) - 0.5) * 12;

      if (tid === TERRAIN_TO_ID.clay) {
        const soilPat = getWorldPattern(ctx, 'terrain-soil', TILE_SIZE);
        if (soilPat && palette.snowDust === 0) {
          ctx.save();
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = soilPat;
          ctx.beginPath();
          ctx.arc(cx, cy, 18 + h * 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 18 + h * 10);
        grad.addColorStop(0, hexToRgba(palette.clay[1], 0.55));
        grad.addColorStop(1, hexToRgba(palette.clay[1], 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, 18 + h * 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (tid === TERRAIN_TO_ID.swamp) {
        if (h < 0.68) {
          ctx.fillStyle = hexToRgba(palette.swampWater, 0.75);
          ctx.beginPath();
          ctx.ellipse(cx, cy, 8 + h * 10, 5 + h * 6, (h - 0.5) * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        if (h > 0.58) {
          ctx.fillStyle =
            palette.snowDust > 0 ? 'rgba(204, 218, 226, 0.5)' : 'rgba(176, 102, 46, 0.68)';
          ctx.beginPath();
          ctx.arc(cx + 3, cy - 1, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        if (h < 0.42) {
          ctx.strokeStyle = palette.snowDust > 0 ? '#8fa19c' : '#2f3d24';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(cx - 5, cy + 4);
          ctx.lineTo(cx - 6, cy - 3);
          ctx.moveTo(cx - 2, cy + 5);
          ctx.lineTo(cx - 1, cy - 2);
          ctx.stroke();
        }
      }
    }
  }
}
