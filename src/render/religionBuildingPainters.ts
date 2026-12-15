import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { BuildingInstance } from '../sim/settlement';

function drawSnowPatch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(235, 240, 246, 0.8)';
  ctx.fillRect(x, y, w, h);
}

export function drawChapel(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  roofAlpha: number,
  season: SeasonId,
  elapsedSec: number,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;

  ctx.save();
  ctx.fillStyle = 'rgba(16, 12, 8, 0.34)';
  ctx.fillRect(x + 6, y + 7, w - 6, h - 6);

  // Stone plinth & timber-framed chapel hall
  ctx.fillStyle = '#736c62';
  ctx.fillRect(x + 7, y + 14, w - 14, h - 22);
  ctx.fillStyle = '#6c4d32';
  ctx.fillRect(x + 10, y + 17, w - 20, h - 28);
  ctx.strokeStyle = '#2c1e12';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 10, y + 17, w - 20, h - 28);

  // Wooden altar & flickering candle glow inside
  const flicker = 0.6 + Math.sin(elapsedSec * 5.8) * 0.25;
  ctx.fillStyle = '#9a8c76';
  ctx.fillRect(x + w * 0.5 - 8, y + 22, 16, 8);
  ctx.fillStyle = `rgba(255, 212, 118, ${flicker.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y + 26, 6, 0, Math.PI * 2);
  ctx.fill();

  // Shingled pitched roof + bell gable + wooden cross
  if (roofAlpha > 0.05) {
    ctx.globalAlpha = roofAlpha;
    ctx.fillStyle = '#633c24';
    ctx.fillRect(x + 6, y + 10, w - 12, h - 18);
    ctx.fillStyle = '#4c2c19';
    ctx.fillRect(x + 6, y + h * 0.5, w - 12, h * 0.5 - 8);
    ctx.strokeStyle = '#24140a';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x + 6, y + 10, w - 12, h - 18);
    ctx.beginPath();
    ctx.moveTo(x + 8, y + h * 0.5);
    ctx.lineTo(x + w - 8, y + h * 0.5);
    ctx.stroke();

    // Bell turret & golden-oak cross
    const cx = x + w * 0.5;
    const cy = y + 18;
    ctx.fillStyle = '#7e5534';
    ctx.fillRect(cx - 7, cy - 8, 14, 14);
    ctx.strokeRect(cx - 7, cy - 8, 14, 14);
    ctx.fillStyle = '#e5be69';
    ctx.fillRect(cx - 1.5, cy - 13, 3, 12);
    ctx.fillRect(cx - 5, cy - 9.5, 10, 2.8);
    if (season === 'winter') drawSnowPatch(ctx, x + 8, y + 11, w - 16, (h - 20) * 0.44);
  }
  ctx.restore();
}

export function drawSacredGrove(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  season: SeasonId,
  elapsedSec: number,
): void {
  const x = b.x * TILE_SIZE;
  const y = b.y * TILE_SIZE;
  const w = b.width * TILE_SIZE;
  const h = b.height * TILE_SIZE;
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;

  ctx.save();
  // Mossy ritual clearing
  ctx.fillStyle = season === 'winter' ? 'rgba(186, 200, 210, 0.55)' : 'rgba(62, 92, 46, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.44, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ring of standing rune stones
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI * 2) / 6 + 0.35;
    const sx = cx + Math.cos(a) * (w * 0.33);
    const sy = cy + Math.sin(a) * (h * 0.32);
    ctx.fillStyle = 'rgba(15, 12, 9, 0.35)';
    ctx.fillRect(sx - 3, sy - 2, 9, 10);
    ctx.fillStyle = '#797b74';
    ctx.fillRect(sx - 4, sy - 6, 8, 11);
    ctx.strokeStyle = '#333630';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx - 4, sy - 6, 8, 11);
    ctx.fillStyle = '#9dd4b5';
    ctx.fillRect(sx - 1, sy - 3, 2, 4);
  }

  // Central stone altar & flickering fire
  ctx.fillStyle = '#686a64';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 5, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c2e2a';
  ctx.stroke();

  const flicker = 0.7 + Math.sin(elapsedSec * 7.1) * 0.25;
  ctx.fillStyle = `rgba(245, 148, 52, ${flicker.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(cx, cy + 3, 5 + Math.sin(elapsedSec * 9) * 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Ancient sacred oak tree (northern crown)
  ctx.fillStyle = '#4e331c';
  ctx.fillRect(cx - 4, cy - 18, 8, 14);
  const canopyColor =
    season === 'winter' ? '#b7c7d1' : season === 'autumn' ? '#b97b2d' : '#35682c';
  const canopyHighlight =
    season === 'winter' ? '#e3ecf2' : season === 'autumn' ? '#df9c42' : '#4f8c3f';
  ctx.fillStyle = canopyColor;
  ctx.beginPath();
  ctx.arc(cx - 7, cy - 18, 12, 0, Math.PI * 2);
  ctx.arc(cx + 8, cy - 17, 11, 0, Math.PI * 2);
  ctx.arc(cx, cy - 23, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = canopyHighlight;
  ctx.beginPath();
  ctx.arc(cx - 2, cy - 24, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
