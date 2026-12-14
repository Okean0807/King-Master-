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
  drawBraids,
  drawHeadgear,
  drawHeadgearBack,
  drawHunterQuiver,
  drawRoleTool,
  drawShoulderLog,
  shouldCarryTimberLog,
} from './villagerPropsPainter';

export interface FigureDrawOptions {
  readonly scale: number;
  readonly showShadow?: boolean;
  readonly bobOffset?: number;
  readonly toolSwing?: number;
  readonly walkPhase?: number;
  readonly isMoving?: boolean;
  readonly isPortrait?: boolean;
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
  } = options;
  const app = v.appearance;
  const tool = VILLAGER_ROLES[v.role]?.tool ?? 'stave';
  const carryingLog = shouldCarryTimberLog(v, isMoving, isPortrait);

  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft oval ground shadow beneath boots
  if (showShadow) {
    ctx.fillStyle = 'rgba(15, 11, 7, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 15.6, 9.8, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawLegs(ctx, walkPhase, isMoving);
  ctx.translate(0, bobOffset);

  if (v.role === 'hunter') {
    ctx.save();
    if (v.facing < 0) ctx.scale(-1, 1);
    drawHunterQuiver(ctx);
    ctx.restore();
  }

  // Broad shoulders & textured medieval tunic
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

  // Fabric folds & neckline shading
  ctx.strokeStyle = 'rgba(24, 17, 11, 0.38)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(0, -5.0);
  ctx.lineTo(0, 0.4);
  ctx.moveTo(-4.6, -1.0);
  ctx.lineTo(-5.2, 8.6);
  ctx.moveTo(4.6, -1.0);
  ctx.lineTo(5.2, 8.6);
  ctx.stroke();

  if (v.role === 'smith') {
    ctx.fillStyle = '#3d2c20';
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-5.2, -2.0, 10.4, 11.4, 1.5);
    ctx.fill();
    ctx.stroke();
  }

  drawTorsoArmor(ctx, v.equipment.armor);

  // Leather belt & forged buckle
  ctx.fillStyle = '#3a2718';
  ctx.fillRect(-8.8, 3.4, 17.6, 2.7);
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 0.9;
  ctx.strokeRect(-8.8, 3.4, 17.6, 2.7);
  ctx.fillStyle = v.estate === 'edeling' ? '#dfa944' : '#95999d';
  ctx.fillRect(-1.8, 3.1, 3.6, 3.3);
  ctx.strokeRect(-1.8, 3.1, 3.6, 3.3);

  // Expressive warm fur cloak & collar when hasWarmClothes = true
  if (v.hasWarmClothes) {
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
  }

  // Hood / kerchief backdrop drawn behind face (skipped under iron helmet)
  if (v.equipment.helmet !== 'helmet') {
    drawHeadgearBack(ctx, v);
  }

  // Head, hair/braids, expressive eyes & mustache/beard
  if (v.gender === 'female') {
    ctx.fillStyle = app.hairColor;
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(0, -10.8, 7.3, 6.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawBraids(ctx, app.hairColor);
  }

  ctx.fillStyle = app.skinTone;
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.arc(0, -11.2, 6.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(186, 98, 74, 0.22)';
  ctx.beginPath();
  ctx.arc(-2.9, -10.0, 1.4, 0, Math.PI * 2);
  ctx.arc(2.9, -10.0, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = app.hairColor;
  ctx.beginPath();
  ctx.arc(0, -12.8, 5.9, Math.PI * 1.06, -Math.PI * 0.06);
  ctx.closePath();
  ctx.fill();

  const look = v.facing * 0.7;
  ctx.fillStyle = '#1e1610';
  ctx.fillRect(-2.7 + look, -12.1, 1.4, 1.5);
  ctx.fillRect(1.3 + look, -12.1, 1.4, 1.5);
  ctx.strokeStyle = '#332418';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-3.1 + look, -13.1);
  ctx.lineTo(-1.0 + look, -13.3);
  ctx.moveTo(1.0 + look, -13.3);
  ctx.lineTo(3.1 + look, -13.1);
  ctx.stroke();

  if (app.hasBeard) {
    ctx.fillStyle = app.hairColor;
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-4.8, -9.2);
    ctx.quadraticCurveTo(0, app.beardStyle === 0 ? -3.0 : -4.4, 4.8, -9.2);
    ctx.quadraticCurveTo(0, -7.2, -4.8, -9.2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = app.hairColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2.6 + look * 0.5, -8.8);
    ctx.quadraticCurveTo(look * 0.5, -9.6, 2.6 + look * 0.5, -8.8);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#684330';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-1.5 + look, -8.2);
    ctx.quadraticCurveTo(look, -7.7, 1.5 + look, -8.2);
    ctx.stroke();
  }

  if (v.equipment.helmet === 'helmet') {
    drawIronHelmet(ctx);
  } else {
    drawHeadgear(ctx, v);
  }

  ctx.save();
  if (v.facing < 0) ctx.scale(-1, 1);
  if (carryingLog) {
    drawShoulderLog(ctx, bobOffset);
  } else {
    if (v.equipment.shield === 'roundShield') {
      drawOffhandRoundShield(ctx, v.estate);
    }
    if (v.equipment.weapon) {
      drawEquippedWeapon(ctx, v.equipment.weapon, toolSwing);
    } else {
      drawRoleTool(ctx, tool, toolSwing);
    }
  }
  ctx.restore();

  ctx.restore();
}
