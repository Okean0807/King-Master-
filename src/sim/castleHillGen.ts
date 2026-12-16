import { TERRAIN_TO_ID } from '../data/worldConfig';

export interface CastleHillBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function computeCastleHillBounds(
  mapWidth: number,
  mapHeight: number,
  clearingX: number,
  clearingY: number,
  seed: number,
): CastleHillBounds {
  const width = 26;
  const height = 22;
  const shiftX = ((seed % 3) - 1) * 5;
  const maxX = Math.max(18, Math.floor(mapWidth * 0.72) - width);
  const x = Math.max(18, Math.min(maxX, clearingX - Math.floor(width / 2) + shiftX));
  const y = Math.max(6, Math.min(mapHeight - height - 24, clearingY - height - 21));
  return { x, y, width, height };
}

export function applyCastleHillTerrain(
  tiles: Uint8Array,
  mapWidth: number,
  mapHeight: number,
  bounds: CastleHillBounds,
): void {
  const rampCenterX = bounds.x + Math.floor(bounds.width / 2);
  for (let dy = 0; dy < bounds.height; dy += 1) {
    for (let dx = 0; dx < bounds.width; dx += 1) {
      const tx = bounds.x + dx;
      const ty = bounds.y + dy;
      if (tx < 1 || ty < 1 || tx >= mapWidth - 1 || ty >= mapHeight - 1) continue;
      const idx = ty * mapWidth + tx;
      const onOuterRim = dx === 0 || dy === 0 || dx === bounds.width - 1 || dy === bounds.height - 1;
      const onRamp = dy >= bounds.height - 3 && Math.abs(tx - rampCenterX) <= 2;

      if (onRamp) {
        tiles[idx] = TERRAIN_TO_ID.meadow;
      } else if (onOuterRim && (dx + dy) % 3 !== 0 && dy < bounds.height - 1) {
        tiles[idx] = TERRAIN_TO_ID.stone;
      } else {
        tiles[idx] = TERRAIN_TO_ID.meadow;
      }
    }
  }
}
