import type { BlueprintId } from '../data/blueprintsConfig';
import type {
  ModularCost,
  ModularFloorId,
  ModularFurnitureId,
  ModularRoofId,
  ModularWallId,
  RoomQualityId,
  RoomTypeId,
} from '../data/modularBuildConfig';

export interface ModularTile {
  readonly x: number;
  readonly y: number;
  readonly wall?: ModularWallId;
  readonly floor?: ModularFloorId;
  readonly roof?: ModularRoofId;
  readonly furniture?: ModularFurnitureId;
  readonly buildProgress: number;
  readonly upgradeWallTo?: ModularWallId;
  readonly upgradeFloorTo?: ModularFloorId;
  readonly upgradeRoofTo?: ModularRoofId;
}

export interface ModularRoom {
  readonly id: string;
  readonly name: string;
  readonly roomType: RoomTypeId;
  readonly quality: RoomQualityId;
  readonly tileKeys: readonly string[];
  readonly areaSqM: number;
  readonly bounds: { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number };
  readonly housingCapacity: number;
  readonly firewoodSavePct: number;
  readonly moodBonus: number;
  readonly hasCellarBonus: boolean;
  readonly hasForgeBonus: boolean;
  readonly pietyBonus: number;
  readonly furnitureCounts: Readonly<Partial<Record<ModularFurnitureId, number>>>;
}

export type ModularToolMode =
  | { readonly kind: 'wall'; readonly id: ModularWallId }
  | { readonly kind: 'floor'; readonly id: ModularFloorId }
  | { readonly kind: 'roof'; readonly id: ModularRoofId }
  | { readonly kind: 'furniture'; readonly id: ModularFurnitureId }
  | { readonly kind: 'upgrade_stone' }
  | { readonly kind: 'demolish' }
  | { readonly kind: 'blueprint'; readonly blueprintId: BlueprintId };

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function parseTileKey(key: string): { readonly x: number; readonly y: number } {
  const comma = key.indexOf(',');
  return {
    x: Number(key.slice(0, comma)),
    y: Number(key.slice(comma + 1)),
  };
}

export function isWallPassable(wall?: ModularWallId): boolean {
  if (!wall) return true;
  return wall === 'door_wood' || wall === 'door_iron' || wall === 'gate';
}

export function isTileModularWallBlocking(tile?: ModularTile): boolean {
  if (!tile || !tile.wall || tile.buildProgress < 1) return false;
  return !isWallPassable(tile.wall);
}

export function hasPendingModularWork(tile: ModularTile): boolean {
  return (
    tile.buildProgress < 1 ||
    Boolean(tile.upgradeWallTo) ||
    Boolean(tile.upgradeFloorTo) ||
    Boolean(tile.upgradeRoofTo)
  );
}

export function getLineTiles(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  let cx = Math.round(x0);
  let cy = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  for (let i = 0; i < 128; i += 1) {
    out.push({ x: cx, y: cy });
    if (cx === tx && cy === ty) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; cx += sx; }
    if (e2 < dx) { err += dx; cy += sy; }
  }
  return out;
}

export function getRectTiles(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const minX = Math.min(Math.round(x0), Math.round(x1));
  const maxX = Math.max(Math.round(x0), Math.round(x1));
  const minY = Math.min(Math.round(y0), Math.round(y1));
  const maxY = Math.max(Math.round(y0), Math.round(y1));
  const out: { x: number; y: number }[] = [];
  for (let y = minY; y <= maxY && out.length < 256; y += 1) {
    for (let x = minX; x <= maxX && out.length < 256; x += 1) {
      out.push({ x, y });
    }
  }
  return out;
}

export function addModularCost(a: Required<ModularCost>, b?: ModularCost): Required<ModularCost> {
  if (!b) return a;
  return {
    logs: a.logs + (b.logs ?? 0),
    stone: a.stone + (b.stone ?? 0),
    clay: a.clay + (b.clay ?? 0),
    iron: a.iron + (b.iron ?? 0),
    hides: a.hides + (b.hides ?? 0),
    pfennigs: a.pfennigs + (b.pfennigs ?? 0),
  };
}

export function normalizeModularTiles(raw: unknown): Record<string, ModularTile> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, ModularTile> = {};
  for (const [k, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const t = val as Record<string, unknown>;
    if (typeof t.x !== 'number' || !Number.isFinite(t.x) || typeof t.y !== 'number' || !Number.isFinite(t.y)) continue;
    const x = Math.max(0, Math.floor(t.x));
    const y = Math.max(0, Math.floor(t.y));
    const bp = typeof t.buildProgress === 'number' && Number.isFinite(t.buildProgress)
      ? Math.max(0, Math.min(1, t.buildProgress))
      : 1;
    out[k] = {
      x,
      y,
      ...(typeof t.wall === 'string' ? { wall: t.wall as ModularWallId } : {}),
      ...(typeof t.floor === 'string' ? { floor: t.floor as ModularFloorId } : {}),
      ...(typeof t.roof === 'string' ? { roof: t.roof as ModularRoofId } : {}),
      ...(typeof t.furniture === 'string' ? { furniture: t.furniture as ModularFurnitureId } : {}),
      buildProgress: bp,
      ...(typeof t.upgradeWallTo === 'string' ? { upgradeWallTo: t.upgradeWallTo as ModularWallId } : {}),
      ...(typeof t.upgradeFloorTo === 'string' ? { upgradeFloorTo: t.upgradeFloorTo as ModularFloorId } : {}),
      ...(typeof t.upgradeRoofTo === 'string' ? { upgradeRoofTo: t.upgradeRoofTo as ModularRoofId } : {}),
    };
  }
  return out;
}
