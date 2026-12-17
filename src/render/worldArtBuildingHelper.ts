import type { WorldArtKey } from '../data/worldArtConfig';
import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import { getWorldPattern } from './WorldArtAtlas';

export type FloorKind = 'timber' | 'stone_slab' | 'packed_earth';
export type RoofKind = 'thatch' | 'shingle' | 'tile';

const FLOOR_KEY_MAP: Readonly<Record<FloorKind, WorldArtKey>> = {
  timber: 'floor-timber',
  stone_slab: 'floor-stone',
  packed_earth: 'terrain-soil',
};

const ROOF_KEY_MAP: Readonly<Record<RoofKind, WorldArtKey>> = {
  thatch: 'roof-thatch',
  shingle: 'roof-shingle',
  tile: 'roof-tile',
};

export function fillFloorPattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: FloorKind,
  fallbackColor: string,
): void {
  const pat = getWorldPattern(ctx, FLOOR_KEY_MAP[kind], TILE_SIZE);
  ctx.fillStyle = pat ?? fallbackColor;
  ctx.fillRect(x, y, w, h);
  if (pat) {
    ctx.fillStyle = kind === 'stone_slab' ? 'rgba(20, 18, 16, 0.14)' : 'rgba(28, 19, 10, 0.16)';
    ctx.fillRect(x, y, w, h);
  }
}

export function fillCropFieldPattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  season: SeasonId,
  stage: 'fallow' | 'sowing' | 'growing' | 'ready' | 'harvested',
  growth: number,
  frostDamaged: boolean,
): boolean {
  const pat = getWorldPattern(ctx, 'terrain-crop', TILE_SIZE);
  if (!pat) return false;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.clip();

  ctx.fillStyle = pat;
  ctx.fillRect(x, y, w, h);

  if (season === 'winter') {
    // Frost-dusted winter stubble
    ctx.fillStyle = 'rgba(216, 228, 238, 0.66)';
    ctx.fillRect(x, y, w, h);
  } else if (stage === 'fallow' || stage === 'sowing') {
    // Freshly plowed dark furrows with early spring shoots
    ctx.fillStyle = stage === 'sowing' ? 'rgba(72, 104, 42, 0.42)' : 'rgba(66, 46, 28, 0.56)';
    ctx.fillRect(x, y, w, h);
  } else if (season === 'spring' || (stage === 'growing' && growth <= 0.65)) {
    // Vibrant spring green shoots
    ctx.fillStyle = 'rgba(74, 138, 44, 0.36)';
    ctx.fillRect(x, y, w, h);
  } else if (stage === 'ready') {
    // Rich golden harvest rye
    ctx.fillStyle = frostDamaged ? 'rgba(176, 166, 134, 0.34)' : 'rgba(222, 174, 58, 0.22)';
    ctx.fillRect(x, y, w, h);
  } else if (stage === 'harvested') {
    // Cut stubble warm earth glaze
    ctx.fillStyle = 'rgba(116, 92, 54, 0.40)';
    ctx.fillRect(x, y, w, h);
  } else {
    // Late summer / autumn ripening gold
    ctx.fillStyle = 'rgba(196, 152, 52, 0.16)';
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  return true;
}

export function fillRoofPattern(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  kind: RoofKind,
  isWinter: boolean,
  fallbackNorth: string,
  fallbackSouth: string,
  splitHorizontal = true,
): void {
  const pat = getWorldPattern(ctx, ROOF_KEY_MAP[kind], TILE_SIZE);
  if (!pat) {
    if (splitHorizontal) {
      const half = rh * 0.5;
      ctx.fillStyle = fallbackNorth;
      ctx.fillRect(rx, ry, rw, half);
      ctx.fillStyle = fallbackSouth;
      ctx.fillRect(rx, ry + half, rw, rh - half);
    } else {
      const half = rw * 0.5;
      ctx.fillStyle = fallbackNorth;
      ctx.fillRect(rx, ry, half, rh);
      ctx.fillStyle = fallbackSouth;
      ctx.fillRect(rx + half, ry, rw - half, rh);
    }
    return;
  }

  ctx.fillStyle = pat;
  ctx.fillRect(rx, ry, rw, rh);

  if (isWinter) {
    ctx.fillStyle = 'rgba(218, 230, 240, 0.58)';
    ctx.fillRect(rx, ry, rw, rh);
  }

  // Sunlit first slope & deeper shaded second slope for crisp pitched ridge volume
  if (splitHorizontal) {
    const half = rh * 0.5;
    ctx.fillStyle = isWinter ? 'rgba(248, 252, 255, 0.24)' : 'rgba(255, 242, 210, 0.11)';
    ctx.fillRect(rx, ry, rw, half);
    ctx.fillStyle = isWinter ? 'rgba(116, 138, 158, 0.26)' : 'rgba(18, 11, 5, 0.26)';
    ctx.fillRect(rx, ry + half, rw, rh - half);
  } else {
    const half = rw * 0.5;
    ctx.fillStyle = isWinter ? 'rgba(248, 252, 255, 0.24)' : 'rgba(255, 242, 210, 0.11)';
    ctx.fillRect(rx, ry, half, rh);
    ctx.fillStyle = isWinter ? 'rgba(116, 138, 158, 0.26)' : 'rgba(18, 11, 5, 0.26)';
    ctx.fillRect(rx + half, ry, rw - half, rh);
  }
}
