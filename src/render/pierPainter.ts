import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import { detectPierWaterSide } from '../sim/buildingSystem';
import { getTerrainAt, type WorldMap } from '../sim/mapGen';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import { drawPropBarrels, drawPropLongboat } from './worldArtInteriorHelper';

export function drawShorelineHighlights(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
  elapsedSec: number,
): void {
  const alpha = 0.2 + Math.sin(elapsedSec * 3.5) * 0.05;
  ctx.save();
  ctx.fillStyle = `rgba(104, 206, 98, ${alpha.toFixed(3)})`;
  for (let ty = minTy; ty <= maxTy; ty += 1) {
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      if (getTerrainAt(map, tx, ty) !== 'shore') continue;
      const nearRiver =
        getTerrainAt(map, tx + 1, ty) === 'river' ||
        getTerrainAt(map, tx - 1, ty) === 'river' ||
        getTerrainAt(map, tx + 2, ty) === 'river' ||
        getTerrainAt(map, tx - 2, ty) === 'river';
      if (nearRiver) {
        ctx.fillRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
  }
  ctx.restore();
}

export function drawRiverPierGhostOverlay(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  tx: number,
  ty: number,
  tilesW: number,
  tilesH: number,
  isOk: boolean,
): void {
  const px = tx * TILE_SIZE;
  const py = ty * TILE_SIZE;
  const pw = tilesW * TILE_SIZE;
  const ph = tilesH * TILE_SIZE;
  const waterSide = detectPierWaterSide(map, tx, ty, tilesW, tilesH);
  const deckX = waterSide === 'east' ? px + 4 : px + pw * 0.5;
  const jettyX = waterSide === 'east' ? px + pw * 0.48 : px + 4;

  ctx.fillStyle = isOk ? 'rgba(216, 248, 200, 0.34)' : 'rgba(255, 198, 190, 0.28)';
  ctx.fillRect(deckX, py + 8, pw * 0.46, ph - 16);
  ctx.fillRect(jettyX, py + 22, pw * 0.48, ph - 44);
}

export function drawRiverPier(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  map: WorldMap,
  settlement: SettlementState,
  season: SeasonId,
  elapsedSec = 0,
): void {
  const isWinter = season === 'winter';
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;
  const waterSide = detectPierWaterSide(map, b.x, b.y, b.width, b.height);

  const deckW = w * 0.52;
  const deckX = waterSide === 'east' ? x + 3 : x + w - deckW - 3;
  const deckY = y + 6;
  const deckH = h - 12;

  const jettyW = w * 0.54;
  const jettyX = waterSide === 'east' ? x + w * 0.46 : x;
  const mainJettyY = y + 20;
  const mainJettyH = h - 40;

  // Water shadows & submerged timber pilings under walkways
  ctx.fillStyle = 'rgba(12, 24, 32, 0.36)';
  ctx.fillRect(deckX + 3, deckY + 5, deckW, deckH);
  ctx.fillRect(jettyX + 2, mainJettyY + 5, jettyW, mainJettyH);

  const pilingXs =
    waterSide === 'east'
      ? [jettyX + 14, jettyX + jettyW * 0.52, jettyX + jettyW - 6]
      : [jettyX + 6, jettyX + jettyW * 0.48, jettyX + jettyW - 14];
  ctx.fillStyle = '#362314';
  for (const px of pilingXs) {
    for (const py of [mainJettyY - 2, mainJettyY + mainJettyH + 2]) {
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Plank walkway / mooring jetty extending into the river
  ctx.fillStyle = isWinter ? '#9ca8b0' : '#856544';
  ctx.fillRect(jettyX, mainJettyY, jettyW, mainJettyH);
  ctx.strokeStyle = '#3c2919';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let px = jettyX + 7; px < jettyX + jettyW - 2; px += 7) {
    ctx.moveTo(px, mainJettyY);
    ctx.lineTo(px, mainJettyY + mainJettyH);
  }
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.strokeRect(jettyX, mainJettyY, jettyW, mainJettyH);

  // Mooring bollards with hemp rope rings along water edge
  const edgeX = waterSide === 'east' ? jettyX + jettyW - 7 : jettyX + 7;
  for (const by of [mainJettyY + 7, mainJettyY + mainJettyH - 7]) {
    ctx.fillStyle = '#4a311c';
    ctx.beginPath();
    ctx.arc(edgeX, by, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbb384';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Main land-side timber platform
  ctx.fillStyle = isWinter ? '#a8b4bc' : '#7a5a3b';
  ctx.fillRect(deckX, deckY, deckW, deckH);
  ctx.strokeStyle = '#382617';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(deckX, deckY, deckW, deckH);

  // Timber cargo canopy on upper shore half
  const roofX = deckX + 4;
  const roofY = deckY + 4;
  const roofW = deckW - 8;
  const roofH = deckH * 0.48;
  ctx.fillStyle = isWinter ? '#d5e0e8' : '#6c5138';
  ctx.fillRect(roofX, roofY, roofW, roofH);
  ctx.fillStyle = isWinter ? '#bac9d5' : '#58412c';
  ctx.fillRect(roofX, roofY + roofH * 0.5, roofW, roofH * 0.5);
  ctx.strokeStyle = '#322215';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(roofX, roofY, roofW, roofH);

  // Cargo barrels & crate on open lower shore deck
  if (!drawPropBarrels(ctx, deckX + deckW * 0.5, deckY + deckH - 15, deckW - 6, 24)) {
    ctx.fillStyle = '#8b5e34';
    for (const bx of [deckX + 14, deckX + 27]) {
      ctx.beginPath(); ctx.arc(bx, deckY + deckH - 14, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#382515'; ctx.lineWidth = 1.1; ctx.stroke();
    }
    ctx.fillStyle = '#a87f4d';
    ctx.fillRect(deckX + deckW - 22, deckY + deckH - 21, 15, 14);
    ctx.strokeRect(deckX + deckW - 22, deckY + deckH - 21, 15, 14);
  }

  // Moored settlement longboat gently bobbing off the pier if fleet > 0
  if ((settlement.riverBoatsCount ?? 0) > 0 && !isWinter) {
    const boatX = waterSide === 'east' ? jettyX + jettyW + 18 : jettyX - 18;
    const boatY = y + h * 0.5;
    drawPropLongboat(ctx, boatX, boatY, 54, Math.PI * 0.5, elapsedSec, b.y, true);
  }
}
