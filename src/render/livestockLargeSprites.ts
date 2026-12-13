export const LIVESTOCK_INK = '#1d150f';

export function drawLivestockShadow(ctx: CanvasRenderingContext2D, rx: number, ry: number, y: number): void {
  ctx.fillStyle = 'rgba(18, 13, 8, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFourLegs(
  ctx: CanvasRenderingContext2D,
  xs: readonly [number, number, number, number],
  topY: number,
  len: number,
  width: number,
  colorBack: string,
  colorFront: string,
  hoofColor: string,
  stride: number,
): void {
  const offsets = [-stride, stride, stride * 0.85, -stride * 0.85];
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const isBack = i === 0 || i === 2;
    const lx = xs[i];
    const footX = lx + offsets[i];
    ctx.strokeStyle = LIVESTOCK_INK;
    ctx.lineWidth = width + 1.3;
    ctx.beginPath();
    ctx.moveTo(lx, topY);
    ctx.lineTo(footX, topY + len);
    ctx.stroke();

    ctx.strokeStyle = isBack ? colorBack : colorFront;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(lx, topY);
    ctx.lineTo(footX, topY + len - 0.8);
    ctx.stroke();

    ctx.fillStyle = hoofColor;
    ctx.fillRect(footX - width * 0.55, topY + len - 1.3, width * 1.1, 1.8);
  }
}

export function drawCowSprite(ctx: CanvasRenderingContext2D, phase: number, variant: number): void {
  const stride = Math.sin(phase * 3.4) * 1.3;
  const tailWag = Math.sin(phase * 4.5) * 2.1;
  const headNod = Math.sin(phase * 1.8) * 0.6;
  const spottedLight = variant % 2 === 0;

  drawLivestockShadow(ctx, 10.2, 4.1, 6.2);
  drawFourLegs(ctx, [-6.2, -3.5, 3.2, 5.8], 1.2, 5.2, 1.8, '#5a3b24', '#7a5234', '#231912', stride);

  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-8.5, -1.5);
  ctx.quadraticCurveTo(-11.8, 0.5, -10.8 + tailWag * 0.4, 4.2);
  ctx.stroke();
  ctx.fillStyle = '#3a2618';
  ctx.beginPath();
  ctx.ellipse(-10.8 + tailWag * 0.4, 4.7, 1.5, 1.1, 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = spottedLight ? '#865836' : '#ddd2bd';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.ellipse(-0.4, -1.2, 9.0, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = spottedLight ? '#eae0cc' : '#6d472b';
  ctx.beginPath();
  ctx.ellipse(-3.2, -2.5, 3.4, 2.3, 0.35, 0, Math.PI * 2);
  ctx.ellipse(2.6, 0.2, 2.8, 2.1, -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 245, 224, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-0.5, -3.8, 6.2, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(8.4, -2.0 + headNod);
  ctx.fillStyle = spottedLight ? '#6e4527' : '#b8aa92';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.ellipse(-1.2, -3.4, 2.3, 1.2, -0.5, 0, Math.PI * 2);
  ctx.ellipse(-1.4, 1.8, 2.1, 1.1, 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0.2, -2.6);
  ctx.quadraticCurveTo(2.4, -5.6, 4.2, -4.6);
  ctx.moveTo(0.4, -1.2);
  ctx.quadraticCurveTo(2.5, -3.5, 4.0, -2.0);
  ctx.stroke();
  ctx.strokeStyle = '#e4d8bd';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = spottedLight ? '#754b2c' : '#cfc3ac';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.ellipse(1.2, -0.4, 3.7, 2.9, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#c89a8b';
  ctx.beginPath();
  ctx.ellipse(3.6, 0.6, 1.9, 1.7, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#18110c';
  ctx.fillRect(1.1, -1.7, 1.2, 1.2);
  ctx.fillRect(3.6, 0.2, 0.8, 0.8);
  ctx.fillRect(4.4, 0.8, 0.8, 0.8);
  ctx.restore();
}

export function drawOxSprite(ctx: CanvasRenderingContext2D, phase: number): void {
  const stride = Math.sin(phase * 2.8) * 1.1;
  drawLivestockShadow(ctx, 11.4, 4.5, 6.8);
  drawFourLegs(ctx, [-6.8, -3.6, 3.6, 6.6], 1.5, 5.4, 2.2, '#34261c', '#4b3729', '#1b140f', stride);

  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-9.6, -1.6);
  ctx.quadraticCurveTo(-12.6, 0.6, -11.8, 4.6);
  ctx.stroke();

  ctx.fillStyle = '#533e2e';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.ellipse(-0.8, -1.1, 9.8, 5.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#402f22';
  ctx.beginPath();
  ctx.ellipse(3.6, -2.5, 5.4, 4.9, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(9.2, -1.8);
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(-0.5, -3.2);
  ctx.quadraticCurveTo(2.4, -7.8, 5.8, -6.2);
  ctx.moveTo(0.2, 2.0);
  ctx.quadraticCurveTo(3.4, 5.6, 6.0, 3.5);
  ctx.stroke();
  ctx.strokeStyle = '#e5d8b8';
  ctx.lineWidth = 1.65;
  ctx.stroke();

  ctx.fillStyle = '#3b2b1f';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(1.2, -0.3, 4.1, 3.3, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#6c584a';
  ctx.beginPath();
  ctx.ellipse(4.1, 0.5, 1.7, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#15100c';
  ctx.fillRect(1.2, -1.7, 1.3, 1.3);
  ctx.restore();
}

export function drawHorseSprite(ctx: CanvasRenderingContext2D, phase: number): void {
  const stride = Math.sin(phase * 4.2) * 1.9;
  drawLivestockShadow(ctx, 10.6, 3.8, 7.6);
  drawFourLegs(ctx, [-6.6, -3.6, 3.5, 6.4], 1.2, 6.8, 1.65, '#64351c', '#884928', '#1d140e', stride);

  ctx.fillStyle = '#261912';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-8.4, -2.2);
  ctx.quadraticCurveTo(-13.2, -1.4, -12.6, 4.4);
  ctx.quadraticCurveTo(-10.2, 2.2, -8.8, -0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8f4d2a';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.ellipse(-0.4, -1.2, 8.8, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(235, 178, 128, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-0.6, -3.2, 5.8, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#874625';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(5.2, -3.6);
  ctx.quadraticCurveTo(8.2, -7.8, 10.4, -7.4);
  ctx.lineTo(10.8, -4.4);
  ctx.quadraticCurveTo(8.4, -1.4, 6.6, 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#241710';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(5.2, -4.1);
  ctx.quadraticCurveTo(7.4, -8.2, 9.8, -8.0);
  ctx.stroke();

  ctx.fillStyle = '#7e4021';
  ctx.strokeStyle = LIVESTOCK_INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(9.4, -8.2);
  ctx.lineTo(14.0, -5.6);
  ctx.lineTo(13.2, -3.9);
  ctx.lineTo(9.0, -5.0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(9.2, -8.0);
  ctx.lineTo(9.7, -10.4);
  ctx.lineTo(10.8, -7.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e7decb';
  ctx.fillRect(11.3, -6.5, 1.4, 0.9);
  ctx.fillStyle = '#150f0a';
  ctx.fillRect(10.3, -6.8, 1.1, 1.1);
}
