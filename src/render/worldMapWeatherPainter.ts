import {
  SAXONY_HIGHWAYS,
  SAXONY_NODES,
  SAXONY_NODE_BY_ID,
  SAXONY_RIVERS,
} from '../data/saxonyMapConfig';
import type { WorldMapState } from '../sim/worldTick';
import type { WeatherFront } from '../sim/worldWeather';

interface Point2D {
  readonly x: number;
  readonly y: number;
}

function segIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): readonly [number, number] | null {
  const rX = bx - ax; const rY = by - ay;
  const sX = dx - cx; const sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-4) return null;
  const t = ((cx - ax) * sY - (cy - ay) * sX) / denom;
  const u = ((cx - ax) * rY - (cy - ay) * rX) / denom;
  return t > 0.08 && t < 0.92 && u > 0.02 && u < 0.98 ? [ax + t * rX, ay + t * rY] : null;
}

function getFloodedCoords(worldMap: WorldMapState, cap: Point2D): readonly Point2D[] {
  const out: Point2D[] = [];
  for (const cfg of SAXONY_NODES) {
    if (!worldMap.nodes[cfg.id]?.flooded) continue;
    out.push(cfg.id === 'player_capital' ? cap : { x: cfg.x, y: cfg.y });
  }
  return out;
}

