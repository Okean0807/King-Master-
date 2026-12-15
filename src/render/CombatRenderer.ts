import { COMBAT_RULES, RAID_ENEMY_ARCHETYPES } from '../data/raidsConfig';
import { TILE_SIZE } from '../data/worldConfig';
import type { RaidEnemy, RaidProjectile } from '../sim/raids';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import { getSquadMembers, selectBestBannerBearer } from '../sim/squads';

function drawHpBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  ratio: number,
  fill: string,
): void {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = 'rgba(18, 12, 8, 0.82)';
  ctx.fillRect(x - w * 0.5 - 0.5, y - 0.5, w + 1, 4);
  ctx.fillStyle = fill;
  ctx.fillRect(x - w * 0.5, y, w * clamped, 3);
}

function drawWolfSprite(
  ctx: CanvasRenderingContext2D,
  e: RaidEnemy,
  simTimeSec: number,
): void {
  const px = e.x * TILE_SIZE;
  const py = e.y * TILE_SIZE;
  const stride = Math.sin(simTimeSec * 9.5 + e.x * 1.7) * 2.2;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(e.facing, 1);

  // Ground shadow
  ctx.fillStyle = 'rgba(14, 10, 7, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 5.5, 11.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = '#1f1c18';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, 2); ctx.lineTo(-7 - stride * 0.6, 6.5);
  ctx.moveTo(-3, 2.5); ctx.lineTo(-2 + stride * 0.6, 6.5);
  ctx.moveTo(4, 2); ctx.lineTo(5 + stride * 0.6, 6.5);
  ctx.moveTo(6.5, 2.2); ctx.lineTo(8 - stride * 0.6, 6.2);
  ctx.stroke();

  // Bushy tail
  ctx.strokeStyle = '#3b3733';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-8, -0.5);
  ctx.quadraticCurveTo(-13, -3.5, -15, -0.8);
  ctx.stroke();

  // Body
  ctx.fillStyle = '#5c5852';
  ctx.strokeStyle = '#1d1a17';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.2, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Darker dorsal fur
  ctx.fillStyle = '#3f3b36';
  ctx.beginPath();
  ctx.ellipse(-1, -1.6, 6.5, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head & elongated snout + pointed ears
  ctx.fillStyle = '#68635c';
  ctx.beginPath();
  ctx.ellipse(8.8, -2.2, 4.4, 3.1, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(11.5, -2.5); ctx.lineTo(15.2, -1.2); ctx.lineTo(11.6, -0.2); ctx.closePath();
  ctx.fillStyle = '#4f4a44'; ctx.fill(); ctx.stroke();

  // Ears & amber eye
  ctx.fillStyle = '#393530';
  ctx.beginPath();
  ctx.moveTo(6.4, -4.6); ctx.lineTo(7.4, -7.8); ctx.lineTo(9.1, -4.8);
  ctx.moveTo(8.8, -4.5); ctx.lineTo(10.1, -7.4); ctx.lineTo(11.2, -4.2);
  ctx.fill();
  ctx.fillStyle = '#f0c44d';
  ctx.fillRect(10.5, -3.1, 1.4, 1.4);

  ctx.restore();
}

function drawRaiderWarriorSprite(
  ctx: CanvasRenderingContext2D,
  e: RaidEnemy,
  simTimeSec: number,
): void {
  const arch = RAID_ENEMY_ARCHETYPES[e.archetypeId];
  const px = e.x * TILE_SIZE;
  const py = e.y * TILE_SIZE;
  const bob = Math.abs(Math.sin(simTimeSec * 6.5 + e.x)) * 1.4;

  ctx.save();
  ctx.translate(px, py - bob);

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 10, 7, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 12.5 + bob, 9.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crimson cloak & dark wool tunic
  ctx.fillStyle = arch.cloakColor;
  ctx.strokeStyle = '#1b110d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-7.5, -4, 15, 15, 3);
  ctx.fill();
  ctx.stroke();

  // Head & helmet
  ctx.fillStyle = '#d9b58e';
  ctx.beginPath();
  ctx.arc(0, -8.5, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (e.archetypeId === 'dane_raider' || e.archetypeId === 'dane_jarl') {
    ctx.fillStyle = e.isLeader ? '#c9a148' : '#7a838c';
    ctx.beginPath();
    ctx.arc(0, -9.5, 4.9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Round painted shield (Bandits / Danes)
  if (arch.shieldColor) {
    ctx.fillStyle = arch.shieldColor;
    ctx.strokeStyle = '#d6b672';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-6.2 * e.facing, 3, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c8cfd6';
    ctx.beginPath();
    ctx.arc(-6.2 * e.facing, 3, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Weapon (axe/spear or bow)
  ctx.strokeStyle = '#5c3c22';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (e.isRanged) {
    ctx.arc(6 * e.facing, 1, 6, -Math.PI * 0.45, Math.PI * 0.45, e.facing < 0);
  } else {
    ctx.moveTo(6 * e.facing, 9);
    ctx.lineTo(8 * e.facing, -12);
  }
  ctx.stroke();
  if (!e.isRanged) {
    ctx.fillStyle = '#cfd6dc';
    ctx.fillRect(6.5 * e.facing - 2.5, -12.5, 5, 3.6);
  }

  ctx.restore();
}

function drawCarriedOrDroppedBanner(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  color: string,
  elapsedSec: number,
  dropped: boolean,
  pickupRatio = 0,
): void {
  const wave = Math.sin(elapsedSec * 5 + px * 0.04) * 1.4;
  ctx.save();
  ctx.translate(px, py);
  if (dropped) {
    ctx.strokeStyle = '#f0c44d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 12, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0.08, pickupRatio));
    ctx.stroke();
    ctx.rotate(1.05);
  }
  ctx.strokeStyle = '#5c3b1e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(0, -24);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#1b130b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.lineTo(14, -20 + wave);
  ctx.lineTo(10, -16 + wave * 0.6);
  ctx.lineTo(14, -12 + wave);
  ctx.lineTo(0, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, p: RaidProjectile): void {
  const cx = (p.fromX + (p.toX - p.fromX) * p.progress) * TILE_SIZE;
  const cy = (p.fromY + (p.toY - p.fromY) * p.progress) * TILE_SIZE - Math.sin(p.progress * Math.PI) * 12;
  const ang = Math.atan2(p.toY - p.fromY, p.toX - p.fromX);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(5, 0);
  ctx.stroke();
  ctx.fillStyle = '#dce2e8';
  ctx.beginPath();
  ctx.moveTo(7, 0); ctx.lineTo(3, -2); ctx.lineTo(3, 2); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDamagedFortifications(ctx: CanvasRenderingContext2D, buildings: readonly BuildingInstance[]): void {
  for (const b of buildings) {
    if (b.hp === undefined || b.maxHp === undefined || b.hp >= b.maxHp) continue;
    const cx = (b.x + b.width * 0.5) * TILE_SIZE;
    const ty = b.y * TILE_SIZE - 5;
    drawHpBar(ctx, cx, ty, Math.max(22, b.width * 18), b.hp / b.maxHp, '#d49a45');
  }
}

export function drawRaidCombat(
  ctx: CanvasRenderingContext2D,
  settlement: SettlementState,
  elapsedSec: number,
  simTimeSec: number,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
): void {
  drawDamagedFortifications(ctx, settlement.buildings);

  // 1. Living Banner Bearers carry squad pennant; fallen banners lie on ground
  for (const sq of settlement.squads) {
    if (sq.droppedBannerPos) {
      const pickupRatio = 1 - (sq.bannerPickupTimer ?? 0) / COMBAT_RULES.bannerPickupSeconds;
      drawCarriedOrDroppedBanner(
        ctx, sq.droppedBannerPos.x * TILE_SIZE, sq.droppedBannerPos.y * TILE_SIZE,
        sq.color, elapsedSec, true, pickupRatio,
      );
      continue;
    }
    const members = getSquadMembers(settlement, sq.id);
    if (members.length === 0) continue;
    const bearer = members.find((m) => m.id === sq.bannerBearerId) ?? selectBestBannerBearer(members);
    if (!bearer || bearer.isIndoors) continue;
    drawCarriedOrDroppedBanner(
      ctx, bearer.x * TILE_SIZE + 8 * bearer.facing, bearer.y * TILE_SIZE - 3,
      sq.color, elapsedSec, false,
    );
  }

  const raid = settlement.activeRaid;
  if (!raid) return;

  // 2. Wounded defending villagers HP bars during combat
  for (const v of settlement.villagers) {
    if (v.isIndoors || v.health >= 99) continue;
    if (v.x < minTx - 2 || v.x > maxTx + 2 || v.y < minTy - 2 || v.y > maxTy + 2) continue;
    drawHpBar(ctx, v.x * TILE_SIZE, v.y * TILE_SIZE - 18, 22, v.health / 100, '#78b85c');
  }

  // 3. Raid enemies + HP & morale bar
  let sumX = 0;
  let sumY = 0;
  let visibleCount = 0;
  for (const e of raid.enemies) {
    if (e.x < minTx - 2 || e.x > maxTx + 2 || e.y < minTy - 2 || e.y > maxTy + 2) continue;
    if (e.isWolf) drawWolfSprite(ctx, e, simTimeSec);
    else drawRaiderWarriorSprite(ctx, e, simTimeSec);
    drawHpBar(ctx, e.x * TILE_SIZE, e.y * TILE_SIZE - (e.isWolf ? 12 : 19), e.isLeader ? 28 : 20, e.hp / e.maxHp, e.routing ? '#d6a449' : '#d64e42');
    sumX += e.x * TILE_SIZE;
    sumY += e.y * TILE_SIZE;
    visibleCount += 1;
  }

  if (visibleCount > 0) {
    drawHpBar(ctx, sumX / visibleCount, sumY / visibleCount - 30, 44, raid.enemyMorale / 100, raid.enemyMorale < 25 ? '#e0a54a' : '#d65c4b');
  }

  // 4. Flying arrows
  for (const p of raid.projectiles) {
    drawProjectile(ctx, p);
  }
}
