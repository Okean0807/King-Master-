import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import { detectPierWaterSide } from '../sim/buildingSystem';
import type { WorldMap } from '../sim/mapGen';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import { getWatchtowerGarrisonIds } from '../sim/watchtower';
import { fillFloorPattern, fillRoofPattern } from './worldArtBuildingHelper';
import { drawPropBarrels, drawPropHearth, drawPropLongboat, drawPropTable } from './worldArtInteriorHelper';

function drawSnowCap(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(235, 240, 246, 0.78)';
  ctx.fillRect(x + 2, y + 2, w - 4, h * 0.42);
}

export function drawBreweryTavern(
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

  ctx.save();
  ctx.fillStyle = 'rgba(18, 12, 8, 0.34)';
  ctx.fillRect(x + 5, y + 6, w - 4, h - 4);
  fillFloorPattern(ctx, x + 3, y + 3, w - 6, h - 6, 'timber', '#5e4531');
  ctx.strokeStyle = '#2d1e12';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);

  // Brewing oak barrels, feast table & warm tavern hearth inside
  if (!drawPropBarrels(ctx, x + 26, y + h * 0.62, 34, 30)) {
    ctx.fillStyle = '#a46438';
    ctx.beginPath(); ctx.arc(x + 22, y + h * 0.45, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3b2413'; ctx.stroke();
    ctx.fillStyle = '#7e5530';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath(); ctx.arc(x + w - 18 - i * 13, y + h - 18, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  drawPropTable(ctx, x + w * 0.64, y + h * 0.64, 42, 24);
  if (!drawPropHearth(ctx, x + w * 0.5, y + 20, 22, elapsedSec, b.x)) {
    const flicker = 0.65 + Math.sin(elapsedSec * 6.2) * 0.25;
    ctx.fillStyle = `rgba(244, 156, 62, ${flicker.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(x + w * 0.5, y + 18, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Pitched timber & shingle roof
  if (roofAlpha > 0.05) {
    ctx.globalAlpha = roofAlpha;
    fillRoofPattern(ctx, x + 2, y + 2, w - 4, h - 4, 'tile', season === 'winter', '#6f4228', '#57331e', true);
    ctx.strokeStyle = '#2b180e';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.beginPath();
    ctx.moveTo(x + 4, y + h * 0.5);
    ctx.lineTo(x + w - 4, y + h * 0.5);
    ctx.stroke();
    // Hanging tavern ale mug sign
    ctx.fillStyle = '#d9aa52';
    ctx.fillRect(x + w * 0.5 - 6, y + h - 9, 12, 7);
  }
  ctx.restore();
}

export function drawChurch(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;

  ctx.save();
  ctx.fillStyle = 'rgba(16, 12, 9, 0.36)';
  ctx.fillRect(x + 6, y + 7, w - 6, h - 6);
  // Stone nave foundation
  ctx.fillStyle = '#8b8378';
  ctx.fillRect(x + 8, y + 16, w - 16, h - 26);
  ctx.strokeStyle = '#332d27';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 8, y + 16, w - 16, h - 26);

  // Interior stone floor & altar
  fillFloorPattern(ctx, x + 14, y + 22, w - 28, h - 38, 'stone_slab', '#b4ab9d');
  ctx.fillStyle = '#c89b4b';
  ctx.fillRect(x + w - 26, y + h * 0.5 - 8, 8, 16);

  if (roofAlpha > 0.05) {
    ctx.globalAlpha = roofAlpha;
    // Slate/tile nave roof
    fillRoofPattern(ctx, x + 12, y + 18, w - 20, h - 30, 'tile', season === 'winter', '#4e5560', '#3d434d', true);
    ctx.strokeStyle = '#20242a';
    ctx.strokeRect(x + 12, y + 18, w - 20, h - 30);

    // West stone bell-tower with golden cross
    const tx = x + 6;
    const ty = y + h * 0.5 - 18;
    ctx.fillStyle = '#7c766d';
    ctx.fillRect(tx, ty, 32, 36);
    ctx.strokeStyle = '#2a2622';
    ctx.strokeRect(tx, ty, 32, 36);
    ctx.fillStyle = '#585f6a';
    ctx.fillRect(tx + 5, ty + 5, 22, 26);

    ctx.fillStyle = '#e5be63';
    ctx.fillRect(tx + 14, ty + 10, 4, 16);
    ctx.fillRect(tx + 10, ty + 15, 12, 4);
  }
  ctx.restore();
}

export function drawStoneWall(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  fortTileKeys: ReadonlySet<string>,
  season: SeasonId,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const s = TILE_SIZE;
  const hasL = fortTileKeys.has(`${b.x - 1},${b.y}`);
  const hasR = fortTileKeys.has(`${b.x + 1},${b.y}`);
  const hasU = fortTileKeys.has(`${b.x},${b.y - 1}`);
  const hasD = fortTileKeys.has(`${b.x},${b.y + 1}`);

  ctx.save();
  ctx.fillStyle = 'rgba(18, 14, 10, 0.35)';
  ctx.fillRect(x + 3, y + 4, s - 4, s - 4);
  ctx.fillStyle = '#7e7870';
  ctx.fillRect(x + (hasL ? 0 : 4), y + (hasU ? 0 : 4), s - (hasL ? 0 : 4) - (hasR ? 0 : 4), s - (hasU ? 0 : 4) - (hasD ? 0 : 4));

  // Parapet walkway & crenellations
  ctx.fillStyle = '#999288';
  ctx.fillRect(x + 6, y + 6, s - 12, s - 12);
  ctx.strokeStyle = '#36322d';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
  ctx.fillStyle = '#5c5751';
  ctx.fillRect(x + 5, y + 4, 6, 4);
  ctx.fillRect(x + s - 11, y + 4, 6, 4);
  if (season === 'winter') {
    ctx.fillStyle = 'rgba(235, 240, 246, 0.72)';
    ctx.fillRect(x + 6, y + 6, s - 12, 6);
  }
  ctx.restore();
}

export function drawBergfried(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  settlement: SettlementState,
  season: SeasonId,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;

  ctx.save();
  ctx.fillStyle = 'rgba(14, 10, 8, 0.44)';
  ctx.fillRect(x + 8, y + 9, w - 6, h - 6);

  // Heavy outer stone keep base
  ctx.fillStyle = '#736d65';
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.strokeStyle = '#292521';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

  // Elevated stone battlements
  ctx.fillStyle = '#928b81';
  ctx.fillRect(x + 12, y + 12, w - 24, h - 24);
  ctx.strokeStyle = '#3b3630';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x + 12, y + 12, w - 24, h - 24);

  // Corner merlons
  ctx.fillStyle = '#5c564f';
  for (const [mx, my] of [
    [x + 6, y + 6], [x + w - 16, y + 6], [x + 6, y + h - 16], [x + w - 16, y + h - 16],
  ]) {
    ctx.fillRect(mx, my, 10, 10);
    ctx.strokeRect(mx, my, 10, 10);
  }

  // Central wooden roofed trapdoor & banner
  ctx.fillStyle = '#5b3c23';
  ctx.fillRect(x + w * 0.5 - 10, y + h * 0.5 - 10, 20, 20);
  ctx.strokeStyle = '#28180d';
  ctx.strokeRect(x + w * 0.5 - 10, y + h * 0.5 - 10, 20, 20);

  // Draw up to 4 garrisoned archers on the corners
  const garrison = getWatchtowerGarrisonIds(settlement, b.id);
  const slots = [
    [x + 22, y + 22], [x + w - 22, y + 22], [x + 22, y + h - 22], [x + w - 22, y + h - 22],
  ];
  for (let i = 0; i < Math.min(4, garrison.length); i += 1) {
    const [ax, ay] = slots[i];
    ctx.fillStyle = '#c89b4b';
    ctx.beginPath();
    ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#24180c';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  if (season === 'winter') drawSnowCap(ctx, x + 12, y + 12, w - 24, h - 24);
  ctx.restore();
}

export function drawCustomsPost(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;

  ctx.save();
  ctx.fillStyle = 'rgba(18, 12, 8, 0.34)';
  ctx.fillRect(x + 4, y + 5, w - 4, h - 4);
  fillFloorPattern(ctx, x + 3, y + 4, w * 0.62, h - 8, 'stone_slab', '#7e7568');
  ctx.strokeStyle = '#2f2923';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 3, y + 4, w * 0.62, h - 8);

  // Toll barrier arm
  ctx.strokeStyle = '#c89b4b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.65, y + h * 0.5);
  ctx.lineTo(x + w - 5, y + h * 0.35);
  ctx.stroke();
  ctx.fillStyle = '#3b2817';
  ctx.fillRect(x + w * 0.63, y + h * 0.5 - 4, 6, 8);

  if (roofAlpha > 0.05) {
    ctx.globalAlpha = roofAlpha;
    fillRoofPattern(ctx, x + 2, y + 3, w * 0.64, h - 6, 'tile', season === 'winter', '#6c4930', '#543823', true);
    ctx.strokeStyle = '#2b1b0f';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 2, y + 3, w * 0.64, h - 6);
    // Gold coin emblem
    ctx.fillStyle = '#e5be63';
    ctx.beginPath();
    ctx.arc(x + w * 0.34, y + h * 0.5, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawRiverShipyard(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  map: WorldMap,
  settlement: SettlementState,
  season: SeasonId,
  elapsedSec = 0,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;
  const waterSide = detectPierWaterSide(map, b.x, b.y, b.width, b.height);

  ctx.save();
  ctx.fillStyle = '#6d4d2f';
  ctx.fillRect(x + 2, y + 5, w - 4, h - 10);
  ctx.strokeStyle = '#2e1d10';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 2, y + 5, w - 4, h - 10);

  ctx.strokeStyle = '#3c2614';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + h * 0.36); ctx.lineTo(x + w - 8, y + h * 0.36);
  ctx.moveTo(x + 8, y + h * 0.66); ctx.lineTo(x + w - 8, y + h * 0.66);
  ctx.stroke();

  const boatX = waterSide === 'east' ? x + w * 0.58 : x + w * 0.42;
  if (!drawPropLongboat(ctx, boatX, y + h * 0.5, 58, 0, 0, 0, false)) {
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath(); ctx.ellipse(boatX, y + h * 0.51, 24, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2d1a0d'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  const shedX = waterSide === 'east' ? x + 6 : x + w - 48;
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(shedX, y + 8, 42, h - 16);
  ctx.strokeRect(shedX, y + 8, 42, h - 16);

  // Floating river fleet longboat moored off the slipway
  const boats = settlement.riverBoatsCount ?? 0;
  if (boats > 0 && season !== 'winter') {
    const floatX = waterSide === 'east' ? x + w + 20 : x - 20;
    if (!drawPropLongboat(ctx, floatX, y + h * 0.5, 56, Math.PI * 0.5, elapsedSec, b.y, true)) {
      ctx.fillStyle = '#e5be63';
      ctx.beginPath(); ctx.arc(boatX, y + h * 0.51, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (season === 'winter') drawSnowCap(ctx, shedX, y + 8, 42, h - 16);
  ctx.restore();
}
