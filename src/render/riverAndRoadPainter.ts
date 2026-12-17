import { BIOMES_CONFIG } from '../data/biomesConfig';
import {
  TERRAIN_TO_ID,
  TILE_SIZE,
  type SeasonPalette,
} from '../data/worldConfig';
import type { WorldMap } from '../sim/mapGen';
import { hashCoords, type Render2DContext } from './terrainBaker';
import { getWorldPattern } from './WorldArtAtlas';

function smoothSeries(values: number[], radius: number): number[] {
  const out = new Array<number>(values.length);
  for (let i = 0; i < values.length; i += 1) {
    let sum = 0;
    let count = 0;
    for (let k = -radius; k <= radius; k += 1) {
      const idx = Math.max(0, Math.min(values.length - 1, i + k));
      sum += values[idx];
      count += 1;
    }
    out[i] = sum / count;
  }
  return out;
}

function traceSmoothBandPolygon(
  ctx: Render2DContext,
  leftX: number[],
  rightX: number[],
  height: number,
  leftOffset: number,
  rightOffset: number,
): void {
  const leftPts = new Array<{ x: number; y: number }>(height);
  const rightPts = new Array<{ x: number; y: number }>(height);
  for (let r = 0; r < height; r += 1) {
    const y = r === 0 ? -TILE_SIZE : r === height - 1 ? height * TILE_SIZE + TILE_SIZE : (r + 0.5) * TILE_SIZE;
    leftPts[r] = { x: leftX[r] + leftOffset, y };
    rightPts[r] = { x: rightX[r] + rightOffset, y };
  }

  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length - 1; i += 1) {
    const midX = (leftPts[i].x + leftPts[i + 1].x) * 0.5;
    const midY = (leftPts[i].y + leftPts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(leftPts[i].x, leftPts[i].y, midX, midY);
  }
  const lastL = leftPts[leftPts.length - 1];
  ctx.lineTo(lastL.x, lastL.y);

  const lastR = rightPts[rightPts.length - 1];
  ctx.lineTo(lastR.x, lastR.y);
  for (let i = rightPts.length - 2; i >= 1; i -= 1) {
    const midX = (rightPts[i].x + rightPts[i - 1].x) * 0.5;
    const midY = (rightPts[i].y + rightPts[i - 1].y) * 0.5;
    ctx.quadraticCurveTo(rightPts[i].x, rightPts[i].y, midX, midY);
  }
  ctx.lineTo(rightPts[0].x, rightPts[0].y);
  ctx.closePath();
}

function strokeSmoothEdge(
  ctx: Render2DContext,
  edgeX: number[],
  height: number,
  offset: number,
): void {
  ctx.beginPath();
  ctx.moveTo(edgeX[0] + offset, -TILE_SIZE);
  for (let i = 1; i < height - 1; i += 1) {
    const x1 = edgeX[i] + offset;
    const y1 = (i + 0.5) * TILE_SIZE;
    const mx = (x1 + edgeX[i + 1] + offset) * 0.5;
    const my = (y1 + (i + 1.5) * TILE_SIZE) * 0.5;
    ctx.quadraticCurveTo(x1, y1, mx, my);
  }
  ctx.lineTo(edgeX[height - 1] + offset, height * TILE_SIZE + TILE_SIZE);
  ctx.stroke();
}

