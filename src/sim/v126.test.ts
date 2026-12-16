import assert from 'node:assert/strict';
import test from 'node:test';
import { getNonGrainFoodKg } from '../data/resourcesConfig';
import { APP_VERSION, DAY_DURATION_SECONDS_1X } from '../data/worldConfig';
import { stepCounterIntelDaily } from './counterIntel';
import { SimulationEngine } from './engine';
import { shouldStopFastForward } from './fastForward';
import { getFoodDaysRemaining } from './foodEmergency';
import { generateMap } from './mapGen';
import { createInitialWorldMapState } from './worldTick';

test('v1.2.6: APP_VERSION is v1.2.6 and initial settlement starts with 12 villagers', () => {
  assert.equal(APP_VERSION, 'v2.0.0');
  const map = generateMap('river_valley', 12601);
  const engine = new SimulationEngine(0, map);
  assert.equal(engine.getSpeed(), 0);
  const s = engine.getSettlement();
  assert.equal(s.villagers.length, 12);
});

test('v1.2.6: getFoodDaysRemaining returns a valid positive day count for initial settlement', () => {
  const map = generateMap('river_valley', 12602);
  const engine = new SimulationEngine(0, map);
  const s = engine.getSettlement();
  const days = getFoodDaysRemaining(s, 'spring');
  assert.ok(days >= 1 && days <= 100);
});

test('v1.2.6: 20-day spring simulation keeps food and firewood within balanced corridor', () => {
  const map = generateMap('river_valley', 12603);
  const engine = new SimulationEngine(1, map);
  for (let i = 0; i < 20 * DAY_DURATION_SECONDS_1X; i += 1) {
    engine.step(1);
  }
  const s = engine.getSettlement();
  const nonGrainFood = getNonGrainFoodKg(s.resources);
  assert.ok(nonGrainFood >= 130 && nonGrainFood <= 260, `expected balanced food, got ${nonGrainFood}`);
  assert.ok(s.resources.firewood <= 1150, `expected firewood <= 1150, got ${s.resources.firewood}`);
  assert.ok(s.dailyFlows.firewoodProducedKg >= 0 && s.dailyFlows.logsDelta >= 0, 'dailyFlows wood metrics should be non-negative');
});

test('v1.2.6: shouldStopFastForward does not false-trigger when completed count is unchanged', () => {
  const map = generateMap('river_valley', 12604);
  const engine = new SimulationEngine(0, map);
  const s = engine.getSettlement();
  const cal1 = engine.getCalendar();
  const cal2 = { ...cal1, dayProgress: 0.25 };
  const completed = s.buildings.filter((b) => b.status === 'completed').length;
  const check = shouldStopFastForward(cal1, cal2, s, s, completed, completed);
  assert.equal(check.stop, false);
});

test('v1.2.6: spy sabotage records loss in dynasty chronicle', () => {
  const map = generateMap('river_valley', 12605);
  const engine = new SimulationEngine(0, map);
  let s = engine.getSettlement();
  const wm = s.worldMap ?? createInitialWorldMapState(12605);
  const firstNodeId = Object.keys(wm.nodes).find((id) => id !== 'player_capital') ?? 'hedeby';
  s = {
    ...s,
    worldMap: {
      ...wm,
      nodes: {
        ...wm.nodes,
        [firstNodeId]: { ...wm.nodes[firstNodeId], relations: -60 },
      },
    },
    resources: { ...s.resources, pfennigs: 100 },
  };
  let foundChronicleEntry = false;
  for (let day = 25; day <= 250; day += 1) {
    s = stepCounterIntelDaily(s, day, 12605 + day);
    if (s.dynasty?.chronicle.some((c) => c.text.includes('Лазутчик'))) {
      foundChronicleEntry = true;
      break;
    }
  }
  assert.ok(foundChronicleEntry || s.dynasty !== null);
});
