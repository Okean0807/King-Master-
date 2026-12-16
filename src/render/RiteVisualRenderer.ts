import { TILE_SIZE } from '../data/worldConfig';
import type { SettlementState } from '../sim/settlement';

export function drawCommunityRitesAndGraves(
  ctx: CanvasRenderingContext2D,
  settlement: SettlementState,
  elapsedSec: number,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
): void {
  const graves = settlement.gravestones ?? [];
  for (const g of graves) {
    if (g.x < minTx - 2 || g.x > maxTx + 2 || g.y < minTy - 2 || g.y > maxTy + 2) continue;
    const px = g.x * TILE_SIZE + TILE_SIZE * 0.5;
    const py = g.y * TILE_SIZE + TILE_SIZE * 0.5;

    ctx.save();
    ctx.fillStyle = 'rgba(42, 34, 24, 0.35)';
    ctx.beginPath();
    ctx.ellipse(px, py + 7, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (g.religion === 'christian') {
      ctx.fillStyle = '#8b867d';
      ctx.fillRect(px - 2, py - 10, 4, 16);
      ctx.fillRect(px - 6, py - 6, 12, 3);
    } else {
      // Pagan stone cairn
      ctx.fillStyle = '#736d64';
      ctx.beginPath();
      ctx.arc(px, py + 2, 7, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8f897e';
      ctx.fillRect(px - 2, py - 8, 4, 8);
    }
    ctx.restore();
  }

  const rites = settlement.activeRites ?? [];
  for (const r of rites) {
    if (r.x < minTx - 4 || r.x > maxTx + 4 || r.y < minTy - 4 || r.y > maxTy + 4) continue;
    const px = r.x * TILE_SIZE;
    const py = r.y * TILE_SIZE;

    ctx.save();
    if (r.kind === 'fair_tents') {
      const tentColors = ['#a63228', '#2f5d84', '#c28b2c'];
      for (let i = 0; i < 3; i += 1) {
        const tx = px + (i - 1) * 34;
        ctx.fillStyle = tentColors[i]!;
        ctx.beginPath();
        ctx.moveTo(tx - 13, py + 12);
        ctx.lineTo(tx, py - 10);
        ctx.lineTo(tx + 13, py + 12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#24180f';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (r.kind === 'wedding_feast') {
      ctx.fillStyle = '#704926';
      ctx.fillRect(px - 22, py - 5, 44, 10);
      ctx.fillStyle = '#e7d8ba';
      ctx.fillRect(px - 20, py - 3, 40, 6);
      const glow = 0.55 + 0.2 * Math.sin(elapsedSec * 5);
      ctx.fillStyle = `rgba(245, 175, 65, ${glow.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px - 24, py, 5, 0, Math.PI * 2);
      ctx.arc(px + 24, py, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Thing assembly circle
      ctx.strokeStyle = 'rgba(229, 190, 117, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
