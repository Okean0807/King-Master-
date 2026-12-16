import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { ModularFurnitureId, ModularRoofId, ModularWallId } from '../data/modularBuildConfig';
import { hasPendingModularWork, tileKey, type ModularRoom, type ModularTile, type ModularToolMode } from '../sim/modularGrid';

function drawModularFloor(ctx: CanvasRenderingContext2D, t: ModularTile, px: number, py: number): void {
  if (!t.floor) return;
  if (t.floor === 'packed_earth') {
    ctx.fillStyle = '#6c563f';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = 'rgba(34,24,14,0.18)';
    ctx.fillRect(px + 4, py + 6, 4, 3);
    ctx.fillRect(px + 20, py + 19, 5, 3);
  } else if (t.floor === 'timber') {
    ctx.fillStyle = '#7b5a3c';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = 'rgba(38,24,12,0.45)';
    ctx.lineWidth = 1;
    for (let y = 8; y < TILE_SIZE; y += 8) {
      ctx.beginPath();
      ctx.moveTo(px, py + y);
      ctx.lineTo(px + TILE_SIZE, py + y);
      ctx.stroke();
    }
  } else if (t.floor === 'stone_slab') {
    ctx.fillStyle = '#7c7b74';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = 'rgba(38,38,34,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 1, py + 1, 14, 14);
    ctx.strokeRect(px + 17, py + 1, 14, 14);
    ctx.strokeRect(px + 1, py + 17, 30, 14);
  } else if (t.floor === 'rug') {
    ctx.fillStyle = '#7b5a3c';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#8b3a2e';
    ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
    ctx.strokeStyle = '#d4a652';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);
  }
}

function drawModularWall(
  ctx: CanvasRenderingContext2D,
  t: ModularTile,
  tiles: Readonly<Record<string, ModularTile>>,
  px: number,
  py: number,
): void {
  const w: ModularWallId | undefined = t.wall;
  if (!w) return;
  const n = Boolean(tiles[tileKey(t.x, t.y - 1)]?.wall);
  const s = Boolean(tiles[tileKey(t.x, t.y + 1)]?.wall);
  const e = Boolean(tiles[tileKey(t.x + 1, t.y)]?.wall);
  const west = Boolean(tiles[tileKey(t.x - 1, t.y)]?.wall);

  if (w === 'door_wood' || w === 'door_iron' || w === 'gate') {
    ctx.fillStyle = w === 'door_iron' ? '#4a4e54' : '#5e4228';
    ctx.fillRect(px + 2, py + 10, TILE_SIZE - 4, 12);
    ctx.fillStyle = w === 'door_iron' ? '#8c949e' : '#a87c4f';
    ctx.fillRect(px + 6, py + 12, TILE_SIZE - 12, 8);
    if (w === 'gate') {
      ctx.strokeStyle = '#d4a652';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 4, py + 11, TILE_SIZE - 8, 10);
    }
    return;
  }

  const mainColor = w === 'stone' ? '#8c8a82' : w === 'log' ? '#6b492b' : '#9c8663';
  const edgeColor = w === 'stone' ? '#494842' : '#332012';
  const cx = px + 10;
  const cy = py + 10;

  ctx.fillStyle = edgeColor;
  ctx.fillRect(cx - 2, cy - 2, 16, 16);
  if (n) ctx.fillRect(cx - 2, py, 16, 12);
  if (s) ctx.fillRect(cx - 2, cy + 10, 16, 12);
  if (west) ctx.fillRect(px, cy - 2, 12, 16);
  if (e) ctx.fillRect(cx + 10, cy - 2, 12, 16);

  ctx.fillStyle = mainColor;
  ctx.fillRect(cx, cy, 12, 12);
  if (n) ctx.fillRect(cx, py, 12, 12);
  if (s) ctx.fillRect(cx, cy + 10, 12, 12);
  if (west) ctx.fillRect(px, cy, 12, 12);
  if (e) ctx.fillRect(cx + 10, cy, 12, 12);
}

