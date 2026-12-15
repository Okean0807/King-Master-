import { TILE_SIZE, type SeasonId } from '../data/worldConfig';
import type { WorldMap } from '../sim/mapGen';
import type { BuildingInstance } from '../sim/settlement';
import { hashCoords, type CachedSurface, type Render2DContext } from './terrainBaker';

interface CachedPathsLayer {
  readonly key: string;
  readonly surface: CachedSurface;
  readonly originX: number;
  readonly originY: number;
  readonly width: number;
  readonly height: number;
}

let cachedLayer: CachedPathsLayer | null = null;

export function clearVillagePathsCache(): void {
  cachedLayer = null;
}

function createTransparentSurface(width: number, height: number): {
  surface: CachedSurface;
  ctx: Render2DContext;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      const surface = new OffscreenCanvas(width, height);
      const ctx = surface.getContext('2d');
      if (ctx) return { surface, ctx };
    } catch {
      // Fallback to HTMLCanvasElement on restricted WebViews/Safari
    }
  }
  const fallback = document.createElement('canvas');
  fallback.width = width;
  fallback.height = height;
  const ctx = fallback.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable for village paths cache');
  return { surface: fallback, ctx };
}

function getBuildingDoorAnchor(b: BuildingInstance): { x: number; y: number } {
  const cx = (b.x + b.width * 0.5) * TILE_SIZE;
  const doorY = (b.y + b.height + 0.15) * TILE_SIZE;
  return { x: cx, y: doorY };
}

function drawFeatheredCurve(
  ctx: Render2DContext,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  isWinter: boolean,
): void {
  const outer = isWinter ? 'rgba(148, 156, 162, 0.22)' : 'rgba(130, 108, 72, 0.24)';
  const mid = isWinter ? 'rgba(124, 130, 134, 0.28)' : 'rgba(116, 94, 60, 0.34)';
  const core = isWinter ? 'rgba(104, 108, 112, 0.22)' : 'rgba(98, 77, 48, 0.24)';

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, width] of [
    [outer, 24],
    [mid, 14],
    [core, 7],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
  }
}

