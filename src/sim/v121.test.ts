import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_VERSION, DAY_DURATION_SECONDS_1X } from '../data/worldConfig';
import { getBishopAidAvailability } from './bishops';
import { SimulationEngine } from './engine';
import {
  buyEmergencyFood,
  getAvailableFoodKg,
  getFoodDaysRemaining,
  slaughterEmergencyLivestock,
} from './foodEmergency';
import { generateMap } from './mapGen';
import { createInitialSettlement } from './settlement';
import { previewTradeAgent } from './tradePreview';

test('v1.2.1: new game starts paused and 220kg starting food sustains 12 villagers > 14 days', () => {
  assert.equal(APP_VERSION, 'v1.2.3');
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(undefined, map);
  assert.equal(engine.getSpeed(), 0);
  assert.equal(engine.getSnapshot().isPaused, true);

  const initial = engine.getSettlement();
  assert.equal(initial.resources.meatFresh + initial.resources.meatSalted, 220);
  assert.ok(getFoodDaysRemaining(initial, 'spring') >= 16);

  engine.setSpeed(1);
  for (let d = 0; d < 14; d += 1) {
    engine.step(DAY_DURATION_SECONDS_1X);
  }
  const after14Days = engine.getSettlement();
  assert.equal(after14Days.villagers.length, 12);
  assert.equal(after14Days.outcome.status, 'playing');
});

test('v1.2.1: emergency food measures (seed unlock, livestock slaughter, 40pf emergency buy)', () => {
  const map = generateMap('river_valley', 842);
  const base = createInitialSettlement(map);
  const hungryBase = {
    ...base,
    resources: { ...base.resources, meatFresh: 0, meatSalted: 0, offal: 0, dairy: 0, flour: 0, grain: 180, pfennigs: 80 },
    livestock: { ...base.livestock, pig: 2 },
  };
  assert.equal(getAvailableFoodKg(hungryBase), 0);

  const unlocked = { ...hungryBase, seedReserveLocked: false };
  assert.equal(getAvailableFoodKg(unlocked), 180);

  const bought = buyEmergencyFood(hungryBase, 12);
  assert.equal(bought.ok, true);
  assert.equal(bought.settlement.resources.pfennigs, 40);
  assert.equal(bought.settlement.resources.meatSalted, 40);
  assert.equal(bought.settlement.resources.grain, 220);
  assert.ok(getAvailableFoodKg(bought.settlement) >= 80);

  // Cooldown blocks immediate second buy
  const cdBlocked = buyEmergencyFood(bought.settlement, 15);
  assert.equal(cdBlocked.ok, false);
  assert.ok(cdBlocked.reason?.includes('12 дн.'));

  const slaughtered = slaughterEmergencyLivestock(hungryBase, 12);
  assert.equal(slaughtered.ok, true);
  assert.ok(slaughtered.settlement.resources.meatFresh > 0);
});

test('v1.2.1: caravan preview and bishop aid availability return exact costs and reasons', () => {
  const map = generateMap('river_valley', 842);
  const s = createInitialSettlement(map);

  const preview = previewTradeAgent(s, 'luneburg', false, 'salt', 'spring');
  assert.equal(preview.ok, true);
  assert.ok(preview.travelDays > 0);
  assert.ok(preview.costPf > 0);
  assert.ok(preview.expectedGainLabel.includes('Соль'));

  const winterBoat = previewTradeAgent(s, 'luneburg', true, 'salt', 'winter');
  assert.equal(winterBoat.ok, false);
  assert.ok(winterBoat.reason?.includes('Зимой'));

  const aid = getBishopAidAvailability(s, 'bremen', 5);
  assert.equal(aid.ok, false);
  assert.ok(aid.reason?.includes('Благочестие ≥ 40'));
  assert.ok(aid.reason?.includes('отношения ≥ 30'));
});
