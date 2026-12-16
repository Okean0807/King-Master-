import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { APP_VERSION, DAY_DURATION_SECONDS_1X, SPEED_OPTIONS } from '../data/worldConfig';
import { getDayNightState } from './dayNight';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';

test('v2.1.0: APP_VERSION is v2.1.0, DAY_DURATION_SECONDS_1X is 180s, and 5 day phases cycle in order', () => {
  assert.equal(APP_VERSION, 'v2.2.0');
  assert.equal(DAY_DURATION_SECONDS_1X, 180);
  assert.deepEqual([...SPEED_OPTIONS], [0, 1, 2, 4, 8, 16]);

  const phases = [
    getDayNightState('spring', 0.05).phase,
    getDayNightState('spring', 0.25).phase,
    getDayNightState('spring', 0.5).phase,
    getDayNightState('spring', 0.68).phase,
    getDayNightState('spring', 0.9).phase,
  ];
  assert.deepEqual(phases, ['dawn', 'morning_shift', 'midday_rest', 'afternoon_shift', 'evening_night']);
});

test('v2.1.0: default map is 160x160 with valid Castle Hill bounds non-overlapping starting village', () => {
  const map = generateMap('river_valley', 842);
  assert.equal(map.width, 160);
  assert.equal(map.height, 160);
  assert.ok(map.castleHillBounds, 'Map should define castleHillBounds');
  const hill = map.castleHillBounds!;
  assert.ok(hill.width >= 24 && hill.height >= 20);
  const c = map.landmarks.clearingCenter;
  const overlapsClearing =
    c.x >= hill.x && c.x < hill.x + hill.width &&
    c.y >= hill.y && c.y < hill.y + hill.height;
  assert.equal(overlapsClearing, false, 'Castle Hill must not overlap starting village clearing');
});

test('v2.1.0: Langhaus is 10x6, Cottage is 7x5, and 180s day keeps shifts calm with midday rest & night sleep', () => {
  assert.equal(BUILDINGS_CONFIG.langhaus.width, 10);
  assert.equal(BUILDINGS_CONFIG.langhaus.height, 6);
  assert.equal(BUILDINGS_CONFIG.cottage.width, 7);
  assert.equal(BUILDINGS_CONFIG.cottage.height, 5);
  assert.equal(BUILDINGS_CONFIG.mead_hall.width, 14);
  assert.equal(BUILDINGS_CONFIG.mead_hall.height, 9);

  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);

  let sawMiddayRest = false;
  let sawNightSleep = false;
  for (let i = 0; i < 1800; i += 1) {
    engine.step(0.1);
    const cal = engine.getCalendar();
    const vs = engine.getSettlement().villagers;
    if (cal.dayProgress >= 0.46 && cal.dayProgress <= 0.55) {
      if (vs.some((v) => v.activityLabel.includes('Полдень'))) sawMiddayRest = true;
    }
    if (cal.dayProgress >= 0.85) {
      if (vs.some((v) => v.activity === 'sleeping')) sawNightSleep = true;
    }
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 1);
  assert.equal(sawMiddayRest, true, 'Villagers should take midday rest break');
  assert.equal(sawNightSleep, true, 'Villagers should sleep in beds at night');
});

test('v2.1.0: migration from legacy 96x96 save preserves mapSize=96 while new saves store 160', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  const freshJson = serializeSavePayload(engine.exportSaveState());
  const freshLoaded = deserializeSavePayload(freshJson);
  assert.equal(freshLoaded?.mapSize, 160);

  const legacyObj = JSON.parse(freshJson) as Record<string, unknown>;
  delete legacyObj.mapSize;
  const legacyLoaded = deserializeSavePayload(JSON.stringify(legacyObj));
  assert.equal(legacyLoaded?.mapSize, 96);
});
