import { VILLAGER_ROLES, type ToolVisualId } from '../data/villagersConfig';
import type { Villager } from '../sim/villagers';

export interface FigureDrawOptions {
  readonly scale: number;
  readonly showShadow?: boolean;
  readonly bobOffset?: number;
  readonly toolSwing?: number;
}

function drawTool(
  ctx: CanvasRenderingContext2D,
  tool: ToolVisualId,
  swing: number,
): void {
  ctx.save();
  ctx.translate(10.5, 1.5);
  ctx.rotate(swing);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tool === 'axe') {
    ctx.strokeStyle = '#5c3c22';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(1, -11);
    ctx.stroke();
    ctx.fillStyle = '#aeb6bc';
    ctx.strokeStyle = '#23272b';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(1, -10.5);
    ctx.lineTo(7, -8.5);
    ctx.quadraticCurveTo(8, -4.5, 5.5, -2.5);
    ctx.lineTo(1, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tool === 'hammer' || tool === 'tongs') {
    ctx.strokeStyle = '#5c3c22';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0.5, -9);
    ctx.stroke();
    ctx.fillStyle = tool === 'tongs' ? '#4f555c' : '#8f969c';
    ctx.strokeStyle = '#1e2022';
    ctx.lineWidth = 1.1;
    ctx.fillRect(-4.5, -11.5, 10, 4.5);
    ctx.strokeRect(-4.5, -11.5, 10, 4.5);
  } else if (tool === 'sickle') {
    ctx.strokeStyle = '#634124';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.strokeStyle = '#c4ccd2';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-1, -4.5, 5.5, -Math.PI * 0.65, Math.PI * 0.45);
    ctx.stroke();
  } else if (tool === 'spear') {
    ctx.strokeStyle = '#5e4024';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-1, 10);
    ctx.lineTo(2, -13);
    ctx.stroke();
    ctx.fillStyle = '#bcc4ca';
    ctx.strokeStyle = '#24292e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, -17.5);
    ctx.lineTo(4.4, -11.5);
    ctx.lineTo(2, -10);
    ctx.lineTo(-0.4, -11.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tool === 'rod') {
    ctx.strokeStyle = '#755331';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-1, 9);
    ctx.quadraticCurveTo(2, -5, 7, -14);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 224, 206, 0.78)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(7, -14);
    ctx.lineTo(8, 3);
    ctx.stroke();
  } else {
    // Laborer timber stave
    ctx.strokeStyle = '#6c492a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 9.5);
    ctx.lineTo(1.5, -10);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHeadgear(
  ctx: CanvasRenderingContext2D,
  v: Villager,
): void {
  const { headgear, headgearColor } = v.appearance;
  if (headgear === 'none') return;

  ctx.strokeStyle = '#1d1610';
  ctx.lineWidth = 1.3;

  if (headgear === 'fur_cap') {
    ctx.fillStyle = headgearColor;
    ctx.beginPath();
    ctx.arc(0, -10.5, 6.8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c9b798';
    ctx.beginPath();
    ctx.roundRect(-7.5, -13, 15, 3.6, 1.8);
    ctx.fill();
    ctx.stroke();
  } else if (headgear === 'cap') {
    ctx.fillStyle = headgearColor;
    ctx.beginPath();
    ctx.arc(0, -10.5, 6.8, Math.PI * 1.05, -Math.PI * 0.05);
    ctx.lineTo(7.2, -9.8);
    ctx.lineTo(-7.2, -9.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (headgear === 'hood') {
    ctx.fillStyle = headgearColor;
    ctx.beginPath();
    ctx.arc(0, -9.8, 7.6, Math.PI * 0.9, Math.PI * 0.1);
    ctx.lineTo(6.4, -3.5);
    ctx.lineTo(-6.4, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (headgear === 'kerchief') {
    ctx.fillStyle = '#d8ccb2';
    ctx.beginPath();
    ctx.arc(0, -10, 7.2, Math.PI * 0.85, Math.PI * 0.15);
    ctx.lineTo(6.8, -5.5);
    ctx.lineTo(-6.8, -5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

export function drawBattleBrothersFigure(
  ctx: CanvasRenderingContext2D,
  v: Villager,
  options: FigureDrawOptions,
): void {
  const { scale, showShadow = true, bobOffset = 0, toolSwing = 0 } = options;
  const app = v.appearance;
  const tool = VILLAGER_ROLES[v.role].tool;

  ctx.save();
  ctx.scale(scale, scale);

  // Layer 1a: Soft ground shadow
  if (showShadow) {
    ctx.fillStyle = 'rgba(15, 11, 7, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 11.5, 10.5, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(0, bobOffset);

  // Layer 2: Base linen tunic & Battle Brothers bust torso
  ctx.fillStyle = app.tunicColor;
  ctx.strokeStyle = '#1d1610';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-9.5, 10);
  ctx.quadraticCurveTo(-10.5, -1.5, -6, -4);
  ctx.lineTo(6, -4);
  ctx.quadraticCurveTo(10.5, -1.5, 9.5, 10);
  ctx.quadraticCurveTo(0, 12.2, -9.5, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tunic neckline & leather belt with buckle
  ctx.strokeStyle = 'rgba(26, 19, 13, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -3.5);
  ctx.lineTo(0, 1.5);
  ctx.stroke();

  ctx.fillStyle = '#3b291a';
  ctx.fillRect(-9.2, 4.2, 18.4, 2.8);
  ctx.fillStyle = v.estate === 'edeling' ? '#d8aa4a' : '#8c8f92';
  ctx.fillRect(-1.8, 4, 3.6, 3.2);

  // Layer 3: Warm clothes (fur-trimmed sheepskin cloak / tulup)
  if (v.hasWarmClothes) {
    ctx.fillStyle = app.cloakColor;
    ctx.strokeStyle = '#1c150f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10.8, 9.2);
    ctx.quadraticCurveTo(-11.4, -2.5, -6.5, -4.6);
    ctx.lineTo(-3.2, -3.2);
    ctx.lineTo(-4.8, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(10.8, 9.2);
    ctx.quadraticCurveTo(11.4, -2.5, 6.5, -4.6);
    ctx.lineTo(3.2, -3.2);
    ctx.lineTo(4.8, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Thick fur collar across shoulders
    ctx.fillStyle = v.estate === 'edeling' ? '#d8cab0' : '#8c7a64';
    ctx.beginPath();
    ctx.ellipse(0, -3.5, 8.8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bronze clasp
    ctx.fillStyle = '#d1a24b';
    ctx.beginPath();
    ctx.arc(0, -2.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Layer 1b: Head, hair, eyes, beard
  if (v.gender === 'female') {
    ctx.fillStyle = app.hairColor;
    ctx.beginPath();
    ctx.ellipse(0, -8.5, 7.6, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = app.skinTone;
  ctx.strokeStyle = '#1e1610';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -9.2, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Top hair tuft (when bareheaded or peeking under cap)
  ctx.fillStyle = app.hairColor;
  ctx.beginPath();
  ctx.arc(0, -10.8, 6.0, Math.PI * 1.08, -Math.PI * 0.08);
  ctx.closePath();
  ctx.fill();

  // Eyes & brows
  ctx.fillStyle = '#211912';
  const look = v.facing * 0.6;
  ctx.fillRect(-2.6 + look, -10.2, 1.4, 1.5);
  ctx.fillRect(1.2 + look, -10.2, 1.4, 1.5);

  // Beard (Saxon warrior/craftsman styles)
  if (app.hasBeard) {
    ctx.fillStyle = app.hairColor;
    ctx.strokeStyle = '#1d150f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4.8, -7.2);
    ctx.quadraticCurveTo(0, app.beardStyle === 0 ? -1.4 : -2.6, 4.8, -7.2);
    ctx.quadraticCurveTo(0, -5.2, -4.8, -7.2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#5c3c2a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-1.5 + look, -6.2);
    ctx.lineTo(1.5 + look, -6.2);
    ctx.stroke();
  }

  // Layer 4: Headgear
  drawHeadgear(ctx, v);

  // Layer 5: Role tool in hand
  ctx.save();
  if (v.facing < 0) ctx.scale(-1, 1);
  drawTool(ctx, tool, toolSwing);
  ctx.restore();

  ctx.restore();
}