export function drawWorldMapDroughtGround(
  ctx: CanvasRenderingContext2D,
  worldMap: WorldMapState,
  cap: Point2D,
): void {
  for (const cfg of SAXONY_NODES) {
    const rt = worldMap.nodes[cfg.id];
    if (!rt?.drought) continue;
    const nx = cfg.id === 'player_capital' ? cap.x : cfg.x;
    const ny = cfg.id === 'player_capital' ? cap.y : cfg.y;
    const r = 148;
    const grad = ctx.createRadialGradient(nx, ny, 14, nx, ny, r);
    grad.addColorStop(0, 'rgba(176, 108, 34, 0.34)');
    grad.addColorStop(0.55, 'rgba(164, 114, 46, 0.20)');
    grad.addColorStop(1, 'rgba(164, 114, 46, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(nx, ny, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle parched-earth crack lines
    ctx.save();
    ctx.strokeStyle = 'rgba(116, 68, 22, 0.32)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 6; i += 1) {
      const ang = (i * Math.PI) / 3 + 0.3;
      const sx = nx + Math.cos(ang) * 28;
      const sy = ny + Math.sin(ang) * 28;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang + 0.25) * 24, sy + Math.sin(ang + 0.25) * 24);
      ctx.lineTo(sx + Math.cos(ang - 0.15) * 44, sy + Math.sin(ang - 0.15) * 44);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawWorldMapFloodedRiversAndCrossings(
  ctx: CanvasRenderingContext2D,
  worldMap: WorldMapState,
  cap: Point2D,
): void {
  const flooded = getFloodedCoords(worldMap, cap);
  if (flooded.length === 0) return;

  const isNearFlood = (x: number, y: number, radius = 215) =>
    flooded.some((p) => Math.hypot(x - p.x, y - p.y) <= radius);

  // Expanded muddy flooded river bands near flooded nodes
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const river of SAXONY_RIVERS) {
    for (let i = 0; i < river.points.length - 1; i += 1) {
      const [x1, y1] = river.points[i];
      const [x2, y2] = river.points[i + 1];
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      if (!isNearFlood(mx, my, 230) && !isNearFlood(x1, y1, 210) && !isNearFlood(x2, y2, 210)) continue;

      ctx.strokeStyle = 'rgba(98, 76, 44, 0.38)';
      ctx.lineWidth = river.width + 20;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

      ctx.strokeStyle = 'rgba(42, 86, 102, 0.62)';
      ctx.lineWidth = river.width + 12;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

      ctx.strokeStyle = 'rgba(170, 214, 224, 0.42)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 12]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

export function drawWorldMapFloodedCrossings(
  ctx: CanvasRenderingContext2D,
  worldMap: WorldMapState,
  cap: Point2D,
): void {
  const flooded = getFloodedCoords(worldMap, cap);
  if (flooded.length === 0) return;
  const isNearFlood = (x: number, y: number, radius = 220) =>
    flooded.some((p) => Math.hypot(x - p.x, y - p.y) <= radius);

  const posOf = (id: string) => (id === 'player_capital' ? cap : SAXONY_NODE_BY_ID[id]);
  for (const [aId, bId] of SAXONY_HIGHWAYS) {
    const a = posOf(aId); const b = posOf(bId);
    if (!a || !b) continue;
    for (const river of SAXONY_RIVERS) {
      for (let i = 0; i < river.points.length - 1; i += 1) {
        const hit = segIntersect(a.x, a.y, b.x, b.y, river.points[i][0], river.points[i][1], river.points[i + 1][0], river.points[i + 1][1]);
        if (!hit || !isNearFlood(hit[0], hit[1], 220)) continue;
        ctx.save();
        ctx.translate(hit[0], hit[1]);
        ctx.beginPath();
        ctx.moveTo(0, -11); ctx.lineTo(11, 0); ctx.lineTo(0, 11); ctx.lineTo(-11, 0); ctx.closePath();
        ctx.fillStyle = 'rgba(28, 74, 102, 0.94)';
        ctx.fill();
        ctx.strokeStyle = '#f2c86b';
        ctx.lineWidth = 1.9;
        ctx.stroke();
        ctx.strokeStyle = '#d9f2ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-5, 1); ctx.quadraticCurveTo(-2, -3, 0, 1); ctx.quadraticCurveTo(2, 4, 5, 1);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}

function drawWeatherFront(ctx: CanvasRenderingContext2D, front: WeatherFront, simTimeSec: number): void {
  const { x, y, radius, type, intensity } = front;
  ctx.save();

  // Soft translucent weather canopy
  const grad = ctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
  if (type === 'storm') {
    grad.addColorStop(0, `rgba(38, 60, 86, ${(0.34 * intensity).toFixed(2)})`);
    grad.addColorStop(0.65, `rgba(54, 82, 112, ${(0.22 * intensity).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(54, 82, 112, 0)');
  } else if (type === 'rain') {
    grad.addColorStop(0, `rgba(68, 102, 134, ${(0.26 * intensity).toFixed(2)})`);
    grad.addColorStop(0.68, `rgba(92, 128, 158, ${(0.16 * intensity).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(92, 128, 158, 0)');
  } else if (type === 'snowstorm') {
    grad.addColorStop(0, `rgba(218, 236, 250, ${(0.36 * intensity).toFixed(2)})`);
    grad.addColorStop(0.68, `rgba(186, 214, 238, ${(0.22 * intensity).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(186, 214, 238, 0)');
  } else {
    grad.addColorStop(0, `rgba(228, 148, 44, ${(0.24 * intensity).toFixed(2)})`);
    grad.addColorStop(0.68, `rgba(216, 136, 42, ${(0.14 * intensity).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(216, 136, 42, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Soft organic radialGradient cloud puffs inside wet/snow fronts (no hard circle edges)
  if (type !== 'dry_heat') {
    const [cr, cg, cb, ca] =
      type === 'snowstorm' ? [240, 248, 255, 0.28]
        : type === 'storm' ? [38, 56, 78, 0.28] : [140, 174, 202, 0.22];
    for (let i = 0; i < 5; i += 1) {
      const ang = (i * Math.PI * 2) / 5 + 0.4;
      const px = x + Math.cos(ang) * radius * 0.32;
      const py = y + Math.sin(ang) * radius * 0.24;
      const pr = radius * (0.44 + (i % 2) * 0.1);
      const pg = ctx.createRadialGradient(px, py, pr * 0.08, px, py, pr);
      pg.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${ca})`);
      pg.addColorStop(0.55, `rgba(${cr}, ${cg}, ${cb}, ${(ca * 0.45).toFixed(2)})`);
      pg.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle dashed perimeter so front borders are readable on parchment
  ctx.strokeStyle =
    type === 'dry_heat' ? 'rgba(188, 108, 28, 0.35)'
      : type === 'snowstorm' ? 'rgba(220, 240, 255, 0.48)' : 'rgba(66, 104, 142, 0.38)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Clipped animated rain streaks / snowflakes driven strictly by simTimeSec
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.9, 0, Math.PI * 2);
  ctx.clip();

  if (type === 'rain' || type === 'storm') {
    const count = type === 'storm' ? 42 : 28;
    ctx.strokeStyle = type === 'storm' ? 'rgba(210, 232, 250, 0.62)' : 'rgba(202, 226, 246, 0.5)';
    ctx.lineWidth = type === 'storm' ? 1.9 : 1.4;
    const drift = (simTimeSec * 42) % 120;
    for (let i = 0; i < count; i += 1) {
      const gx = ((i * 197 + 53) % 1000) / 1000 - 0.5;
      const gy = ((i * 311 + 29) % 1000) / 1000 - 0.5;
      const sx = x + gx * radius * 1.7 + drift * 0.45;
      const sy = y + ((gy * radius * 1.7 + drift * 1.6 + radius) % (radius * 1.8)) - radius * 0.9;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 7, sy + 18);
      ctx.stroke();
    }
  } else if (type === 'snowstorm') {
    const drift = (simTimeSec * 28) % 140;
    ctx.fillStyle = 'rgba(248, 252, 255, 0.85)';
    for (let i = 0; i < 40; i += 1) {
      const gx = ((i * 223 + 17) % 1000) / 1000 - 0.5;
      const gy = ((i * 359 + 41) % 1000) / 1000 - 0.5;
      const sx = x + ((gx * radius * 1.7 + drift * 1.1 + radius) % (radius * 1.8)) - radius * 0.9;
      const sy = y + ((gy * radius * 1.7 + drift * 0.9 + radius) % (radius * 1.8)) - radius * 0.9;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2 + (i % 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawWorldMapWeatherOverlay(
  ctx: CanvasRenderingContext2D,
  worldMap: WorldMapState,
  simTimeSec: number,
  cap: Point2D,
): void {
  // Wildfire smoke plumes over burning nodes
  for (const cfg of SAXONY_NODES) {
    if (!worldMap.nodes[cfg.id]?.wildfire) continue;
    const nx = cfg.id === 'player_capital' ? cap.x : cfg.x;
    const ny = cfg.id === 'player_capital' ? cap.y : cfg.y;
    ctx.save();
    for (let i = 0; i < 4; i += 1) {
      const phase = (simTimeSec * 0.35 + i * 0.25) % 1;
      const sx = nx + phase * 18 + Math.sin(phase * 5 + i) * 5;
      const sy = ny - 10 - phase * 42;
      const alpha = (1 - phase) * 0.58;
      ctx.fillStyle = i === 0 ? `rgba(218, 92, 34, ${alpha.toFixed(2)})` : `rgba(48, 42, 38, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 6 + phase * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Moving Saxony weather fronts
  for (const front of worldMap.weatherFronts ?? []) {
    drawWeatherFront(ctx, front, simTimeSec);
  }
}
