import { SAXONY_NODE_BY_ID, SAXONY_SEA_ROUTES } from '../data/saxonyMapConfig';
import { TILE_SIZE } from '../data/worldConfig';
import type { WorldMap } from '../sim/mapGen';
import type { SettlementState } from '../sim/settlement';
import { getWorldSprite } from './WorldArtAtlas';

function drawFitCentered(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
  rotationRad = 0,
  flipX = false,
): { readonly dw: number; readonly dh: number } {
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  let dw = maxW;
  let dh = dw / aspect;
  if (dh > maxH) {
    dh = maxH;
    dw = dh * aspect;
  }
  ctx.save();
  ctx.translate(cx, cy);
  if (rotationRad !== 0) ctx.rotate(rotationRad);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
  ctx.restore();
  return { dw, dh };
}

function drawTorchGlow(ctx: CanvasRenderingContext2D, tx: number, ty: number, elapsedSec: number, salt: number): void {
  const pulse = 0.85 + Math.sin(elapsedSec * 11 + salt) * 0.15;
  const grad = ctx.createRadialGradient(tx, ty, 1, tx, ty, 11 * pulse);
  grad.addColorStop(0, 'rgba(255, 206, 98, 0.72)');
  grad.addColorStop(0.5, 'rgba(232, 114, 34, 0.26)');
  grad.addColorStop(1, 'rgba(232, 114, 34, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(tx, ty, 11 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffdf78';
  ctx.beginPath();
  ctx.arc(tx, ty, 2.2 * pulse, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPropHearth(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  elapsedSec: number,
  phaseOffset = 0,
): boolean {
  const img = getWorldSprite('prop-hearth');
  if (!img) return false;

  const flicker = 0.88 + Math.sin(elapsedSec * 9.2 + phaseOffset) * 0.12;
  const glowR = size * 1.15 * flicker;
  const glow = ctx.createRadialGradient(cx, cy, size * 0.1, cx, cy, glowR);
  glow.addColorStop(0, 'rgba(255, 174, 66, 0.52)');
  glow.addColorStop(0.55, 'rgba(232, 112, 34, 0.20)');
  glow.addColorStop(1, 'rgba(232, 112, 34, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  drawFitCentered(ctx, img, cx, cy, size, size);

  ctx.fillStyle = `rgba(255, 214, 102, ${(0.24 * flicker).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(cx + Math.sin(elapsedSec * 12 + phaseOffset) * 0.8, cy, size * 0.18 * flicker, 0, Math.PI * 2);
  ctx.fill();
  return true;
}

export function drawPropBed(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  headRight = false,
): boolean {
  const img = getWorldSprite('prop-bed');
  if (!img) return false;

  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const isHorizontal = w > h;
  ctx.fillStyle = 'rgba(14, 9, 5, 0.28)';
  ctx.fillRect(x + 1, y + 1.5, w, h);

  if (isHorizontal) {
    // Source sprite is portrait (headboard at top); rotate +/-90deg to fit horizontal berth
    const rot = headRight ? Math.PI * 0.5 : -Math.PI * 0.5;
    drawFitCentered(ctx, img, cx, cy, h * 1.08, w * 1.04, rot);
  } else {
    drawFitCentered(ctx, img, cx, cy, w * 1.06, h * 1.04, headRight ? Math.PI : 0);
  }
  return true;
}

export function drawPropTable(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
  withTorches = false,
  elapsedSec = 0,
): boolean {
  const img = getWorldSprite('prop-table');
  if (!img) return false;

  ctx.fillStyle = 'rgba(14, 9, 5, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + 1.5, cy + 2.5, maxW * 0.46, maxH * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  const { dw } = drawFitCentered(ctx, img, cx, cy, maxW, maxH);
  if (withTorches) {
    drawTorchGlow(ctx, cx - dw * 0.52, cy, elapsedSec, cx * 0.1);
    drawTorchGlow(ctx, cx + dw * 0.52, cy, elapsedSec, cy * 0.1 + 1.7);
  }
  return true;
}

export function drawPropForge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  elapsedSec: number,
  phaseOffset = 0,
): boolean {
  const img = getWorldSprite('prop-forge');
  if (!img) return false;

  const pulse = 0.88 + Math.sin(elapsedSec * 10.2 + phaseOffset) * 0.12;
  const glow = ctx.createRadialGradient(cx - size * 0.14, cy - size * 0.05, 2, cx - size * 0.14, cy - size * 0.05, size * 0.62 * pulse);
  glow.addColorStop(0, 'rgba(255, 142, 46, 0.55)');
  glow.addColorStop(1, 'rgba(255, 112, 32, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx - size * 0.14, cy - size * 0.05, size * 0.62 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(12, 8, 5, 0.30)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + size * 0.34, size * 0.44, size * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  drawFitCentered(ctx, img, cx, cy, size, size);
  return true;
}

export function drawPropThrone(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  withHeraldicHalo = true,
): boolean {
  const img = getWorldSprite('prop-throne');
  if (!img) return false;

  if (withHeraldicHalo) {
    const halo = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, size * 0.68);
    halo.addColorStop(0, 'rgba(232, 186, 82, 0.38)');
    halo.addColorStop(0.6, 'rgba(154, 42, 34, 0.16)');
    halo.addColorStop(1, 'rgba(154, 42, 34, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.68, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(14, 9, 5, 0.32)';
  ctx.beginPath();
  ctx.ellipse(cx + 1.5, cy + size * 0.32, size * 0.36, size * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  drawFitCentered(ctx, img, cx, cy, size, size);
  return true;
}

export function drawPropBarrels(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
): boolean {
  const img = getWorldSprite('prop-barrels');
  if (!img) return false;

  ctx.fillStyle = 'rgba(14, 10, 6, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + 1.5, cy + maxH * 0.28, maxW * 0.42, maxH * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  drawFitCentered(ctx, img, cx, cy, maxW, maxH);
  return true;
}

export function drawPropTent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): boolean {
  const img = getWorldSprite('prop-tent');
  if (!img) return false;

  ctx.fillStyle = 'rgba(14, 10, 6, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx + 3, cy + size * 0.26, size * 0.44, size * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  drawFitCentered(ctx, img, cx, cy, size, size);
  return true;
}

export function drawPropLongboat(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  length: number,
  angleRad: number,
  elapsedSec: number,
  phaseOffset = 0,
  withWaterRipples = true,
): boolean {
  const img = getWorldSprite('prop-longboat');
  if (!img) return false;

  const bobY = Math.sin(elapsedSec * 2.4 + phaseOffset) * 1.5;
  const rock = Math.sin(elapsedSec * 1.9 + phaseOffset) * 0.04;
  const maxH = length * 0.56;

  ctx.save();
  ctx.translate(cx, cy + bobY);
  ctx.rotate(angleRad + rock);
  if (withWaterRipples) {
    ctx.strokeStyle = 'rgba(218, 236, 246, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, length * 0.54, maxH * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(10, 20, 28, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2, 5, length * 0.46, maxH * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  drawFitCentered(ctx, img, 0, 0, length, maxH);
  ctx.restore();
  return true;
}

export function drawSettlementEventProps(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  settlement: SettlementState,
  currentDay: number,
  elapsedSec: number,
): void {
  if (settlement.merchants.overland) {
    const rx = (map.landmarks.roadCenter.x + 2.4) * TILE_SIZE;
    const ry = (map.landmarks.roadCenter.y - 1.2) * TILE_SIZE;
    drawPropTent(ctx, rx, ry, 54);
  }
  if (settlement.activeRaid && settlement.activeRaid.enemies.length > 0) {
    const lead = settlement.activeRaid.enemies[0];
    const tx = Math.max(TILE_SIZE * 2, Math.min((map.width - 2) * TILE_SIZE, lead.x * TILE_SIZE - 42));
    const ty = Math.max(TILE_SIZE * 2, Math.min((map.height - 2) * TILE_SIZE, lead.y * TILE_SIZE - 26));
    drawPropTent(ctx, tx, ty, 50);
  }
  const recentFeast =
    (settlement.lastFeastDay !== null && settlement.lastFeastDay >= 0 && currentDay - settlement.lastFeastDay <= 2) ||
    settlement.activeEvent?.id === 'feast_thing';
  if (recentFeast) {
    const fx = (map.landmarks.clearingCenter.x + 2.2) * TILE_SIZE;
    const fy = (map.landmarks.clearingCenter.y + 1.8) * TILE_SIZE;
    drawPropTable(ctx, fx, fy, 46, 30, true, elapsedSec);
  }
}

export function drawWaterRouteLongboats(
  ctx: CanvasRenderingContext2D,
  isWinter: boolean,
  simTimeSec: number,
  scaleFactor: number,
  capitalCoords?: { readonly x: number; readonly y: number },
): void {
  if (isWinter) return;
  const img = getWorldSprite('prop-longboat');
  if (!img) return;
  const posOf = (id: string) => (id === 'player_capital' && capitalCoords ? capitalCoords : SAXONY_NODE_BY_ID[id]);
  for (let i = 0; i < SAXONY_SEA_ROUTES.length; i += 2) {
    const [aId, bId] = SAXONY_SEA_ROUTES[i];
    const a = posOf(aId);
    const b = posOf(bId);
    if (!a || !b) continue;
    const t = 0.25 + ((simTimeSec * 0.015 + i * 0.37) % 0.5);
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    drawPropLongboat(ctx, x, y, 26 * scaleFactor, angle, simTimeSec, i * 1.9, false);
  }
}