export function drawCachedVillagePaths(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  season: SeasonId,
): void {
  const center = map.landmarks.clearingCenter;
  const hubX = (center.x + 0.5) * TILE_SIZE;
  const hubY = (center.y + 0.5) * TILE_SIZE;

  const connected = buildings.filter((b) => {
    if (b.typeId === 'field' || b.typeId === 'palisade') return false;
    const distTiles = Math.hypot(b.x + b.width * 0.5 - center.x, b.y + b.height * 0.5 - center.y);
    return distTiles <= 26;
  });

  const sig = connected.map((b) => `${b.id}@${b.x},${b.y}`).join('|');
  const key = `${map.seed}:${season}:${sig}`;

  if (!cachedLayer || cachedLayer.key !== key) {
    let minX = hubX - 5 * TILE_SIZE;
    let maxX = hubX + 5 * TILE_SIZE;
    let minY = hubY - 5 * TILE_SIZE;
    let maxY = hubY + 5 * TILE_SIZE;

    for (const b of connected) {
      const a = getBuildingDoorAnchor(b);
      minX = Math.min(minX, a.x - 2.5 * TILE_SIZE);
      maxX = Math.max(maxX, a.x + 2.5 * TILE_SIZE);
      minY = Math.min(minY, a.y - 2.5 * TILE_SIZE);
      maxY = Math.max(maxY, a.y + 2.5 * TILE_SIZE);
    }

    const originX = Math.max(0, Math.floor(minX));
    const originY = Math.max(0, Math.floor(minY));
    const width = Math.max(64, Math.min(map.width * TILE_SIZE - originX, Math.ceil(maxX - originX)));
    const height = Math.max(64, Math.min(map.height * TILE_SIZE - originY, Math.ceil(maxY - originY)));
    const { surface, ctx: pctx } = createTransparentSurface(width, height);
    const isWinter = season === 'winter';

    // Soft trodden central village square around the Thing-stone
    const lx = hubX - originX;
    const ly = hubY - originY;
    const plazaGrad = pctx.createRadialGradient(lx, ly, 10, lx, ly, 58);
    plazaGrad.addColorStop(0, isWinter ? 'rgba(132, 138, 144, 0.36)' : 'rgba(118, 96, 62, 0.42)');
    plazaGrad.addColorStop(0.6, isWinter ? 'rgba(146, 152, 158, 0.20)' : 'rgba(128, 105, 69, 0.22)');
    plazaGrad.addColorStop(1, 'rgba(128, 105, 69, 0)');
    pctx.fillStyle = plazaGrad;
    pctx.beginPath();
    pctx.arc(lx, ly, 58, 0, Math.PI * 2);
    pctx.fill();

    // Organic feathered curved paths from village center to every building entrance
    for (let i = 0; i < connected.length; i += 1) {
      const b = connected[i];
      const anchor = getBuildingDoorAnchor(b);
      const tx = anchor.x - originX;
      const ty = anchor.y - originY;
      const dx = tx - lx;
      const dy = ty - ly;
      const len = Math.max(1, Math.hypot(dx, dy));
      const perpX = -dy / len;
      const perpY = dx / len;
      const bend = (hashCoords(b.x, b.y, map.seed + 77) - 0.5) * Math.min(36, len * 0.28);
      const ctrlX = (lx + tx) * 0.5 + perpX * bend;
      const ctrlY = (ly + ty) * 0.5 + perpY * bend;

      drawFeatheredCurve(pctx, lx, ly, ctrlX, ctrlY, tx, ty, isWinter);

      // Soft doormat wear patch right in front of entrance
      const doorGrad = pctx.createRadialGradient(tx, ty, 3, tx, ty, 20);
      doorGrad.addColorStop(0, isWinter ? 'rgba(120, 126, 132, 0.34)' : 'rgba(104, 82, 52, 0.38)');
      doorGrad.addColorStop(1, 'rgba(104, 82, 52, 0)');
      pctx.fillStyle = doorGrad;
      pctx.beginPath();
      pctx.arc(tx, ty, 20, 0, Math.PI * 2);
      pctx.fill();

      // Tiny worn pebbles along each dirt trail
      pctx.fillStyle = isWinter ? 'rgba(102, 108, 114, 0.45)' : 'rgba(78, 64, 46, 0.42)';
      for (let s = 1; s <= 4; s += 1) {
        const t = s / 5;
        const px = (1 - t) * (1 - t) * lx + 2 * (1 - t) * t * ctrlX + t * t * tx;
        const py = (1 - t) * (1 - t) * ly + 2 * (1 - t) * t * ctrlY + t * t * ty;
        const jx = (hashCoords(b.x + s, b.y, 91) - 0.5) * 10;
        const jy = (hashCoords(b.x, b.y + s, 103) - 0.5) * 10;
        pctx.beginPath();
        pctx.ellipse(px + jx, py + jy, 1.5, 1.0, t, 0, Math.PI * 2);
        pctx.fill();
      }
    }

    // Subtle dirt apron connecting the two starting Langhaus doors across the north edge
    const houses = connected.filter((b) => b.typeId === 'langhaus');
    if (houses.length >= 2) {
      const a0 = getBuildingDoorAnchor(houses[0]);
      const a1 = getBuildingDoorAnchor(houses[1]);
      drawFeatheredCurve(
        pctx,
        a0.x - originX,
        a0.y - originY,
        (a0.x + a1.x) * 0.5 - originX,
        (a0.y + a1.y) * 0.5 - originY + 12,
        a1.x - originX,
        a1.y - originY,
        isWinter,
      );
    }

    cachedLayer = { key, surface, originX, originY, width, height };
  }

  ctx.drawImage(cachedLayer.surface, cachedLayer.originX, cachedLayer.originY);
}
