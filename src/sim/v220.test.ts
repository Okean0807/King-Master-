import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_VERSION } from '../data/worldConfig';
import { SimulationEngine } from './engine';
import { generateMap, getTerrainAt, type WorldMap } from './mapGen';
import {
  applyBlueprint,
  instantCompleteModularBuild,
  queueModularPlacement,
  queueUpgradeToStone,
} from './modularActions';
import { tileKey } from './modularGrid';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { getBuildingAtTile, type SettlementState } from './settlement';

function findClearArea(map: WorldMap, settlement: SettlementState, w: number, h: number): { x: number; y: number } {
  for (let y = 10; y < map.height - h - 10; y += 2) {
    for (let x = 10; x < map.width - w - 10; x += 2) {
      let ok = true;
      for (let dy = 0; dy < h && ok; dy += 1) {
        for (let dx = 0; dx < w && ok; dx += 1) {
          const t = getTerrainAt(map, x + dx, y + dy);
          if (t === 'river' || t === 'swamp' || getBuildingAtTile(settlement.buildings, x + dx, y + dy)) {
            ok = false;
          }
        }
      }
      if (ok) return { x, y };
    }
  }
  return { x: 20, y: 20 };
}

function buildPerimeterCoords(ox: number, oy: number, w: number, h: number, skip?: { x: number; y: number }) {
  const walls: { x: number; y: number }[] = [];
  for (let x = ox; x < ox + w; x += 1) {
    if (!skip || skip.x !== x || skip.y !== oy) walls.push({ x, y: oy });
    if (!skip || skip.x !== x || skip.y !== oy + h - 1) walls.push({ x, y: oy + h - 1 });
  }
  for (let y = oy + 1; y < oy + h - 1; y += 1) {
    if (!skip || skip.x !== ox || skip.y !== y) walls.push({ x: ox, y });
    if (!skip || skip.x !== ox + w - 1 || skip.y !== y) walls.push({ x: ox + w - 1, y });
  }
  return walls;
}

test('v2.2.0: APP_VERSION is v2.2.0', () => {
  assert.equal(APP_VERSION, 'v2.3.0');
});

test('v2.2.0: enclosed wattle house with door, hearth & 2 straw beds becomes living_house; open wall gap is not a room', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  const base = engine.getSettlement();
  const origin = findClearArea(map, base, 8, 8);
  let s: SettlementState = {
    ...base,
    resources: { ...base.resources, logs: 200, clay: 300, stone: 200, iron: 50, hides: 20, pfennigs: 500 },
  };
  const doorCoord = { x: origin.x + 2, y: origin.y + 4 };
  const wallCoords = buildPerimeterCoords(origin.x, origin.y, 5, 5, doorCoord);

  // Place walls leaving door gap open first -> should NOT form a room
  let res = queueModularPlacement(s, map, { kind: 'wall', id: 'wattle' }, wallCoords);
  assert.equal(res.ok, true);
  res = queueModularPlacement(res.settlement, map, { kind: 'furniture', id: 'hearth' }, [{ x: origin.x + 2, y: origin.y + 2 }]);
  res = queueModularPlacement(res.settlement, map, { kind: 'furniture', id: 'straw_bed' }, [
    { x: origin.x + 1, y: origin.y + 1 },
    { x: origin.x + 3, y: origin.y + 1 },
  ]);
  const openDone = instantCompleteModularBuild(res.settlement, map);
  assert.equal(openDone.settlement.modularRooms?.length ?? 0, 0, 'Unenclosed room with gap should not be detected');

  // Close the gap with a wooden door -> should detect living_house with housingCapacity >= 2
  const withDoor = queueModularPlacement(openDone.settlement, map, { kind: 'wall', id: 'door_wood' }, [doorCoord]);
  assert.equal(withDoor.ok, true);
  const closedDone = instantCompleteModularBuild(withDoor.settlement, map);
  const rooms = closedDone.settlement.modularRooms ?? [];
  assert.equal(rooms.length, 1);
  assert.equal(rooms[0]!.roomType, 'living_house');
  assert.ok(rooms[0]!.housingCapacity >= 2);
});

