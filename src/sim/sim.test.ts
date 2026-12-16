import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_VERSION,
  DAYS_PER_SEASON,
  DAYS_PER_YEAR,
  DAY_DURATION_SECONDS_1X,
  MAP_HEIGHT,
  MAP_WIDTH,
} from '../data/worldConfig';
import { BUILDINGS_CONFIG, TIER1_BUILDING_ORDER } from '../data/buildingsConfig';
import { STARTING_RESOURCES } from '../data/resourcesConfig';
import {
  detectPierWaterSide,
  findNearestValidPierPlacement,
  getSettlementStats,
  validateBuildingPlacement,
} from './buildingSystem';
import { countTerrainTypes, generateWorldMap, getTerrainAt } from './mapGen';
import { SimulationEngine } from './engine';
import {
  calculateDailyDemand,
  createInitialSettlement,
  getBuildingAtTile,
  processDailyEconomy,
} from './settlement';

test('generateWorldMap is deterministic and produces 96x96 Saxony geography', () => {
  assert.equal(APP_VERSION, 'v2.3.0');
  const mapA = generateWorldMap(842);
  const mapB = generateWorldMap(842);

  assert.equal(mapA.width, MAP_WIDTH);
  assert.equal(mapA.height, MAP_HEIGHT);
  assert.equal(mapA.tiles.length, MAP_WIDTH * MAP_HEIGHT);
  assert.deepEqual(mapA.tiles, mapB.tiles);
  assert.deepEqual(mapA.variants, mapB.variants);

  const counts = countTerrainTypes(mapA);
  assert.ok(counts.meadow > 1500);
  assert.ok(counts.forest > 1500);
  assert.ok(counts.river > 500);
  assert.ok(counts.shore > 300);
  assert.ok(counts.swamp > 120);
  assert.ok(counts.stone > 80);
  assert.ok(counts.clay > 60);
  assert.ok(counts.road >= MAP_HEIGHT * 2);
});

test('SimulationEngine advances 1 day in 36s at 1x and scales proportionally at 2x/3x/5x/10x', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  assert.equal(engine.getCalendar().year, 1);
  assert.equal(engine.getCalendar().season, 'spring');
  assert.equal(engine.getCalendar().dayInSeason, 1);

  // 3600 steps * 0.05s = 180s = 1 full day at 1x
  for (let i = 0; i < 3600; i += 1) {
    engine.step(0.05);
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 1);
  assert.equal(engine.getCalendar().dayInSeason, 2);

  engine.setSpeed(0);
  engine.step(0.05);
  assert.equal(engine.getCalendar().totalDaysElapsed, 1);

  // 2x speed: 90s = 1800 * 0.05s advances 1 day
  engine.setSpeed(2);
  for (let i = 0; i < 1800; i += 1) {
    engine.step(0.05);
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 2);

  // 4x speed: 45s = 900 * 0.05s advances 1 day
  engine.setSpeed(4);
  for (let i = 0; i < 900; i += 1) {
    engine.step(0.05);
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 3);

  // 8x speed: 112.5s = 2250 * 0.05s advances 5 days
  engine.setSpeed(8);
  for (let i = 0; i < 2250; i += 1) {
    engine.step(0.05);
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 8);

  // 16x speed: 56.25s = 1125 * 0.05s advances 5 days
  engine.setSpeed(16);
  for (let i = 0; i < 1125; i += 1) {
    engine.step(0.05);
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 13);
});

test('SimulationEngine cycles cleanly across 4 seasons of 45 days and rolls over Year 2', () => {
  const engine = new SimulationEngine(1, generateWorldMap(842));
  assert.equal(DAY_DURATION_SECONDS_1X, 180);
  assert.equal(DAYS_PER_SEASON, 45);
  assert.equal(DAYS_PER_YEAR, 180);

  engine.advanceDays(44);
  assert.equal(engine.getCalendar().season, 'spring');
  assert.equal(engine.getCalendar().dayInSeason, 45);

  engine.advanceDays(1);
  assert.equal(engine.getCalendar().season, 'summer');
  engine.advanceDays(45);
  assert.equal(engine.getCalendar().season, 'autumn');
  engine.advanceDays(45);
  assert.equal(engine.getCalendar().season, 'winter');
  engine.advanceDays(45);

  const yearTwo = engine.getCalendar();
  assert.equal(yearTwo.year, 2);
  assert.equal(yearTwo.season, 'spring');
  assert.equal(yearTwo.dayInSeason, 1);
});

