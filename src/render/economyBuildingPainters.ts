import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { FieldPlotState } from '../sim/farming';
import type { BuildingInstance } from '../sim/settlement';
import { drawTimberWalls } from './buildingPainters';
import { fillCropFieldPattern, fillFloorPattern, fillRoofPattern } from './worldArtBuildingHelper';
import { drawPropBarrels, drawPropHearth } from './worldArtInteriorHelper';

export function drawCellarSmokehouse(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
  elapsedSec: number,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE + 4;
  const y = b.y * TILE_SIZE + 4;
  const w = b.width * TILE_SIZE - 8;
  const h = b.height * TILE_SIZE - 8;

  ctx.fillStyle = 'rgba(15, 11, 7, 0.38)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 5, w, h, 5);
  ctx.fill();

  // Interior stone cellar floor + barrels + curing racks
  fillFloorPattern(ctx, x, y, w, h, 'stone_slab', '#5e5b54');
  ctx.strokeStyle = '#3c3a35';
  ctx.lineWidth = 5;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);

  // Salting barrels & glowing smokehouse firebox
  if (!drawPropBarrels(ctx, x + 22, y + h * 0.5, 34, 46)) {
    for (const [bx, by] of [[x + 20, y + 22], [x + 20, y + 42], [x + 20, y + 62]]) {
      ctx.fillStyle = '#7c5534';
      ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#332214'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  ctx.fillStyle = '#8b432b';
  ctx.fillRect(x + 44, y + 14, 26, 8);
  ctx.fillRect(x + 44, y + 26, 26, 8);
  if (!drawPropHearth(ctx, x + 58, y + 58, 22, elapsedSec, b.y)) {
    ctx.fillStyle = '#d96a2b';
    ctx.beginPath(); ctx.arc(x + 58, y + 60, 7, 0, Math.PI * 2); ctx.fill();
  }

  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    const rx = x - 3;
    const ry = y - 3;
    const rw = w + 6;
    const rh = h + 6;
    const midY = ry + rh * 0.5;

    fillRoofPattern(ctx, rx, ry, rw, rh, 'thatch', isWinter, '#857d72', '#6c655b', true);

    ctx.strokeStyle = isWinter ? 'rgba(130, 148, 164, 0.35)' : 'rgba(42, 36, 28, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let sy = ry + 10; sy < ry + rh - 4; sy += 10) {
      ctx.moveTo(rx + 2, sy);
      ctx.lineTo(rx + rw - 2, sy);
    }
    for (let sx = rx + 14; sx < rx + rw - 4; sx += 14) {
      ctx.moveTo(sx, ry + 2);
      ctx.lineTo(sx, ry + rh - 2);
    }
    ctx.stroke();

    ctx.strokeStyle = '#38322b';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);

    ctx.strokeStyle = '#4f3a26';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(rx - 1, midY);
    ctx.lineTo(rx + rw + 1, midY);
    ctx.stroke();

    ctx.fillStyle = '#5c554c';
    ctx.fillRect(x + w - 24, y + 10, 15, 15);
    ctx.strokeStyle = '#2d2822';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + w - 24, y + 10, 15, 15);
    ctx.fillStyle = '#231e1a';
    ctx.fillRect(x + w - 20, y + 14, 7, 7);
    ctx.restore();
  }

  // Gentle drifting smokehouse wisp
  const drift = (elapsedSec * 10) % 20;
  ctx.fillStyle = `rgba(218, 214, 206, ${(0.34 * (1 - drift / 20)).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(x + w - 16 + Math.sin(elapsedSec * 2) * 3, y + 14 - drift * 0.6, 4 + drift * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWoodshed(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE + 4;
  const y = b.y * TILE_SIZE + 4;
  const w = b.width * TILE_SIZE - 8;
  const h = b.height * TILE_SIZE - 8;

  ctx.fillStyle = 'rgba(16, 11, 7, 0.34)';
  ctx.fillRect(x + 4, y + 5, w, h);

  // Packed dirt floor with stacked logs & split firewood
  fillFloorPattern(ctx, x, y, w, h, 'packed_earth', '#5a4733');

  // Stacked building logs (left bay)
  for (let row = 0; row < 4; row += 1) {
    ctx.fillStyle = row % 2 === 0 ? '#7c512f' : '#6c4426';
    ctx.fillRect(x + 8, y + 8 + row * 10, 48, 7);
    ctx.strokeStyle = '#311f12';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 8, y + 8 + row * 10, 48, 7);
  }
  // Stacked firewood cords (right bay)
  for (let col = 0; col < 5; col += 1) {
    for (let row = 0; row < 3; row += 1) {
      ctx.fillStyle = (col + row) % 2 === 0 ? '#a87544' : '#8d5d33';
      ctx.fillRect(x + 64 + col * 10, y + 10 + row * 12, 8, 9);
    }
  }

  // Open timber posts
  ctx.fillStyle = '#3c2818';
  for (const [px, py] of [
    [x, y],
    [x + w - 5, y],
    [x, y + h - 5],
    [x + w - 5, y + h - 5],
  ]) {
    ctx.fillRect(px, py, 5, 5);
  }

  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    fillRoofPattern(ctx, x - 3, y - 3, w + 6, h + 6, 'thatch', isWinter, '#7b5e40', '#654b32', true);
    ctx.strokeStyle = '#342416';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
    ctx.restore();
  }
}

export function drawField(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  season: SeasonId,
  plot?: FieldPlotState,
): void {
  const x = b.x * TILE_SIZE + 4;
  const y = b.y * TILE_SIZE + 4;
  const w = b.width * TILE_SIZE - 8;
  const h = b.height * TILE_SIZE - 8;
  const stage = plot?.stage ?? 'fallow';
  const growth = plot?.growthProgress ?? 0;
  const isRestingFallow = Boolean(plot?.isFallow) && stage === 'fallow';

  const isManured = Boolean(plot?.fertilizedByManure) && !isRestingFallow;
  const soilColor =
    season === 'winter'
      ? '#b7c2ca'
      : isRestingFallow
        ? '#6c5a3e'
        : isManured
          ? '#3b2818'
          : stage === 'ready' || stage === 'harvested'
            ? '#785e38'
            : '#5a422b';

  if (!isRestingFallow && season !== 'winter') {
    fillFloorPattern(ctx, x, y, w, h, 'packed_earth', soilColor);
    ctx.fillStyle = isManured ? 'rgba(34, 20, 10, 0.34)' : 'rgba(64, 46, 28, 0.16)';
    ctx.fillRect(x, y, w, h);
  } else {
    ctx.fillStyle = soilColor;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
  }
  if (isManured && season !== 'winter') {
    ctx.fillStyle = 'rgba(26, 17, 9, 0.34)';
    for (let gy = y + 12; gy < y + h - 8; gy += 22) {
      for (let gx = x + 12; gx < x + w - 8; gx += 24) {
        ctx.fillRect(gx + ((gx + gy) % 5), gy, 3.5, 2.5);
      }
    }
  }

  if (isRestingFallow) {
    // Light wild grass & clover tufts across resting three-field plot
    const tuftColor = season === 'winter' ? '#9eb0a5' : '#6c8b48';
    const cloverColor = season === 'winter' ? '#d4dee5' : '#cfd89b';
    for (let gy = y + 14; gy < y + h - 10; gy += 18) {
      for (let gx = x + 14; gx < x + w - 10; gx += 20) {
        const shift = ((gx + gy) % 7) - 3;
        ctx.strokeStyle = tuftColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx + shift, gy + 4);
        ctx.lineTo(gx + shift - 3, gy - 2);
        ctx.moveTo(gx + shift, gy + 4);
        ctx.lineTo(gx + shift + 3, gy - 3);
        ctx.stroke();
        ctx.fillStyle = cloverColor;
        ctx.beginPath();
        ctx.arc(gx + shift + 4, gy + 2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#6c5134';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, w, h);
    return;
  }

  const paintedCropTex = fillCropFieldPattern(ctx, x, y, w, h, season, stage, growth, Boolean(plot?.frostDamaged));
  if (!paintedCropTex) {
    const cropColor = season === 'winter' ? '#d2dde6' : stage === 'fallow' ? '#6b5136'
      : stage === 'sowing' ? '#6f8742' : stage === 'growing' ? (growth > 0.65 ? '#b7a948' : '#6ea246')
        : stage === 'ready' ? (plot?.frostDamaged ? '#c2b285' : '#d8ab44') : '#9b7f48';
    const rowCount = Math.max(1, Math.floor((h - 14) / 10));
    let rowIdx = 0;
    for (let fy = y + 8; fy < y + h - 6; fy += 10) {
      ctx.strokeStyle = 'rgba(34, 24, 14, 0.38)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 6, fy); ctx.lineTo(x + w - 6, fy); ctx.stroke();
      const drawCrop = season === 'winter' || stage === 'growing' || stage === 'ready' || stage === 'harvested' ||
        (stage === 'sowing' && rowIdx / rowCount <= (plot?.sowProgress ?? 0.25));
      if (drawCrop) {
        ctx.strokeStyle = cropColor;
        ctx.lineWidth = stage === 'ready' ? 4.4 : stage === 'growing' ? 2.6 + growth * 1.6 : 2;
        ctx.beginPath(); ctx.moveTo(x + 7, fy - 2); ctx.lineTo(x + w - 7, fy - 2); ctx.stroke();
      }
      rowIdx += 1;
    }
  }

  // Bound golden sheaves on harvested field (scales cleanly to 2x2..6x6)
  if (stage === 'harvested' && season !== 'winter') {
    ctx.fillStyle = '#cfa34a';
    ctx.strokeStyle = '#6c4d21';
    ctx.lineWidth = 1;
    for (const [sx, sy] of [
      [x + w * 0.28, y + h * 0.3],
      [x + w * 0.72, y + h * 0.42],
      [x + w * 0.5, y + h * 0.74],
    ]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 7, 4.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#6c5134';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y, w, h);
}

export function drawHunterCamp(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE + 4;
  const y = b.y * TILE_SIZE + 4;
  const w = b.width * TILE_SIZE - 8;
  const h = b.height * TILE_SIZE - 8;

  ctx.fillStyle = 'rgba(56, 44, 29, 0.28)';
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 8);
  ctx.fill();

  // Hide-drying wooden frames on south half
  for (const rx of [x + 8, x + 46]) {
    ctx.strokeStyle = '#5a3d23';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, y + h - 30, 28, 22);
    ctx.fillStyle = '#a67b50';
    ctx.beginPath();
    ctx.roundRect(rx + 4, y + h - 27, 20, 16, 4);
    ctx.fill();
  }

  // Hunter timber lean-to on north half
  const sx = x + 4;
  const sy = y + 4;
  const sw = w - 8;
  const sh = 42;
  fillFloorPattern(ctx, sx, sy, sw, sh, 'packed_earth', '#5c4632');
  drawTimberWalls(ctx, sx, sy, sw, sh, 16);

  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    fillRoofPattern(ctx, sx - 3, sy - 3, sw + 6, sh + 6, 'thatch', isWinter, '#7d6946', '#675436', true);
    ctx.strokeStyle = '#382a1a';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - 3, sy - 3, sw + 6, sh + 6);
    ctx.restore();
  }
}
