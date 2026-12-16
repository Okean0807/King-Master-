import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import { drawLanghausRoof, drawSpeicherRoof } from './roofPainters';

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
  pillowTop: boolean,
): void {
  ctx.fillStyle = '#4a3320';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#bca169';
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = blanketColor;
  if (pillowTop) {
    ctx.fillRect(x + 3, y + 12, w - 6, h - 15);
    ctx.fillStyle = '#d9cfb8';
    ctx.fillRect(x + 5, y + 3, w - 10, 7);
  } else {
    ctx.fillRect(x + 3, y + 3, w - 6, h - 15);
    ctx.fillStyle = '#d9cfb8';
    ctx.fillRect(x + 5, y + h - 10, w - 10, 7);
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

function drawStoneHearthAndTable(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  elapsedSec: number,
  seedOffset: number,
): void {
  const flicker = 0.88 + Math.sin(elapsedSec * 9.5 + seedOffset) * 0.12;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 38 * flicker);
  glow.addColorStop(0, 'rgba(255, 174, 66, 0.45)');
  glow.addColorStop(0.5, 'rgba(230, 112, 34, 0.18)');
  glow.addColorStop(1, 'rgba(230, 112, 34, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 38 * flicker, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? '#787772' : '#63625d';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(angle) * 11, cy + Math.sin(angle) * 9.5, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2d1e15';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 8.2, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e05b24';
  ctx.beginPath();
  ctx.arc(cx, cy, 5.2 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcb57';
  ctx.beginPath();
  ctx.arc(cx + Math.sin(elapsedSec * 13) * 0.8, cy - 0.5, 2.8 * flicker, 0, Math.PI * 2);
  ctx.fill();

  // Oak dining table & benches beside hearth
  ctx.fillStyle = '#6e4b2c';
  ctx.strokeStyle = '#362212';
  ctx.lineWidth = 1.2;
  ctx.fillRect(cx + 22, cy - 11, 34, 22);
  ctx.strokeRect(cx + 22, cy - 11, 34, 22);
  ctx.fillStyle = '#855d3a';
  ctx.fillRect(cx + 24, cy - 17, 30, 4);
  ctx.fillRect(cx + 24, cy + 13, 30, 4);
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
  for (let py = iy + 12; py < iy + ih - 4; py += 12) {
    ctx.beginPath();
    ctx.moveTo(ix + 4, py);
    ctx.lineTo(ix + iw - 4, py);
    ctx.stroke();
  }

  // 6 sleeping berths (~1 x 1.6 tiles = 32 x 51 px) in living half with >1 tile central aisle
  const berthW = TILE_SIZE;
  const berthH = Math.round(TILE_SIZE * 1.6);
  for (let col = 0; col < 3; col += 1) {
    const bx = ix + 10 + col * 58;
    drawBerth(ctx, bx, iy + 6, berthW, berthH, BLANKET_COLORS[col], true);
    drawBerth(ctx, bx, iy + ih - 6 - berthH, berthW, berthH, BLANKET_COLORS[col + 3], false);
  }

  // Storage & utility partition on right side
  const divX = ix + Math.round(iw * 0.62);
  ctx.strokeStyle = '#3f2c1c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(divX, iy + 6);
  ctx.lineTo(divX, iy + ih * 0.38);
  ctx.moveTo(divX, iy + ih * 0.65);
  ctx.lineTo(divX, iy + ih - 6);
  ctx.stroke();

  ctx.fillStyle = '#735334';
  ctx.fillRect(divX + 14, iy + 14, 24, 16);
  ctx.fillStyle = '#4e3b25';
  ctx.beginPath();
  ctx.arc(divX + 52, iy + 24, 9, 0, Math.PI * 2);
  ctx.arc(divX + 52, iy + ih - 24, 9, 0, Math.PI * 2);
  ctx.fill();

  const cx = ix + iw * 0.33;
  const cy = iy + ih * 0.5;
  drawStoneHearthAndTable(ctx, cx, cy, elapsedSec, b.x);
  drawTimberWalls(ctx, ix, iy, iw, ih, 36);
  drawLanghausRoof(ctx, ix, iy, iw, ih, ix + iw * 0.5, roofAlpha, isWinter);
}

export function drawCottage(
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

  ctx.fillStyle = 'rgba(16, 11, 7, 0.38)';
  ctx.beginPath();
  ctx.roundRect(ix + 4, iy + 5, iw, ih, 4);
  ctx.fill();
  ctx.fillStyle = '#5c4734';
  ctx.fillRect(ix, iy, iw, ih);

  const berthW = TILE_SIZE;
  const berthH = Math.round(TILE_SIZE * 1.6);
  drawBerth(ctx, ix + 10, iy + 6, berthW, berthH, BLANKET_COLORS[0], true);
  drawBerth(ctx, ix + 68, iy + 6, berthW, berthH, BLANKET_COLORS[1], true);
  drawBerth(ctx, ix + 10, iy + ih - 6 - berthH, berthW, berthH, BLANKET_COLORS[2], false);

  drawStoneHearthAndTable(ctx, ix + iw * 0.62, iy + ih * 0.58, elapsedSec, b.x + 3);
  drawTimberWalls(ctx, ix, iy, iw, ih, 34);
  drawLanghausRoof(ctx, ix, iy, iw, ih, ix + iw * 0.5, roofAlpha, isWinter);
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
  drawSpeicherRoof(ctx, ix, iy, iw, ih, roofAlpha, isWinter);
}