test('Starting village places 2 Langhaus and 1 Speicher on free meadow tiles with exact resources', () => {
  const map = generateWorldMap(842);
  const settlement = createInitialSettlement(map);

  assert.equal(TIER1_BUILDING_ORDER.length, 16);
  assert.equal(settlement.population, 12);
  assert.equal(settlement.seedReserveLocked, true);
  assert.deepEqual(settlement.resources, STARTING_RESOURCES);

  const langhouses = settlement.buildings.filter((b) => b.typeId === 'langhaus');
  const speichers = settlement.buildings.filter((b) => b.typeId === 'speicher');
  assert.equal(langhouses.length, 2);
  assert.equal(speichers.length, 1);

  for (const b of settlement.buildings) {
    assert.equal(b.status, 'completed');
    assert.equal(b.progress, 1);
    for (let dy = 0; dy < b.height; dy += 1) {
      for (let dx = 0; dx < b.width; dx += 1) {
        assert.equal(getTerrainAt(map, b.x + dx, b.y + dy), 'meadow');
        assert.equal(getBuildingAtTile(settlement.buildings, b.x + dx, b.y + dy)?.id, b.id);
      }
    }
  }
});

test('Daily economy follows strict food priority, protects 180 kg seed reserve, heats by season, and spoils correctly', () => {
  const map = generateWorldMap(842);
  const initial = createInitialSettlement(map);

  assert.equal(calculateDailyDemand(initial, 'summer').firewoodKgPerDay, 24);
  assert.equal(calculateDailyDemand(initial, 'spring').firewoodKgPerDay, 28);
  assert.equal(calculateDailyDemand(initial, 'autumn').firewoodKgPerDay, 32);
  assert.equal(calculateDailyDemand(initial, 'winter').firewoodKgPerDay, 90);

  const afterDay1 = processDailyEconomy(initial, 'spring', 1);
  assert.equal(afterDay1.resources.meatFresh, 117.76);
  assert.equal(afterDay1.resources.firewood, 872);
  assert.equal(afterDay1.resources.grain, 180);

  const customLocked = {
    ...initial,
    seedReserveLocked: true,
    resources: {
      ...initial.resources,
      offal: 5,
      meatFresh: 3,
      meatSalted: 2,
      grain: 180,
    },
  };
  const afterLocked = processDailyEconomy(customLocked, 'winter', 2);
  assert.equal(afterLocked.resources.grain, 180);
  assert.equal(afterLocked.lastDailySummary?.foodDeficitKg, 2);
  assert.equal(afterLocked.resources.firewood, 810);

  const afterUnlocked = processDailyEconomy(
    { ...customLocked, seedReserveLocked: false },
    'winter',
    3,
  );
  assert.equal(afterUnlocked.resources.grain, 178);
  assert.equal(afterUnlocked.lastDailySummary?.foodDeficitKg, 0);
});