test('v2.2.0: queueUpgradeToStone upgrades walls, floors & roofs to stone/tile while preserving furniture', () => {
  const map = generateMap('river_valley', 843);
  const engine = new SimulationEngine(1, map);
  const base = engine.getSettlement();
  const origin = findClearArea(map, base, 8, 8);
  let s: SettlementState = {
    ...base,
    settlementTier: 3,
    resources: { ...base.resources, logs: 300, clay: 400, stone: 400, iron: 50, hides: 20, pfennigs: 500 },
  };
  const doorCoord = { x: origin.x + 2, y: origin.y + 4 };
  const wallCoords = buildPerimeterCoords(origin.x, origin.y, 5, 5, doorCoord);
  s = queueModularPlacement(s, map, { kind: 'wall', id: 'wattle' }, wallCoords).settlement;
  s = queueModularPlacement(s, map, { kind: 'wall', id: 'door_wood' }, [doorCoord]).settlement;
  s = queueModularPlacement(s, map, { kind: 'floor', id: 'timber' }, [{ x: origin.x + 1, y: origin.y + 1 }]).settlement;
  s = queueModularPlacement(s, map, { kind: 'furniture', id: 'hearth' }, [{ x: origin.x + 2, y: origin.y + 2 }]).settlement;
  s = instantCompleteModularBuild(s, map).settlement;

  const room = s.modularRooms?.[0];
  assert.ok(room, 'Room should exist before stone upgrade');

  const allCoords: { x: number; y: number }[] = [];
  for (let y = origin.y; y < origin.y + 5; y += 1) {
    for (let x = origin.x; x < origin.x + 5; x += 1) allCoords.push({ x, y });
  }
  const upgraded = queueUpgradeToStone(s, allCoords);
  assert.equal(upgraded.ok, true);
  const completed = instantCompleteModularBuild(upgraded.settlement, map).settlement;
  const wallTile = completed.modularTiles?.[tileKey(origin.x, origin.y)];
  const floorTile = completed.modularTiles?.[tileKey(origin.x + 1, origin.y + 1)];
  const hearthTile = completed.modularTiles?.[tileKey(origin.x + 2, origin.y + 2)];

  assert.equal(wallTile?.wall, 'stone');
  assert.equal(floorTile?.floor, 'stone_slab');
  assert.equal(hearthTile?.roof, 'tile');
  assert.equal(hearthTile?.furniture, 'hearth', 'Furniture must be preserved when upgrading to stone');
});

test('v2.2.0: applyBlueprint places cottage_7x5 and classifies cellar & noble_chambers rooms accurately', () => {
  const map = generateMap('river_valley', 844);
  const engine = new SimulationEngine(1, map);
  const base = engine.getSettlement();
  const origin = findClearArea(map, base, 20, 14);
  let s: SettlementState = {
    ...base,
    settlementTier: 3,
    resources: { ...base.resources, logs: 600, clay: 600, stone: 600, iron: 100, hides: 40, pfennigs: 1000 },
  };

  const bpRes = applyBlueprint(s, map, 'cottage_7x5', origin.x, origin.y);
  assert.equal(bpRes.ok, true);
  s = instantCompleteModularBuild(bpRes.settlement, map).settlement;
  assert.ok((s.modularRooms?.length ?? 0) >= 1, 'Blueprint cottage should form at least 1 room');

  // Build cellar room with barrel_rack (no beds, no hearth)
  const cx = origin.x + 9;
  const cy = origin.y;
  const cDoor = { x: cx + 2, y: cy + 3 };
  s = queueModularPlacement(s, map, { kind: 'wall', id: 'log' }, buildPerimeterCoords(cx, cy, 4, 4, cDoor)).settlement;
  s = queueModularPlacement(s, map, { kind: 'wall', id: 'door_wood' }, [cDoor]).settlement;
  s = queueModularPlacement(s, map, { kind: 'furniture', id: 'barrel_rack' }, [{ x: cx + 1, y: cy + 1 }]).settlement;

  // Build noble_chambers room with carved_bed, chest, table_bench, stone_slab & door
  const nx = origin.x + 9;
  const ny = origin.y + 5;
  const nDoor = { x: nx + 2, y: ny + 4 };
  s = queueModularPlacement(s, map, { kind: 'wall', id: 'stone' }, buildPerimeterCoords(nx, ny, 5, 5, nDoor)).settlement;
  s = queueModularPlacement(s, map, { kind: 'wall', id: 'door_wood' }, [nDoor]).settlement;
  s = queueModularPlacement(s, map, { kind: 'floor', id: 'stone_slab' }, [
    { x: nx + 1, y: ny + 1 },
    { x: nx + 2, y: ny + 1 },
    { x: nx + 3, y: ny + 1 },
  ]).settlement;
  s = queueModularPlacement(s, map, { kind: 'furniture', id: 'carved_bed' }, [{ x: nx + 1, y: ny + 1 }]).settlement;
  s = queueModularPlacement(s, map, { kind: 'furniture', id: 'chest' }, [{ x: nx + 2, y: ny + 1 }]).settlement;
  s = queueModularPlacement(s, map, { kind: 'furniture', id: 'table_bench' }, [{ x: nx + 3, y: ny + 1 }]).settlement;

  s = instantCompleteModularBuild(s, map).settlement;
  const cellar = s.modularRooms?.find((r) => r.roomType === 'cellar');
  const noble = s.modularRooms?.find((r) => r.roomType === 'noble_chambers');
  assert.ok(cellar && cellar.hasCellarBonus, 'Cellar room with barrel_rack should grant cellar bonus');
  assert.ok(noble, 'Noble chambers with carved_bed, chest, table_bench, stone_slab & door should be detected');
});

test('v2.2.0: migration from legacy save without modularTiles initializes {} and [] safely', () => {
  const map = generateMap('river_valley', 845);
  const engine = new SimulationEngine(1, map);
  const rawJson = serializeSavePayload(engine.exportSaveState());
  const parsed = JSON.parse(rawJson) as { settlement: Record<string, unknown> };
  delete parsed.settlement.modularTiles;
  delete parsed.settlement.modularRooms;

  const migrated = deserializeSavePayload(JSON.stringify(parsed));
  assert.ok(migrated);
  assert.deepEqual(migrated.settlement.modularTiles, {});
  assert.deepEqual(migrated.settlement.modularRooms, []);
});
