import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import { detectPierWaterSide } from '../sim/buildingSystem';
import type { WorldMap } from '../sim/mapGen';
import type { BuildingInstance, SettlementState } from '../sim/settlement';

export function drawPfalz(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;
  const isWinter = season === 'winter';

  // Paved imperial stone plaza & drop shadow
  ctx.fillStyle = 'rgba(18, 12, 8, 0.34)';
  ctx.fillRect(x + 5, y + 6, w - 2, h - 2);
  ctx.fillStyle = '#8b8376';
  ctx.strokeStyle = '#332b22';
  ctx.lineWidth = 2;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);

  // Inner courtyard & throne carpet visible under roof
  ctx.fillStyle = '#4e4235';
  ctx.fillRect(x + 12, y + 12, w - 24, h - 24);
  ctx.fillStyle = '#7e251e';
  ctx.fillRect(x + w * 0.42, y + 16, w * 0.16, h - 32);
  ctx.fillStyle = '#d9b154';
  ctx.fillRect(x + w * 0.45, y + 18, w * 0.1, 10);

  // Thick stone palace wings + corner towers
  ctx.save();
  ctx.globalAlpha = roofAlpha;
  const roofFill = isWinter ? '#cfd6dc' : '#8b3a2e';
  ctx.fillStyle = '#a89f90';
  ctx.fillRect(x + 6, y + 6, w - 12, 26);
  ctx.fillRect(x + 6, y + 6, 28, h - 12);
  ctx.fillRect(x + w - 34, y + 6, 28, h - 12);

  // Steep tile roof on Great Hall (north wing)
  ctx.fillStyle = roofFill;
  ctx.strokeStyle = '#3a1d14';
  ctx.lineWidth = 1.6;
  ctx.fillRect(x + 10, y + 8, w - 20, 26);
  ctx.strokeRect(x + 10, y + 8, w - 20, 26);
  ctx.fillStyle = isWinter ? '#eef3f6' : '#a94b3b';
  ctx.fillRect(x + 12, y + 10, w - 24, 11);

  // Side wing roofs
  ctx.fillStyle = isWinter ? '#c4ccd2' : '#7a3328';
  ctx.fillRect(x + 8, y + 34, 24, h - 44);
  ctx.strokeRect(x + 8, y + 34, 24, h - 44);
  ctx.fillRect(x + w - 32, y + 34, 24, h - 44);
  ctx.strokeRect(x + w - 32, y + 34, 24, h - 44);

  // 4 crenellated stone corner turrets + ducal golden banner
  ctx.fillStyle = '#beb5a5';
  ctx.strokeStyle = '#2d251d';
  for (const [tx, ty] of [
    [x + 3, y + 3],
    [x + w - 19, y + 3],
    [x + 3, y + h - 19],
    [x + w - 19, y + h - 19],
  ]) {
    ctx.fillRect(tx, ty, 16, 16);
    ctx.strokeRect(tx, ty, 16, 16);
  }
  ctx.fillStyle = '#e5bd52';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + 4);
  ctx.lineTo(x + w * 0.5 + 14, y + 10);
  ctx.lineTo(x + w * 0.5, y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawCathedral(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;
  const isWinter = season === 'winter';

  ctx.fillStyle = 'rgba(18, 12, 8, 0.34)';
  ctx.fillRect(x + 5, y + 6, w - 2, h - 2);
  ctx.fillStyle = '#979084';
  ctx.strokeStyle = '#332d25';
  ctx.lineWidth = 1.8;
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

  // Nave interior pews & altar
  ctx.fillStyle = '#53473c';
  ctx.fillRect(x + 16, y + 16, w - 32, h - 32);
  ctx.fillStyle = '#d9b55d';
  ctx.fillRect(x + w * 0.5 - 8, y + 20, 16, 10);

  ctx.save();
  ctx.globalAlpha = roofAlpha;
  const slate = isWinter ? '#cfd7de' : '#4a5766';
  const slateLit = isWinter ? '#e8eff4' : '#637385';

  // Cruciform nave + transept roof
  ctx.fillStyle = slate;
  ctx.strokeStyle = '#242b33';
  ctx.lineWidth = 1.6;
  ctx.fillRect(x + w * 0.3, y + 10, w * 0.4, h - 20);
  ctx.strokeRect(x + w * 0.3, y + 10, w * 0.4, h - 20);
  ctx.fillRect(x + 12, y + h * 0.34, w - 24, h * 0.32);
  ctx.strokeRect(x + 12, y + h * 0.34, w - 24, h * 0.32);
  ctx.fillStyle = slateLit;
  ctx.fillRect(x + w * 0.32, y + 12, w * 0.18, h - 24);

  // Twin west facade bell towers
  ctx.fillStyle = '#c4bcb0';
  ctx.strokeStyle = '#2e2720';
  for (const tx of [x + 14, x + w - 38]) {
    ctx.fillRect(tx, y + h - 34, 24, 24);
    ctx.strokeRect(tx, y + h - 34, 24, 24);
    ctx.fillStyle = isWinter ? '#dce5ec' : '#3a4654';
    ctx.fillRect(tx + 4, y + h - 30, 16, 16);
    ctx.fillStyle = '#c4bcb0';
  }

  // Golden cross on crossing lantern
  ctx.strokeStyle = '#f2cc64';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + h * 0.5 - 10);
  ctx.lineTo(x + w * 0.5, y + h * 0.5 + 10);
  ctx.moveTo(x + w * 0.5 - 7, y + h * 0.5 - 3);
  ctx.lineTo(x + w * 0.5 + 7, y + h * 0.5 - 3);
  ctx.stroke();
  ctx.restore();
}

