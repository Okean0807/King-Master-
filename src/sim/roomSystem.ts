import {
  ROOM_QUALITY_META,
  ROOM_TYPE_META,
  type ModularFurnitureId,
  type RoomQualityId,
  type RoomTypeId,
} from '../data/modularBuildConfig';
import { tileKey, type ModularRoom, type ModularTile } from './modularGrid';

const MAX_ROOM_FLOOD_TILES = 260;

function isCompletedWallBoundary(tile?: ModularTile): boolean {
  return Boolean(tile && tile.wall && tile.buildProgress >= 1);
}

function classifyRoomType(
  furnitureCounts: Partial<Record<ModularFurnitureId, number>>,
  tileCount: number,
  hasDoor: boolean,
  hasWarmFloor: boolean,
): RoomTypeId {
  const beds = (furnitureCounts.straw_bed ?? 0) + (furnitureCounts.carved_bed ?? 0);
  if ((furnitureCounts.throne_hochsitz ?? 0) > 0 && (furnitureCounts.table_bench ?? 0) > 0 && (furnitureCounts.hearth ?? 0) > 0 && tileCount >= 32) {
    return 'mead_hall';
  }
  if ((furnitureCounts.carved_bed ?? 0) > 0 && (furnitureCounts.chest ?? 0) > 0 && (furnitureCounts.table_bench ?? 0) > 0 && hasDoor && hasWarmFloor) {
    return 'noble_chambers';
  }
  if ((furnitureCounts.anvil_forge ?? 0) > 0) return 'smithy_workshop';
  if ((furnitureCounts.altar ?? 0) > 0) return 'chapel';
  if ((furnitureCounts.barrel_rack ?? 0) > 0 && beds === 0 && (furnitureCounts.hearth ?? 0) === 0) return 'cellar';
  if ((furnitureCounts.hearth ?? 0) > 0 && beds > 0) return 'living_house';
  if (beds > 0) return 'living_house';
  return 'unassigned';
}

function computeRoomQuality(
  roomType: RoomTypeId,
  tiles: readonly ModularTile[],
  wallTiles: readonly ModularTile[],
): RoomQualityId {
  const stoneWallCount = wallTiles.filter((t) => t.wall === 'stone' || t.wall === 'door_iron').length;
  const logWallCount = wallTiles.filter((t) => t.wall === 'log').length;
  const stoneOrTimberFloors = tiles.filter((t) => t.floor === 'stone_slab' || t.floor === 'timber' || t.floor === 'rug').length;
  const hasEliteFurniture = tiles.some((t) => t.furniture === 'carved_bed' || t.furniture === 'throne_hochsitz');

  if (roomType === 'noble_chambers' || (hasEliteFurniture && stoneWallCount >= Math.max(4, wallTiles.length * 0.4))) {
    return 'noble_chambers';
  }
  if (wallTiles.length > 0 && stoneWallCount >= wallTiles.length * 0.5) {
    return 'stone_manor';
  }
  if (logWallCount >= wallTiles.length * 0.4 || stoneOrTimberFloors >= tiles.length * 0.5) {
    return 'sturdy_home';
  }
  return 'raw_shack';
}

