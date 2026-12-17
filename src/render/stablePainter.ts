import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import { drawTimberWalls } from './buildingPainters';
import { drawHorseSprite } from './livestockLargeSprites';
import { drawSpriteOrFallback } from './spriteLoader';
import { fillFloorPattern, fillRoofPattern } from './worldArtBuildingHelper';

const INK = '#21170f';

export function drawWarhorseSprite(ctx: CanvasRenderingContext2D, phase: number): void {
  drawHorseSprite(ctx, phase);
  // Armored Panzerreiter caparison & steel chamfron
  ctx.fillStyle = '#3a4b63';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(-0.4, -0.5, 8.2, 4.2, 0, -0.2, Math.PI + 0.2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#c89b4b';
  ctx.fillRect(-5.5, -1.6, 10.5, 1.5);

  ctx.fillStyle = '#9aa4b2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(9.2, -8.3);
  ctx.lineTo(13.8, -5.8);
  ctx.lineTo(12.2, -4.3);
  ctx.lineTo(8.8, -5.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawStable(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  settlement: SettlementState,
  roofAlpha: number,
  season: SeasonId,
  simTimeSec: number,
): void {
  const px = b.x * TILE_SIZE;
  const py = b.y * TILE_SIZE;
  const pw = b.width * TILE_SIZE;
  const ph = b.height * TILE_SIZE;
  const isWinter = season === 'winter';
  const shedH = Math.round(ph * 0.56);
  const padY = py + shedH;
  const padH = ph - shedH;

  // Paddock earth / snow yard
  ctx.fillStyle = isWinter ? '#b6c4ce' : '#7b6343';
  ctx.fillRect(px + 2, padY, pw - 4, padH - 2);
  ctx.strokeStyle = '#4e351e';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(px + 3, padY, pw - 6, padH - 3);

  // Hitching rail & trough
  ctx.fillStyle = '#422c19';
  ctx.fillRect(px + 10, padY + 6, pw - 20, 3);
  ctx.fillStyle = isWinter ? '#c0d4e2' : '#416c80';
  ctx.fillRect(px + 14, padY + padH - 13, 24, 6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 14, padY + padH - 13, 24, 6);

  // Shed interior stalls
  fillFloorPattern(ctx, px + 4, py + 4, pw - 8, shedH - 6, 'timber', '#5b422a');
  ctx.strokeStyle = '#3e2916';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i += 1) {
    const sx = px + Math.round((pw / 4) * i);
    ctx.beginPath();
    ctx.moveTo(sx, py + 5);
    ctx.lineTo(sx, py + shedH - 4);
    ctx.stroke();
  }
  // Hay stacks in stalls
  ctx.fillStyle = isWinter ? '#cad5dc' : '#cca84f';
  ctx.fillRect(px + 8, py + 8, 16, 10);
  ctx.fillRect(px + pw - 26, py + 8, 16, 10);

  drawTimberWalls(ctx, px + 3, py + 3, pw - 6, shedH - 4, 22);

  // Horses in paddock (work horses & warhorses)
  const horses = (settlement.animals ?? []).filter((a) => a.species === 'work_horse' || a.species === 'warhorse');
  const legacyHorses = horses.length === 0 ? settlement.livestock.horse : 0;
  const totalDraw = Math.min(6, horses.length + legacyHorses);
  for (let i = 0; i < totalDraw; i += 1) {
    const rec = horses[i];
    const isWar = rec?.species === 'warhorse';
    const hx = px + 24 + (i % 3) * ((pw - 48) / 2.2) + Math.sin(simTimeSec * 0.7 + i * 2.1) * 6;
    const hy = padY + 18 + Math.floor(i / 3) * 16 + Math.cos(simTimeSec * 0.5 + i) * 3;
    const facing = Math.cos(simTimeSec * 0.7 + i * 2.1) >= 0 ? 1 : -1;
    const scale = rec?.stage === 'young' ? 0.72 : 1;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(facing * scale, scale);
    drawSpriteOrFallback(
      ctx,
      isWar ? 'animal:warhorse' : 'animal:horse',
      -13,
      -11,
      26,
      20,
      () => (isWar ? drawWarhorseSprite(ctx, simTimeSec + i) : drawHorseSprite(ctx, simTimeSec + i)),
    );
    ctx.restore();
  }

  // Timber shingle roof over shed
  if (roofAlpha > 0.04) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    fillRoofPattern(ctx, px + 1, py + 1, pw - 2, shedH, 'thatch', isWinter, '#5d4229', '#49311d', true);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 1, py + 1, pw - 2, shedH);

    ctx.strokeStyle = isWinter ? '#b6c8d6' : '#7a5233';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 4, py + shedH * 0.5);
    ctx.lineTo(px + pw - 4, py + shedH * 0.5);
    ctx.stroke();
    ctx.restore();
  }
}