export function drawMint(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
  elapsedSec: number,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;
  const isWinter = season === 'winter';

  ctx.fillStyle = 'rgba(18, 12, 8, 0.32)';
  ctx.fillRect(x + 4, y + 5, w - 2, h - 2);
  ctx.fillStyle = '#8b8378';
  ctx.strokeStyle = '#2c251d';
  ctx.lineWidth = 1.8;
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);

  // Silver smelting furnace glow & coin dies inside
  const pulse = 0.72 + Math.sin(elapsedSec * 5.2) * 0.22;
  ctx.fillStyle = `rgba(242, 146, 52, ${pulse})`;
  ctx.beginPath();
  ctx.arc(x + 22, y + h * 0.5, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfd8df';
  ctx.fillRect(x + w - 34, y + h * 0.5 - 7, 14, 6);
  ctx.fillStyle = '#e5be54';
  ctx.beginPath();
  ctx.arc(x + w - 22, y + h * 0.5 + 8, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = roofAlpha;
  ctx.fillStyle = isWinter ? '#cfd7de' : '#584c45';
  ctx.strokeStyle = '#251e19';
  ctx.lineWidth = 1.5;
  ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  ctx.fillStyle = isWinter ? '#e5ecf2' : '#72635a';
  ctx.fillRect(x + 8, y + 8, w - 16, (h - 16) * 0.48);
  // Chimney + golden coin emblem on roof
  ctx.fillStyle = '#47413c';
  ctx.fillRect(x + 14, y + 12, 12, 12);
  ctx.fillStyle = '#e8c156';
  ctx.beginPath();
  ctx.arc(x + w * 0.62, y + h * 0.5, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a3210';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function drawGuildPort(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  map: WorldMap,
  settlement: SettlementState,
  season: SeasonId,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;
  const waterSide = detectPierWaterSide(map, b.x, b.y, b.width, b.height);
  const isWinter = season === 'winter';

  // Stone quay foundation + timber jetty reaching into water
  const quayX = waterSide === 'east' ? x + 2 : x + w * 0.45;
  const quayW = w * 0.55 - 2;
  ctx.fillStyle = '#928a7d';
  ctx.strokeStyle = '#332c24';
  ctx.lineWidth = 1.8;
  ctx.fillRect(quayX, y + 3, quayW, h - 6);
  ctx.strokeRect(quayX, y + 3, quayW, h - 6);

  // Grand guild warehouse roof
  ctx.fillStyle = isWinter ? '#d5dde4' : '#7d3a2c';
  ctx.fillRect(quayX + 6, y + 8, quayW - 12, h - 22);
  ctx.strokeRect(quayX + 6, y + 8, quayW - 12, h - 22);

  // Timber pier decks extending over the river
  const pierX = waterSide === 'east' ? x + w * 0.54 : x + 4;
  const pierW = w * 0.44;
  ctx.fillStyle = '#7c5936';
  ctx.fillRect(pierX, y + 10, pierW, 20);
  ctx.strokeRect(pierX, y + 10, pierW, 20);
  ctx.fillRect(pierX, y + h - 30, pierW, 20);
  ctx.strokeRect(pierX, y + h - 30, pierW, 20);

  // Medieval treadwheel harbor crane
  const craneX = waterSide === 'east' ? pierX + 8 : pierX + pierW - 8;
  ctx.strokeStyle = '#422c18';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(craneX, y + h * 0.5);
  ctx.lineTo(craneX + (waterSide === 'east' ? 24 : -24), y + h * 0.5 - 14);
  ctx.stroke();

  // Docked guild river cog
  if ((settlement.riverBoatsCount ?? 0) > 0 || !isWinter) {
    const bx = pierX + pierW * 0.55;
    const by = y + h * 0.5;
    ctx.fillStyle = '#654022';
    ctx.strokeStyle = '#25170c';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(bx, by, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ead9b3';
    ctx.fillRect(bx - 4, by - 5, 9, 10);
  }
}
