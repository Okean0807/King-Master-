import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { VILLAGER_NEEDS_RULES } from '../data/villagersConfig';
import { TILE_SIZE } from '../data/worldConfig';
import { isTileFlooded } from '../sim/disasters';
import type { WorldMap } from '../sim/mapGen';
import type { BuildingInstance, SettlementState } from '../sim/settlement';
import type { Villager } from '../sim/villagers';
import { drawBattleBrothersFigure } from './villagerSpritePainter';

type WarningKind = 'hunger' | 'warmth' | 'energy' | 'mood';

function getMostUrgentWarning(v: Villager): WarningKind | null {
  const th = VILLAGER_NEEDS_RULES.criticalThreshold;
  let worst: WarningKind | null = null;
  let minVal: number = th;
  if (v.needs.hunger < minVal) {
    minVal = v.needs.hunger;
    worst = 'hunger';
  }
  if (v.needs.warmth < minVal) {
    minVal = v.needs.warmth;
    worst = 'warmth';
  }
  if (v.needs.energy < minVal) {
    minVal = v.needs.energy;
    worst = 'energy';
  }
  if (v.needs.mood < minVal) {
    worst = 'mood';
  }
  return worst;
}

function drawNeedWarningIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: WarningKind,
  elapsedSec: number,
  zoom: number,
): void {
  const s = Math.min(1, 1.45 / Math.max(1, zoom));
  const bob = Math.sin(elapsedSec * 5.2) * 1.1 * s;
  const cy = y - 16.5 - 3 * s + bob;

  ctx.save();
  ctx.translate(x, cy);
  ctx.scale(s, s);
  ctx.fillStyle = kind === 'warmth' ? '#254a68' : kind === 'hunger' ? '#7a2c22' : '#5e441d';
  ctx.strokeStyle = '#f3e5c8';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#fff3d6';
  ctx.fillStyle = '#fff3d6';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';

  if (kind === 'hunger') {
    ctx.beginPath();
    ctx.arc(0, 0.5, 3, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-3.2, -0.3);
    ctx.lineTo(3.2, -0.3);
    ctx.stroke();
  } else if (kind === 'warmth') {
    ctx.beginPath();
    ctx.moveTo(0, -3.2);
    ctx.lineTo(0, 3.2);
    ctx.moveTo(-2.8, -1.6);
    ctx.lineTo(2.8, 1.6);
    ctx.moveTo(-2.8, 1.6);
    ctx.lineTo(2.8, -1.6);
    ctx.stroke();
  } else if (kind === 'energy') {
    ctx.beginPath();
    ctx.arc(-0.4, 0, 2.8, Math.PI * 0.3, Math.PI * 1.7);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -2.8);
    ctx.lineTo(0, 0.6);
    ctx.stroke();
    ctx.fillRect(-0.7, 1.8, 1.4, 1.4);
  }
  ctx.restore();
}

export function isVillagerHiddenUnderOpaqueRoof(
  v: Villager,
  buildings: readonly BuildingInstance[],
  roofVisibleMap: ReadonlyMap<string, number>,
): boolean {
  if (v.isIndoors && v.homeId) {
    const roofAlpha = roofVisibleMap.get(v.homeId) ?? 1;
    if (roofAlpha >= 0.65) {
      return true;
    }
  }
  for (const b of buildings) {
    if (b.status !== 'completed' || !BUILDINGS_CONFIG[b.typeId]?.hasRoof) continue;
    if (v.x >= b.x + 0.15 && v.x <= b.x + b.width - 0.15 && v.y >= b.y + 0.15 && v.y <= b.y + b.height - 0.15) {
      const roofAlpha = roofVisibleMap.get(b.id) ?? 1;
      if (roofAlpha >= 0.65) {
        return true;
      }
    }
  }
  return false;
}