function drawModularFurniture(
  ctx: CanvasRenderingContext2D,
  f: ModularFurnitureId,
  px: number,
  py: number,
  elapsedSec: number,
): void {
  if (f === 'hearth') {
    const flicker = 0.88 + Math.sin(elapsedSec * 9) * 0.12;
    ctx.fillStyle = '#5c5b55';
    ctx.beginPath();
    ctx.arc(px + 16, py + 16, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e05b24';
    ctx.beginPath();
    ctx.arc(px + 16, py + 16, 5.5 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(px + 16, py + 16, 2.8 * flicker, 0, Math.PI * 2);
    ctx.fill();
  } else if (f === 'straw_bed' || f === 'carved_bed') {
    ctx.fillStyle = f === 'carved_bed' ? '#5e3b20' : '#4a3320';
    ctx.fillRect(px + 3, py + 1, TILE_SIZE - 6, TILE_SIZE - 2);
    ctx.fillStyle = f === 'carved_bed' ? '#8b3a2e' : '#bba068';
    ctx.fillRect(px + 5, py + 8, TILE_SIZE - 10, TILE_SIZE - 11);
    ctx.fillStyle = '#dfd5be';
    ctx.fillRect(px + 7, py + 2, TILE_SIZE - 14, 5);
  } else if (f === 'table_bench') {
    ctx.fillStyle = '#6f4b2a';
    ctx.fillRect(px + 4, py + 8, 24, 16);
    ctx.strokeStyle = '#362110';
    ctx.strokeRect(px + 4, py + 8, 24, 16);
  } else if (f === 'chest') {
    ctx.fillStyle = '#5a3c22';
    ctx.fillRect(px + 7, py + 9, 18, 14);
    ctx.strokeStyle = '#9aa0a8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px + 7, py + 9, 18, 14);
  } else if (f === 'anvil_forge') {
    ctx.fillStyle = '#4e4b47';
    ctx.fillRect(px + 4, py + 5, 13, 12);
    ctx.fillStyle = '#ff7b29';
    ctx.fillRect(px + 7, py + 8, 7, 6);
    ctx.fillStyle = '#2d3136';
    ctx.fillRect(px + 18, py + 16, 10, 8);
  } else if (f === 'loom') {
    ctx.strokeStyle = '#6e4d2c';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 6, py + 5, 20, 22);
    ctx.fillStyle = '#d4c39c';
    ctx.fillRect(px + 9, py + 9, 14, 14);
  } else if (f === 'barrel_rack') {
    ctx.fillStyle = '#684729';
    ctx.beginPath();
    ctx.arc(px + 10, py + 12, 6, 0, Math.PI * 2);
    ctx.arc(px + 22, py + 20, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (f === 'altar') {
    ctx.fillStyle = '#a8a296';
    ctx.fillRect(px + 7, py + 8, 18, 16);
    ctx.fillStyle = '#e5be62';
    ctx.fillRect(px + 14, py + 6, 4, 14);
    ctx.fillRect(px + 10, py + 10, 12, 4);
  } else if (f === 'throne_hochsitz') {
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(px + 7, py + 4, 18, 22);
    ctx.fillStyle = '#c89b4b';
    ctx.fillRect(px + 9, py + 6, 14, 5);
    ctx.fillStyle = '#8b2f28';
    ctx.fillRect(px + 9, py + 14, 14, 10);
  }
}

function drawModularRoof(
  ctx: CanvasRenderingContext2D,
  roof: ModularRoofId,
  px: number,
  py: number,
  alpha: number,
  season: SeasonId,
): void {
  if (alpha <= 0.04) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle =
    season === 'winter'
      ? '#bfc9d1'
      : roof === 'tile'
        ? '#8f4634'
        : roof === 'shingle'
          ? '#5e4a35'
          : '#8d794b';
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
  ctx.strokeStyle = 'rgba(20, 14, 9, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px, py + 10);
  ctx.lineTo(px + TILE_SIZE, py + 10);
  ctx.moveTo(px, py + 22);
  ctx.lineTo(px + TILE_SIZE, py + 22);
  ctx.stroke();
  ctx.restore();
}

export function drawModularLayer(
  ctx: CanvasRenderingContext2D,
  modularTiles: Readonly<Record<string, ModularTile>> | undefined,
  modularRooms: readonly ModularRoom[] | undefined,
  selectedRoomId: string | null,
  season: SeasonId,
  zoom: number,
  elapsedSec: number,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
  seatRoomId?: string | null,
): void {
  if (!modularTiles) return;

  const selectedRoomTiles = new Set<string>();
  if (selectedRoomId && modularRooms) {
    const r = modularRooms.find((rm) => rm.id === selectedRoomId);
    if (r) for (const k of r.tileKeys) selectedRoomTiles.add(k);
  }
  const seatRoomTiles = new Set<string>();
  if (seatRoomId && modularRooms) {
    const sr = modularRooms.find((rm) => rm.id === seatRoomId);
    if (sr) for (const k of sr.tileKeys) seatRoomTiles.add(k);
  }

  const revealInterior = zoom >= 1.25;

  for (const t of Object.values(modularTiles)) {
    if (t.x < minTx - 1 || t.x > maxTx + 1 || t.y < minTy - 1 || t.y > maxTy + 1) continue;
    const px = t.x * TILE_SIZE;
    const py = t.y * TILE_SIZE;

    drawModularFloor(ctx, t, px, py);
    if (t.furniture && t.buildProgress >= 1) {
      if (t.furniture === 'throne_hochsitz' && seatRoomTiles.has(tileKey(t.x, t.y))) {
        const pulse = 0.35 + 0.15 * Math.sin(elapsedSec * 2.5);
        ctx.fillStyle = `rgba(242, 197, 104, ${pulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px + TILE_SIZE / 2, py + TILE_SIZE / 2, TILE_SIZE * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      drawModularFurniture(ctx, t.furniture, px, py, elapsedSec);
      if (t.furniture === 'throne_hochsitz' && seatRoomTiles.has(tileKey(t.x, t.y))) {
        ctx.fillStyle = '#a82b24';
        ctx.fillRect(px + TILE_SIZE - 8, py + 2, 6, 11);
        ctx.strokeStyle = '#f2c568';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + TILE_SIZE - 8, py + 2, 6, 11);
      }
    }
    drawModularWall(ctx, t, modularTiles, px, py);

    if (t.roof && t.buildProgress >= 1) {
      const isSelected = selectedRoomTiles.has(tileKey(t.x, t.y));
      const roofAlpha = isSelected || revealInterior ? 0.14 : 0.92;
      drawModularRoof(ctx, t.roof, px, py, roofAlpha, season);
    }

    if (hasPendingModularWork(t)) {
      ctx.fillStyle = 'rgba(218, 168, 72, 0.26)';
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.strokeStyle = t.upgradeWallTo || t.upgradeFloorTo || t.upgradeRoofTo ? '#7dc6f0' : '#f2c568';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.fillStyle = '#1b140d';
      ctx.fillRect(px + 5, py + TILE_SIZE - 7, TILE_SIZE - 10, 4);
      ctx.fillStyle = '#e5b856';
      ctx.fillRect(px + 5, py + TILE_SIZE - 7, Math.round((TILE_SIZE - 10) * Math.max(0.1, t.buildProgress)), 4);
    }
  }
}

export function drawModularPreview(
  ctx: CanvasRenderingContext2D,
  tool: ModularToolMode | null,
  previewTiles: ReadonlyArray<{ readonly x: number; readonly y: number }>,
): void {
  if (!tool || previewTiles.length === 0) return;
  const isDemolish = tool.kind === 'demolish';
  ctx.save();
  ctx.fillStyle = isDemolish ? 'rgba(214, 74, 64, 0.36)' : 'rgba(116, 196, 92, 0.36)';
  ctx.strokeStyle = isDemolish ? '#ff8e84' : '#b7f29e';
  ctx.lineWidth = 1.8;
  for (const pt of previewTiles) {
    const px = pt.x * TILE_SIZE;
    const py = pt.y * TILE_SIZE;
    ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
  }
  ctx.restore();
}
