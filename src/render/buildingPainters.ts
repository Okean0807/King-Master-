import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { BuildingInstance, SettlementState } from '../sim/settlement';

const BLANKET_COLORS = [
  '#8f4a39',
  '#4c6078',
  '#a68344',
  '#5d7152',
  '#7e5662',
  '#8b6a46',
] as const;

export function drawTimberWalls(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  doorWidth: number,
): void {
  const doorLeft = x + (w - doorWidth) * 0.5;
  const doorRight = doorLeft + doorWidth;

  ctx.strokeStyle = '#3a2719';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(doorLeft, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(doorRight, y + h);
  ctx.stroke();

  ctx.strokeStyle = '#75563b';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.fillStyle = '#8b6844';
  ctx.fillRect(doorLeft, y + h - 3, doorWidth, 6);
}

function drawBerth(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  blanketColor: string,
  pillowRight: boolean,
): void {
  ctx.fillStyle = '#4a3320';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#bca169';
  ctx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.fillStyle = blanketColor;
  if (pillowRight) {
    ctx.fillRect(x + 2, y + 2, w - 9, h - 4);
    ctx.fillStyle = '#d9cfb8';
    ctx.fillRect(x + w - 6, y + 3, 4, h - 6);
  } else {
    ctx.fillRect(x + 7, y + 2, w - 9, h - 4);
    ctx.fillStyle = '#d9cfb8';
    ctx.fillRect(x + 2, y + 3, 4, h - 6);
  }
}

function drawGrainSack(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tieColor: string,
  isSeedReserve: boolean,
): void {
  ctx.fillStyle = isSeedReserve ? '#cbb079' : '#b79c6b';
  ctx.strokeStyle = '#4e3c24';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 6.2, 7.8, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = tieColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 1);
  ctx.lineTo(cx + 4, cy - 1);
  ctx.stroke();
}

export function drawLanghaus(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
  elapsedSec: number,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;
  const pad = 4;
  const ix = x + pad;
  const iy = y + pad;
  const iw = w - pad * 2;
  const ih = h - pad * 2;

  ctx.fillStyle = isWinter ? 'rgba(92, 100, 108, 0.25)' : 'rgba(66, 51, 34, 0.26)';
  ctx.beginPath();
  ctx.roundRect(x - 3, y - 2, w + 6, h + 7, 8);
  ctx.fill();

  ctx.fillStyle = 'rgba(16, 11, 7, 0.38)';
  ctx.beginPath();
  ctx.roundRect(ix + 5, iy + 6, iw, ih, 4);
  ctx.fill();

  ctx.fillStyle = '#5c4734';
  ctx.fillRect(ix, iy, iw, ih);

  ctx.strokeStyle = 'rgba(34, 23, 14, 0.35)';
  ctx.lineWidth = 1;
  for (let py = iy + 10; py < iy + ih - 4; py += 10) {
    ctx.beginPath();
    ctx.moveTo(ix + 4, py);
    ctx.lineTo(ix + iw - 4, py);
    ctx.stroke();
  }

  // 6 sleeping berths (3 west, 3 east)
  const berthW = 24;
  const berthH = 14;
  const leftX = ix + 10;
  const rightX = ix + iw - 10 - berthW;
  for (let row = 0; row < 3; row += 1) {
    const by = iy + 10 + row * 24;
    drawBerth(ctx, leftX, by, berthW, berthH, BLANKET_COLORS[row], false);
    drawBerth(ctx, rightX, by, berthW, berthH, BLANKET_COLORS[row + 3], true);
  }

  // Wooden benches flanking the stone hearth
  const cx = ix + iw * 0.5;
  const cy = iy + ih * 0.5;
  ctx.fillStyle = '#7b5535';
  ctx.strokeStyle = '#382516';
  ctx.lineWidth = 1;
  ctx.fillRect(cx - 20, cy - 23, 40, 7);
  ctx.strokeRect(cx - 20, cy - 23, 40, 7);
  ctx.fillRect(cx - 20, cy + 16, 40, 7);
  ctx.strokeRect(cx - 20, cy + 16, 40, 7);

  // Central stone hearth + animated fire
  const flicker = 0.88 + Math.sin(elapsedSec * 9.5 + b.x) * 0.12;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 32 * flicker);
  glow.addColorStop(0, 'rgba(255, 174, 66, 0.45)');
  glow.addColorStop(0.5, 'rgba(230, 112, 34, 0.18)');
  glow.addColorStop(1, 'rgba(230, 112, 34, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 32 * flicker, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? '#787772' : '#63625d';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(angle) * 9.5, cy + Math.sin(angle) * 8.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2d1e15';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 7.2, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e05b24';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.6 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcb57';
  ctx.beginPath();
  ctx.arc(cx + Math.sin(elapsedSec * 13) * 0.8, cy - 0.5, 2.6 * flicker, 0, Math.PI * 2);
  ctx.fill();

  drawTimberWalls(ctx, ix, iy, iw, ih, 22);

  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    const rx = ix - 4;
    const ry = iy - 4;
    const rw = iw + 8;
    const rh = ih + 8;
    const midY = ry + rh * 0.5;

    ctx.fillStyle = isWinter ? '#d7e2ea' : '#a18652';
    ctx.fillRect(rx, ry, rw, rh * 0.5);
    ctx.fillStyle = isWinter ? '#bdccd8' : '#7f673e';
    ctx.fillRect(rx, midY, rw, rh * 0.5);

    ctx.strokeStyle = isWinter ? 'rgba(130, 152, 168, 0.35)' : 'rgba(66, 49, 25, 0.32)';
    ctx.lineWidth = 1;
    for (let tx = rx + 8; tx < rx + rw - 4; tx += 8) {
      ctx.beginPath();
      ctx.moveTo(tx, ry + 2);
      ctx.lineTo(tx, ry + rh - 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#3c2a1b';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);

    ctx.strokeStyle = '#4f3824';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rx - 2, midY);
    ctx.lineTo(rx + rw + 2, midY);
    ctx.stroke();

    ctx.fillStyle = '#2c2017';
    ctx.fillRect(cx - 5, midY - 4, 10, 8);
    if (isWinter) {
      ctx.strokeStyle = '#8b734b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 6, midY - 5, 12, 10);
    }
    ctx.restore();
  }
}

