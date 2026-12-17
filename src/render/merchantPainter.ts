import { TILE_SIZE } from '../data/worldConfig';
import { detectPierWaterSide } from '../sim/buildingSystem';
import { getTerrainAt, type WorldMap } from '../sim/mapGen';
import type { SettlementState } from '../sim/settlement';
import { drawPropLongboat } from './worldArtInteriorHelper';

function findRoadSpotNear(map: WorldMap, cx: number, cy: number): { x: number; y: number } {
  for (let r = 0; r <= 6; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx > 1 && ty > 1 && tx < map.width - 2 && ty < map.height - 2) {
          if (getTerrainAt(map, tx, ty) === 'road') {
            return { x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE };
          }
        }
      }
    }
  }
  return { x: (cx + 0.5) * TILE_SIZE, y: (cy + 0.5) * TILE_SIZE };
}

function drawOverlandWagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  isWinterSled: boolean,
  elapsedSec: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(18, 12, 7, 0.36)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 34, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isWinterSled) {
    // Iron-shod wooden runners for winter sled
    ctx.strokeStyle = '#3d3630';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, -12);
    ctx.lineTo(18, -12);
    ctx.quadraticCurveTo(26, -12, 28, -16);
    ctx.moveTo(-26, 12);
    ctx.lineTo(18, 12);
    ctx.quadraticCurveTo(26, 12, 28, 16);
    ctx.stroke();
  } else {
    // Four sturdy spoked wheels
    ctx.fillStyle = '#3a2414';
    for (const [wx, wy] of [
      [-16, -13],
      [10, -13],
      [-16, 11],
      [10, 11],
    ]) {
      ctx.fillRect(wx, wy, 10, 3.5);
    }
  }

  // Timber wagon/sled bed
  ctx.fillStyle = '#6f4c2b';
  ctx.strokeStyle = '#311e10';
  ctx.lineWidth = 1.6;
  ctx.fillRect(-24, -10, 42, 20);
  ctx.strokeRect(-24, -10, 42, 20);

  // Arched linen canvas tilt or winter fur tarp
  ctx.fillStyle = isWinterSled ? '#6d5642' : '#d6c59f';
  ctx.strokeStyle = isWinterSled ? '#35271c' : '#7b6a4d';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-22, -9, 32, 18, 5);
  ctx.fill();
  ctx.stroke();

  // Hoops across canvas cover
  ctx.strokeStyle = isWinterSled ? 'rgba(42, 28, 18, 0.55)' : 'rgba(120, 98, 68, 0.55)';
  ctx.lineWidth = 1.1;
  for (const hx of [-14, -6, 2]) {
    ctx.beginPath();
    ctx.moveTo(hx, -9);
    ctx.lineTo(hx, 9);
    ctx.stroke();
  }

  // Cargo barrel & salt sack on driver's end
  ctx.fillStyle = '#8b5e34';
  ctx.beginPath();
  ctx.arc(13, -4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2d8c2';
  ctx.beginPath();
  ctx.arc(13, 4, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Draft horse shafts + horse silhouette
  ctx.strokeStyle = '#4e331b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(18, -5);
  ctx.lineTo(31, -5);
  ctx.moveTo(18, 5);
  ctx.lineTo(31, 5);
  ctx.stroke();

  ctx.fillStyle = '#5c3c24';
  ctx.strokeStyle = '#2b1a0e';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(32, 0, 8.5, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Horse head & mane
  ctx.fillStyle = '#472d1a';
  ctx.beginPath();
  ctx.ellipse(41, 0, 3.8, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fluttering ochre merchant pennant
  const wave = Math.sin(elapsedSec * 4.2) * 2;
  ctx.strokeStyle = '#3c2919';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-20, -10);
  ctx.lineTo(-20, -24);
  ctx.stroke();
  ctx.fillStyle = '#d49d41';
  ctx.beginPath();
  ctx.moveTo(-20, -24);
  ctx.lineTo(-7, -21 + wave);
  ctx.lineTo(-20, -17);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawRiverLadya(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  elapsedSec: number,
): void {
  if (drawPropLongboat(ctx, cx, cy, 74, Math.PI * 0.5, elapsedSec, 0.7, true)) {
    return;
  }
  const bob = Math.sin(elapsedSec * 2.4) * 1.6;
  ctx.save();
  ctx.translate(cx, cy + bob);

  // Subtle water ripple ring around hull
  ctx.strokeStyle = 'rgba(220, 236, 245, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 39, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Hull shadow
  ctx.fillStyle = 'rgba(12, 22, 30, 0.34)';
  ctx.beginPath();
  ctx.ellipse(3, 3, 13, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pointed early-medieval clinker wooden hull (ladya)
  ctx.fillStyle = '#6c492a';
  ctx.strokeStyle = '#2d1c0f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.quadraticCurveTo(15, -14, 13, 0);
  ctx.quadraticCurveTo(15, 16, 0, 34);
  ctx.quadraticCurveTo(-15, 16, -13, 0);
  ctx.quadraticCurveTo(-15, -14, 0, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deck planking & wooden ribs
  ctx.fillStyle = '#8b633c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.5, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a311a';
  ctx.lineWidth = 1;
  for (const ry of [-16, -8, 0, 8, 16]) {
    ctx.beginPath();
    ctx.moveTo(-8.5, ry);
    ctx.lineTo(8.5, ry);
    ctx.stroke();
  }

  // Cargo salt sacks & trade barrels in hold
  ctx.fillStyle = '#ded3ba';
  ctx.strokeStyle = '#6d5e45';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(-3.5, 11, 4, 5.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(3.5, 13, 3.8, 4.8, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#7e5028';
  ctx.beginPath();
  ctx.arc(0, -13, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3b2412';
  ctx.stroke();

  // Furled striped wool sail across yardarm + central mast
  ctx.fillStyle = '#c84b36';
  ctx.fillRect(-13, -3.5, 26, 7);
  ctx.fillStyle = '#e7dcc2';
  ctx.fillRect(-9, -3.5, 5, 7);
  ctx.fillRect(4, -3.5, 5, 7);
  ctx.strokeStyle = '#452817';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-13, -3.5, 26, 7);

  ctx.fillStyle = '#3b2514';
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawActiveMerchants(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  settlement: SettlementState,
  elapsedSec: number,
): void {
  if (settlement.merchants.overland) {
    const roadPt = findRoadSpotNear(
      map,
      map.landmarks.roadCenter.x,
      map.landmarks.roadCenter.y,
    );
    drawOverlandWagon(
      ctx,
      roadPt.x,
      roadPt.y,
      settlement.merchants.overland.isWinterSled,
      elapsedSec,
    );
  }

  if (settlement.merchants.river) {
    const pier = settlement.buildings.find(
      (b) => b.typeId === 'river_pier' && b.status === 'completed',
    );
    if (pier) {
      const side = detectPierWaterSide(map, pier.x, pier.y, pier.width, pier.height);
      const boatX =
        side === 'east'
          ? (pier.x + pier.width + 0.65) * TILE_SIZE
          : (pier.x - 0.65) * TILE_SIZE;
      const boatY = (pier.y + pier.height * 0.5) * TILE_SIZE;
      drawRiverLadya(ctx, boatX, boatY, elapsedSec);
    } else {
      const port = map.landmarks.portSite;
      drawRiverLadya(ctx, (port.x + 2.5) * TILE_SIZE, (port.y + 0.5) * TILE_SIZE, elapsedSec);
    }
  }
}
