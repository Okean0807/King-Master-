import { SQUAD_STANCES } from '../data/armyConfig';
import { TILE_SIZE } from '../data/worldConfig';
import type { TileCoord, WorldMap } from '../sim/mapGen';
import type { SettlementState } from '../sim/settlement';
import { getSquadMembers, type SquadState } from '../sim/squads';
import { isPointPassable } from '../sim/villagerMovement';

const STANCE_GLYPH: Record<SquadState['stance'], string> = {
  shieldwall: 'Щ',
  charge: 'Н',
  volley: 'З',
  retreat: 'В',
};

function drawFlagGraphic(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  color: string,
  shortName: string,
  stanceChar: string,
  elapsedSec: number,
  zoom: number,
  ghostAlpha = 1,
  invalidGhost = false,
): void {
  const wave = Math.sin(elapsedSec * 4.5 + px * 0.05) * 1.8;
  ctx.save();
  ctx.globalAlpha = ghostAlpha;
  ctx.translate(px, py);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(18, 12, 7, 0.38)';
  ctx.beginPath();
  ctx.ellipse(2, 2, 7, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle tactical rally ring
  ctx.strokeStyle = invalidGhost ? 'rgba(220, 68, 55, 0.85)' : color;
  ctx.lineWidth = Math.max(1, 1.4 / zoom);
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Ash pike shaft & iron spear tip
  ctx.strokeStyle = '#2d1c10';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(0, -34);
  ctx.stroke();
  ctx.strokeStyle = '#7c5532';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(0, -33);
  ctx.stroke();

  ctx.fillStyle = '#c8cfd6';
  ctx.strokeStyle = '#24292f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -39);
  ctx.lineTo(2.6, -33);
  ctx.lineTo(-2.6, -33);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swallow-tail squad pennant
  ctx.fillStyle = invalidGhost ? '#b53830' : color;
  ctx.strokeStyle = '#1d140c';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.quadraticCurveTo(10, -33 + wave * 0.5, 22, -29 + wave);
  ctx.lineTo(16, -24 + wave * 0.7);
  ctx.lineTo(22, -19 + wave);
  ctx.quadraticCurveTo(10, -21 + wave * 0.4, 0, -19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp stance rune inside pennant
  ctx.fillStyle = '#f6ebd2';
  ctx.font = 'bold 8px "Manrope", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stanceChar, 8.5, -25.2 + wave * 0.45);

  // Label pill below shaft
  const invZ = Math.min(1.15, 1 / Math.max(0.7, zoom));
  ctx.scale(invZ, invZ);
  ctx.font = '700 10px "Manrope", sans-serif';
  const tw = ctx.measureText(shortName).width + 10;
  ctx.fillStyle = 'rgba(24, 17, 11, 0.88)';
  ctx.strokeStyle = invalidGhost ? '#d9574a' : color;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(-tw * 0.5, 6, tw, 15, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f4e6c8';
  ctx.fillText(shortName, 0, 14);

  ctx.restore();
}

export function drawSquadBanners(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  settlement: SettlementState,
  bannerPlacementSquadId: string | null,
  hoveredTile: TileCoord | null,
  elapsedSec: number,
  zoom: number,
): void {
  settlement.squads.forEach((sq, idx) => {
    if (!sq.rallyPoint) return;
    const members = getSquadMembers(settlement, sq.id).length;
    const label = sq.rallyIsVillageDefault
      ? `${idx + 1}. ${sq.name} (${members}) · сбор`
      : `${idx + 1}. ${sq.name} (${members})`;
    const stanceChar = STANCE_GLYPH[sq.stance] ?? 'Щ';
    drawFlagGraphic(
      ctx,
      sq.rallyPoint.x * TILE_SIZE,
      sq.rallyPoint.y * TILE_SIZE,
      sq.color,
      label,
      stanceChar,
      elapsedSec,
      zoom,
    );
  });

  if (bannerPlacementSquadId && hoveredTile) {
    const sqIdx = settlement.squads.findIndex((s) => s.id === bannerPlacementSquadId);
    const sq = sqIdx >= 0 ? settlement.squads[sqIdx] : null;
    if (!sq) return;
    const wx = hoveredTile.x + 0.5;
    const wy = hoveredTile.y + 0.5;
    const passable = isPointPassable(map, settlement.buildings, wx, wy);
    const stanceLabel = SQUAD_STANCES[sq.stance].shortLabel;
    drawFlagGraphic(
      ctx,
      wx * TILE_SIZE,
      wy * TILE_SIZE,
      sq.color,
      passable ? `${sq.name} (${stanceLabel})` : 'Непроходимо',
      STANCE_GLYPH[sq.stance],
      elapsedSec,
      zoom,
      0.75,
      !passable,
    );
  }
}
