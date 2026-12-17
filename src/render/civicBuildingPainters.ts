import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { BuildingInstance } from '../sim/settlement';
import { drawTimberWalls } from './buildingPainters';
import { fillFloorPattern, fillRoofPattern } from './worldArtBuildingHelper';
import { drawPropForge, drawPropHearth } from './worldArtInteriorHelper';

export function drawWell(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  season: SeasonId,
): void {
  const isWinter = season === 'winter';
  const cx = (b.x + b.width * 0.5) * TILE_SIZE;
  const cy = (b.y + b.height * 0.5) * TILE_SIZE;

  // Cobblestone apron
  ctx.fillStyle = isWinter ? 'rgba(148, 158, 166, 0.4)' : 'rgba(104, 96, 82, 0.42)';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();

  // Stone well ring
  ctx.fillStyle = 'rgba(14, 11, 8, 0.38)';
  ctx.beginPath();
  ctx.arc(cx + 3, cy + 4, 17, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#83857f';
  ctx.strokeStyle = '#3b3c39';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Water center
  ctx.fillStyle = isWinter ? '#89adc2' : '#2a566b';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  // Oak windlass crossbar & posts
  ctx.strokeStyle = '#5a3b22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy);
  ctx.lineTo(cx + 17, cy);
  ctx.stroke();

  ctx.fillStyle = '#3b2615';
  ctx.fillRect(cx - 19, cy - 3, 5, 6);
  ctx.fillRect(cx + 14, cy - 3, 5, 6);
}

export function drawSmithy(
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

  ctx.fillStyle = 'rgba(14, 10, 7, 0.4)';
  ctx.fillRect(x + 4, y + 5, w, h);

  // Dark soot-stained smithy floor
  fillFloorPattern(ctx, x, y, w, h, 'stone_slab', '#47423e');

  const fx = x + 26;
  const fy = y + 26;
  if (!drawPropForge(ctx, x + w * 0.5, y + h * 0.5, Math.min(w, h) * 0.84, elapsedSec, b.x)) {
    const pulse = 0.88 + Math.sin(elapsedSec * 10 + b.x) * 0.12;
    const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, 26 * pulse);
    glow.addColorStop(0, 'rgba(255, 136, 48, 0.55)');
    glow.addColorStop(1, 'rgba(255, 136, 48, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(fx, fy, 26 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#75685f'; ctx.beginPath(); ctx.arc(fx, fy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e85a20'; ctx.beginPath(); ctx.arc(fx, fy, 6.5 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(fx, fy, 3.2 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6c492b'; ctx.beginPath(); ctx.arc(x + 62, y + 44, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3c434a'; ctx.fillRect(x + 54, y + 40, 16, 7);
    ctx.fillStyle = '#75808a'; ctx.fillRect(x + 56, y + 41, 10, 3);
    ctx.fillStyle = '#335d73'; ctx.beginPath(); ctx.arc(x + 64, y + 68, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5e3d23'; ctx.lineWidth = 2; ctx.stroke();
  }

  drawTimberWalls(ctx, x, y, w, h, 22);

  if (roofAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = roofAlpha;
    fillRoofPattern(ctx, x - 4, y - 4, w + 8, h + 8, 'shingle', isWinter, '#5c4e43', '#4a3e35', true);
    ctx.strokeStyle = '#261e19';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
    // Forge smoke flue
    ctx.fillStyle = '#35312e';
    ctx.fillRect(fx - 7, fy - 7, 14, 14);
    ctx.restore();
  }
}

export function drawPalisade(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  fortTileKeys: ReadonlySet<string>,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const cx = x + TILE_SIZE * 0.5;
  const cy = y + TILE_SIZE * 0.5;

  const hasN = fortTileKeys.has(`${b.x},${b.y - 1}`);
  const hasS = fortTileKeys.has(`${b.x},${b.y + 1}`);
  const hasW = fortTileKeys.has(`${b.x - 1},${b.y}`);
  const hasE = fortTileKeys.has(`${b.x + 1},${b.y}`);

  // Connecting timber beams toward adjacent palisade/gate tiles
  ctx.strokeStyle = '#4e331e';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (hasN) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, y);
  }
  if (hasS) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, y + TILE_SIZE);
  }
  if (hasW) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(x, cy);
  }
  if (hasE) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(x + TILE_SIZE, cy);
  }
  ctx.stroke();

  // Vertical sharpened log stakes
  const stakes: Array<readonly [number, number]> = [[cx, cy]];
  if (hasN) stakes.push([cx, y + 6]);
  if (hasS) stakes.push([cx, y + TILE_SIZE - 6]);
  if (hasW) stakes.push([x + 6, cy]);
  if (hasE) stakes.push([x + TILE_SIZE - 6, cy]);
  if (!hasN && !hasS && !hasW && !hasE) {
    stakes.push([cx - 8, cy], [cx + 8, cy]);
  }

  for (const [sx, sy] of stakes) {
    ctx.fillStyle = 'rgba(14, 10, 6, 0.35)';
    ctx.beginPath();
    ctx.arc(sx + 2, sy + 3, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7c5330';
    ctx.strokeStyle = '#332011';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c2996a';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGate(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;

  // Trodden pass-through road patch
  ctx.fillStyle = 'rgba(104, 84, 58, 0.5)';
  ctx.fillRect(x + 12, y - 2, w - 24, h + 4);

  // Twin heavy oak double doors
  ctx.fillStyle = '#6c4728';
  ctx.fillRect(x + 14, y + 9, w - 28, 14);
  ctx.strokeStyle = '#2d1c0f';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 14, y + 9, w - 28, 14);

  // Center split & iron straps
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + 9);
  ctx.lineTo(x + w * 0.5, y + 23);
  ctx.stroke();

  ctx.strokeStyle = '#3d454d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 13);
  ctx.lineTo(x + 32, y + 13);
  ctx.moveTo(x + w - 32, y + 19);
  ctx.lineTo(x + w - 16, y + 19);
  ctx.stroke();

  // Flanking stone-and-oak bastion posts
  for (const px of [x + 2, x + w - 18]) {
    ctx.fillStyle = '#757772';
    ctx.strokeStyle = '#333431';
    ctx.lineWidth = 1.6;
    ctx.fillRect(px, y + 4, 16, 24);
    ctx.strokeRect(px, y + 4, 16, 24);
  }
}

