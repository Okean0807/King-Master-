import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import { getDayNightState } from '../sim/dayNight';
import { getActiveDisaster, getWeather } from '../sim/disasterTypes';
import type { BuildingInstance, SettlementState } from '../sim/settlement';

export { drawFloodWaterOverlay, drawWorldDisasterEffects } from './disasterWorldPainter';

const HEARTH_TYPES = new Set(['langhaus', 'mead_hall', 'pfalz', 'brewery_tavern', 'garrison_house']);
const FORGE_TYPES = new Set(['hearth_shrine', 'smithy', 'armory', 'mint', 'charcoal_pit']);
const TORCH_TYPES = new Set(['gate', 'watchtower', 'bergfried']);

function pseudoRand(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function getBuildingLightSpec(b: BuildingInstance): { readonly radius: number; readonly rgb: string; readonly alpha: number } | null {
  if (b.status !== 'completed') return null;
  if (FORGE_TYPES.has(b.typeId)) return { radius: 96, rgb: '255, 148, 52', alpha: 0.42 };
  if (HEARTH_TYPES.has(b.typeId)) return { radius: 88, rgb: '255, 174, 78', alpha: 0.34 };
  if (TORCH_TYPES.has(b.typeId)) return { radius: 74, rgb: '255, 188, 92', alpha: 0.38 };
  return null;
}

export function drawDayNightAndWeatherOverlay(
  ctx: CanvasRenderingContext2D,
  settlement: SettlementState,
  season: SeasonId,
  dayProgress: number,
  simTimeSec: number,
  viewWidth: number,
  viewHeight: number,
  camX: number,
  camY: number,
  zoom: number,
): void {
  const dayNight = getDayNightState(season, dayProgress);
  const weather = getWeather(settlement);
  const disaster = getActiveDisaster(settlement);

  // 1. Atmospheric time-of-day tint (readable blue twilight at night, warm amber at dawn/dusk)
  if (dayNight.darkness > 0.01) {
    const nightAlpha = Math.min(0.49, dayNight.darkness * 0.48);
    ctx.fillStyle = `rgba(10, 20, 48, ${nightAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
  }
  if (dayNight.warmTintAlpha > 0.01) {
    ctx.fillStyle = `rgba(224, 126, 56, ${dayNight.warmTintAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
  }

  // 2. Warm radialGradient light pools from hearths, shrines, forges, torches & wildfire
  const glowStrength = dayNight.hearthGlowIntensity;
  const hasWildfire = disaster?.id === 'wildfire' && disaster.burningTiles.length > 0;
  if (glowStrength > 0.05 || hasWildfire) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (glowStrength > 0.05) {
      for (let i = 0; i < settlement.buildings.length; i += 1) {
        const b = settlement.buildings[i];
        const spec = getBuildingLightSpec(b);
        if (!spec) continue;
        const wx = (b.x + b.width * 0.5) * TILE_SIZE;
        const wy = (b.y + b.height * 0.5) * TILE_SIZE;
        const sx = (wx - camX) * zoom + viewWidth * 0.5;
        const sy = (wy - camY) * zoom + viewHeight * 0.5;
        const flicker = 0.92 + Math.sin(simTimeSec * 4.2 + i * 1.9) * 0.08;
        const r = spec.radius * zoom * flicker;
        if (sx + r < 0 || sx - r > viewWidth || sy + r < 0 || sy - r > viewHeight) continue;
        const grad = ctx.createRadialGradient(sx, sy, r * 0.08, sx, sy, r);
        grad.addColorStop(0, `rgba(${spec.rgb}, ${(spec.alpha * glowStrength).toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(${spec.rgb}, ${(spec.alpha * 0.35 * glowStrength).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${spec.rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (hasWildfire && disaster) {
      for (let i = 0; i < disaster.burningTiles.length; i += 1) {
        const t = disaster.burningTiles[i];
        const sx = ((t.x + 0.5) * TILE_SIZE - camX) * zoom + viewWidth * 0.5;
        const sy = ((t.y + 0.5) * TILE_SIZE - camY) * zoom + viewHeight * 0.5;
        const r = (70 + t.intensity * 35) * zoom;
        if (sx + r < 0 || sx - r > viewWidth || sy + r < 0 || sy - r > viewHeight) continue;
        const grad = ctx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
        grad.addColorStop(0, `rgba(255, 134, 42, ${(0.38 * t.intensity).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 134, 42, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 3. Weather particles (strictly driven by simTimeSec -> freezes when paused!)
  if (weather === 'rain') {
    ctx.fillStyle = 'rgba(26, 40, 56, 0.13)';
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.strokeStyle = 'rgba(182, 214, 238, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    const count = Math.min(130, Math.round((viewWidth * viewHeight) / 7500));
    for (let i = 0; i < count; i += 1) {
      const speed = 260 + (i % 4) * 55;
      const x = (pseudoRand(i * 5 + 1) * viewWidth - simTimeSec * 45 + viewWidth * 4) % viewWidth;
      const y = (pseudoRand(i * 5 + 2) * viewHeight + simTimeSec * speed) % viewHeight;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 13);
    }
    ctx.stroke();
  } else if (weather === 'snowstorm') {
    ctx.fillStyle = 'rgba(188, 208, 226, 0.16)';
    ctx.fillRect(0, 0, viewWidth, viewHeight);
    ctx.fillStyle = 'rgba(238, 246, 252, 0.72)';
    const count = Math.min(150, Math.round((viewWidth * viewHeight) / 6500));
    for (let i = 0; i < count; i += 1) {
      const fall = 95 + (i % 5) * 28;
      const drift = 110 + (i % 3) * 35;
      const x = (pseudoRand(i * 7 + 1) * viewWidth - simTimeSec * drift + viewWidth * 6) % viewWidth;
      const y = (pseudoRand(i * 7 + 2) * viewHeight + simTimeSec * fall) % viewHeight;
      const r = 1.4 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
