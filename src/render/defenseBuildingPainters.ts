import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import { getWatchtowerGarrisonIds } from '../sim/watchtower';
import { LIVESTOCK_INK, drawFourLegs, drawLivestockShadow } from './livestockLargeSprites';
import { drawSpriteOrFallback } from './spriteLoader';

export function drawWatchtower(
  ctx: CanvasRenderingContext2D, b: BuildingInstance, settlement: SettlementState, season: SeasonId,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE + 5;
  const y = b.y * TILE_SIZE + 5;
  const w = b.width * TILE_SIZE - 10;
  const h = b.height * TILE_SIZE - 10;

  ctx.fillStyle = 'rgba(15, 10, 6, 0.42)';
  ctx.beginPath(); ctx.roundRect(x + 5, y + 7, w, h, 4); ctx.fill();

  ctx.fillStyle = isWinter ? '#97a3ab' : '#584835';
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  ctx.strokeStyle = '#382515'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x + 5, y + 5); ctx.lineTo(x + w - 5, y + h - 5);
  ctx.moveTo(x + w - 5, y + 5); ctx.lineTo(x + 5, y + h - 5);
  ctx.stroke();

  for (const [px, py] of [[x + 2, y + 2], [x + w - 8, y + 2], [x + 2, y + h - 8], [x + w - 8, y + h - 8]]) {
    ctx.fillStyle = '#5c3c22'; ctx.fillRect(px, py, 6, 6);
    ctx.strokeStyle = '#20140b'; ctx.lineWidth = 1.2; ctx.strokeRect(px, py, 6, 6);
  }

  const dx = x + 3, dy = y - 1, dw = w - 6, dh = h - 6;
  ctx.fillStyle = isWinter ? '#cfdbe3' : '#8d6840';
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeStyle = 'rgba(42, 28, 15, 0.45)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let py = dy + 8; py < dy + dh - 2; py += 7) { ctx.moveTo(dx + 2, py); ctx.lineTo(dx + dw - 2, py); }
  ctx.stroke();

  ctx.strokeStyle = '#5c3e24'; ctx.lineWidth = 5; ctx.strokeRect(dx + 1, dy + 1, dw - 2, dh - 2);
  ctx.strokeStyle = '#21150c'; ctx.lineWidth = 1.4; ctx.strokeRect(dx - 1, dy - 1, dw + 2, dh + 2);

  ctx.fillStyle = isWinter ? '#dde7ee' : '#7a5634';
  for (const [bx, by] of [[dx - 2, dy - 2], [dx + dw - 6, dy - 2], [dx - 2, dy + dh - 6], [dx + dw - 6, dy + dh - 6]]) {
    ctx.fillRect(bx, by, 8, 8);
    ctx.strokeStyle = '#20140b'; ctx.lineWidth = 1.1; ctx.strokeRect(bx, by, 8, 8);
  }

  const garrison = getWatchtowerGarrisonIds(settlement, b.id);
  const slots: readonly [number, number][] = [[dx + dw * 0.34, dy + dh * 0.52], [dx + dw * 0.68, dy + dh * 0.48]];
  for (let i = 0; i < Math.min(2, garrison.length); i += 1) {
    const [ax, ay] = slots[i];
    ctx.fillStyle = i === 0 ? '#4d6639' : '#7b5432';
    ctx.beginPath(); ctx.ellipse(ax, ay + 2, 5.5, 4.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1d140c'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#d9b58c';
    ctx.beginPath(); ctx.arc(ax, ay - 2.5, 3.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#cfa052'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(ax + 4.5, ay, 5.5, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
  }
}

function drawDogSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isWar: boolean,
  facing: 1 | -1,
  phase: number,
  variant: number,
): void {
  const sc = isWar ? 1.06 : 0.92;
  const stride = Math.sin(phase * 4.2) * (isWar ? 1.05 : 1.35);
  const bob = Math.abs(Math.sin(phase * 4.2)) * 0.35;
  const tailWag = Math.sin(phase * 5.6) * 1.4;

  const coat = isWar ? (variant % 2 === 0 ? '#504943' : '#463f39') : (variant % 2 === 0 ? '#a96b38' : '#b87a42');
  const coatDark = isWar ? '#342f2b' : '#7d4a23';
  const accent = isWar ? '#7b6b59' : '#e0caa4';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * sc, sc);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft ground shadow & 4 striding paws
  drawLivestockShadow(ctx, isWar ? 8.2 : 7.4, isWar ? 3.1 : 2.7, 4.9);
  drawFourLegs(
    ctx,
    isWar ? [-4.8, -2.5, 2.5, 4.7] : [-4.7, -2.5, 2.3, 4.5],
    0.8,
    isWar ? 4.2 : 4.4,
    isWar ? 1.55 : 1.25,
    coatDark,
    coat,
    isWar ? '#28231f' : '#d5be97',
    stride,
  );

  ctx.save();
  ctx.translate(0, -bob);

  // Curved tail with dark outline
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = isWar ? 2.6 : 2.2;
  ctx.beginPath();
  ctx.moveTo(-5.8, -1.2);
  ctx.quadraticCurveTo(-8.8, -2.2, -8.4 + tailWag * 0.4, -5.0 - tailWag * 0.25);
  ctx.stroke();
  ctx.strokeStyle = coat;
  ctx.lineWidth = isWar ? 1.3 : 1.05;
  ctx.stroke();

  // Elongated torso (broader chest for Kampfhund, sleeker tucked flank for Jagdhund)
  ctx.fillStyle = coat;
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  if (isWar) {
    ctx.moveTo(-6.2, -1.6);
    ctx.quadraticCurveTo(-1.0, -4.4, 5.2, -3.5);
    ctx.quadraticCurveTo(6.9, -1.4, 5.4, 1.5);
    ctx.quadraticCurveTo(1.2, 2.6, -2.4, 1.5);
    ctx.quadraticCurveTo(-5.8, 1.7, -6.2, -1.6);
  } else {
    ctx.moveTo(-6.0, -1.4);
    ctx.quadraticCurveTo(-0.8, -3.6, 4.8, -3.0);
    ctx.quadraticCurveTo(6.3, -1.2, 4.9, 1.2);
    ctx.quadraticCurveTo(1.2, 1.8, -2.2, 0.7);
    ctx.quadraticCurveTo(-5.4, 1.1, -6.0, -1.4);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Saddle / piebald coat marking & soft dorsal highlight
  ctx.fillStyle = isWar ? coatDark : accent;
  ctx.beginPath();
  if (isWar) {
    ctx.ellipse(-1.2, -2.0, 3.6, 1.6, -0.08, 0, Math.PI * 2);
  } else {
    ctx.ellipse(-1.8, -1.4, 2.7, 1.4, 0.25, 0, Math.PI * 2);
    ctx.ellipse(3.6, -0.2, 1.8, 1.2, -0.2, 0, Math.PI * 2);
  }
  ctx.fill();

  // Neck
  ctx.fillStyle = coat;
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(3.4, -2.9);
  ctx.lineTo(5.8, -5.0);
  ctx.lineTo(7.4, -3.0);
  ctx.lineTo(5.3, -0.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Collar: leather strap for Jagdhund, wide forged iron collar with studs for Kampfhund
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = isWar ? 3.2 : 2.1;
  ctx.beginPath();
  ctx.moveTo(4.2, -3.3);
  ctx.lineTo(6.4, -1.5);
  ctx.stroke();
  ctx.strokeStyle = isWar ? '#7d868f' : '#6c3b1c';
  ctx.lineWidth = isWar ? 2.0 : 1.15;
  ctx.stroke();
  ctx.fillStyle = isWar ? '#ced6de' : '#d6a44c';
  ctx.fillRect(5.1, -2.7, 0.9, 0.9);
  if (isWar) ctx.fillRect(6.0, -1.9, 0.9, 0.9);

  // Head cranium & elongated muzzle
  ctx.fillStyle = coat;
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(5.2, -5.6);
  ctx.quadraticCurveTo(7.4, -6.5, 8.6, -4.9);
  ctx.lineTo(isWar ? 10.9 : 11.4, isWar ? -4.1 : -4.2);
  ctx.quadraticCurveTo(isWar ? 11.2 : 11.6, -2.8, isWar ? 10.2 : 10.6, -2.6);
  ctx.lineTo(7.4, -2.6);
  ctx.quadraticCurveTo(5.5, -2.9, 5.2, -5.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lighter muzzle cheek patch
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(9.2, -3.4, 1.3, 0.65, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Noticeable ears (stout triangular guard ears vs. swept-back hound ears)
  ctx.fillStyle = coatDark;
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  if (isWar) {
    ctx.moveTo(5.6, -5.4);
    ctx.lineTo(5.1, -7.8);
    ctx.lineTo(6.9, -6.0);
    ctx.closePath();
    ctx.moveTo(6.8, -5.6);
    ctx.lineTo(6.7, -7.5);
    ctx.lineTo(8.0, -5.5);
    ctx.closePath();
  } else {
    ctx.moveTo(5.7, -5.4);
    ctx.lineTo(4.6, -7.5);
    ctx.lineTo(6.6, -6.0);
    ctx.closePath();
    ctx.moveTo(6.2, -4.9);
    ctx.lineTo(4.9, -3.1);
    ctx.lineTo(6.8, -3.5);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Dark nose tip & eye
  ctx.fillStyle = '#17120e';
  ctx.beginPath();
  ctx.arc(isWar ? 10.8 : 11.3, -3.6, isWar ? 0.95 : 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(7.6, -5.0, 0.95, 0.95);

  ctx.restore();
  ctx.restore();
}

export function drawKennel(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  settlement: SettlementState,
  season: SeasonId,
  simTimeSec: number,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE + 4;
  const y = b.y * TILE_SIZE + 4;
  const w = b.width * TILE_SIZE - 8;
  const h = b.height * TILE_SIZE - 8;

  // Ground yard
  ctx.fillStyle = isWinter ? '#a8b6bf' : '#655138';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();

  // Wattle/timber fence perimeter
  ctx.strokeStyle = '#523821';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = '#20140b';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, w, h);

  // Fence corner & mid posts
  ctx.fillStyle = '#3d2716';
  for (const [px, py] of [
    [x, y], [x + w - 4, y], [x, y + h - 4], [x + w - 4, y + h - 4],
    [x + w * 0.5 - 2, y], [x + w * 0.5 - 2, y + h - 4],
  ]) {
    ctx.fillRect(px, py, 4, 4);
  }

  // Two wooden doghouses along north/west edge
  const vertical = b.height > b.width;
  const houses: readonly [number, number][] = vertical
    ? [[x + 7, y + 8], [x + 7, y + h - 28]]
    : [[x + 8, y + 7], [x + w - 28, y + 7]];

  for (const [hx, hy] of houses) {
    ctx.fillStyle = 'rgba(15, 10, 6, 0.35)';
    ctx.fillRect(hx + 2, hy + 3, 19, 16);
    ctx.fillStyle = isWinter ? '#cfdce4' : '#825c37';
    ctx.fillRect(hx, hy, 19, 15);
    ctx.fillStyle = isWinter ? '#b6c6d2' : '#6a4829';
    ctx.fillRect(hx, hy + 7, 19, 8);
    ctx.strokeStyle = '#22160c';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(hx, hy, 19, 15);
    // Arch entrance
    ctx.fillStyle = '#1f160e';
    ctx.beginPath();
    ctx.arc(hx + 9.5, hy + 15, 3.8, Math.PI, 0);
    ctx.fill();
  }

  // Water trough
  ctx.fillStyle = '#55473a';
  ctx.fillRect(x + w * 0.5 - 6, y + h - 13, 12, 6);
  ctx.fillStyle = isWinter ? '#cfe0eb' : '#4a7a8c';
  ctx.fillRect(x + w * 0.5 - 4.5, y + h - 11.5, 9, 3);

  // Draw dogs inside yard driven by simulation time (frozen when paused), Y-sorted
  const visibleDogs = settlement.dogs.slice(0, 6);
  const placed: Array<{ dx: number; dy: number; isWar: boolean; facing: 1 | -1; phase: number; idx: number }> = [];
  for (let i = 0; i < visibleDogs.length; i += 1) {
    const dog = visibleDogs[i];
    const speed = dog.type === 'war' ? 0.42 : 0.62;
    const phase = simTimeSec * speed + i * 1.75;
    const fx = 0.24 + (i % 3) * 0.26 + Math.sin(phase * 0.9) * 0.06;
    const fy = 0.54 + Math.floor(i / 3) * 0.22 + Math.cos(phase * 0.72) * 0.05;
    const dx = x + Math.max(14, Math.min(w - 14, w * fx));
    const dy = y + Math.max(24, Math.min(h - 14, h * fy));
    const facing: 1 | -1 = Math.cos(phase * 0.9) >= 0 ? 1 : -1;
    placed.push({ dx, dy, isWar: dog.type === 'war', facing, phase, idx: i });
  }
  placed.sort((a, c) => a.dy - c.dy);
  for (const d of placed) {
    drawSpriteOrFallback(
      ctx,
      d.isWar ? 'animal:dog_war' : 'animal:dog_hunting',
      d.dx - 12,
      d.dy - 12,
      24,
      24,
      () => drawDogSprite(ctx, d.dx, d.dy, d.isWar, d.facing, d.phase, d.idx),
      { flipX: d.facing < 0 },
    );
  }
}
