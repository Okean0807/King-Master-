import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { BuildingInstance } from '../sim/settlement';
import { drawTimberWalls } from './buildingPainters';
import { fillFloorPattern, fillRoofPattern } from './worldArtBuildingHelper';

export function drawMill(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
  elapsedSec: number,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE + 5;
  const y = b.y * TILE_SIZE + 5;
  const w = b.width * TILE_SIZE - 10;
  const h = b.height * TILE_SIZE - 10;
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 11, 7, 0.42)';
  ctx.beginPath();
  ctx.arc(cx + 5, cy + 6, w * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Stone plinth foundation
  ctx.fillStyle = '#6c6860';
  ctx.strokeStyle = '#33302b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 10);
  ctx.fill();
  ctx.stroke();

  // Interior timber floor, millstone & flour sacks (revealed when zoomed >= 1.25x or selected)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.38, 0, Math.PI * 2);
  ctx.clip();
  fillFloorPattern(ctx, cx - w * 0.38, cy - w * 0.38, w * 0.76, w * 0.76, 'timber', '#755b3e');
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.38, 0, Math.PI * 2);
  ctx.strokeStyle = '#3d2a18';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Rotating grinding millstone inside
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(elapsedSec * 0.8);
  ctx.fillStyle = '#9c968b';
  ctx.strokeStyle = '#4a463f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4e3520';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Flour sacks tucked inside mill corners
  for (const [sx, sy] of [
    [x + 17, y + 18],
    [x + w - 18, y + 19],
    [x + 19, y + h - 18],
    [x + w - 19, y + h - 18],
  ]) {
    ctx.fillStyle = '#e5dac1';
    ctx.strokeStyle = '#7d6c52';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 6, 4.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Conical wooden tower roof + rotating windmill sails
  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;

    // Octagonal timber tower cap
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.42, 0, Math.PI * 2);
    ctx.clip();
    fillRoofPattern(ctx, cx - w * 0.42, cy - w * 0.42, w * 0.84, w * 0.84, 'shingle', isWinter, '#735739', '#5a422b', true);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.42, 0, Math.PI * 2);
    ctx.strokeStyle = '#2f2114';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Shingled ridge cone highlight
    ctx.fillStyle = isWinter ? '#dde7ee' : '#8a6945';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 4, w * 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Slowly rotating 4 windmill sails
    const sailAngle = elapsedSec * 0.62;
    const sailLen = w * 0.56;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(sailAngle);
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI * 0.5);
      // Main wooden spar
      ctx.strokeStyle = '#3b2615';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(sailLen, 0);
      ctx.stroke();
      // Linen sailcloth blade
      ctx.fillStyle = isWinter ? '#ebe6d9' : '#e6d9bc';
      ctx.strokeStyle = '#7d694b';
      ctx.lineWidth = 1;
      ctx.fillRect(10, 2, sailLen - 12, 10);
      ctx.strokeRect(10, 2, sailLen - 12, 10);
      // Lattice ribs
      ctx.strokeStyle = 'rgba(72, 50, 30, 0.55)';
      ctx.beginPath();
      for (let rx = 18; rx < sailLen - 4; rx += 9) {
        ctx.moveTo(rx, 2);
        ctx.lineTo(rx, 12);
      }
      ctx.stroke();
    }
    // Iron central hub
    ctx.fillStyle = '#322f2c';
    ctx.strokeStyle = '#8b8275';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
}

