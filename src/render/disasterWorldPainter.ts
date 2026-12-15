import { TILE_SIZE } from '../data/worldConfig';
import {
  getActiveDisaster,
  getActiveLandslideArea,
  getFloodWestEdgeX,
  getRiverBankProfile,
} from '../sim/disasterTypes';
import type { WorldMap } from '../sim/mapGen';
import type { SettlementState } from '../sim/settlement';

function pseudoRand(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function traceSmoothFloodContour(
  ctx: CanvasRenderingContext2D,
  westPts: readonly { x: number; y: number }[],
  eastPts: readonly { x: number; y: number }[],
  westOffset: number,
  eastOffset: number,
): void {
  if (westPts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(westPts[0].x + westOffset, westPts[0].y);
  for (let i = 1; i < westPts.length - 1; i += 1) {
    const mx = (westPts[i].x + westPts[i + 1].x) * 0.5 + westOffset;
    const my = (westPts[i].y + westPts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(westPts[i].x + westOffset, westPts[i].y, mx, my);
  }
  const lastW = westPts[westPts.length - 1];
  ctx.lineTo(lastW.x + westOffset, lastW.y);

  const lastE = eastPts[eastPts.length - 1];
  ctx.lineTo(lastE.x + eastOffset, lastE.y);
  for (let i = eastPts.length - 2; i >= 1; i -= 1) {
    const mx = (eastPts[i].x + eastPts[i - 1].x) * 0.5 + eastOffset;
    const my = (eastPts[i].y + eastPts[i - 1].y) * 0.5;
    ctx.quadraticCurveTo(eastPts[i].x + eastOffset, eastPts[i].y, mx, my);
  }
  ctx.lineTo(eastPts[0].x + eastOffset, eastPts[0].y);
  ctx.closePath();
}

export function drawFloodWaterOverlay(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  settlement: SettlementState,
  simTimeSec: number,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
): void {
  const disaster = getActiveDisaster(settlement);
  if (!disaster || disaster.id !== 'flood') return;

  const depth = disaster.floodDepthTiles ?? 15;
  const profile = getRiverBankProfile(map);
  const yStart = Math.max(0, minTy - 2);
  const yEnd = Math.min(map.height - 1, maxTy + 2);
  if (yEnd <= yStart) return;

  const swellPx = Math.sin(simTimeSec * 1.4) * 5.5;
  const westPts: Array<{ x: number; y: number }> = [];
  const eastPts: Array<{ x: number; y: number }> = [];
  let minWestPx = map.width * TILE_SIZE;
  let maxEastPx = 0;

  for (let ty = yStart; ty <= yEnd; ty += 1) {
    const wx = getFloodWestEdgeX(map, ty, depth) * TILE_SIZE + swellPx;
    const ex = Math.min(map.width * TILE_SIZE, (profile.eastBank[ty] + 3.5) * TILE_SIZE);
    const py = (ty + 0.5) * TILE_SIZE;
    westPts.push({ x: wx, y: py });
    eastPts.push({ x: ex, y: py });
    if (wx < minWestPx) minWestPx = wx;
    if (ex > maxEastPx) maxEastPx = ex;
  }

  if (maxTx * TILE_SIZE < minWestPx - TILE_SIZE * 2) return;

  ctx.save();
  // 1. Soft saturated mud/seepage apron ahead of advancing floodwater
  traceSmoothFloodContour(ctx, westPts, eastPts, -18, 12);
  ctx.fillStyle = 'rgba(44, 62, 54, 0.28)';
  ctx.fill();

  // 2. Main smooth flooded floodplain with shallow-to-deep horizontal gradient
  traceSmoothFloodContour(ctx, westPts, eastPts, 0, 4);
  const grad = ctx.createLinearGradient(minWestPx, 0, Math.max(minWestPx + 120, maxEastPx), 0);
  grad.addColorStop(0, 'rgba(66, 126, 152, 0.44)');
  grad.addColorStop(0.24, 'rgba(42, 102, 136, 0.62)');
  grad.addColorStop(0.68, 'rgba(26, 78, 114, 0.72)');
  grad.addColorStop(1, 'rgba(22, 66, 98, 0.68)');
  ctx.fillStyle = grad;
  ctx.fill();

  // 3. Soft translucent foam/waterline shimmer tracing the smooth western flood curve
  ctx.beginPath();
  ctx.moveTo(westPts[0].x + 2, westPts[0].y);
  for (let i = 1; i < westPts.length - 1; i += 1) {
    const mx = (westPts[i].x + westPts[i + 1].x) * 0.5 + 2;
    const my = (westPts[i].y + westPts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(westPts[i].x + 2, westPts[i].y, mx, my);
  }
  ctx.strokeStyle = 'rgba(210, 236, 246, 0.42)';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.stroke();

  // 4. Animated simTimeSec ripples across the flooded zone (freezes when paused!)
  ctx.strokeStyle = 'rgba(188, 226, 242, 0.36)';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  for (let ty = yStart; ty <= yEnd; ty += 1) {
    const wx = getFloodWestEdgeX(map, ty, depth);
    const startTx = Math.max(minTx, Math.ceil(wx + 0.5));
    const endTx = Math.min(maxTx, Math.floor(profile.eastBank[ty] + 2));
    for (let tx = startTx; tx <= endTx; tx += 2) {
      const idx = ty * map.width + tx;
      if ((idx & 3) !== (ty & 1)) continue;
      const driftY = ((simTimeSec * 8 + ty * 7 + (tx * 13) % 19) % TILE_SIZE) + 2;
      const rx = tx * TILE_SIZE + 5 + Math.sin(simTimeSec * 1.9 + ty * 0.7 + tx) * 3.2;
      const ry = ty * TILE_SIZE + driftY;
      const len = 10 + (idx % 7);
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + len * 0.5, ry - 1.8, rx + len, ry + 0.4);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawPolygonBoulder(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  seed: number,
): void {
  const verts = 7;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < verts; i += 1) {
    const a = (i / verts) * Math.PI * 2 + pseudoRand(seed + i * 3) * 0.35;
    const r = radius * (0.76 + pseudoRand(seed + i * 7 + 1) * 0.34);
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.84 });
  }
  ctx.fillStyle = 'rgba(18, 14, 10, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx + radius * 0.24, cy + radius * 0.42, radius * 0.96, radius * 0.52, 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = '#5a5750';
  ctx.fill();
  ctx.strokeStyle = '#2d2a26';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[4].x, pts[4].y);
  ctx.lineTo(pts[5].x, pts[5].y);
  ctx.lineTo(pts[6].x, pts[6].y);
  ctx.closePath();
  ctx.fillStyle = '#858076';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(pts[5].x, pts[5].y);
  ctx.lineTo(pts[6].x, pts[6].y);
  ctx.strokeStyle = 'rgba(218, 210, 194, 0.5)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

function drawLandslideRubble(
  ctx: CanvasRenderingContext2D,
  settlement: SettlementState,
  simTimeSec: number,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
): void {
  const disaster = getActiveDisaster(settlement);
  const area = getActiveLandslideArea(settlement);
  if (!disaster || !area) return;
  if (area.x + area.width < minTx - 2 || area.x > maxTx + 2 || area.y + area.height < minTy - 2 || area.y > maxTy + 2) return;

  const px = area.x * TILE_SIZE;
  const py = area.y * TILE_SIZE;
  const pw = area.width * TILE_SIZE;
  const ph = area.height * TILE_SIZE;
  const cx = px + pw * 0.5;
  const cy = py + ph * 0.5;
  const clearProgress = Math.max(
    0,
    Math.min(1, (disaster.landslideWorkDone ?? 0) / Math.max(0.5, disaster.landslideWorkRequired ?? 2.5)),
  );
  const remainScale = 1 - clearProgress * 0.42;

  ctx.save();
  // 1. Torn earth & scree apron
  const apron = ctx.createRadialGradient(cx, cy, pw * 0.14, cx, cy, pw * 0.68);
  apron.addColorStop(0, 'rgba(66, 54, 40, 0.88)');
  apron.addColorStop(0.65, 'rgba(92, 78, 60, 0.64)');
  apron.addColorStop(1, 'rgba(92, 78, 60, 0)');
  ctx.fillStyle = apron;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, pw * 0.66, ph * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Ground fissures / cracks radiating from impact zone
  ctx.strokeStyle = 'rgba(32, 24, 18, 0.74)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + pseudoRand(i * 11) * 0.4;
    const r0 = pw * 0.22;
    const r1 = pw * (0.48 + pseudoRand(i * 17) * 0.16);
    const midA = a + (pseudoRand(i * 23) - 0.5) * 0.25;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(midA) * ((r0 + r1) * 0.52), cy + Math.sin(midA) * ((r0 + r1) * 0.52));
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  for (let i = 0; i < 48; i += 1) {
    const a = pseudoRand(i * 5 + 3) * Math.PI * 2;
    const d = Math.sqrt(pseudoRand(i * 5 + 7)) * pw * 0.56;
    const sr = 2.2 + pseudoRand(i * 5 + 11) * 3.4;
    ctx.fillStyle = i % 2 === 0 ? '#787268' : '#4f4a42';
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.92, sr, sr * 0.72, a, 0, Math.PI * 2);
    ctx.fill();
  }
  const boulders: Array<{ x: number; y: number; r: number; seed: number }> = [];
  const count = Math.max(5, Math.round(14 * (1 - clearProgress * 0.5)));
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + pseudoRand(i * 19 + 4) * 0.45;
    const ring = i < 4 ? 0.14 : i < 9 ? 0.3 : 0.43;
    const br = (i < 4 ? 17 : i < 9 ? 13.5 : 10) * remainScale * (0.85 + pseudoRand(i * 13) * 0.3);
    boulders.push({ x: cx + Math.cos(a) * pw * ring, y: cy + Math.sin(a) * ph * ring * 0.88, r: br, seed: i * 31 + area.x * 7 + area.y });
  }
  boulders.sort((a, b) => a.y - b.y);
  for (const b of boulders) drawPolygonBoulder(ctx, b.x, b.y, b.r, b.seed);
  for (let d = 0; d < 6; d += 1) {
    const phase = (simTimeSec * 0.28 + d * 0.17) % 1;
    const dx = cx + (pseudoRand(d * 29 + 1) - 0.5) * pw * 0.7 + phase * 18;
    const dy = cy + (pseudoRand(d * 29 + 2) - 0.5) * ph * 0.55 - phase * 14;
    ctx.fillStyle = `rgba(186, 174, 152, ${(Math.sin(phase * Math.PI) * 0.24).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(dx, dy, 12 + phase * 16, 0, Math.PI * 2);
    ctx.fill();
  }
  if (clearProgress > 0.01) {
    const bw = Math.min(pw * 0.78, 92);
    ctx.fillStyle = 'rgba(20, 16, 12, 0.84)';
    ctx.fillRect(cx - bw * 0.5 - 1, py + ph + 5, bw + 2, 7);
    ctx.fillStyle = '#c89b4b';
    ctx.fillRect(cx - bw * 0.5, py + ph + 6, bw * clearProgress, 5);
  }
  ctx.restore();
}

export function drawWorldDisasterEffects(
  ctx: CanvasRenderingContext2D,
  _map: WorldMap,
  settlement: SettlementState,
  simTimeSec: number,
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
): void {
  const disaster = getActiveDisaster(settlement);
  if (!disaster || disaster.id === 'flood') return;

  if (disaster.id === 'drought') {
    ctx.fillStyle = 'rgba(202, 152, 66, 0.09)';
    ctx.fillRect(minTx * TILE_SIZE, minTy * TILE_SIZE, (maxTx - minTx + 1) * TILE_SIZE, (maxTy - minTy + 1) * TILE_SIZE);
    return;
  }

  if (disaster.id === 'landslide') {
    drawLandslideRubble(ctx, settlement, simTimeSec, minTx, maxTx, minTy, maxTy);
    return;
  }

  if (disaster.id === 'wildfire') {
    for (let i = 0; i < disaster.burningTiles.length; i += 1) {
      const tile = disaster.burningTiles[i];
      if (tile.x < minTx - 2 || tile.x > maxTx + 2 || tile.y < minTy - 2 || tile.y > maxTy + 2) continue;
      const cx = (tile.x + 0.5) * TILE_SIZE;
      const cy = (tile.y + 0.5) * TILE_SIZE;
      const inten = Math.max(0.25, tile.intensity);
      const flick = Math.sin(simTimeSec * 9.5 + i * 2.3) * 2.2;

      ctx.fillStyle = `rgba(26, 16, 12, ${(0.55 * inten).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 15 * inten, 0, Math.PI * 2);
      ctx.fill();

      for (let s = 0; s < 3; s += 1) {
        const phase = (simTimeSec * 0.65 + s * 0.33 + i * 0.17) % 1;
        const sx = cx + Math.sin(phase * 4 + i) * 6 + phase * 10;
        const sy = cy - 6 - phase * 26;
        ctx.fillStyle = `rgba(52, 46, 44, ${((1 - phase) * 0.42 * inten).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 5 + phase * 8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(232, 86, 24, 0.88)';
      ctx.beginPath();
      ctx.moveTo(cx - 10 * inten, cy + 5);
      ctx.quadraticCurveTo(cx - 4, cy - 16 * inten + flick, cx, cy - 22 * inten - flick);
      ctx.quadraticCurveTo(cx + 6, cy - 14 * inten - flick, cx + 10 * inten, cy + 5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 206, 72, 0.92)';
      ctx.beginPath();
      ctx.moveTo(cx - 5 * inten, cy + 4);
      ctx.quadraticCurveTo(cx, cy - 11 * inten - flick * 0.7, cx + 5 * inten, cy + 4);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (disaster.id === 'locusts') {
    const x0 = minTx * TILE_SIZE;
    const y0 = minTy * TILE_SIZE;
    const w = Math.max(TILE_SIZE, (maxTx - minTx + 1) * TILE_SIZE);
    const h = Math.max(TILE_SIZE, (maxTy - minTy + 1) * TILE_SIZE);
    ctx.fillStyle = 'rgba(72, 56, 26, 0.72)';
    for (let i = 0; i < 95; i += 1) {
      const rx = (pseudoRand(i * 3 + 1) * w + simTimeSec * (34 + (i % 5) * 8)) % w;
      const ry = (pseudoRand(i * 3 + 2) * h + Math.sin(simTimeSec * 6 + i) * 7 + h) % h;
      ctx.fillRect(x0 + rx, y0 + ry, 3.2, 1.8);
    }
  }
}
