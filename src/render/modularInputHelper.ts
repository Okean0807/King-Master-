import { BLUEPRINTS_CONFIG } from '../data/blueprintsConfig';
import type { TileCoord } from '../sim/mapGen';
import { getLineTiles, getRectTiles, tileKey, type ModularToolMode } from '../sim/modularGrid';
import { useGameStore } from '../store/gameStore';

export function computeModularDragPreview(
  tool: ModularToolMode,
  startTile: TileCoord,
  endTile: TileCoord,
): TileCoord[] {
  if (tool.kind === 'wall') {
    return getLineTiles(startTile.x, startTile.y, endTile.x, endTile.y);
  }
  if (tool.kind === 'floor' || tool.kind === 'roof' || tool.kind === 'upgrade_stone' || tool.kind === 'demolish') {
    return getRectTiles(startTile.x, startTile.y, endTile.x, endTile.y);
  }
  if (tool.kind === 'blueprint') {
    const bp = BLUEPRINTS_CONFIG[tool.blueprintId];
    return bp.tiles.map((t) => ({ x: endTile.x + t.dx, y: endTile.y + t.dy }));
  }
  return [{ x: endTile.x, y: endTile.y }];
}

export function tryPickModularRoomAtTile(tile: TileCoord): boolean {
  const state = useGameStore.getState();
  const rooms = state.settlement.modularRooms;
  if (!rooms || rooms.length === 0) return false;
  const key = tileKey(tile.x, tile.y);
  const found = rooms.find((r) => r.tileKeys.includes(key));
  if (found) {
    state.selectModularRoom(found.id);
    return true;
  }
  return false;
}
