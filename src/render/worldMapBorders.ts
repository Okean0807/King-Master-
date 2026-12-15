import {
  SAXONY_FACTIONS,
  SAXONY_NODES,
  SAXONY_NORTH_SEA_COAST,
  SAXONY_WORLD_SIZE,
  type SaxonyFactionId,
  type SaxonyRegionId,
} from '../data/saxonyMapConfig';
import { getCapitalNodeCoords } from '../data/saxonyStartSites';
import type { SeasonId } from '../data/worldConfig';
import type { WorldMapState } from '../sim/worldTick';

const CACHE_SIZE = 960;
const SCALE = CACHE_SIZE / SAXONY_WORLD_SIZE;
const VORONOI_GRID = 240;
const CELL_W = SAXONY_WORLD_SIZE / VORONOI_GRID;

export interface BakedWorldMapLayers {
  readonly key: string;
  readonly baseCanvas: HTMLCanvasElement;
  readonly localBordersCanvas: HTMLCanvasElement;
}

let cachedLayers: BakedWorldMapLayers | null = null;

export function clearWorldMapBordersCache(): void {
  cachedLayers = null;
}

function createOffscreen(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function pointInCoast(wx: number, wy: number): boolean {
  let inside = false;
  const poly = SAXONY_NORTH_SEA_COAST;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > wy !== yj > wy && wx < ((xj - xi) * (wy - yi)) / (yj - yi + 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function drawForestGrove(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  count: number,
  spread: number,
  seed: number,
  isWinter: boolean,
): void {
  for (let i = 0; i < count; i += 1) {
    const a = (i * 2.39996 + seed) % (Math.PI * 2);
    const r = Math.sqrt((i + 0.5) / count) * spread;
    const x = (cx + Math.cos(a) * r) * SCALE;
    const y = (cy + Math.sin(a) * r * 0.8) * SCALE;
    const rad = (4.2 + ((i * 7 + seed) % 4) * 0.9) * SCALE * 1.65;
    ctx.fillStyle = 'rgba(42, 32, 18, 0.16)';
    ctx.beginPath();
    ctx.arc(x + 1.2, y + 1.5, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isWinter
      ? i % 3 === 0 ? 'rgba(130, 146, 134, 0.55)' : 'rgba(92, 112, 98, 0.52)'
      : i % 3 === 0 ? 'rgba(72, 102, 54, 0.48)' : 'rgba(56, 84, 44, 0.44)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isWinter ? 'rgba(232, 240, 238, 0.42)' : 'rgba(128, 152, 82, 0.28)';
    ctx.beginPath();
    ctx.arc(x - rad * 0.28, y - rad * 0.28, rad * 0.48, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHatchedMountain(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  w: number,
  h: number,
  isWinter: boolean,
): void {
  const x = wx * SCALE;
  const y = wy * SCALE;
  const sw = w * SCALE;
  const sh = h * SCALE;
  // Sunlit left slope
  ctx.beginPath();
  ctx.moveTo(x - sw, y + sh * 0.45);
  ctx.lineTo(x, y - sh);
  ctx.lineTo(x + sw * 0.08, y + sh * 0.45);
  ctx.closePath();
  ctx.fillStyle = isWinter ? 'rgba(218, 224, 222, 0.72)' : 'rgba(176, 150, 106, 0.65)';
  ctx.fill();
  // Shaded right slope with hachures
  ctx.beginPath();
  ctx.moveTo(x, y - sh);
  ctx.lineTo(x + sw, y + sh * 0.45);
  ctx.lineTo(x + sw * 0.08, y + sh * 0.45);
  ctx.closePath();
  ctx.fillStyle = isWinter ? 'rgba(116, 128, 132, 0.58)' : 'rgba(104, 78, 48, 0.52)';
  ctx.fill();
  ctx.strokeStyle = isWinter ? 'rgba(72, 84, 90, 0.62)' : 'rgba(66, 46, 28, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - sw, y + sh * 0.45);
  ctx.lineTo(x, y - sh);
  ctx.lineTo(x + sw, y + sh * 0.45);
  for (let k = 1; k <= 3; k += 1) {
    const t = k / 4;
    ctx.moveTo(x + sw * 0.12 * t, y - sh * (1 - t * 1.1));
    ctx.lineTo(x + sw * (0.28 + 0.58 * t), y + sh * (-0.55 + t * 0.95));
  }
  ctx.stroke();
}

function drawMarshPatch(ctx: CanvasRenderingContext2D, wx: number, wy: number, r: number, isWinter: boolean): void {
  ctx.strokeStyle = isWinter ? 'rgba(120, 146, 158, 0.36)' : 'rgba(84, 114, 96, 0.36)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i += 1) {
    const py = (wy + i * (r / 4)) * SCALE;
    const span = Math.max(4, (r - Math.abs(i) * (r / 5)) * SCALE);
    const px = wx * SCALE + (i % 2 === 0 ? -3 : 3);
    ctx.beginPath();
    ctx.moveTo(px - span * 0.5, py);
    ctx.lineTo(px + span * 0.5, py);
    ctx.stroke();
  }
}

export function getBakedWorldMapLayers(
  worldMap: WorldMapState,
  season: SeasonId,
): BakedWorldMapLayers {
  const vassalIds = Object.values(worldMap.nodes)
    .filter((n) => n.vassalized)
    .map((n) => n.id)
    .sort()
    .join(',');
  const cap = getCapitalNodeCoords(worldMap);
  const key = `${season === 'winter' ? 'W' : 'S'}|${cap.x},${cap.y}|${vassalIds}`;
  if (cachedLayers && cachedLayers.key === key) return cachedLayers;

  const isWinter = season === 'winter';
  const baseCanvas = createOffscreen(CACHE_SIZE);
  const localBordersCanvas = createOffscreen(CACHE_SIZE);
  const ctx = baseCanvas.getContext('2d');
  const lctx = localBordersCanvas.getContext('2d');
  if (!ctx || !lctx) {
    cachedLayers = { key, baseCanvas, localBordersCanvas };
    return cachedLayers;
  }

  // 1. Aged parchment base gradient
  const bg = ctx.createRadialGradient(CACHE_SIZE * 0.5, CACHE_SIZE * 0.48, 40, CACHE_SIZE * 0.5, CACHE_SIZE * 0.5, CACHE_SIZE * 0.78);
  bg.addColorStop(0, isWinter ? '#d8dbd4' : '#e2cd9e');
  bg.addColorStop(0.65, isWinter ? '#bec6c2' : '#ccb17e');
  bg.addColorStop(1, isWinter ? '#96a1a0' : '#a78854');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CACHE_SIZE, CACHE_SIZE);

  // Subtle paper grain speckles
  ctx.fillStyle = isWinter ? 'rgba(80, 92, 98, 0.05)' : 'rgba(88, 60, 28, 0.055)';
  for (let i = 0; i < 650; i += 1) {
    const gx = ((i * 7919) % CACHE_SIZE);
    const gy = ((i * 4217 + 131) % CACHE_SIZE);
    ctx.fillRect(gx, gy, 2, 2);
  }

  // 2. Organic-warped Voronoi ownership grid (exclude bandit camps from province ownership)
  const owners = SAXONY_NODES.filter((n) => n.kind !== 'bandit_camp').map((n) => {
    const rt = worldMap.nodes[n.id];
    const effectiveFaction: SaxonyFactionId = n.id === 'player_capital' || rt?.vassalized ? 'player' : n.faction;
    const ox = n.id === 'player_capital' ? cap.x : n.x;
    const oy = n.id === 'player_capital' ? cap.y : n.y;
    return { id: n.id, x: ox, y: oy, faction: effectiveFaction, region: n.region as SaxonyRegionId };
  });

  const grid = new Int16Array(VORONOI_GRID * VORONOI_GRID);
  for (let gy = 0; gy < VORONOI_GRID; gy += 1) {
    const wy = (gy + 0.5) * CELL_W;
    for (let gx = 0; gx < VORONOI_GRID; gx += 1) {
      const wx = (gx + 0.5) * CELL_W;
      if (pointInCoast(wx, wy)) {
        grid[gy * VORONOI_GRID + gx] = -1;
        continue;
      }
      const jx = wx + Math.sin(wy * 0.014) * 20 + Math.cos(wx * 0.01) * 12;
      const jy = wy + Math.cos(wx * 0.015) * 20 + Math.sin(wy * 0.011) * 10;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < owners.length; i += 1) {
        const dx = jx - owners[i].x;
        const dy = jy - owners[i].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist) {
          bestDist = d2;
          bestIdx = i;
        }
      }
      grid[gy * VORONOI_GRID + gx] = bestIdx;
    }
  }

  // Paint semi-transparent faction washes
  const pxStep = CACHE_SIZE / VORONOI_GRID;
  for (let gy = 0; gy < VORONOI_GRID; gy += 1) {
    for (let gx = 0; gx < VORONOI_GRID; gx += 1) {
      const idx = grid[gy * VORONOI_GRID + gx];
      if (idx < 0) continue;
      ctx.fillStyle = SAXONY_FACTIONS[owners[idx].faction].tint;
      ctx.fillRect(gx * pxStep, gy * pxStep, pxStep + 0.5, pxStep + 0.5);
    }
  }

  // Smooth contour border strokes via 2x2 cell-midpoint marching connections
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  lctx.lineCap = 'round';
  for (let gy = 0; gy < VORONOI_GRID - 1; gy += 1) {
    for (let gx = 0; gx < VORONOI_GRID - 1; gx += 1) {
      const a = grid[gy * VORONOI_GRID + gx];
      const b = grid[gy * VORONOI_GRID + gx + 1];
      const c = grid[(gy + 1) * VORONOI_GRID + gx];
      const d = grid[(gy + 1) * VORONOI_GRID + gx + 1];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if (a === b && b === c && c === d) continue;

      const x0 = (gx + 0.5) * pxStep;
      const y0 = (gy + 0.5) * pxStep;
      const pts: (readonly [number, number])[] = [];
      let pairA = a;
      let pairB = b;
      if (a !== b) { pts.push([x0 + pxStep * 0.5, y0]); pairA = a; pairB = b; }
      if (b !== d) { pts.push([x0 + pxStep, y0 + pxStep * 0.5]); pairA = b; pairB = d; }
      if (c !== d) { pts.push([x0 + pxStep * 0.5, y0 + pxStep]); pairA = c; pairB = d; }
      if (a !== c) { pts.push([x0, y0 + pxStep * 0.5]); pairA = a; pairB = c; }
      if (pts.length < 2) continue;

      const oa = owners[pairA];
      const ob = owners[pairB];
      const touchesPlayer = oa.faction === 'player' || ob.faction === 'player';
      const strokeSeg = (target: CanvasRenderingContext2D, color: string, width: number) => {
        target.strokeStyle = color;
        target.lineWidth = width;
        target.beginPath();
        target.moveTo(pts[0][0], pts[0][1]);
        target.lineTo(pts[1][0], pts[1][1]);
        if (pts.length >= 4) { target.moveTo(pts[2][0], pts[2][1]); target.lineTo(pts[3][0], pts[3][1]); }
        target.stroke();
      };

      if (touchesPlayer && oa.faction !== ob.faction) {
        strokeSeg(ctx, 'rgba(92, 58, 14, 0.88)', 3.8);
        strokeSeg(ctx, '#f0c85e', 1.8);
      } else if (oa.faction !== ob.faction || oa.region !== ob.region) {
        strokeSeg(ctx, 'rgba(64, 42, 22, 0.58)', 2.7);
        strokeSeg(ctx, SAXONY_FACTIONS[oa.faction].color, 1.05);
      } else if ((gx + gy) % 2 === 0) {
        strokeSeg(lctx, 'rgba(72, 50, 28, 0.5)', 1.15);
      }
    }
  }

  // 3. North Sea coastal waters + shoreline wave contours
  ctx.beginPath();
  SAXONY_NORTH_SEA_COAST.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x * SCALE, y * SCALE);
    else ctx.lineTo(x * SCALE, y * SCALE);
  });
  ctx.closePath();
  ctx.fillStyle = isWinter ? '#97b2c4' : '#587f96';
  ctx.fill();
  ctx.strokeStyle = isWinter ? '#537388' : '#2d4b5e';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Coast wave lines
  ctx.strokeStyle = isWinter ? 'rgba(235, 246, 252, 0.4)' : 'rgba(218, 236, 245, 0.34)';
  ctx.lineWidth = 1;
  for (let w = 0; w < 6; w += 1) {
    const wy = (55 + w * 48) * SCALE;
    ctx.beginPath();
    ctx.moveTo(24, wy);
    ctx.quadraticCurveTo(110, wy - 6, 195 - w * 18, wy + 2);
    ctx.stroke();
  }

  // 4. Relief: forests, Harz mountains & marshes
  const forests: readonly (readonly [number, number, number, number, number])[] = [
    [475, 935, 24, 95, 11], [790, 560, 22, 90, 23], [1110, 1030, 26, 105, 37],
    [1170, 410, 24, 100, 41], [320, 815, 20, 85, 53], [670, 1240, 22, 95, 67],
    [1315, 620, 20, 90, 73], [205, 1085, 18, 80, 89], [860, 650, 16, 70, 97],
  ];
  for (const [fx, fy, cnt, spr, sd] of forests) drawForestGrove(ctx, fx, fy, cnt, spr, sd, isWinter);

  const mountains: readonly (readonly [number, number, number, number])[] = [
    [915, 1100, 52, 46], [970, 1130, 62, 56], [1035, 1110, 58, 52], [1095, 1135, 48, 42],
    [945, 1170, 50, 44], [1020, 1175, 54, 48], [465, 1010, 38, 30], [505, 1035, 34, 28],
  ];
  for (const [mx, my, mw, mh] of mountains) drawHatchedMountain(ctx, mx, my, mw, mh, isWinter);

  for (const [bx, by, br] of [[470, 465, 65], [690, 255, 60], [1345, 790, 72], [395, 690, 55]]) {
    drawMarshPatch(ctx, bx, by, br, isWinter);
  }

  cachedLayers = { key, baseCanvas, localBordersCanvas };
  return cachedLayers;
}
