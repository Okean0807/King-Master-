import type { EquipmentItemId } from '../data/equipmentConfig';
import type { SocialEstateId } from '../data/villagersConfig';
import { VILLAGER_INK } from './villagerPropsPainter';

export function drawTorsoArmor(ctx: CanvasRenderingContext2D, armor: EquipmentItemId | null): void {
  if (!armor) return;

  if (armor === 'gambeson') {
    // Quilted padded gambeson vest over tunic
    ctx.fillStyle = '#8b734e';
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(-8.4, 9.0);
    ctx.quadraticCurveTo(-9.8, -1.2, -6.8, -5.2);
    ctx.lineTo(6.8, -5.2);
    ctx.quadraticCurveTo(9.8, -1.2, 8.4, 9.0);
    ctx.quadraticCurveTo(0, 10.6, -8.4, 9.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vertical & diamond quilted stitches
    ctx.strokeStyle = 'rgba(42, 29, 16, 0.55)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (const qx of [-5.0, -1.7, 1.7, 5.0]) {
      ctx.moveTo(qx, -4.6);
      ctx.lineTo(qx, 8.6);
    }
    ctx.moveTo(-7.8, -0.5);
    ctx.lineTo(7.8, -0.5);
    ctx.moveTo(-8.0, 4.2);
    ctx.lineTo(8.0, 4.2);
    ctx.stroke();
    return;
  }

  if (armor === 'chainmail') {
    // Interlocked iron mail hauberk
    ctx.fillStyle = '#737c84';
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-8.7, 9.2);
    ctx.quadraticCurveTo(-10.2, -1.4, -7.0, -5.5);
    ctx.lineTo(7.0, -5.5);
    ctx.quadraticCurveTo(10.2, -1.4, 8.7, 9.2);
    ctx.quadraticCurveTo(0, 10.8, -8.7, 9.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mail ring texture & highlight sheen
    ctx.fillStyle = '#a3adb5';
    for (let ry = -3.8; ry <= 7.2; ry += 2.6) {
      const shift = Math.round(ry) % 2 === 0 ? 0 : 1.5;
      for (let rx = -6.0 + shift; rx <= 6.2; rx += 3.0) {
        ctx.fillRect(rx, ry, 1.3, 1.1);
      }
    }
    ctx.strokeStyle = '#3a4046';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-7.2, -5.2, 14.4, 1.8);
  }
}

export function drawIronHelmet(ctx: CanvasRenderingContext2D): void {
  // Saxon iron Spangenhelm with riveted rim & nasal guard
  ctx.fillStyle = '#7e8891';
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.arc(0, -13.1, 6.9, Math.PI * 1.03, -Math.PI * 0.03);
  ctx.lineTo(7.2, -11.9);
  ctx.lineTo(-7.2, -11.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Specular highlight dome
  ctx.fillStyle = '#aeb8c2';
  ctx.beginPath();
  ctx.ellipse(-2.0, -16.2, 2.3, 1.1, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Brow band & vertical nasal strip
  ctx.fillStyle = '#b48a46';
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.0;
  ctx.fillRect(-7.1, -13.6, 14.2, 2.0);
  ctx.strokeRect(-7.1, -13.6, 14.2, 2.0);
  ctx.fillRect(-1.1, -19.8, 2.2, 10.6);
  ctx.strokeRect(-1.1, -19.8, 2.2, 10.6);
}

export function drawOffhandRoundShield(ctx: CanvasRenderingContext2D, estate: SocialEstateId): void {
  const faceColor =
    estate === 'edeling' || estate === 'ministerial' ? '#8c3728' : estate === 'friling' ? '#4d6141' : '#735132';
  ctx.save();
  ctx.translate(-8.8, 1.8);

  // Wooden round shield disk
  ctx.fillStyle = faceColor;
  ctx.strokeStyle = '#7a828b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
  ctx.stroke();

  // Plank seam lines
  ctx.strokeStyle = 'rgba(26, 17, 10, 0.45)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-4.8, -5.0);
  ctx.lineTo(-4.8, 5.0);
  ctx.moveTo(4.8, -5.0);
  ctx.lineTo(4.8, 5.0);
  ctx.stroke();

  // Iron shield boss (umbo)
  ctx.fillStyle = '#a4adb5';
  ctx.strokeStyle = VILLAGER_INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawEquippedWeapon(
  ctx: CanvasRenderingContext2D,
  weapon: EquipmentItemId,
  swing: number,
): void {
  ctx.save();
  ctx.translate(10.2, 2.0);
  ctx.rotate(swing);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (weapon === 'spear') {
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-0.5, 11.5);
    ctx.lineTo(1.2, -15.5);
    ctx.stroke();
    ctx.strokeStyle = '#744d2a';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    ctx.fillStyle = '#bcc4cc';
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(1.4, -22.5);
    ctx.lineTo(3.8, -14.8);
    ctx.lineTo(1.2, -13.6);
    ctx.lineTo(-1.4, -14.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'sword') {
    // Pommel & grip
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 5.8);
    ctx.lineTo(0.4, 0.8);
    ctx.stroke();
    ctx.strokeStyle = '#5a3a21';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Iron crossguard
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-3.4, 0.8);
    ctx.lineTo(4.0, 0.8);
    ctx.stroke();
    ctx.strokeStyle = '#8b939b';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Steel blade
    ctx.fillStyle = '#c8d0d8';
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-1.2, 0.2);
    ctx.lineTo(-1.0, -13.5);
    ctx.lineTo(0.4, -17.0);
    ctx.lineTo(1.8, -13.5);
    ctx.lineTo(1.8, 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'sax') {
    // Curved single-edged Saxon seax
    ctx.fillStyle = '#5a3920';
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 1.1;
    ctx.fillRect(-1.2, 1.2, 2.4, 4.4);
    ctx.strokeRect(-1.2, 1.2, 2.4, 4.4);

    ctx.fillStyle = '#bfc8d0';
    ctx.beginPath();
    ctx.moveTo(-1.2, 1.2);
    ctx.lineTo(-1.0, -10.5);
    ctx.lineTo(1.6, -13.2);
    ctx.quadraticCurveTo(2.4, -5.5, 1.6, 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'bow') {
    ctx.strokeStyle = VILLAGER_INK;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-1.5, -13.0);
    ctx.quadraticCurveTo(7.4, -6.5, 5.2, 0);
    ctx.quadraticCurveTo(7.4, 6.5, -1.5, 13.0);
    ctx.stroke();
    ctx.strokeStyle = '#926234';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.strokeStyle = '#e6dcc5';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(-1.5, -12.5);
    ctx.lineTo(-1.5, 12.5);
    ctx.stroke();
  }

  ctx.restore();
}