export function recomputeModularRooms(
  modularTiles: Readonly<Record<string, ModularTile>>,
  mapWidth: number,
  mapHeight: number,
): readonly ModularRoom[] {
  const visitedInterior = new Set<string>();
  const rooms: ModularRoom[] = [];
  const allEntries = Object.values(modularTiles);

  for (const seed of allEntries) {
    if (seed.buildProgress < 1 || seed.wall) continue;
    const seedKey = tileKey(seed.x, seed.y);
    if (visitedInterior.has(seedKey)) continue;

    // BFS flood-fill interior tiles bounded by completed walls/doors
    const queue: { x: number; y: number }[] = [{ x: seed.x, y: seed.y }];
    const localVisited = new Set<string>([seedKey]);
    const boundaryWallKeys = new Set<string>();
    let isEnclosed = true;

    for (let head = 0; head < queue.length; head += 1) {
      const cur = queue[head]!;
      if (localVisited.size > MAX_ROOM_FLOOD_TILES) {
        isEnclosed = false;
        break;
      }
      const neighbors = [
        { x: cur.x + 1, y: cur.y },
        { x: cur.x - 1, y: cur.y },
        { x: cur.x, y: cur.y + 1 },
        { x: cur.x, y: cur.y - 1 },
      ];
      for (const n of neighbors) {
        if (n.x < 1 || n.y < 1 || n.x >= mapWidth - 1 || n.y >= mapHeight - 1) {
          isEnclosed = false;
          break;
        }
        const nk = tileKey(n.x, n.y);
        const nt = modularTiles[nk];
        if (isCompletedWallBoundary(nt)) {
          boundaryWallKeys.add(nk);
          continue;
        }
        // Only tiles inside the modular footprint or bounded by walls can be traversed;
        // if an adjacent tile has no modularTile at all, allow flood only if still enclosed up to MAX_ROOM_FLOOD_TILES
        if (!localVisited.has(nk)) {
          localVisited.add(nk);
          queue.push(n);
        }
      }
      if (!isEnclosed) break;
    }

    for (const k of localVisited) visitedInterior.add(k);
    if (!isEnclosed || boundaryWallKeys.size < 8 || localVisited.size < 2) continue;

    const interiorTiles: ModularTile[] = [];
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    const furnitureCounts: Partial<Record<ModularFurnitureId, number>> = {};

    for (const k of localVisited) {
      const t = modularTiles[k];
      if (t) {
        interiorTiles.push(t);
        if (t.furniture) {
          furnitureCounts[t.furniture] = (furnitureCounts[t.furniture] ?? 0) + 1;
        }
      }
      const comma = k.indexOf(',');
      const tx = Number(k.slice(0, comma));
      const ty = Number(k.slice(comma + 1));
      if (tx < minX) minX = tx;
      if (ty < minY) minY = ty;
      if (tx > maxX) maxX = tx;
      if (ty > maxY) maxY = ty;
    }

    const wallTiles: ModularTile[] = [];
    for (const wk of boundaryWallKeys) {
      const wt = modularTiles[wk];
      if (wt) {
        wallTiles.push(wt);
        if (wt.x < minX) minX = wt.x;
        if (wt.y < minY) minY = wt.y;
        if (wt.x > maxX) maxX = wt.x;
        if (wt.y > maxY) maxY = wt.y;
      }
    }

    const hasDoor = wallTiles.some((w) => w.wall === 'door_wood' || w.wall === 'door_iron' || w.wall === 'gate');
    const hasWarmFloor = interiorTiles.some((t) => t.floor === 'timber' || t.floor === 'stone_slab' || t.floor === 'rug');
    const roomType = classifyRoomType(furnitureCounts, localVisited.size, hasDoor, hasWarmFloor);
    const quality = computeRoomQuality(roomType, interiorTiles, wallTiles);
    const qMeta = ROOM_QUALITY_META[quality];
    const beds = (furnitureCounts.straw_bed ?? 0) + (furnitureCounts.carved_bed ?? 0);
    const housingCapacity = roomType === 'living_house' || roomType === 'noble_chambers' ? beds : 0;
    const moodBonus = qMeta.moodBonus + (furnitureCounts.carved_bed ?? 0) * 2 + (roomType === 'mead_hall' ? 12 : 0);

    rooms.push({
      id: `room-${minX}-${minY}-${rooms.length + 1}`,
      name: `${ROOM_TYPE_META[roomType].label} #${rooms.length + 1}`,
      roomType,
      quality,
      tileKeys: Array.from(localVisited),
      areaSqM: Math.round(localVisited.size * 2.25 * 10) / 10,
      bounds: { minX, minY, maxX, maxY },
      housingCapacity,
      firewoodSavePct: qMeta.firewoodSavePct,
      moodBonus,
      hasCellarBonus: roomType === 'cellar',
      hasForgeBonus: roomType === 'smithy_workshop',
      pietyBonus: roomType === 'chapel' ? 4 : 0,
      furnitureCounts,
    });
  }

  return rooms;
}

export function autoCoverCompletedRoomRoofs(
  modularTiles: Record<string, ModularTile>,
  rooms: readonly ModularRoom[],
): void {
  for (const room of rooms) {
    for (const k of room.tileKeys) {
      const existing = modularTiles[k];
      if (existing && !existing.roof) {
        modularTiles[k] = { ...existing, roof: 'thatch' };
      } else if (!existing) {
        const comma = k.indexOf(',');
        const x = Number(k.slice(0, comma));
        const y = Number(k.slice(comma + 1));
        modularTiles[k] = { x, y, roof: 'thatch', buildProgress: 1 };
      }
    }
  }
}
