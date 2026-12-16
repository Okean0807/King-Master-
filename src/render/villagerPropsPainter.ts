import type { ToolVisualId } from '../data/villagersConfig';
import type { Villager } from '../sim/villagers';

export const VILLAGER_INK = '#1b140e';

export function shouldCarryTimberLog(v: Villager, isMoving: boolean, isPortrait: boolean): boolean {
  if (isPortrait || !isMoving || v.isIndoors) return false;
  if (v.workPhase === 'hauling') return true;
  if (v.activity === 'building') return true;
  if (v.role === 'woodcutter' && v.activity === 'working') return true;
  return false;
}

export function drawHunterQuiver(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.rotate(-0.42);
  ctx.fillStyle = '#5a3a21';
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(-9.5, -13.5, 4.6, 13.5, 1.8);
  ctx.fill();
  ctx.stroke();

  for (const ax of [-8.4, -7.2, -6.0]) {
    ctx.strokeStyle = '#7c5934';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(ax, -13.5);
    ctx.lineTo(ax, -17.5);
    ctx.stroke();
    ctx.fillStyle = '#e5dcc7';
    ctx.beginPath();
    ctx.ellipse(ax, -17.3, 1.3, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawShoulderLog(ctx: CanvasRenderingContext2D, bob: number): void {
  ctx.save();
  ctx.translate(6.8, -1.8 + bob * 0.25);
  ctx.rotate(-0.42);
  ctx.fillStyle = '#6f4c2c';
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-9.5, -2.8, 22, 5.4, 2.4);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(34, 21, 12, 0.55)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-7, -0.9);
  ctx.lineTo(8, -0.9);
  ctx.moveTo(-6, 1.1);
  ctx.lineTo(9, 1.1);
  ctx.stroke();

  ctx.fillStyle = '#c8a672';
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.ellipse(11.8, -0.1, 1.9, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawRoleTool(ctx: CanvasRenderingContext2D, tool: ToolVisualId, swing: number): void {
  ctx.save();
  ctx.translate(10.2, 2.0);
  ctx.rotate(swing);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tool === 'axe') {
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 9.5);
    ctx.lineTo(1.2, -11.5);
    ctx.stroke();
    ctx.strokeStyle = '#6d4929';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#aeb6bc';
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(1.2, -11.0);
    ctx.lineTo(7.8, -8.8);
    ctx.quadraticCurveTo(8.8, -4.4, 5.8, -2.2);
    ctx.lineTo(1.0, -5.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tool === 'hammer' || tool === 'tongs') {
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 8.5);
    ctx.lineTo(0.6, -9.5);
    ctx.stroke();
    ctx.strokeStyle = '#6b4728';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.fillStyle = tool === 'tongs' ? '#565c63' : '#949ca3';
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-4.8, -12.0, 10.6, 4.8, 1);
    ctx.fill();
    ctx.stroke();
  } else if (tool === 'sickle') {
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(0, 7.2);
    ctx.lineTo(0, 0.2);
    ctx.stroke();
    ctx.strokeStyle = '#734d2b';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(-1.2, -4.6, 5.8, -Math.PI * 0.68, Math.PI * 0.44);
    ctx.stroke();
    ctx.strokeStyle = '#c8d0d6';
    ctx.lineWidth = 1.9;
    ctx.stroke();
  } else if (tool === 'spear') {
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-1.0, -11.5);
    ctx.quadraticCurveTo(6.5, -5.5, 4.4, 0);
    ctx.quadraticCurveTo(6.5, 5.5, -1.0, 11.5);
    ctx.stroke();
    ctx.strokeStyle = '#8b5e34';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.strokeStyle = '#dfd4be';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1.0, -11.0);
    ctx.lineTo(-1.0, 11.0);
    ctx.stroke();
  } else if (tool === 'rod') {
    ctx.strokeStyle = '#755331';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-1, 9.5);
    ctx.quadraticCurveTo(2.4, -5.2, 7.6, -14.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 224, 206, 0.82)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(7.6, -14.5);
    ctx.lineTo(8.4, 3.2);
    ctx.stroke();
  } else if (tool === 'crook') {
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(1, -9.5);
    ctx.arc(3.8, -9.5, 2.8, Math.PI, 0, false);
    ctx.stroke();
    ctx.strokeStyle = '#7c5531';
    ctx.lineWidth = 1.65;
    ctx.stroke();
  } else {
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 9.5);
    ctx.lineTo(1.5, -10.5);
    ctx.stroke();
    ctx.strokeStyle = '#78522f';
    ctx.lineWidth = 1.7;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHeadgearBack(ctx: CanvasRenderingContext2D, v: Villager): void {
  const { headgear, headgearColor } = v.appearance;
  if (headgear !== 'hood' && headgear !== 'kerchief') return;

  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.35;
  ctx.fillStyle = headgear === 'kerchief' ? '#ddd1b7' : headgearColor;
  ctx.beginPath();
  ctx.arc(0, -11.4, 8.2, Math.PI * 0.95, Math.PI * 0.05);
  ctx.lineTo(8.4, -4.6);
  ctx.quadraticCurveTo(0, -3.2, -8.4, -4.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawHeadgear(ctx: CanvasRenderingContext2D, v: Villager): void {
  const { headgear, headgearColor } = v.appearance;
  const effectiveHeadgear = headgear === 'none' && v.hasWarmClothes ? 'fur_cap' : headgear;
  if (effectiveHeadgear === 'none') return;

  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.35;

  if (effectiveHeadgear === 'fur_cap') {
    ctx.fillStyle = headgearColor;
    ctx.beginPath();
    ctx.arc(0, -13.2, 6.7, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = v.estate === 'edeling' ? '#ddd0b6' : '#baa88a';
    ctx.beginPath();
    ctx.roundRect(-7.5, -15.6, 15.0, 3.8, 2);
    ctx.fill();
    ctx.stroke();
  } else if (effectiveHeadgear === 'cap') {
    ctx.fillStyle = headgearColor;
    ctx.beginPath();
    ctx.arc(0, -13.2, 6.7, Math.PI * 1.04, -Math.PI * 0.04);
    ctx.lineTo(7.3, -12.4);
    ctx.lineTo(-7.3, -12.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (effectiveHeadgear === 'hood' || effectiveHeadgear === 'kerchief') {
    // Top brow hood/kerchief arch framing forehead while keeping face 100% visible
    ctx.fillStyle = effectiveHeadgear === 'kerchief' ? '#e2d7bf' : headgearColor;
    ctx.beginPath();
    ctx.arc(0, -11.6, 7.5, Math.PI * 1.08, -Math.PI * 0.08);
    ctx.quadraticCurveTo(0, -15.0, -7.2, -13.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

export function drawBraids(ctx: CanvasRenderingContext2D, hairColor: string): void {
  ctx.fillStyle = hairColor;
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.05;
  for (const side of [-1, 1] as const) {
    const bx = side * 6.0;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(bx + side * (i * 0.3), -7.6 + i * 2.5, 1.9, 1.5, side * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#b44e3c';
    ctx.fillRect(bx - 1.0 + side * 0.6, -1.6, 2.0, 1.1);
    ctx.fillStyle = hairColor;
  }
}
