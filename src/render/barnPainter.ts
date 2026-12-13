import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import { drawTimberWalls } from './buildingPainters';

const INK = '#21170f';

function drawHayBale(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, isWinter: boolean): void {
  ctx.fillStyle = 'rgba(18, 13, 8, 0.28)';
  ctx.fillRect(x + 1.5, y + 2, w, h);

  ctx.fillStyle = isWinter ? '#c8d2da' : '#c6a24b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 2);
  ctx.fill();
  ctx.stroke();

  if (!isWinter) {
    ctx.strokeStyle = '#dfbe6b';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 2.5);
    ctx.lineTo(x + w - 2, y + 2.5);
    ctx.stroke();
  }
  // Twine bindings
  ctx.strokeStyle = '#624822';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.3, y);
  ctx.lineTo(x + w * 0.3, y + h);
  ctx.moveTo(x + w * 0.7, y);
  ctx.lineTo(x + w * 0.7, y + h);
  ctx.stroke();
}

function drawWaterTrough(ctx: CanvasRenderingContext2D, x: number, y: number, isWinter: boolean, elapsedSec: number): void {
  const tw = 30;
  const th = 10;
  ctx.fillStyle = 'rgba(15, 11, 7, 0.32)';
  ctx.fillRect(x + 1.5, y + 2, tw, th);

  // Outer timber box
  ctx.fillStyle = '#5c3c22';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(x, y, tw, th, 1.5);
  ctx.fill();
  ctx.stroke();

  // Corner iron bands
  ctx.fillStyle = '#322e2b';
  ctx.fillRect(x + 1, y, 2, th);
  ctx.fillRect(x + tw - 3, y, 2, th);

  // Water or ice inside trough
  ctx.fillStyle = isWinter ? '#b6cddb' : '#3a6880';
  ctx.fillRect(x + 3.5, y + 2, tw - 7, th - 4);

  if (!isWinter) {
    const shimmer = Math.sin(elapsedSec * 2.8) * 1.8;
    ctx.strokeStyle = 'rgba(202, 232, 245, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 7 + shimmer, y + 4.3);
    ctx.lineTo(x + 16 + shimmer, y + 4.3);
    ctx.moveTo(x + 13 - shimmer * 0.6, y + 6.4);
    ctx.lineTo(x + 21 - shimmer * 0.6, y + 6.4);
    ctx.stroke();
  }
}

function drawPaddockFence(ctx: CanvasRenderingContext2D, padX: number, y: number, padW: number, h: number): void {
  const topY = y + 3;
  const botY = y + h - 3;
  const rightX = padX + padW - 2;

  // Rail shadow
  ctx.strokeStyle = 'rgba(18, 13, 8, 0.28)';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(padX + 2, topY + 2, padW - 4, h - 6);

  // Hand-drawn rough wooden rails (dark outline + warm timber fill)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.strokeRect(padX + 1, topY, padW - 3, h - 6);
  ctx.strokeStyle = '#7b5835';
  ctx.lineWidth = 2.1;
  ctx.strokeRect(padX + 1, topY, padW - 3, h - 6);

  // Vertical fence posts with round dark-outlined tops
  const drawPost = (px: number, py: number) => {
    ctx.fillStyle = 'rgba(16, 11, 7, 0.34)';
    ctx.beginPath();
    ctx.ellipse(px + 1.5, py + 2.5, 3.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5a3d23';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px, py, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#997248';
    ctx.beginPath();
    ctx.arc(px - 0.6, py - 0.7, 1.3, 0, Math.PI * 2);
    ctx.fill();
  };

  for (let fx = padX + 1; fx <= rightX; fx += 16) {
    drawPost(fx, topY);
    drawPost(fx, botY);
  }
  drawPost(rightX, topY);
  drawPost(rightX, botY);
  for (let fy = topY + 18; fy < botY - 8; fy += 18) {
    drawPost(rightX, fy);
  }
}

export function drawBarnBaseAndPaddock(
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

  const shedW = Math.round(w * 0.48);
  const padX = x + shedW + 4;
  const padW = w - shedW - 4;

  // Soft trampled earth apron around the entire barn
  ctx.fillStyle = isWinter ? 'rgba(130, 142, 150, 0.22)' : 'rgba(84, 65, 42, 0.28)';
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 3, w + 8, h + 8, 8);
  ctx.fill();

  // Paddock earth floor (east half)
  ctx.fillStyle = isWinter ? '#bac5cc' : '#735e42';
  ctx.beginPath();
  ctx.roundRect(padX, y + 2, padW, h - 4, 4);
  ctx.fill();

  // Trampled mud patches & scattered straw wisps in paddock
  ctx.fillStyle = isWinter ? 'rgba(142, 154, 162, 0.42)' : 'rgba(86, 66, 42, 0.45)';
  ctx.beginPath();
  ctx.ellipse(padX + padW * 0.48, y + h * 0.54, padW * 0.34, h * 0.28, 0.2, 0, Math.PI * 2);
  ctx.fill();

  if (!isWinter) {
    ctx.strokeStyle = 'rgba(208, 174, 88, 0.65)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 14; i += 1) {
      const sx = padX + 8 + ((i * 19) % Math.max(12, padW - 16));
      const sy = y + 12 + ((i * 23) % Math.max(12, h - 28));
      const ang = (i % 5) * 0.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * 4.5, sy + Math.sin(ang) * 4.5);
      ctx.stroke();
    }
  }

  // Haystack + tied hay bales in NE corner of paddock
  ctx.fillStyle = 'rgba(16, 11, 7, 0.3)';
  ctx.beginPath();
  ctx.ellipse(padX + padW - 14, y + 20, 12.5, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isWinter ? '#cfd9e0' : '#c6a047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(padX + padW - 16, y + 17, 11.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!isWinter) {
    ctx.fillStyle = '#dec069';
    ctx.beginPath();
    ctx.arc(padX + padW - 18, y + 14.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7d5f24';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(padX + padW - 16, y + 17, 8.2, 0.2, 2.2);
    ctx.stroke();
  }
  drawHayBale(ctx, padX + padW - 32, y + 8, 11, 7, isWinter);
  drawHayBale(ctx, padX + padW - 29, y + 17, 10, 6.5, isWinter);

  // Wooden water trough near south fence
  drawWaterTrough(ctx, padX + 8, y + h - 18, isWinter, elapsedSec);

  // Hand-drawn wooden post-and-rail paddock fence
  drawPaddockFence(ctx, padX, y, padW, h);
}

