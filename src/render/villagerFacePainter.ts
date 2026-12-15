import { resolvePhenotypeFromGenes } from '../sim/genetics';
import type { Villager } from '../sim/villagers';
import { VILLAGER_INK, drawBraids, drawHeadgearBack } from './villagerPropsPainter';

function drawFaceShapePath(
  ctx: CanvasRenderingContext2D,
  faceShape: 'square' | 'oval' | 'sharp',
): void {
  ctx.beginPath();
  if (faceShape === 'square') {
    ctx.moveTo(-6.1, -13.2);
    ctx.quadraticCurveTo(0, -18.2, 6.1, -13.2);
    ctx.lineTo(6.0, -7.8);
    ctx.quadraticCurveTo(4.8, -5.1, 0, -5.0);
    ctx.quadraticCurveTo(-4.8, -5.1, -6.0, -7.8);
    ctx.closePath();
  } else if (faceShape === 'sharp') {
    ctx.moveTo(-5.8, -13.2);
    ctx.quadraticCurveTo(0, -18.0, 5.8, -13.2);
    ctx.lineTo(4.9, -8.3);
    ctx.quadraticCurveTo(2.4, -5.2, 0, -4.7);
    ctx.quadraticCurveTo(-2.4, -5.2, -4.9, -8.3);
    ctx.closePath();
  } else {
    ctx.ellipse(0, -11.2, 6.0, 6.3, 0, 0, Math.PI * 2);
  }
}

function drawNose(
  ctx: CanvasRenderingContext2D,
  noseType: 'aquiline' | 'broad' | 'straight',
  look: number,
): void {
  ctx.strokeStyle = '#6f4b36';
  ctx.lineWidth = noseType === 'broad' ? 1.15 : 0.9;
  ctx.beginPath();
  if (noseType === 'aquiline') {
    ctx.moveTo(look * 0.9, -12.0);
    ctx.quadraticCurveTo(look * 1.45 + 0.85, -10.5, look * 0.85, -9.4);
  } else if (noseType === 'broad') {
    ctx.moveTo(look * 0.9, -11.8);
    ctx.lineTo(look * 0.9, -9.6);
    ctx.moveTo(-1.0 + look * 0.9, -9.5);
    ctx.lineTo(1.0 + look * 0.9, -9.5);
  } else {
    ctx.moveTo(look * 0.9, -11.9);
    ctx.lineTo(look * 0.95, -9.6);
  }
  ctx.stroke();
}

export function drawVillagerGeneticHead(
  ctx: CanvasRenderingContext2D,
  v: Villager,
  effectiveHairColor: string,
  hasScar: boolean,
  hasLostEye: boolean,
): void {
  const app = v.appearance;
  const phenotype = v.genes ? resolvePhenotypeFromGenes(v.genes) : null;
  const faceShape = phenotype?.faceShape ?? 'oval';
  const noseType = phenotype?.noseType ?? 'straight';
  const eyeShape = phenotype?.eyeShape ?? 'almond';
  const eyeColor = phenotype?.eyeColor ?? app.eyeColor ?? '#1e1610';

  if (v.equipment.helmet !== 'helmet') drawHeadgearBack(ctx, v);

  const hairStyle = app.hairStyle ?? (v.gender === 'female' ? 'braided' : 'short');
  if (v.gender === 'female' || hairStyle === 'long' || hairStyle === 'braided' || hairStyle === 'wavy') {
    ctx.fillStyle = effectiveHairColor;
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(0, -10.8, hairStyle === 'wavy' ? 7.7 : 7.1, hairStyle === 'long' ? 7.2 : 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (v.gender === 'female' || hairStyle === 'braided') drawBraids(ctx, effectiveHairColor);
  }

  ctx.fillStyle = app.skinTone;
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.45;
  drawFaceShapePath(ctx, faceShape);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(186, 98, 74, 0.22)';
  ctx.beginPath();
  ctx.arc(-2.9, -10.0, 1.35, 0, Math.PI * 2);
  ctx.arc(2.9, -10.0, 1.35, 0, Math.PI * 2);
  ctx.fill();

  if (hairStyle !== 'shaved') {
    ctx.fillStyle = effectiveHairColor;
    ctx.beginPath();
    ctx.arc(0, -12.9, hairStyle === 'wavy' ? 6.1 : 5.8, Math.PI * 1.06, -Math.PI * 0.06);
    ctx.closePath();
    ctx.fill();
  }

  const look = v.facing * 0.7;
  const eyeW = eyeShape === 'wide' ? 1.65 : 1.4;
  const eyeH = eyeShape === 'stern' ? 1.15 : eyeShape === 'wide' ? 1.75 : 1.4;
  ctx.fillStyle = eyeColor;
  ctx.fillRect(-2.8 + look, -12.1, eyeW, eyeH);
  if (!hasLostEye) {
    ctx.fillRect(1.2 + look, -12.1, eyeW, eyeH);
  } else {
    ctx.strokeStyle = '#1d1612';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-4.8, -14.2);
    ctx.lineTo(5.2, -10.5);
    ctx.stroke();
    ctx.fillStyle = '#231a15';
    ctx.beginPath();
    ctx.ellipse(2.0 + look, -11.4, 1.8, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#332418';
  ctx.lineWidth = eyeShape === 'stern' ? 1.15 : 0.85;
  ctx.beginPath();
  if (eyeShape === 'stern') {
    ctx.moveTo(-3.2 + look, -13.5);
    ctx.lineTo(-0.8 + look, -12.9);
    ctx.moveTo(0.8 + look, -12.9);
    ctx.lineTo(3.2 + look, -13.5);
  } else if (eyeShape === 'wide') {
    ctx.moveTo(-3.2 + look, -13.1);
    ctx.quadraticCurveTo(-2.0 + look, -14.1, -0.9 + look, -13.2);
    ctx.moveTo(0.9 + look, -13.2);
    ctx.quadraticCurveTo(2.0 + look, -14.1, 3.2 + look, -13.1);
  } else {
    ctx.moveTo(-3.1 + look, -13.1);
    ctx.lineTo(-1.0 + look, -13.3);
    ctx.moveTo(1.0 + look, -13.3);
    ctx.lineTo(3.1 + look, -13.1);
  }
  ctx.stroke();

  if (hasScar) {
    ctx.strokeStyle = '#9e2e2a';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-3.4 + look * 0.4, -13.6);
    ctx.lineTo(-0.6 + look * 0.4, -8.8);
    ctx.stroke();
  }

  drawNose(ctx, noseType, look);

  if (app.hasBeard) {
    ctx.fillStyle = effectiveHairColor;
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-4.8, -9.0);
    ctx.quadraticCurveTo(0, app.beardStyle === 0 ? -2.6 : app.beardStyle === 1 ? -4.4 : -3.4, 4.8, -9.0);
    ctx.quadraticCurveTo(0, -7.1, -4.8, -9.0);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = effectiveHairColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2.6 + look * 0.5, -8.7);
    ctx.quadraticCurveTo(look * 0.5, -9.5, 2.6 + look * 0.5, -8.7);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#684330';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-1.5 + look, -8.0);
    ctx.quadraticCurveTo(look, -7.5, 1.5 + look, -8.0);
    ctx.stroke();
  }
}