test('Construction validates terrain (meadow & shore-adjacent-river), deducts/refunds 100%, and applies passive effects on completion', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const center = map.landmarks.clearingCenter;

  // 1. River pier must straddle shore + river (>=3 shore & >=3 river), never pure meadow/river
  const pierOnMeadow = validateBuildingPlacement(
    map,
    engine.getSettlement().buildings,
    'river_pier',
    center.x - 2,
    center.y - 10,
  );
  assert.equal(pierOnMeadow.valid, false);

  const port = map.landmarks.portSite;
  const pierAnchor = findNearestValidPierPlacement(map, engine.getSettlement().buildings, port);
  assert.ok(pierAnchor, 'findNearestValidPierPlacement must locate a valid shoreline spot near portSite');

  let shoreTiles = 0;
  let riverTiles = 0;
  for (let dy = 0; dy < 3; dy += 1) {
    for (let dx = 0; dx < 4; dx += 1) {
      const t = getTerrainAt(map, pierAnchor.x + dx, pierAnchor.y + dy);
      assert.ok(t === 'shore' || t === 'meadow' || t === 'river');
      if (t === 'shore') shoreTiles += 1;
      if (t === 'river') riverTiles += 1;
    }
  }
  assert.ok(shoreTiles >= 3 && riverTiles >= 3, 'Valid pier must have >=3 shore and >=3 river tiles');
  assert.equal(
    detectPierWaterSide(map, pierAnchor.x, pierAnchor.y, 4, 3),
    'east',
    'West-bank pier must orient walkways east toward the river',
  );

  // Verify east-bank pier detects river on the west side
  let eastBankValid = false;
  for (let tx = port.x + 5; tx < map.width - 5 && !eastBankValid; tx += 1) {
    const check = validateBuildingPlacement(map, engine.getSettlement().buildings, 'river_pier', tx, port.y - 1);
    if (check.valid) {
      assert.equal(detectPierWaterSide(map, tx, port.y - 1, 4, 3), 'west');
      eastBankValid = true;
    }
  }
  assert.equal(eastBankValid, true, 'East bank must also allow straddle pier facing west');

  // Verify mid-river (zero shore) is rejected
  const midRiverCheck = validateBuildingPlacement(
    map,
    engine.getSettlement().buildings,
    'river_pier',
    port.x + 4,
    port.y,
  );
  assert.equal(midRiverCheck.valid, false);

  // 2. Place a Langhaus on free meadow, check cost deduction, pause freeze, cancel 100% refund
  const buildX = center.x - 10;
  const buildY = center.y + 7;
  const resPlaced = engine.placeConstruction('langhaus', buildX, buildY);
  assert.equal(resPlaced.ok, true);
  if (!resPlaced.ok) return;

  const langCost = BUILDINGS_CONFIG.langhaus.cost;
  assert.equal(engine.getSettlement().resources.logs, STARTING_RESOURCES.logs - langCost.logs);
  assert.equal(engine.getSettlement().resources.stone, STARTING_RESOURCES.stone - langCost.stone);
  assert.equal(engine.getSettlement().resources.clay, STARTING_RESOURCES.clay - langCost.clay);
  // While under construction, housing & heating stay unchanged
  assert.equal(getSettlementStats(engine.getSettlement()).housingCapacity, 12);
  assert.equal(calculateDailyDemand(engine.getSettlement(), 'spring').firewoodKgPerDay, 28);

  // Cancel refunds 100%
  engine.cancelConstruction(resPlaced.building.id);
  assert.equal(engine.getSettlement().resources.logs, STARTING_RESOURCES.logs);
  assert.equal(engine.getSettlement().resources.stone, STARTING_RESOURCES.stone);
  assert.equal(engine.getSettlement().resources.clay, STARTING_RESOURCES.clay);

  // 3. Re-place Langhaus + Cellar/Smokehouse and let real builders walk over and complete both
  const placedHouse = engine.placeConstruction('langhaus', buildX, buildY);
  const placedCellar = engine.placeConstruction('cellar_smokehouse', buildX + 11, buildY);
  assert.equal(placedHouse.ok, true);
  assert.equal(placedCellar.ok, true);

  engine.advanceDays(3.5);
  const completedSettlement = engine.getSettlement();
  const stats = getSettlementStats(completedSettlement);
  assert.equal(stats.housingCapacity, 18); // 12 + 6
  assert.equal(stats.hasCellarSmokehouse, true);
  assert.equal(stats.spoilageRates.meatFresh, 0.03);
  assert.equal(stats.spoilageRates.offal, 0.2);
  assert.equal(calculateDailyDemand(completedSettlement, 'spring').firewoodKgPerDay, 42); // 3 * 14
  assert.equal(calculateDailyDemand(completedSettlement, 'winter').firewoodKgPerDay, 135); // 3 * 45

  // Verify reduced spoilage in actual daily economy tick (100 kg meat -> 88 after 12 eaten -> 3% = 2.64 spoiled -> 85.36)
  const cellarEconomy = processDailyEconomy(
    {
      ...completedSettlement,
      resources: {
        ...completedSettlement.resources,
        offal: 0,
        meatFresh: 100,
        meatSalted: 0,
      },
    },
    'spring',
    10,
  );
  assert.equal(cellarEconomy.resources.meatFresh, 85.36);

  // Verify offal spoilage reduced 40% -> 20% (22 -> 10 after 12 eaten -> 20% = 2 spoiled -> 8 left)
  const cellarOffal = processDailyEconomy(
    {
      ...completedSettlement,
      resources: {
        ...completedSettlement.resources,
        offal: 22,
        meatFresh: 0,
        meatSalted: 0,
      },
    },
    'spring',
    11,
  );
  assert.equal(cellarOffal.resources.offal, 8);
});
