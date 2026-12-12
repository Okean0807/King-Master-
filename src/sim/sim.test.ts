import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAYS_PER_SEASON,
  DAYS_PER_YEAR,
  DAY_DURATION_SECONDS_1X,
  MAP_HEIGHT,
  MAP_WIDTH,
} from '../data/worldConfig';
import { countTerrainTypes, generateWorldMap, getTerrainAt } from './mapGen';
import { SimulationEngine } from './engine';

test('generateWorldMap is deterministic and produces 96x96 Saxony geography', () => {
  const mapA = generateWorldMap(842);
  const mapB = generateWorldMap(842);

  assert.equal(mapA.width, MAP_WIDTH);
  assert.equal(mapA.height, MAP_HEIGHT);
  assert.equal(mapA.tiles.length, MAP_WIDTH * MAP_HEIGHT);
  assert.deepEqual(mapA.tiles, mapB.tiles);
  assert.deepEqual(mapA.variants, mapB.variants);

  const counts = countTerrainTypes(mapA);
  assert.ok(counts.meadow > 1500, `expected large meadow clearing, got ${counts.meadow}`);
  assert.ok(counts.forest > 1500, `expected dense forests, got ${counts.forest}`);
  assert.ok(counts.river > 500, `expected wide navigable river, got ${counts.river}`);
  assert.ok(counts.shore > 300, `expected generous shore for port, got ${counts.shore}`);
  assert.ok(counts.swamp > 120, `expected swamp for bog iron, got ${counts.swamp}`);
  assert.ok(counts.stone > 80, `expected stone outcrops, got ${counts.stone}`);
  assert.ok(counts.clay > 60, `expected clay deposits, got ${counts.clay}`);
  assert.ok(counts.road >= MAP_HEIGHT * 2, `expected trade road spanning map, got ${counts.road}`);

  // Central clearing must be open meadow
  const { x, y } = mapA.landmarks.clearingCenter;
  for (let dy = -6; dy <= 6; dy += 1) {
    for (let dx = -6; dx <= 6; dx += 1) {
      assert.equal(getTerrainAt(mapA, x + dx, y + dy), 'meadow');
    }
  }

  // Port site sits on sloping shore
  assert.equal(getTerrainAt(mapA, mapA.landmarks.portSite.x, mapA.landmarks.portSite.y), 'shore');
});

test('SimulationEngine advances 1 day in 18s at 1x and respects speed multipliers', () => {
  const engine = new SimulationEngine(1);
  assert.equal(engine.getCalendar().year, 1);
  assert.equal(engine.getCalendar().season, 'spring');
  assert.equal(engine.getCalendar().dayInSeason, 1);

  // Step 18 seconds in 0.05s frames
  for (let i = 0; i < 360; i += 1) {
    engine.step(0.05);
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 1);
  assert.equal(engine.getCalendar().dayInSeason, 2);

  // Pause stops progression
  engine.setSpeed(0);
  engine.step(0.05);
  engine.step(0.05);
  assert.equal(engine.getCalendar().totalDaysElapsed, 1);

  // 5x advances 5 days in 18 real seconds
  engine.setSpeed(5);
  for (let i = 0; i < 360; i += 1) {
    engine.step(0.05);
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 6);
});

test('SimulationEngine cycles cleanly across 4 seasons of 45 days and rolls over Year 2', () => {
  const engine = new SimulationEngine(1);
  assert.equal(DAY_DURATION_SECONDS_1X, 18);
  assert.equal(DAYS_PER_SEASON, 45);
  assert.equal(DAYS_PER_YEAR, 180);

  engine.advanceDays(44);
  assert.equal(engine.getCalendar().season, 'spring');
  assert.equal(engine.getCalendar().dayInSeason, 45);

  engine.advanceDays(1);
  assert.equal(engine.getCalendar().season, 'summer');
  assert.equal(engine.getCalendar().dayInSeason, 1);

  engine.advanceDays(45);
  assert.equal(engine.getCalendar().season, 'autumn');
  assert.equal(engine.getCalendar().dayInSeason, 1);

  engine.advanceDays(45);
  assert.equal(engine.getCalendar().season, 'winter');
  assert.equal(engine.getCalendar().dayInSeason, 1);

  engine.advanceDays(45);
  const yearTwo = engine.getCalendar();
  assert.equal(yearTwo.year, 2);
  assert.equal(yearTwo.season, 'spring');
  assert.equal(yearTwo.dayInSeason, 1);
  assert.equal(yearTwo.dayOfYear, 1);
});
