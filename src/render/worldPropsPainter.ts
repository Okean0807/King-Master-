import {
  TERRAIN_TO_ID,
  TILE_SIZE,
  type SeasonPalette,
} from '../data/worldConfig';
import type { TileCoord, WorldMap } from '../sim/mapGen';

export function drawRiverRipples(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  palette: SeasonPalette,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
  elapsedSec: number,
  zoom: number,
): void {
  if (palette.isRiverFrozen || zoom < 0.6) {
    return;
  }

  ctx.save();
  ctx.strokeStyle = palette.riverHighlight;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();

  for (let ty = minTy; ty <= maxTy; ty += 1) {
    const row = ty * map.width;
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      const idx = row + tx;
      if (map.tiles[idx] !== TERRAIN_TO_ID.river) continue;
      const v = map.variants[idx];
      if ((v & 3) !== 0) continue;

      const drift = ((elapsedSec * 7.5 + ty * 6 + (v % 19)) % TILE_SIZE) + 1;
      const x0 = tx * TILE_SIZE + 5 + (v % 11) + Math.sin(elapsedSec * 1.6 + ty) * 2.5;
      const y0 = ty * TILE_SIZE + drift;
      const len = 8 + (v % 7);

      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + len * 0.5, y0 - 1.5, x0 + len, y0 + 0.5);
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawGroundLandmarks(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
): void {
  const cx = (map.landmarks.clearingCenter.x + 0.5) * TILE_SIZE;
  const cy = (map.landmarks.clearingCenter.y + 0.5) * TILE_SIZE;
  ctx.fillStyle = 'rgba(24, 18, 12, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + 5, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b4aea2';
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d362c';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const portX = (map.landmarks.portSite.x + 0.5) * TILE_SIZE;
  const portY = (map.landmarks.portSite.y + 0.5) * TILE_SIZE;
  ctx.fillStyle = '#5e4228';
  ctx.fillRect(portX - 8, portY - 10, 4, 4);
  ctx.fillRect(portX - 8, portY + 6, 4, 4);
  ctx.fillRect(portX + 4, portY - 10, 4, 4);
  ctx.fillRect(portX + 4, portY + 6, 4, 4);
}

export function drawTileSelection(
  ctx: CanvasRenderingContext2D,
  selectedTile: TileCoord | null,
  hoveredTile: TileCoord | null,
  zoom: number,
): void {
  if (hoveredTile) {
    ctx.strokeStyle = 'rgba(239, 228, 205, 0.45)';
    ctx.lineWidth = Math.max(1, 1.5 / zoom);
    ctx.strokeRect(
      hoveredTile.x * TILE_SIZE + 0.5,
      hoveredTile.y * TILE_SIZE + 0.5,
      TILE_SIZE - 1,
      TILE_SIZE - 1,
    );
  }

  if (selectedTile) {
    ctx.strokeStyle = '#e5b254';
    ctx.lineWidth = Math.max(1.5, 2.2 / zoom);
    ctx.strokeRect(
      selectedTile.x * TILE_SIZE + 1,
      selectedTile.y * TILE_SIZE + 1,
      TILE_SIZE - 2,
      TILE_SIZE - 2,
    );
  }
}

export function drawTacticalGrid(
  ctx: CanvasRenderingContext2D,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
  zoom: number,
  forceVisible: boolean,
): void {
  if (!forceVisible && zoom < 1.85) return;
  const alpha = forceVisible ? 0.14 : Math.min(0.14, (zoom - 1.85) * 0.07 + 0.04);
  ctx.strokeStyle = `rgba(24, 20, 14, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  for (let tx = minTx; tx <= maxTx + 1; tx += 1) {
    const x = tx * TILE_SIZE;
    ctx.moveTo(x, minTy * TILE_SIZE);
    ctx.lineTo(x, (maxTy + 1) * TILE_SIZE);
  }
  for (let ty = minTy; ty <= maxTy + 1; ty += 1) {
    const y = ty * TILE_SIZE;
    ctx.moveTo(minTx * TILE_SIZE, y);
    ctx.lineTo((maxTx + 1) * TILE_SIZE, y);
  }
  ctx.stroke();
}