export function drawSpeicher(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  settlement: SettlementState,
  roofAlpha: number,
  season: SeasonId,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;
  const pad = 5;
  const ix = x + pad;
  const iy = y + pad;
  const iw = w - pad * 2;
  const ih = h - pad * 2;

  ctx.fillStyle = 'rgba(14, 10, 6, 0.42)';
  ctx.beginPath();
  ctx.roundRect(ix + 5, iy + 7, iw, ih, 4);
  ctx.fill();

  ctx.fillStyle = '#7c7e79';
  const corners: ReadonlyArray<readonly [number, number]> = [
    [ix + 2, iy + 2],
    [ix + iw - 2, iy + 2],
    [ix + 2, iy + ih - 2],
    [ix + iw - 2, iy + ih - 2],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#73583c';
  ctx.fillRect(ix, iy, iw, ih);
  ctx.strokeStyle = 'rgba(38, 25, 14, 0.35)';
  ctx.lineWidth = 1;
  for (let py = iy + 8; py < iy + ih - 4; py += 8) {
    ctx.beginPath();
    ctx.moveTo(ix + 4, py);
    ctx.lineTo(ix + iw - 4, py);
    ctx.stroke();
  }

  // Protected seed reserve alcove (west bay)
  const dividerX = ix + 44;
  ctx.strokeStyle = '#47301c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dividerX, iy + 6);
  ctx.lineTo(dividerX, iy + ih - 14);
  ctx.stroke();

  if (settlement.resources.grain > 0) {
    const tieColor = settlement.seedReserveLocked ? '#e4b756' : '#7b7365';
    drawGrainSack(ctx, ix + 18, iy + 22, tieColor, true);
    drawGrainSack(ctx, ix + 31, iy + 32, tieColor, true);
    drawGrainSack(ctx, ix + 19, iy + 48, tieColor, true);
  }

  const extraGrain = Math.max(
    0,
    settlement.resources.grain - (settlement.seedReserveLocked ? settlement.seedReserveKg : 0),
  );
  const extraSacks = Math.min(8, Math.ceil(extraGrain / 80));
  const displaySacks = settlement.resources.grain >= 60 ? Math.max(2, extraSacks) : extraSacks;
  for (let i = 0; i < displaySacks; i += 1) {
    const sx = dividerX + 12 + (i % 4) * 15;
    const sy = iy + 20 + Math.floor(i / 4) * 22;
    drawGrainSack(ctx, sx, sy, '#8f7248', false);
  }

  drawTimberWalls(ctx, ix, iy, iw, ih, 20);

  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    const rx = ix - 4;
    const ry = iy - 4;
    const rw = iw + 8;
    const rh = ih + 8;
    const midY = ry + rh * 0.5;

    ctx.fillStyle = isWinter ? '#d5e0e8' : '#745a43';
    ctx.fillRect(rx, ry, rw, rh * 0.5);
    ctx.fillStyle = isWinter ? '#bac9d5' : '#594432';
    ctx.fillRect(rx, midY, rw, rh * 0.5);

    ctx.strokeStyle = isWinter ? 'rgba(128, 148, 164, 0.35)' : 'rgba(34, 24, 15, 0.36)';
    ctx.lineWidth = 1;
    for (let sy = ry + 9; sy < ry + rh - 4; sy += 9) {
      ctx.beginPath();
      ctx.moveTo(rx + 2, sy);
      ctx.lineTo(rx + rw - 2, sy);
      ctx.stroke();
    }

    ctx.strokeStyle = '#332316';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);

    ctx.strokeStyle = '#3f2d1e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rx - 1, midY);
    ctx.lineTo(rx + rw + 1, midY);
    ctx.stroke();
    ctx.restore();
  }
}
