import { BIOMES_CONFIG, type BiomeId } from '../data/biomesConfig';
import {
  SAXONY_NODES,
  SAXONY_NORTH_SEA_COAST,
  SAXONY_RIVERS,
  SAXONY_WORLD_SIZE,
  type SaxonyRegionId,
} from '../data/saxonyMapConfig';

export interface ResolvedStartLocation {
  readonly x: number;
  readonly y: number;
  readonly region: SaxonyRegionId;
  readonly biomeId: BiomeId;
  readonly hasRiver: boolean;
  readonly hasCoast: boolean;
  readonly nearestNodes: readonly string[];
  readonly seed: number;
}

function pointToSegmentDist(
  px: number, py: number,
  ax: number, ay: number,
  bx: number, by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function isPointInNorthSea(x: number, y: number): boolean {
  let inside = false;
  const poly = SAXONY_NORTH_SEA_COAST;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distanceToNorthSeaCoast(x: number, y: number): number {
  let best = Infinity;
  const poly = SAXONY_NORTH_SEA_COAST;
  for (let i = 1; i < poly.length; i += 1) {
    const d = pointToSegmentDist(x, y, poly[i - 1][0], poly[i - 1][1], poly[i][0], poly[i][1]);
    if (d < best) best = d;
  }
  return best;
}

function hasRiverNearPoint(x: number, y: number): boolean {
  for (const r of SAXONY_RIVERS) {
    for (let i = 1; i < r.points.length; i += 1) {
      const [ax, ay] = r.points[i - 1];
      const [bx, by] = r.points[i];
      if (pointToSegmentDist(x, y, ax, ay, bx, by) <= 44) return true;
    }
  }
  return false;
}

export function resolveRegionAtCoords(x: number, y: number): SaxonyRegionId {
  if (y < 410 && x < 1030) return 'nordalbingia';
  if (x > 1135 || y > 1280 || (x > 1000 && y < 380)) return 'borderlands';
  if (x < 495) return 'westphalia';
  if (x >= 815) return 'ostphalia';
  return 'engern';
}

export function resolveBiomeAtCoords(
  x: number,
  y: number,
  hasRiver: boolean,
  hasCoast: boolean,
): BiomeId {
  if (hasCoast) return 'sea_coast';
  if (x >= 890 && x <= 1060 && y >= 1015 && y <= 1150 && !hasRiver) return 'mountain_gorge';
  if (x >= 730 && x <= 975 && y >= 500 && y <= 675 && !hasRiver) return 'dry_heath';
  if ((x >= 1035 && x <= 1340 && y >= 870 && y <= 1160 && !hasRiver) || (x >= 340 && x <= 485 && y >= 1050 && y <= 1180)) {
    return 'fertile_plain';
  }
  if (hasRiver) {
    if ((x < 330 && y < 840) || (y < 450 && x >= 520 && x <= 920)) return 'border_marsh';
    if (x >= 850 && y >= 990) return 'rocky_foothills';
    if (x >= 640 && x <= 760 && y >= 1000 && y <= 1220) return 'deep_forest';
    return 'river_valley';
  }
  let bestNode = SAXONY_NODES[0];
  let bestDist = Infinity;
  for (const n of SAXONY_NODES) {
    if (n.id === 'player_capital') continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestDist) { bestDist = d; bestNode = n; }
  }
  const nb = bestNode.biomeId;
  return !BIOMES_CONFIG[nb].hasRiver && !BIOMES_CONFIG[nb].hasCoast ? nb : 'deep_forest';
}

export function resolveCustomStartLocation(rawX: number, rawY: number): ResolvedStartLocation {
  let x = Math.max(40, Math.min(SAXONY_WORLD_SIZE - 40, Math.round(rawX)));
  let y = Math.max(40, Math.min(SAXONY_WORLD_SIZE - 40, Math.round(rawY)));
  while (isPointInNorthSea(x, y) && y < SAXONY_WORLD_SIZE - 40) {
    y += 18;
    if (x < 680) x += 10;
  }
  const hasRiver = hasRiverNearPoint(x, y);
  const coastDist = distanceToNorthSeaCoast(x, y);
  const balticCoast = x >= 880 && x <= 1450 && y <= 350;
  const hasCoast = !hasRiver && (coastDist <= 48 || balticCoast);
  const region = resolveRegionAtCoords(x, y);
  const biomeId = resolveBiomeAtCoords(x, y, hasRiver, hasCoast);
  const nearestNodes = [...SAXONY_NODES]
    .filter((n) => n.id !== 'player_capital')
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
    .slice(0, 2)
    .map((n) => n.name);
  const seed = Math.max(101, ((x * 73 + y * 137) % 8999) + 1000);
  return { x, y, region, biomeId, hasRiver, hasCoast, nearestNodes, seed };
}