export function drawCharcoalPit(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  season: SeasonId,
  elapsedSec: number,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE + 4;
  const y = b.y * TILE_SIZE + 4;
  const w = b.width * TILE_SIZE - 8;
  const h = b.height * TILE_SIZE - 8;
  const cx = x + w * 0.48;
  const cy = y + h * 0.44;

  // Sooty cleared earth yard
  ctx.fillStyle = isWinter ? 'rgba(92, 96, 100, 0.55)' : 'rgba(42, 36, 30, 0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();

  // Stacked firewood pile (bottom-left)
  for (let row = 0; row < 3; row += 1) {
    ctx.fillStyle = row % 2 === 0 ? '#8c5d33' : '#734a27';
    ctx.strokeStyle = '#2d1c0f';
    ctx.lineWidth = 1;
    ctx.fillRect(x + 5, y + h - 22 + row * 6, 30, 5);
    ctx.strokeRect(x + 5, y + h - 22 + row * 6, 30, 5);
  }

  // Dark charcoal sacks (bottom-right)
  for (const [sx, sy] of [
    [x + w - 22, y + h - 14],
    [x + w - 11, y + h - 10],
  ]) {
    ctx.fillStyle = '#272421';
    ctx.strokeStyle = '#5c5348';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 6, 4.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Conical turf & clay earthen Meiler dome
  ctx.fillStyle = 'rgba(12, 9, 6, 0.42)';
  ctx.beginPath();
  ctx.arc(cx + 3, cy + 4, 27, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isWinter ? '#9ca6ad' : '#534535';
  ctx.strokeStyle = '#292118';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Layered turf/earth rings
  ctx.fillStyle = isWinter ? '#b9c4cc' : '#655740';
  ctx.beginPath();
  ctx.arc(cx - 2, cy - 2, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#332b24';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  // Faint ember glow at vent holes
  const emberAlpha = (0.55 + Math.sin(elapsedSec * 4.2) * 0.25).toFixed(2);
  ctx.fillStyle = `rgba(222, 102, 42, ${emberAlpha})`;
  for (const [vx, vy] of [
    [cx, cy],
    [cx - 12, cy + 8],
    [cx + 11, cy + 7],
  ]) {
    ctx.beginPath();
    ctx.arc(vx, vy, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle animated warm smoke wisps rising from dome vent
  for (let i = 0; i < 2; i += 1) {
    const phase = (elapsedSec * 0.45 + i * 0.5) % 1;
    const smokeY = cy - 4 - phase * 26;
    const smokeX = cx + Math.sin(elapsedSec * 1.8 + i * 2.4) * 5;
    const radius = 4 + phase * 6;
    const alpha = (0.32 * (1 - phase)).toFixed(2);
    ctx.fillStyle = `rgba(205, 198, 188, ${alpha})`;
    ctx.beginPath();
    ctx.arc(smokeX, smokeY, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawTanneryWeaver(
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

  // Courtyard earth pad
  ctx.fillStyle = 'rgba(66, 52, 36, 0.34)';
  ctx.beginPath();
  ctx.roundRect(x - 1, y - 1, w + 2, h + 2, 6);
  ctx.fill();

  // West open tanning yard: 2 oak tanning vats + hide stretching rack
  const yardW = 46;
  for (const [vx, vy] of [
    [x + 17, y + 20],
    [x + 17, y + 48],
  ]) {
    ctx.fillStyle = '#6c492b';
    ctx.strokeStyle = '#2d1c10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(vx, vy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#472a16';
    ctx.beginPath();
    ctx.arc(vx, vy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stretched hide rack at bottom-left
  ctx.strokeStyle = '#4f351e';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 6, y + h - 22, 34, 18);
  ctx.fillStyle = '#a77444';
  ctx.beginPath();
  ctx.roundRect(x + 10, y + h - 19, 26, 12, 3);
  ctx.fill();

  // East workshop interior (weaving loom + leather bench)
  const wx = x + yardW;
  const wy = y + 2;
  const ww = w - yardW;
  const wh = h - 4;

  ctx.fillStyle = 'rgba(15, 11, 7, 0.36)';
  ctx.fillRect(wx + 4, wy + 5, ww, wh);
  fillFloorPattern(ctx, wx, wy, ww, wh, 'packed_earth', '#685038');
  drawTimberWalls(ctx, wx, wy, ww, wh, 18);

  // Upright wooden weaving loom inside
  ctx.fillStyle = '#4c321c';
  ctx.fillRect(wx + 12, wy + 12, ww - 24, 18);
  ctx.fillStyle = '#dfd2b5';
  ctx.fillRect(wx + 16, wy + 15, ww - 32, 12);
  ctx.strokeStyle = '#99896b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let lx = wx + 20; lx < wx + ww - 18; lx += 5) {
    ctx.moveTo(lx, wy + 15);
    ctx.lineTo(lx, wy + 27);
  }
  ctx.stroke();

  // Rolled cloth & tanned leather bundles on workbench
  ctx.fillStyle = '#c8b895';
  ctx.fillRect(wx + 14, wy + wh - 26, 22, 10);
  ctx.fillStyle = '#8b5630';
  ctx.fillRect(wx + 42, wy + wh - 26, 20, 10);

  // Shingled workshop roof
  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    const rx = wx - 3;
    const ry = wy - 3;
    const rw = ww + 6;
    const rh = wh + 6;
    fillRoofPattern(ctx, rx, ry, rw, rh, 'shingle', isWinter, '#7a5c3d', '#62482f', true);
    ctx.strokeStyle = '#332315';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#4a321e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx, ry + rh * 0.5);
    ctx.lineTo(rx + rw, ry + rh * 0.5);
    ctx.stroke();
    ctx.restore();
  }
}
