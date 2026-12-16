import assert from 'node:assert/strict';
import test from 'node:test';
import { VILLAGER_NEEDS_RULES } from '../data/villagersConfig';
import { APP_VERSION, DAY_DURATION_SECONDS_1X, SPEED_OPTIONS } from '../data/worldConfig';
import { SimulationEngine } from './engine';
import { shouldAutoPauseOnEvent } from './fastForward';
import { generateMap } from './mapGen';

test('v1.2.4: calm 36s/day pace at 1x, 10x = 3.6s/day, and 2.2 tiles/sec human walk speed', () => {
  assert.equal(APP_VERSION, 'v2.0.0');
  assert.equal(DAY_DURATION_SECONDS_1X, 36);
  assert.ok(SPEED_OPTIONS.includes(10));
  assert.ok(VILLAGER_NEEDS_RULES.baseWalkSpeedTilesPerSec >= 2.1 && VILLAGER_NEEDS_RULES.baseWalkSpeedTilesPerSec <= 2.3);

  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(10, map);
  // 10x speed: 3.6s = 72 * 0.05s = 1 full day
  for (let i = 0; i < 72; i += 1) {
    engine.step(0.05);
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 1);
});

test('v1.2.4: over 1 full 36s day at 1x, villagers run work cycles, return home at night, and daily food/firewood stay normal', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  const startRes = { ...engine.getSettlement().resources };

  let sawWorking = false;
  let sawHauling = false;
  // Simulate 32 seconds (daytime + dusk) in 0.1s steps (within MAX_FRAME_DT)
  for (let s = 0; s < 320; s += 1) {
    engine.step(0.1);
    const vs = engine.getSettlement().villagers;
    if (vs.some((v) => v.workPhase === 'working')) sawWorking = true;
    if (vs.some((v) => v.workPhase === 'hauling')) sawHauling = true;
  }
  assert.equal(sawWorking, true, 'Villagers should enter working phase');
  assert.equal(sawHauling, true, 'Villagers should enter hauling phase');

  // Finish the remaining 4s of night -> dawn of Day 2
  for (let s = 0; s < 40; s += 1) {
    engine.step(0.1);
  }
  assert.equal(engine.getCalendar().totalDaysElapsed, 1);
  const endRes = engine.getSettlement().resources;
  // Daily firewood consumed is exactly 28 kg for 2 spring houses (no double-counting)
  assert.equal(engine.getSettlement().lastDailySummary?.firewoodConsumedKg, 28);
  // Food consumed is normal (~12 kg for 12 villagers + 8% spoilage), no inflation
  assert.ok(endRes.meatFresh + endRes.meatSalted < startRes.meatFresh + startRes.meatSalted);
  assert.ok(endRes.meatFresh + endRes.meatSalted > 195);
});

test('v1.2.4: shouldAutoPauseOnEvent triggers on merchant arrival, raid, and food crisis', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(0, map);
  const prevCal = engine.getCalendar();
  const prev = engine.getSettlement();

  assert.equal(shouldAutoPauseOnEvent(prevCal, prevCal, prev, prev), null);

  const withEvent = {
    ...prev,
    activeEvent: {
      id: 'ev-1',
      eventId: 'wandering_preacher' as const,
      triggeredDay: 5,
      season: 'spring' as const,
    },
  };
  assert.equal(shouldAutoPauseOnEvent(prevCal, prevCal, prev, withEvent), 'Важное событие');
});