export function drawHearthShrine(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  season: SeasonId,
  elapsedSec: number,
): void {
  const isWinter = season === 'winter';
  const cx = (b.x + b.width * 0.5) * TILE_SIZE;
  const cy = (b.y + b.height * 0.5) * TILE_SIZE;

  // Sacred compacted earth circle
  ctx.fillStyle = isWinter ? 'rgba(136, 144, 150, 0.36)' : 'rgba(92, 74, 50, 0.42)';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  // Ring of standing stones + 4 carved Saxon oak pillars
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const sx = cx + Math.cos(a) * 34;
    const sy = cy + Math.sin(a) * 34;
    ctx.fillStyle = i % 2 === 0 ? '#8a8c86' : '#737671';
    ctx.strokeStyle = '#383a36';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(sx, sy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const px = cx + Math.cos(a) * 24;
    const py = cy + Math.sin(a) * 24;
    ctx.fillStyle = '#6f4a29';
    ctx.strokeStyle = '#2d1c0f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Animated communal bonfire
  if (!drawPropHearth(ctx, cx, cy, 34, elapsedSec, b.x)) {
    const flicker = 0.88 + Math.sin(elapsedSec * 8.5 + b.x) * 0.12;
    const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 34 * flicker);
    glow.addColorStop(0, 'rgba(255, 178, 72, 0.55)');
    glow.addColorStop(0.55, 'rgba(232, 114, 34, 0.2)');
    glow.addColorStop(1, 'rgba(232, 114, 34, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, 34 * flicker, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3b2618'; ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e55c22'; ctx.beginPath(); ctx.arc(cx, cy, 7.5 * flicker, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd260'; ctx.beginPath();
    ctx.arc(cx + Math.sin(elapsedSec * 11) * 1.1, cy - 0.6, 4.2 * flicker, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawWoodchopper(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  season: SeasonId,
): void {
  const x = b.x * TILE_SIZE + 4;
  const y = b.y * TILE_SIZE + 4;
  const w = b.width * TILE_SIZE - 8;
  const h = b.height * TILE_SIZE - 8;
  ctx.fillStyle = season === 'winter' ? 'rgba(130, 140, 148, 0.35)' : 'rgba(92, 70, 44, 0.35)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  for (const [cx, cy] of [[x + 22, y + 26], [x + 42, y + 36]]) {
    ctx.fillStyle = '#624126';
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d3b083';
    ctx.beginPath();
    ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#8b5c33';
  ctx.fillRect(x + w - 30, y + 8, 22, h - 16);
  ctx.strokeStyle = '#3a2515';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + w - 30, y + 8, 22, h - 16);
}
