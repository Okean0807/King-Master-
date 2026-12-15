import { SAXONY_NODES } from '../data/saxonyMapConfig';
import { getEffectiveNodeIntel } from '../sim/espionage';
import type { WorldMapState } from '../sim/worldTick';

export function drawWorldMapFogOfWar(
  ctx: CanvasRenderingContext2D,
  worldMap: WorldMapState,
  currentDay: number,
  cap: { readonly x: number; readonly y: number },
): void {
  ctx.save();
  for (const cfg of SAXONY_NODES) {
    if (cfg.id === 'player_capital') continue;
    const intel = getEffectiveNodeIntel(worldMap, cfg.id, currentDay);
    if (intel.level === 'scouted') continue;

    const radius = intel.level === 'unknown' ? 92 : 66;
    const alphaCore = intel.level === 'unknown' ? 0.58 : 0.24;
    const alphaMid = intel.level === 'unknown' ? 0.36 : 0.12;

    const grad = ctx.createRadialGradient(cfg.x, cfg.y, radius * 0.16, cfg.x, cfg.y, radius);
    grad.addColorStop(0, `rgba(42, 33, 23, ${alphaCore})`);
    grad.addColorStop(0.62, `rgba(62, 48, 32, ${alphaMid})`);
    grad.addColorStop(1, 'rgba(62, 48, 32, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cfg.x, cfg.y, radius, 0, Math.PI * 2);
    ctx.fill();

    if (intel.level === 'unknown') {
      ctx.fillStyle = 'rgba(218, 198, 158, 0.34)';
      ctx.font = 'bold 11px serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', cfg.x, cfg.y - 16);
    }
  }
  // Keep player capital crisp
  ctx.fillStyle = 'rgba(0,0,0,0)';
  ctx.fillRect(cap.x, cap.y, 0, 0);
  ctx.restore();
}
