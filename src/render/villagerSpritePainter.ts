import { VILLAGER_ROLES } from '../data/villagersConfig';
import type { Villager } from '../sim/villagers';
import {
  drawEquippedWeapon,
  drawIronHelmet,
  drawOffhandRoundShield,
  drawTorsoArmor,
} from './villagerEquipmentPainter';
import {
  VILLAGER_INK,
  drawHeadgear,
  drawHunterQuiver,
  drawRoleTool,
  drawShoulderLog,
  shouldCarryTimberLog,
} from './villagerPropsPainter';
import { drawVillagerGeneticHead } from './villagerFacePainter';
import { GRAYING_AGE_THRESHOLD } from '../data/traitsPerksConfig';
import type { UnitSpriteKey } from '../data/spritesConfig';
import { drawSpriteOrFallback } from './spriteLoader';

export interface FigureDrawOptions {
  readonly scale: number;
  readonly showShadow?: boolean;
  readonly bobOffset?: number;
  readonly toolSwing?: number;
  readonly walkPhase?: number;
  readonly isMoving?: boolean;
  readonly isPortrait?: boolean;
  readonly isMounted?: boolean;
}

function drawLegs(ctx: CanvasRenderingContext2D, walkPhase: number, isMoving: boolean): void {
  const step = isMoving ? Math.sin(walkPhase) * 2.8 : 0;
  const liftL = isMoving ? Math.max(0, -Math.cos(walkPhase)) * 1.4 : 0;
  const liftR = isMoving ? Math.max(0, Math.cos(walkPhase)) * 1.4 : 0;

  const drawBoot = (x: number, y: number) => {
    ctx.fillStyle = '#473a2e';
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.roundRect(x - 2.3, 7.2, 4.6, Math.max(3.5, y - 6.8), 1.6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2c1f15';
    ctx.beginPath();
    ctx.ellipse(x + 0.4, y + 0.5, 3.0, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  drawBoot(-3.5 + step * 0.55, 14.2 - liftL);
  drawBoot(3.5 - step * 0.55, 14.2 - liftR);
}

export function drawBattleBrothersFigure(
  ctx: CanvasRenderingContext2D,
  v: Villager,
  options: FigureDrawOptions,
): void {
  const {
    scale,
    showShadow = true,
    bobOffset = 0,
    toolSwing = 0,
    walkPhase = 0,
    isMoving = false,
    isPortrait = false,
    isMounted = false,
  } = options;
  const app = v.appearance;
  const tool = VILLAGER_ROLES[v.role]?.tool ?? 'stave';
  const carryingLog = shouldCarryTimberLog(v, isMoving, isPortrait);

  const buildScaleX = app.build === 'lean' ? 0.9 : app.build === 'stocky' ? 1.12 : 1;
  const effectiveHairColor = v.age >= GRAYING_AGE_THRESHOLD ? '#a8a49c' : app.hairColor;
  const hasScar = Boolean(v.injuries?.some((i) => i.id === 'facial_scar'));
  const hasLostEye = Boolean(v.injuries?.some((i) => i.id === 'lost_eye'));

  ctx.save();
  ctx.scale(scale * buildScaleX, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft oval ground shadow beneath boots or mount
  if (showShadow) {
    ctx.fillStyle = 'rgba(15, 11, 7, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, isMounted ? 18.2 : 15.6, isMounted ? 14.5 : 9.8, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isMounted) {
    ctx.save();
    if (v.facing < 0) ctx.scale(-1, 1);
    drawSpriteOrFallback(ctx, 'animal:warhorse', -16, 0, 32, 22, () => {
      ctx.fillStyle = '#5a3b23';
      ctx.strokeStyle = VILLAGER_INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 10, 12.5, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7, 7);
      ctx.lineTo(13, 1);
      ctx.lineTo(16, 4);
      ctx.lineTo(11, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
    ctx.translate(0, -5 + bobOffset);
  } else {
    drawLegs(ctx, walkPhase, isMoving);
    ctx.translate(0, bobOffset);
  }

  if (v.role === 'hunter') {
    ctx.save();
    if (v.facing < 0) ctx.scale(-1, 1);
    drawHunterQuiver(ctx);
    ctx.restore();
  }

  const bodyKey: UnitSpriteKey = v.gender === 'female' ? 'unit:body:female' : 'unit:body:male';
  const drewBodyPng = drawSpriteOrFallback(
    ctx, bodyKey, -16, -20, 32, 36,
    () => {
      // Broad shoulders & textured medieval tunic
      drawSpriteOrFallback(ctx, 'unit:clothes:tunic', -14, -10, 28, 24, () => {
        ctx.fillStyle = app.tunicColor;
        ctx.strokeStyle = VILLAGER_INK;
        ctx.lineWidth = 1.55;
        ctx.beginPath();
        ctx.moveTo(-8.8, 9.5);
        ctx.quadraticCurveTo(-10.6, -1.5, -7.2, -5.6);
        ctx.lineTo(7.2, -5.6);
        ctx.quadraticCurveTo(10.6, -1.5, 8.8, 9.5);
        ctx.quadraticCurveTo(0, 11.2, -8.8, 9.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(24, 17, 11, 0.38)';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(0, -5.0); ctx.lineTo(0, 0.4);
        ctx.moveTo(-4.6, -1.0); ctx.lineTo(-5.2, 8.6);
        ctx.moveTo(4.6, -1.0); ctx.lineTo(5.2, 8.6);
        ctx.stroke();
      });
      if (v.role === 'smith') {
        ctx.fillStyle = '#3d2c20';
        ctx.strokeStyle = VILLAGER_INK;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(-5.2, -2.0, 10.4, 11.4, 1.5);
        ctx.fill();
        ctx.stroke();
      }
    },
    { flipX: v.facing < 0 },
  );

  const armorKey: UnitSpriteKey | null =
    v.equipment.armor === 'gambeson'
      ? 'unit:armor:gambeson'
      : v.equipment.armor === 'chainmail'
        ? 'unit:armor:chainmail'
        : null;
  if (armorKey) {
    drawSpriteOrFallback(ctx, armorKey, -14, -10, 28, 24, () => drawTorsoArmor(ctx, v.equipment.armor), {
      flipX: v.facing < 0,
    });
  }

  if (!drewBodyPng) {
    ctx.fillStyle = '#3a2718';
    ctx.fillRect(-8.8, 3.4, 17.6, 2.7);
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-8.8, 3.4, 17.6, 2.7);
    ctx.fillStyle = v.estate === 'edeling' ? '#dfa944' : '#95999d';
    ctx.fillRect(-1.8, 3.1, 3.6, 3.3);
    ctx.strokeRect(-1.8, 3.1, 3.6, 3.3);
  }

  if (v.hasWarmClothes) {
    drawSpriteOrFallback(ctx, 'unit:clothes:cloak', -15, -10, 30, 24, () => {
      ctx.fillStyle = app.cloakColor;
      ctx.strokeStyle = VILLAGER_INK;
      ctx.lineWidth = 1.45;
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(side * 10.6, 8.8);
        ctx.quadraticCurveTo(side * 11.2, -3.2, side * 7.0, -6.2);
        ctx.lineTo(side * 3.0, -4.4);
        ctx.lineTo(side * 4.5, 9.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = v.estate === 'edeling' ? '#dfd2ba' : '#968369';
      ctx.beginPath();
      ctx.ellipse(0, -5.0, 9.0, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d9a84c';
      ctx.beginPath();
      ctx.arc(0, -3.9, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }, { flipX: v.facing < 0 });
  }

  if (!drewBodyPng) {
    drawVillagerGeneticHead(ctx, v, effectiveHairColor, hasScar, hasLostEye);
  }

  if (v.equipment.helmet === 'helmet') {
    drawSpriteOrFallback(ctx, 'unit:helmet:iron', -12, -23, 24, 18, () => drawIronHelmet(ctx), {
      flipX: v.facing < 0,
    });
  } else if (v.appearance.headgear !== 'none') {
    const headgearKey = `unit:helmet:${v.appearance.headgear}` as UnitSpriteKey;
    drawSpriteOrFallback(ctx, headgearKey, -12, -23, 24, 18, () => drawHeadgear(ctx, v), {
      flipX: v.facing < 0,
    });
  }

  ctx.save();
  if (v.facing < 0) ctx.scale(-1, 1);
  if (carryingLog) {
    drawShoulderLog(ctx, bobOffset);
  } else {
    if (v.equipment.shield === 'roundShield') {
      drawSpriteOrFallback(ctx, 'unit:shield:round', -17, -7, 18, 18, () => drawOffhandRoundShield(ctx, v.estate));
    }
    const weaponKey: UnitSpriteKey | null =
      v.equipment.weapon === 'spear' || v.equipment.weapon === 'sword' ||
      v.equipment.weapon === 'sax' || v.equipment.weapon === 'bow'
        ? (`unit:weapon:${v.equipment.weapon}` as UnitSpriteKey)
        : null;
    if (weaponKey && v.equipment.weapon) {
      drawSpriteOrFallback(ctx, weaponKey, 2, -20, 18, 34, () => drawEquippedWeapon(ctx, v.equipment.weapon!, toolSwing), {
        rotationRad: toolSwing,
      });
    } else {
      drawSpriteOrFallback(ctx, `unit:tool:${tool}`, 2, -16, 18, 30, () => drawRoleTool(ctx, tool, toolSwing), {
        rotationRad: toolSwing,
      });
    }
  }
  ctx.restore();

  ctx.restore();
}