export function paintSmoothRiverAndShore(
  ctx: Render2DContext,
  map: WorldMap,
  palette: SeasonPalette,
): void {
  const shoreL = new Array<number>(map.height).fill(map.width * TILE_SIZE);
  const shoreR = new Array<number>(map.height).fill(map.width * TILE_SIZE);
  const riverL = new Array<number>(map.height).fill(map.width * TILE_SIZE);
  const riverR = new Array<number>(map.height).fill(map.width * TILE_SIZE);
  const mainChannelMinX = Math.floor(map.width * 0.72);
  let hasMainRiver = false;

  for (let y = 0; y < map.height; y += 1) {
    const row = y * map.width;
    let sMin = map.width;
    let sMax = 0;
    let rMin = map.width;
    let rMax = 0;
    for (let x = mainChannelMinX; x < map.width; x += 1) {
      const tid = map.tiles[row + x];
      if (tid === TERRAIN_TO_ID.shore || tid === TERRAIN_TO_ID.river) {
        if (x < sMin) sMin = x;
        if (x > sMax) sMax = x;
      }
      if (tid === TERRAIN_TO_ID.river) {
        hasMainRiver = true;
        if (x < rMin) rMin = x;
        if (x > rMax) rMax = x;
      }
    }
    shoreL[y] = sMin * TILE_SIZE;
    shoreR[y] = (sMax + 1) * TILE_SIZE;
    riverL[y] = rMin * TILE_SIZE;
    riverR[y] = (rMax + 1) * TILE_SIZE;
  }

  if (!hasMainRiver) return;

  // Double-pass smoothing eliminates angular tile staircases completely
  const smShoreL = smoothSeries(smoothSeries(shoreL, 4), 3);
  const smShoreR = smoothSeries(smoothSeries(shoreR, 4), 3);
  const smRiverL = smoothSeries(smoothSeries(riverL, 4), 3);
  const smRiverR = smoothSeries(smoothSeries(riverR, 4), 3);

  // 1. Soft grass-to-sand outer transition (two feathered passes)
  traceSmoothBandPolygon(ctx, smShoreL, smShoreR, map.height, -20, 20);
  ctx.fillStyle = palette.shore[0];
  ctx.globalAlpha = 0.24;
  ctx.fill();
  traceSmoothBandPolygon(ctx, smShoreL, smShoreR, map.height, -10, 10);
  ctx.globalAlpha = 0.52;
  ctx.fill();
  ctx.globalAlpha = 1;

  // 2. Dry sandy shore
  traceSmoothBandPolygon(ctx, smShoreL, smShoreR, map.height, 0, 0);
  ctx.fillStyle = palette.shore[0];
  ctx.fill();

  // 3. Damp darker sand band hugging river waterline
  traceSmoothBandPolygon(ctx, smRiverL, smRiverR, map.height, -16, 16);
  ctx.fillStyle = palette.snowDust > 0 ? '#9eb0be' : palette.shore[1];
  ctx.globalAlpha = 0.48;
  ctx.fill();
  traceSmoothBandPolygon(ctx, smRiverL, smRiverR, map.height, -8, 8);
  ctx.globalAlpha = 0.85;
  ctx.fill();
  const shoreSoilPat = palette.snowDust === 0 ? getWorldPattern(ctx, 'terrain-soil', TILE_SIZE) : null;
  if (shoreSoilPat) {
    ctx.fillStyle = shoreSoilPat;
    ctx.globalAlpha = 0.26;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 4. Graduated shallow shoal -> mid water -> deep channel with terrain-water texture
  const isSea = BIOMES_CONFIG[map.biomeId].hasCoast;
  const waterPat = getWorldPattern(ctx, 'terrain-water', TILE_SIZE);
  traceSmoothBandPolygon(ctx, smRiverL, smRiverR, map.height, -1, 1);
  if (waterPat) {
    ctx.fillStyle = waterPat;
    ctx.fill();
    // Soft shoreline shallow tint + winter freeze-over glaze
    ctx.fillStyle = palette.isRiverFrozen
      ? 'rgba(186, 214, 232, 0.62)'
      : isSea
        ? 'rgba(54, 118, 142, 0.30)'
        : 'rgba(66, 126, 142, 0.24)';
    ctx.fill();

    traceSmoothBandPolygon(ctx, smRiverL, smRiverR, map.height, 12, -12);
    ctx.fillStyle = palette.isRiverFrozen
      ? 'rgba(164, 198, 220, 0.24)'
      : isSea
        ? 'rgba(20, 56, 78, 0.26)'
        : 'rgba(22, 54, 70, 0.20)';
    ctx.fill();

    traceSmoothBandPolygon(ctx, smRiverL, smRiverR, map.height, 26, -26);
    ctx.fillStyle = palette.isRiverFrozen
      ? 'rgba(148, 184, 208, 0.22)'
      : isSea
        ? 'rgba(12, 36, 54, 0.28)'
        : 'rgba(14, 38, 52, 0.22)';
    ctx.fill();
  } else {
    ctx.fillStyle = palette.isRiverFrozen ? '#b8d2e2' : isSea ? '#417d96' : '#4f8c9f';
    ctx.fill();

    traceSmoothBandPolygon(ctx, smRiverL, smRiverR, map.height, 10, -10);
    ctx.fillStyle = palette.isRiverFrozen ? '#a0c0d4' : isSea ? '#2b5f7a' : '#356d84';
    ctx.fill();

    traceSmoothBandPolygon(ctx, smRiverL, smRiverR, map.height, 24, -24);
    ctx.fillStyle = isSea && !palette.isRiverFrozen ? '#214d68' : palette.river[0];
    ctx.fill();
  }

  // 5. Soft waterline foam / frosted rim highlights
  ctx.save();
  ctx.strokeStyle = palette.isRiverFrozen ? 'rgba(232, 244, 252, 0.55)' : 'rgba(202, 232, 242, 0.34)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  strokeSmoothEdge(ctx, smRiverL, map.height, 2);
  strokeSmoothEdge(ctx, smRiverR, map.height, -2);
  ctx.restore();

  // 6. Subtle shore pebbles & winter ice cracks along smooth river
  for (let ty = 0; ty < map.height; ty += 1) {
    const h = hashCoords(ty, 17, map.seed + 719);
    const sx = smShoreL[ty] + 10 + h * Math.max(8, smRiverL[ty] - smShoreL[ty] - 20);
    const sy = (ty + 0.5) * TILE_SIZE;
    ctx.fillStyle = palette.snowDust > 0 ? 'rgba(242,248,254,0.45)' : 'rgba(84,70,48,0.28)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 2.5 + h * 2.5, 1.6 + h, h * 3, 0, Math.PI * 2);
    ctx.fill();

    if (palette.isRiverFrozen && (ty & 1) === 0) {
      const rx = (smRiverL[ty] + smRiverR[ty]) * 0.5 + (h - 0.5) * 90;
      ctx.strokeStyle = palette.riverHighlight;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rx - 18, sy - 6);
      ctx.lineTo(rx + 4, sy + 3);
      ctx.lineTo(rx + 22, sy - 4);
      ctx.stroke();
    }
  }
}

