import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { BuildingInstance } from '../sim/settlement';
import { drawTimberWalls } from './buildingPainters';
import { fillFloorPattern, fillRoofPattern } from './worldArtBuildingHelper';
import { drawPropBed, drawPropForge, drawPropHearth, drawPropTable, drawPropThrone } from './worldArtInteriorHelper';

const INK = '#241910';

function drawStoneWallBase(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(13, 10, 6, 0.45)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 6, w, h, 4);
  ctx.fill();

  fillFloorPattern(ctx, x, y, w, h, 'timber', '#5c4733');

  // Subtle plank grid
  ctx.strokeStyle = 'rgba(30, 20, 11, 0.34)';
  ctx.lineWidth = 1;
  for (let py = y + 10; py < y + h - 4; py += 10) {
    ctx.beginPath();
    ctx.moveTo(x + 4, py);
    ctx.lineTo(x + w - 4, py);
    ctx.stroke();
  }
}

export function drawArmory(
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

  drawStoneWallBase(ctx, x, y, w, h);
  fillFloorPattern(ctx, x + 4, y + 4, w - 8, h - 8, 'stone_slab', '#47433f');

  const fx = x + 28;
  const fy = y + 28;
  if (!drawPropForge(ctx, x + w * 0.36, y + h * 0.5, Math.min(w * 0.6, h * 0.84), elapsedSec, b.x)) {
    const pulse = 0.88 + Math.sin(elapsedSec * 9.5 + b.x) * 0.12;
    const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, 28 * pulse);
    glow.addColorStop(0, 'rgba(255, 146, 52, 0.6)'); glow.addColorStop(1, 'rgba(255, 146, 52, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(fx, fy, 28 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b6862'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(fx, fy, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e75e24'; ctx.beginPath(); ctx.arc(fx, fy, 7 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd466'; ctx.beginPath(); ctx.arc(fx, fy, 3.4 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6c492b'; ctx.beginPath(); ctx.arc(x + 64, y + 48, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f474f'; ctx.fillRect(x + 56, y + 44, 16, 7);
    ctx.fillStyle = '#2d576d'; ctx.beginPath(); ctx.arc(x + 64, y + 74, 7, 0, Math.PI * 2); ctx.fill();
  }

  // Weapon & shield racks (east bay)
  ctx.fillStyle = '#734f2e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(x + w - 34, y + 12, 22, 10);
  ctx.strokeRect(x + w - 34, y + 12, 22, 10);
  ctx.fillStyle = '#9aa3ac';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(x + w - 30 + i * 5, y + 14, 2, 14);
  }
  for (const sy of [y + 42, y + 60]) {
    ctx.fillStyle = '#8b3728';
    ctx.beginPath();
    ctx.arc(x + w - 18, sy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Stone corner quoins & timber frame
  drawTimberWalls(ctx, x, y, w, h, 24);
  ctx.fillStyle = '#7a7d78';
  for (const [cx, cy] of [[x - 1, y - 1], [x + w - 7, y - 1], [x - 1, y + h - 7], [x + w - 7, y + h - 7]]) {
    ctx.fillRect(cx, cy, 8, 8);
  }

  // Shingled pitched roof with forge chimney
  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    const rx = x - 4;
    const ry = y - 4;
    const rw = w + 8;
    const rh = h + 8;
    fillRoofPattern(ctx, rx, ry, rw, rh, 'tile', isWinter, '#58493c', '#45382e', true);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#6f5136';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(rx - 1, ry + rh * 0.5);
    ctx.lineTo(rx + rw + 1, ry + rh * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#383431';
    ctx.fillRect(fx - 7, fy - 7, 14, 14);
    ctx.strokeRect(fx - 7, fy - 7, 14, 14);
    ctx.restore();
  }
}

export function drawGarrisonHouse(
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
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;

  drawStoneWallBase(ctx, x, y, w, h);

  // 8 warrior bunks (4 left, 4 right)
  for (let row = 0; row < 4; row += 1) {
    const by = y + 11 + row * 25;
    for (const bx of [x + 9, x + w - 35]) {
      const headRight = bx !== x + 9;
      if (!drawPropBed(ctx, bx, by, 26, 15, headRight)) {
        ctx.fillStyle = '#47301d'; ctx.fillRect(bx, by, 24, 14);
        ctx.fillStyle = row % 2 === 0 ? '#7d392b' : '#46586e'; ctx.fillRect(bx + 2, by + 2, 18, 10);
        ctx.fillStyle = '#d6cbb3'; ctx.fillRect(headRight ? bx + 18 : bx + 2, by + 3, 4, 8);
      }
    }
  }

  // Central weapon rack + glowing hearth
  if (!drawPropHearth(ctx, cx, cy, 28, elapsedSec, b.y)) {
    const pulse = 0.88 + Math.sin(elapsedSec * 9.0 + b.y) * 0.12;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 28 * pulse);
    glow.addColorStop(0, 'rgba(255, 174, 72, 0.5)'); glow.addColorStop(1, 'rgba(232, 114, 34, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, 28 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#332418'; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e56125'; ctx.beginPath(); ctx.arc(cx, cy, 5.2 * pulse, 0, Math.PI * 2); ctx.fill();
  }

  drawTimberWalls(ctx, x, y, w, h, 26);

  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    const rx = x - 5;
    const ry = y - 5;
    const rw = w + 10;
    const rh = h + 10;
    fillRoofPattern(ctx, rx, ry, rw, rh, 'tile', isWinter, '#6c5137', '#523c28', true);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.strokeRect(rx, ry, rw, rh);

    // Shield medallions along the roof gable ridge
    ctx.strokeStyle = '#7e5c3a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rx - 2, ry + rh * 0.5);
    ctx.lineTo(rx + rw + 2, ry + rh * 0.5);
    ctx.stroke();
    for (const sx of [cx - 34, cx, cx + 34]) {
      ctx.fillStyle = '#8b3728';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx, ry + rh * 0.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a6aeb6';
      ctx.beginPath();
      ctx.arc(sx, ry + rh * 0.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawMeadHall(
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
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;

  drawStoneWallBase(ctx, x, y, w, h);

  // Two grand oak feast tables & benches
  for (const ty of [y + 22, y + h - 24]) {
    if (!drawPropTable(ctx, cx + 10, ty, Math.min(82, w - 58), 24, true, elapsedSec)) {
      ctx.fillStyle = '#7a5230'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      ctx.fillRect(x + 18, ty - 6, w - 36, 12); ctx.strokeRect(x + 18, ty - 6, w - 36, 12);
      ctx.fillStyle = '#d3a854';
      for (let tx = x + 28; tx < x + w - 30; tx += 18) ctx.fillRect(tx, ty - 3, 5, 5);
    }
  }

  // Grand central firepit
  if (!drawPropHearth(ctx, cx + 10, cy, 32, elapsedSec, b.x)) {
    const pulse = 0.88 + Math.sin(elapsedSec * 8.5 + b.x) * 0.12;
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 40 * pulse);
    glow.addColorStop(0, 'rgba(255, 182, 72, 0.58)'); glow.addColorStop(1, 'rgba(232, 112, 34, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, 40 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6f716b'; ctx.beginPath(); ctx.ellipse(cx, cy, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d1e15'; ctx.beginPath(); ctx.ellipse(cx, cy, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e86024'; ctx.beginPath(); ctx.ellipse(cx, cy, 9 * pulse, 5 * pulse, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd569'; ctx.beginPath(); ctx.arc(cx, cy, 4 * pulse, 0, Math.PI * 2); ctx.fill();
  }

  // High-seat Hochsitz throne at west end
  if (!drawPropThrone(ctx, x + 24, cy, 32, true)) {
    ctx.fillStyle = '#8b2e24';
    ctx.fillRect(x + 7, cy - 16, 6, 32);
  }

  drawTimberWalls(ctx, x, y, w, h, 28);

  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    const rx = x - 6;
    const ry = y - 6;
    const rw = w + 12;
    const rh = h + 12;
    fillRoofPattern(ctx, rx, ry, rw, rh, 'tile', isWinter, '#8e6a3e', '#6e502d', true);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.strokeRect(rx, ry, rw, rh);

    // Carved ridge beam & dragon-head finials
    ctx.strokeStyle = '#4e351e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(rx - 5, ry + rh * 0.5);
    ctx.lineTo(rx + rw + 5, ry + rh * 0.5);
    ctx.stroke();

    ctx.fillStyle = '#cfa048';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    for (const fx of [rx - 5, rx + rw + 5]) {
      ctx.beginPath();
      ctx.arc(fx, ry + rh * 0.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#251a12';
    ctx.fillRect(cx - 8, ry + rh * 0.5 - 5, 16, 10);
    ctx.restore();
  }
}