export function drawBarnShedAndRoof(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  _settlement: SettlementState,
  roofAlpha: number,
  season: SeasonId,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE + 4;
  const y = b.y * TILE_SIZE + 4;
  const w = b.width * TILE_SIZE - 8;
  const h = b.height * TILE_SIZE - 8;
  const shedW = Math.round(w * 0.48);

  // Ground shadow under shed
  ctx.fillStyle = 'rgba(15, 11, 7, 0.42)';
  ctx.fillRect(x + 4, y + 6, shedW, h);

  // Barn interior floor & log planks
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(x, y, shedW, h);
  ctx.strokeStyle = 'rgba(30, 20, 12, 0.35)';
  ctx.lineWidth = 1;
  for (let py = y + 8; py < y + h - 4; py += 8) {
    ctx.beginPath();
    ctx.moveTo(x + 4, py);
    ctx.lineTo(x + shedW - 4, py);
    ctx.stroke();
  }

  // 4 log stalls with scattered golden straw bedding (visible on zoom >= 2.0x or selection)
  const stallH = h / 4;
  for (let row = 0; row < 4; row += 1) {
    const sy = y + row * stallH;
    // Golden straw bedding patch
    ctx.fillStyle = '#c5a54f';
    ctx.beginPath();
    ctx.roundRect(x + 7, sy + 5, shedW - 26, stallH - 10, 3);
    ctx.fill();
    ctx.strokeStyle = '#92732d';
    ctx.lineWidth = 0.9;
    for (let s = 0; s < 5; s += 1) {
      const sx = x + 10 + s * 7.5;
      const sty = sy + 9 + (s % 2) * 5;
      ctx.beginPath();
      ctx.moveTo(sx, sty);
      ctx.lineTo(sx + 5, sty + (s % 2 === 0 ? 2 : -2));
      ctx.stroke();
    }
    if (row > 0) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(x + 4, sy);
      ctx.lineTo(x + shedW - 14, sy);
      ctx.stroke();
      ctx.strokeStyle = '#755333';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  drawTimberWalls(ctx, x, y, shedW, h, 24);

  // Textured thatch/plank barn roof with dark eaves shadow & ridge battens
  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    const rx = x - 4;
    const ry = y - 4;
    const rw = shedW + 8;
    const rh = h + 8;
    const midX = rx + rw * 0.5;

    // Eaves cast shadow
    ctx.fillStyle = 'rgba(14, 10, 6, 0.36)';
    ctx.fillRect(rx + 4, ry + 5, rw, rh);

    ctx.fillStyle = isWinter ? '#d5e0e8' : '#967844';
    ctx.fillRect(rx, ry, rw * 0.5, rh);
    ctx.fillStyle = isWinter ? '#bac9d6' : '#795f34';
    ctx.fillRect(midX, ry, rw * 0.5, rh);

    // Layered thatch sheaf grooves running from ridge to eaves
    ctx.strokeStyle = isWinter ? 'rgba(128, 148, 166, 0.38)' : 'rgba(54, 38, 18, 0.36)';
    ctx.lineWidth = 1.1;
    for (let ty = ry + 6; ty < ry + rh - 4; ty += 7) {
      ctx.beginPath();
      ctx.moveTo(rx + 2, ty);
      ctx.lineTo(rx + rw - 2, ty);
      ctx.stroke();
    }

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);

    // Ridge pole + wooden saddle cross-battens
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(midX, ry - 1);
    ctx.lineTo(midX, ry + rh + 1);
    ctx.stroke();
    ctx.strokeStyle = '#6b4d2e';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    for (let cy = ry + 14; cy < ry + rh - 10; cy += 22) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(midX - 6, cy);
      ctx.lineTo(midX + 6, cy);
      ctx.stroke();
      ctx.strokeStyle = '#7e5c39';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }
}