export function paintCurvedTradeRoad(
  ctx: Render2DContext,
  map: WorldMap,
  palette: SeasonPalette,
): void {
  const centers: number[] = [];
  for (let y = 0; y < map.height; y += 1) {
    const row = y * map.width;
    let sumX = 0;
    let count = 0;
    for (let x = 0; x < map.width; x += 1) {
      if (map.tiles[row + x] === TERRAIN_TO_ID.road) {
        sumX += (x + 0.5) * TILE_SIZE;
        count += 1;
      }
    }
    centers.push(count > 0 ? sumX / count : 14 * TILE_SIZE);
  }
  const smoothX = smoothSeries(centers, 3);
  const pts: Array<{ x: number; y: number }> = [{ x: smoothX[0], y: -TILE_SIZE }];
  for (let y = 1; y < map.height; y += 3) {
    pts.push({ x: smoothX[y], y: (y + 0.5) * TILE_SIZE });
  }
  pts.push({ x: smoothX[map.height - 1], y: map.height * TILE_SIZE + TILE_SIZE });

  const strokeSpline = (offsetX: number, width: number, style: string | CanvasPattern, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x + offsetX, pts[0].y);
    for (let i = 1; i < pts.length - 1; i += 1) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5 + offsetX;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x + offsetX, pts[i].y, mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x + offsetX, last.y);
    ctx.stroke();
    ctx.restore();
  };

  const soilPat = getWorldPattern(ctx, 'terrain-soil', TILE_SIZE);
  strokeSpline(0, 62, palette.road[1], 0.34);
  strokeSpline(0, 48, soilPat ?? palette.road[0], 0.92);
  if (soilPat && palette.snowDust > 0) strokeSpline(0, 48, 'rgba(216, 226, 236, 0.52)', 1);
  strokeSpline(-10, 4.2, palette.snowDust > 0 ? '#788088' : '#57432a', 0.35);
  strokeSpline(10, 4.2, palette.snowDust > 0 ? '#788088' : '#57432a', 0.35);
  strokeSpline(0, 8, palette.meadow[0], palette.snowDust > 0 ? 0.2 : 0.14);

  for (let y = 0; y < map.height; y += 1) {
    const h = hashCoords(y, 91, map.seed + 809);
    const side = h > 0.5 ? 1 : -1;
    const rx = smoothX[y] + side * (22 + h * 8);
    const ry = (y + 0.5) * TILE_SIZE;
    ctx.fillStyle = palette.road[1];
    ctx.globalAlpha = 0.38;
    ctx.beginPath();
    ctx.ellipse(rx, ry, 7 + h * 5, 4 + h * 3, h * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
