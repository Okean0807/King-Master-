import assert from 'node:assert/strict';
import test from 'node:test';
import { BIOMES_CONFIG, BIOME_ORDER, DEFAULT_BIOME_ID } from '../data/biomesConfig';
import { APP_VERSION, DEFAULT_MAP_SEED } from '../data/worldConfig';
import { findNearestValidPierPlacement } from './buildingSystem';
import { SimulationEngine } from './engine';
import { countTerrainTypes, generateMap, getTerrainAt } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { createInitialSettlement } from './settlement';

test('v0.3.4: generateMap(biomeId, seed) is strictly deterministic for identical inputs and varies by seed', () => {
  assert.equal(APP_VERSION, 'v2.0.0');

  for (const biomeId of BIOME_ORDER) {
    const a = generateMap(biomeId, 123456);
    const b = generateMap(biomeId, 123456);
    assert.equal(a.biomeId, biomeId);
    assert.equal(a.seed, 123456);
    assert.deepEqual(a.tiles, b.tiles);
    assert.deepEqual(a.variants, b.variants);
    assert.deepEqual(a.landmarks, b.landmarks);

    const otherSeed = generateMap(biomeId, 654321);
    let diffs = 0;
    for (let i = 0; i < a.tiles.length; i += 1) {
      if (a.tiles[i] !== otherSeed.tiles[i]) diffs += 1;
    }
    assert.ok(diffs > 200, `Different seeds must generate distinct terrain in ${biomeId}`);
  }
});

test('v0.3.4: all 4 biomes produce distinct terrain distributions matching their design profiles', () => {
  const seed = 4242;
  const stats = {
    river_valley: countTerrainTypes(generateMap('river_valley', seed)),
    deep_forest: countTerrainTypes(generateMap('deep_forest', seed)),
    rocky_foothills: countTerrainTypes(generateMap('rocky_foothills', seed)),
    border_marsh: countTerrainTypes(generateMap('border_marsh', seed)),
  };

  // Deep forest has the most forest tiles
  assert.ok(stats.deep_forest.forest > stats.river_valley.forest);
  assert.ok(stats.deep_forest.forest > stats.rocky_foothills.forest);
  assert.ok(stats.deep_forest.forest > stats.border_marsh.forest);

  // Rocky foothills has the most stone tiles and fewest swamp tiles
  assert.ok(stats.rocky_foothills.stone > stats.river_valley.stone);
  assert.ok(stats.rocky_foothills.stone > stats.deep_forest.stone);
  assert.ok(stats.rocky_foothills.stone > stats.border_marsh.stone);
  assert.ok(stats.rocky_foothills.swamp < stats.border_marsh.swamp);

  // Border marsh has the most swamp tiles and wide river/channels
  assert.ok(stats.border_marsh.swamp > stats.river_valley.swamp * 2);
  assert.ok(stats.border_marsh.river > stats.deep_forest.river);

  // River valley has abundant meadow and wide navigable river
  assert.ok(stats.river_valley.meadow > stats.deep_forest.meadow);
  assert.ok(stats.river_valley.river > stats.deep_forest.river);
});

test('v0.3.4: every biome guarantees a valid starting clearing, edge-to-edge road, and river pier shore', () => {
  const testSeeds = [842, 7777, 90210];

  for (const biomeId of BIOME_ORDER) {
    for (const seed of testSeeds) {
      const map = generateMap(biomeId, seed);
      const settlement = createInitialSettlement(map);

      // 2 Langhaus + 1 Speicher placed cleanly on dry meadow tiles
      const langhaus = settlement.buildings.filter((b) => b.typeId === 'langhaus');
      const speicher = settlement.buildings.filter((b) => b.typeId === 'speicher');
      assert.equal(langhaus.length, 2, `${biomeId}#${seed}: expected 2 starting Langhaus`);
      assert.equal(speicher.length, 1, `${biomeId}#${seed}: expected 1 starting Speicher`);

      for (const b of settlement.buildings) {
        for (let dy = 0; dy < b.height; dy += 1) {
          for (let dx = 0; dx < b.width; dx += 1) {
            const terrain = getTerrainAt(map, b.x + dx, b.y + dy);
            assert.equal(
              terrain,
              'meadow',
              `${biomeId}#${seed}: building ${b.id} tile (${b.x + dx},${b.y + dy}) was ${terrain}, expected meadow`,
            );
          }
        }
      }

      // Trade road spans from north edge (y=0) to south edge (y=95)
      let topRoad = false;
      let bottomRoad = false;
      for (let x = 0; x < map.width; x += 1) {
        if (getTerrainAt(map, x, 0) === 'road') topRoad = true;
        if (getTerrainAt(map, x, map.height - 1) === 'road') bottomRoad = true;
      }
      assert.ok(topRoad && bottomRoad, `${biomeId}#${seed}: trade road must reach both north and south edges`);

      // Valid River Pier site exists whenever biome has river or sea coast
      const bCfg = BIOMES_CONFIG[biomeId];
      if (bCfg.hasRiver || bCfg.hasCoast) {
        const pierSpot = findNearestValidPierPlacement(map, settlement.buildings, map.landmarks.portSite);
        assert.ok(pierSpot !== null, `${biomeId}#${seed}: must guarantee a valid river/sea pier shoreline`);
      } else {
        const counts = countTerrainTypes(map);
        assert.equal(counts.river, 0, `${biomeId}#${seed}: riverless biome must have 0 river tiles`);
        assert.equal(counts.shore, 0, `${biomeId}#${seed}: riverless biome must have 0 shore tiles`);
      }
    }
  }
});

test('v0.3.4: save persistence preserves biomeId & mapSeed and migrates legacy v0.3.3 saves safely', () => {
  const map = generateMap('rocky_foothills', 55123);
  const engine = new SimulationEngine(1, map);
  const exported = engine.exportSaveState();
  assert.equal(exported.biomeId, 'rocky_foothills');
  assert.equal(exported.mapSeed, 55123);

  const restored = deserializeSavePayload(serializeSavePayload(exported));
  assert.ok(restored !== null);
  assert.equal(restored.biomeId, 'rocky_foothills');
  assert.equal(restored.mapSeed, 55123);

  // Legacy v0.3.3.x save without biomeId (and even invalid/missing mapSeed)
  const rawObj = JSON.parse(serializeSavePayload(exported)) as Record<string, unknown>;
  delete rawObj.biomeId;
  const migrated = deserializeSavePayload(JSON.stringify(rawObj));
  assert.ok(migrated !== null);
  assert.equal(migrated.biomeId, DEFAULT_BIOME_ID);
  assert.equal(migrated.mapSeed, 55123);

  delete rawObj.mapSeed;
  const migratedNoSeed = deserializeSavePayload(JSON.stringify(rawObj));
  assert.ok(migratedNoSeed !== null);
  assert.equal(migratedNoSeed.biomeId, DEFAULT_BIOME_ID);
  assert.equal(migratedNoSeed.mapSeed, DEFAULT_MAP_SEED);
});