function drawFloodFootRipples(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  simTimeSec: number,
  seedOffset: number,
): void {
  const cy = py + 12.2;
  ctx.save();
  ctx.fillStyle = 'rgba(220, 244, 255, 0.24)';
  ctx.strokeStyle = 'rgba(240, 250, 255, 0.72)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.ellipse(px, cy, 7.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 2; i += 1) {
    const phase = (simTimeSec * 1.15 + seedOffset * 0.37 + i * 0.5) % 1;
    const rx = 5.2 + phase * 11.8;
    const ry = 2.1 + phase * 4.8;
    const alpha = (1 - phase) * 0.82;
    ctx.strokeStyle = `rgba(244, 252, 255, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.45 - phase * 0.45;
    ctx.beginPath();
    ctx.ellipse(px, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export class VillagerRenderer {
  public drawVillagers(
    ctx: CanvasRenderingContext2D,
    map: WorldMap,
    settlement: SettlementState,
    selectedVillagerId: string | null,
    roofVisibleMap: ReadonlyMap<string, number>,
    elapsedSec: number,
    simTimeSec: number,
    zoom: number,
    minTx: number,
    maxTx: number,
    minTy: number,
    maxTy: number,
  ): void {
    const villagers = settlement.villagers;
    const buildings = settlement.buildings;
    const visible: Villager[] = [];
    for (const v of villagers) {
      if (v.x < minTx - 2 || v.x > maxTx + 2 || v.y < minTy - 2 || v.y > maxTy + 2) {
        continue;
      }
      if (isVillagerHiddenUnderOpaqueRoof(v, buildings, roofVisibleMap)) {
        continue;
      }
      visible.push(v);
    }

    visible.sort((a, b) => a.y - b.y);

    for (const v of visible) {
      const px = v.x * TILE_SIZE;
      const py = v.y * TILE_SIZE;
      const isSelected = v.id === selectedVillagerId;
      const inFlood = !v.isIndoors && isTileFlooded(map, settlement, Math.floor(v.x), Math.floor(v.y));

      if (inFlood) {
        drawFloodFootRipples(ctx, px, py, simTimeSec, v.homeSlot + 1);
      }

      if (isSelected) {
        ctx.save();
        ctx.strokeStyle = '#f2c568';
        ctx.fillStyle = 'rgba(242, 197, 104, 0.24)';
        ctx.lineWidth = Math.max(1.5, 2.2 / zoom);
        ctx.beginPath();
        ctx.ellipse(px, py + 13.5, 13.5, 5.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const moving = Math.hypot(v.targetX - v.x, v.targetY - v.y) > 0.14;
      const bob = moving ? -Math.abs(Math.sin(v.walkPhase)) * 1.8 : 0;
      const cappedElapsed = elapsedSec * 1.0;
      const swing =
        v.activity === 'building' || v.activity === 'working'
          ? Math.sin(cappedElapsed * 5.2 + v.homeSlot) * 0.34
          : moving
            ? Math.sin(v.walkPhase) * 0.15
            : 0;

      const isChild = v.age < 14;
      const figureScale = isChild ? 0.58 : 0.86;

      ctx.save();
      ctx.translate(px, py);
      drawBattleBrothersFigure(ctx, v, {
        scale: figureScale,
        showShadow: !v.isIndoors && !inFlood,
        bobOffset: bob,
        toolSwing: swing,
        walkPhase: v.walkPhase,
        isMoving: moving,
      });
      ctx.restore();

      const warning = getMostUrgentWarning(v);
      if (warning) {
        drawNeedWarningIcon(ctx, px, py - 6, warning, elapsedSec, zoom);
      }

      // Show crisp screen-sized name label when selected or at zoom >= 1.6x
      if (isSelected || zoom >= 1.6) {
        const invZ = 1 / zoom;
        ctx.save();
        ctx.translate(px, py + 16.5);
        ctx.scale(invZ, invZ);
        ctx.font = '600 11px "Manrope", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const textW = ctx.measureText(v.name).width + 12;
        ctx.fillStyle = isSelected ? 'rgba(28, 20, 12, 0.94)' : 'rgba(20, 14, 9, 0.82)';
        ctx.strokeStyle = isSelected ? 'rgba(232, 184, 88, 0.92)' : 'rgba(98, 86, 72, 0.65)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(-textW * 0.5, 2, textW, 17, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isSelected ? '#f6d17c' : '#efe3cc';
        ctx.fillText(v.name, 0, 10.8);
        ctx.restore();
      }
    }
  }
}

export function pickVillagerAtWorld(
  villagers: readonly Villager[],
  buildings: readonly BuildingInstance[],
  roofVisibleMap: ReadonlyMap<string, number>,
  worldPxX: number,
  worldPxY: number,
  zoom: number,
): Villager | null {
  const hitRadiusPx = Math.max(14, 22 / Math.sqrt(zoom));
  let best: Villager | null = null;
  let bestDist = hitRadiusPx;

  for (const v of villagers) {
    if (isVillagerHiddenUnderOpaqueRoof(v, buildings, roofVisibleMap)) {
      continue;
    }
    const vx = v.x * TILE_SIZE;
    const vy = v.y * TILE_SIZE - 3;
    const d = Math.hypot(worldPxX - vx, worldPxY - vy);
    if (d < bestDist) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}
