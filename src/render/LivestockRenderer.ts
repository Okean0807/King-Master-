import { LIVESTOCK_ORDER, type LivestockSpeciesId } from '../data/livestockConfig';
import { TILE_SIZE } from '../data/worldConfig';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import {
  LIVESTOCK_INK,
  drawCowSprite,
  drawFourLegs,
  drawHorseSprite,
  drawLivestockShadow,
  drawOxSprite,
} from './livestockLargeSprites';
import { drawSpriteOrFallback } from './spriteLoader';

function drawSheepSprite(ctx: CanvasRenderingContext2D, phase: number): void {
  const stride = Math.sin(phase * 3.8) * 1.1;
  const bob = Math.abs(Math.sin(phase * 3.8)) * 0.45;
  drawLivestockShadow(ctx, 7.6, 3.1, 4.9);
  drawFourLegs(ctx, [-4.2, -2.0, 2.0, 4.0], 0.8, 4.2, 1.35, '#2a241f', '#3a332c', '#181410', stride);

  ctx.save();
  ctx.translate(0, -bob);

  const puffs: ReadonlyArray<readonly [number, number, number]> = [
    [-4.8, -1.0, 3.3],
    [-2.4, -3.2, 3.4],
    [0.8, -3.4, 3.5],
    [3.7, -1.5, 3.1],
    [2.5, 1.2, 3.0],
    [-1.2, 1.5, 3.1],
    [-4.2, 0.9, 2.7],
  ];
  ctx.fillStyle = LIVESTOCK_INK;
  for (const [px, py, r] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, r + 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#cfc6b1';
  for (const [px, py, r] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py + 0.5, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ebe4d4';
  for (const [px, py, r] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py - 0.3, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(92, 82, 66, 0.45)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(-2.0, -1.4, 1.6, 0.2, Math.PI * 1.3);
  ctx.moveTo(2.4, -0.6);
  ctx.arc(1.2, -0.6, 1.4, 0, Math.PI * 1.2);
  ctx.stroke();

  ctx.fillStyle = '#332d27';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.ellipse(6.2, -0.6, 2.8, 2.3, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(4.8, -2.5, 1.8, 1.0, -0.6, 0, Math.PI * 2);
  ctx.ellipse(4.9, 1.4, 1.8, 1.0, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ebe4d4';
  ctx.beginPath();
  ctx.arc(4.9, -1.9, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#efe7d6';
  ctx.fillRect(6.5, -1.5, 1.0, 1.0);
  ctx.restore();
}

function drawPigSprite(ctx: CanvasRenderingContext2D, phase: number): void {
  const stride = Math.sin(phase * 4.0) * 1.0;
  drawLivestockShadow(ctx, 7.6, 3.0, 4.6);
  drawFourLegs(ctx, [-4.4, -2.1, 2.1, 4.3], 0.8, 3.6, 1.5, '#996254', '#ba7e6e', '#32201a', stride);

  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(-7.6, -1.4, 1.6, 0.4, Math.PI * 2.1);
  ctx.stroke();

  ctx.fillStyle = '#c88b7b';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(-0.2, -0.9, 7.2, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(248, 212, 198, 0.25)';
  ctx.beginPath();
  ctx.ellipse(-0.4, -2.8, 4.6, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ce9282';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(6.1, -0.7, 3.0, 2.6, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#b47464';
  ctx.beginPath();
  ctx.moveTo(4.0, -2.5);
  ctx.lineTo(5.6, -5.0);
  ctx.lineTo(6.6, -2.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e0ab9c';
  ctx.beginPath();
  ctx.ellipse(8.8, -0.2, 1.5, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2d1a14';
  ctx.fillRect(6.2, -1.7, 1.1, 1.1);
  ctx.fillRect(8.5, -0.8, 0.7, 0.8);
  ctx.fillRect(8.5, 0.3, 0.7, 0.8);
}

function drawChickenFlockSprite(ctx: CanvasRenderingContext2D, phase: number): void {
  const birds: ReadonlyArray<readonly [number, number, string, number, number]> = [
    [-5.5, -2.0, '#f0e8d6', 1, 0],
    [4.4, 2.2, '#bd7640', -1, 1.7],
    [0.8, -4.6, '#dcc8a0', 1, 3.1],
  ];
  for (const [bx, by, col, dir, offset] of birds) {
    const peck = Math.max(0, Math.sin(phase * 5.0 + offset) - 0.55) * 3.4;
    ctx.save();
    ctx.translate(bx, by);
    if (dir < 0) ctx.scale(-1, 1);

    ctx.fillStyle = 'rgba(18, 13, 8, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 2.8, 3.2, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c47b2b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-0.7, 1.2);
    ctx.lineTo(-1.0, 3.0);
    ctx.moveTo(0.8, 1.2);
    ctx.lineTo(1.0, 3.0);
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.strokeStyle = LIVESTOCK_INK;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-4.2, -1.8);
    ctx.lineTo(-2.4, -0.6);
    ctx.quadraticCurveTo(0.5, -2.4, 2.8, -0.6);
    ctx.quadraticCurveTo(2.6, 2.1, -0.4, 1.9);
    ctx.quadraticCurveTo(-3.4, 1.6, -4.2, -1.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const hx = 3.0 + peck * 0.35;
    const hy = -1.6 + peck * 0.9;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(hx, hy, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c83c2e';
    ctx.beginPath();
    ctx.arc(hx - 0.2, hy - 1.8, 1.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e0922e';
    ctx.beginPath();
    ctx.moveTo(hx + 1.4, hy - 0.5);
    ctx.lineTo(hx + 3.4, hy + 0.1);
    ctx.lineTo(hx + 1.4, hy + 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawLivestockSprite(
  ctx: CanvasRenderingContext2D,
  species: LivestockSpeciesId,
  x: number,
  y: number,
  facing: number,
  phase: number,
  variant: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (facing < 0) ctx.scale(-1, 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawSpriteOrFallback(ctx, `animal:${species}`, -13, -13, 26, 26, () => {
    switch (species) {
      case 'cow': drawCowSprite(ctx, phase, variant); break;
      case 'ox': drawOxSprite(ctx, phase); break;
      case 'sheep': drawSheepSprite(ctx, phase); break;
      case 'pig': drawPigSprite(ctx, phase); break;
      case 'chickens': drawChickenFlockSprite(ctx, phase); break;
      case 'horse': drawHorseSprite(ctx, phase); break;
    }
  });
  ctx.restore();
}

export function drawPaddockLivestock(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  settlement: SettlementState,
  elapsedSec: number,
): void {
  const x = b.x * TILE_SIZE + 4;
  const y = b.y * TILE_SIZE + 4;
  const w = b.width * TILE_SIZE - 8;
  const h = b.height * TILE_SIZE - 8;
  const shedW = Math.round(w * 0.48);
  const padX = x + shedW + 4;
  const padW = w - shedW - 4;

  const completedBarns = settlement.buildings.filter(
    (item) => item.typeId === 'barn' && item.status === 'completed',
  );
  const barnIdx = Math.max(0, completedBarns.findIndex((item) => item.id === b.id));
  const barnCount = Math.max(1, completedBarns.length);

  const innerMinX = padX + 14;
  const innerMaxX = padX + padW - 16;
  const innerMinY = y + 22;
  const innerMaxY = y + h - 26;
  const innerW = Math.max(14, innerMaxX - innerMinX);
  const innerH = Math.max(14, innerMaxY - innerMinY);

  interface PlacedAnimal {
    readonly species: LivestockSpeciesId;
    readonly ax: number;
    readonly ay: number;
    readonly facing: number;
    readonly phase: number;
    readonly variant: number;
  }
  const list: PlacedAnimal[] = [];
  const zones: ReadonlyArray<readonly [number, number]> = [
    [0.24, 0.24],
    [0.72, 0.36],
    [0.26, 0.64],
    [0.72, 0.78],
    [0.48, 0.48],
    [0.46, 0.18],
    [0.22, 0.44],
    [0.76, 0.58],
  ];
  let animalSlot = 0;
  let placedIdx = 0;

  for (const sp of LIVESTOCK_ORDER) {
    const total = settlement.livestock[sp] ?? 0;
    const drawCount = Math.min(4, Math.ceil(total / barnCount));
    for (let i = 0; i < drawCount; i += 1) {
      if ((animalSlot + i) % barnCount !== barnIdx && barnCount > 1) continue;
      const seed = animalSlot * 1.73 + i * 2.41 + barnIdx * 0.9;
      const speed = sp === 'chickens' ? 0.48 : sp === 'horse' ? 0.36 : 0.22;
      const t = elapsedSec * speed + seed;
      const [zx, zy] = zones[placedIdx % zones.length];
      const nx = Math.max(0.08, Math.min(0.92, zx + 0.11 * Math.sin(t * 0.78 + seed)));
      const ny = Math.max(0.08, Math.min(0.92, zy + 0.09 * Math.cos(t * 0.61 + seed * 1.3)));
      const vx = Math.cos(t * 0.78 + seed);
      list.push({
        species: sp,
        ax: innerMinX + nx * innerW,
        ay: innerMinY + ny * innerH,
        facing: vx >= 0 ? 1 : -1,
        phase: t,
        variant: i + barnIdx,
      });
      placedIdx += 1;
    }
    animalSlot += 1;
  }

  list.sort((a, c) => a.ay - c.ay);
  for (const item of list) {
    drawLivestockSprite(ctx, item.species, item.ax, item.ay, item.facing, item.phase, item.variant);
  }
}
