import type { Villager } from '../sim/villagers';

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function drawEarlyMedievalPortrait(
  ctx: CanvasRenderingContext2D,
  villager: Villager,
  size: number,
): void {
  const h = hashStr(villager.id);
  const faceVar = h % 7;
  const hairVar = (h >>> 3) % 6;
  const hasFreckles = ((h >>> 6) % 5) === 0;
  const isElder = villager.age >= 50;
  const isChild = villager.age < 15;
  const isIll = villager.health < 60 || (villager.injuredDays ?? 0) > 0;
  const isSad = villager.needs.mood < 35 || villager.needs.hunger < 25 || villager.needs.warmth < 25;
  const isHappy = !isIll && !isSad && villager.needs.mood >= 75;
  const isDeserter = String(villager.backgroundId ?? '').includes('deserter') || (villager.deserterWinsWithoutFlee ?? 0) > 0;
  const hasScar = isDeserter || (villager.injuries?.length ?? 0) > 0 || ((h >>> 9) % 7 === 0 && villager.age >= 22);

  // Medallion backdrop
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.38, size * 0.08, size * 0.5, size * 0.5, size * 0.58);
  bg.addColorStop(0, isHappy ? '#4b3824' : isSad ? '#2a2422' : '#3a2d21');
  bg.addColorStop(1, '#17110c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.48;
  const headW = size * (0.21 + (faceVar % 3) * 0.015 - (isChild ? 0.02 : 0));
  const headH = size * (0.25 + ((faceVar + 1) % 3) * 0.015 - (isChild ? 0.025 : 0));

  // Shoulders & Clothing by estate/role
  const isNoble = villager.estate === 'edeling';
  const isCleric = villager.role === 'priest';
  const isRetainer = villager.role === 'retainer';
  const isLeather = villager.role === 'hunter' || villager.role === 'smith' || villager.role === 'woodcutter';

  ctx.fillStyle = isCleric ? '#2d2621' : isNoble ? '#6e2420' : isRetainer ? '#474c52' : isLeather ? '#5a3d25' : villager.appearance.tunicColor;
  ctx.beginPath();
  ctx.ellipse(cx, size * 0.92, size * 0.38, size * 0.24, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#140e09';
  ctx.lineWidth = Math.max(1, size * 0.022);
  ctx.stroke();

  if (isNoble) {
    // Fur collar for Edeling
    ctx.fillStyle = '#c8bca6';
    ctx.beginPath();
    ctx.ellipse(cx, size * 0.75, size * 0.24, size * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (villager.estate === 'lat' || villager.estate === 'knecht') {
    // Canvas hood collar
    ctx.fillStyle = '#6f614d';
    ctx.beginPath();
    ctx.ellipse(cx, size * 0.76, size * 0.22, size * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = isIll ? '#c5baa6' : villager.appearance.skinTone;
  ctx.fillRect(cx - headW * 0.34, cy + headH * 0.55, headW * 0.68, size * 0.14);

  // Back hair
  const hairCol = isElder ? '#b8b4aa' : villager.appearance.hairColor;
  ctx.fillStyle = hairCol;
  if (villager.gender === 'female' || hairVar >= 3) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + headH * 0.1, headW * 1.15, headH * 1.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head / Face
  ctx.fillStyle = isIll ? '#cec4af' : villager.appearance.skinTone;
  ctx.beginPath();
  ctx.ellipse(cx, cy, headW, headH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#24170e';
  ctx.lineWidth = Math.max(1, size * 0.02);
  ctx.stroke();

  // Cheek tint or gauntness
  if (isHappy) {
    ctx.fillStyle = 'rgba(210, 95, 80, 0.22)';
    ctx.beginPath();
    ctx.arc(cx - headW * 0.48, cy + headH * 0.2, headW * 0.2, 0, Math.PI * 2);
    ctx.arc(cx + headW * 0.48, cy + headH * 0.2, headW * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (isSad || isIll) {
    ctx.fillStyle = 'rgba(35, 25, 20, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx - headW * 0.44, cy + headH * 0.25, headW * 0.18, headH * 0.14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + headW * 0.44, cy + headH * 0.25, headW * 0.18, headH * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Freckles
  if (hasFreckles && !isElder) {
    ctx.fillStyle = 'rgba(135, 76, 44, 0.55)';
    for (let i = -2; i <= 2; i += 1) {
      if (i === 0) continue;
      ctx.fillRect(cx + i * headW * 0.22, cy + headH * 0.12 + (Math.abs(i) % 2) * 1.5, 1.5, 1.5);
    }
  }

  // Elder wrinkles
  if (isElder) {
    ctx.strokeStyle = 'rgba(55, 38, 25, 0.45)';
    ctx.lineWidth = Math.max(0.8, size * 0.014);
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.42, cy - headH * 0.46);
    ctx.lineTo(cx + headW * 0.42, cy - headH * 0.46);
    ctx.moveTo(cx - headW * 0.34, cy - headH * 0.35);
    ctx.lineTo(cx + headW * 0.34, cy - headH * 0.35);
    ctx.stroke();
  }

  // Eyes & Expression Brows
  const eyeY = cy - headH * 0.08;
  const eyeDx = headW * 0.36;
  ctx.fillStyle = '#1a120c';
  ctx.beginPath();
  ctx.arc(cx - eyeDx, eyeY, Math.max(1.2, size * 0.025), 0, Math.PI * 2);
  ctx.arc(cx + eyeDx, eyeY, Math.max(1.2, size * 0.025), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = hairCol;
  ctx.lineWidth = Math.max(1.2, size * 0.022);
  ctx.beginPath();
  if (isSad) {
    ctx.moveTo(cx - eyeDx - headW * 0.18, eyeY - headH * 0.22);
    ctx.lineTo(cx - eyeDx + headW * 0.15, eyeY - headH * 0.12);
    ctx.moveTo(cx + eyeDx + headW * 0.18, eyeY - headH * 0.22);
    ctx.lineTo(cx + eyeDx - headW * 0.15, eyeY - headH * 0.12);
  } else {
    ctx.moveTo(cx - eyeDx - headW * 0.18, eyeY - headH * 0.18);
    ctx.lineTo(cx - eyeDx + headW * 0.16, eyeY - headH * 0.18);
    ctx.moveTo(cx + eyeDx - headW * 0.16, eyeY - headH * 0.18);
    ctx.lineTo(cx + eyeDx + headW * 0.18, eyeY - headH * 0.18);
  }
  ctx.stroke();

  // Nose
  ctx.strokeStyle = 'rgba(42, 26, 15, 0.55)';
  ctx.lineWidth = Math.max(1, size * 0.016);
  ctx.beginPath();
  ctx.moveTo(cx, cy - headH * 0.05);
  ctx.lineTo(cx + ((faceVar % 2 === 0 ? 1 : -1) * headW * 0.06), cy + headH * 0.22);
  ctx.lineTo(cx, cy + headH * 0.25);
  ctx.stroke();

  // Mouth (smile / neutral / frown)
  const mouthY = cy + headH * 0.48;
  ctx.strokeStyle = '#3b1e16';
  ctx.lineWidth = Math.max(1.1, size * 0.018);
  ctx.beginPath();
  if (isHappy) {
    ctx.arc(cx, mouthY - headH * 0.08, headW * 0.26, 0.15 * Math.PI, 0.85 * Math.PI);
  } else if (isSad) {
    ctx.arc(cx, mouthY + headH * 0.16, headW * 0.24, 1.15 * Math.PI, 1.85 * Math.PI);
  } else {
    ctx.moveTo(cx - headW * 0.2, mouthY);
    ctx.lineTo(cx + headW * 0.2, mouthY);
  }
  ctx.stroke();

  // Beard for adult men
  if (villager.gender === 'male' && !isChild && villager.appearance.hasBeard) {
    ctx.fillStyle = hairCol;
    ctx.beginPath();
    ctx.ellipse(cx, cy + headH * 0.62, headW * 0.72, headH * (0.42 + villager.appearance.beardStyle * 0.08), 0, 0, Math.PI);
    ctx.fill();
  }

  // Scars / Deserter brand
  if (hasScar) {
    ctx.strokeStyle = isDeserter ? '#a82b24' : '#8d4338';
    ctx.lineWidth = Math.max(1, size * 0.018);
    ctx.beginPath();
    ctx.moveTo(cx + headW * 0.22, cy - headH * 0.15);
    ctx.lineTo(cx + headW * 0.48, cy + headH * 0.3);
    if (isDeserter) {
      ctx.moveTo(cx + headW * 0.48, cy - headH * 0.15);
      ctx.lineTo(cx + headW * 0.22, cy + headH * 0.3);
    }
    ctx.stroke();
  }

  // Top Hair & Headgear
  ctx.fillStyle = hairCol;
  if (isCleric) {
    // Tonsure ring
    ctx.beginPath();
    ctx.arc(cx, cy - headH * 0.45, headW * 0.92, Math.PI, Math.PI * 2);
    ctx.strokeStyle = hairCol;
    ctx.lineWidth = Math.max(2, size * 0.05);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(cx, cy - headH * 0.74, headW * 0.94, headH * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isRetainer) {
    // Iron nasal helm
    ctx.fillStyle = '#737980';
    ctx.beginPath();
    ctx.arc(cx, cy - headH * 0.32, headW * 1.04, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - size * 0.02, cy - headH * 0.36, size * 0.04, headH * 0.55);
  } else if (isNoble) {
    // Gold circlet
    ctx.strokeStyle = '#e5be5e';
    ctx.lineWidth = Math.max(1.5, size * 0.032);
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.92, cy - headH * 0.55);
    ctx.lineTo(cx + headW * 0.92, cy - headH * 0.55);
    ctx.stroke();
  } else if (isLeather) {
    // Leather cap
    ctx.fillStyle = '#5c3b22';
    ctx.beginPath();
    ctx.arc(cx, cy - headH * 0.42, headW * 0.98, Math.PI, Math.PI * 2);
    ctx.fill();
  }
}
