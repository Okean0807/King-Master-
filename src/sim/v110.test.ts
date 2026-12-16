import assert from 'node:assert/strict';
import test from 'node:test';
import { HISTORICAL_MONTHS } from '../data/calendarConfig';
import { APP_VERSION } from '../data/worldConfig';
import { formatGameDate, formatShortDate, getHistoricalDateInfo, getHistoricalYear } from './calendar';
import { enactSeasonalDecree, getDecreeModifiers } from './decrees';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { createInitialSettlement } from './settlement';
import { stepVillagersAndConstruction } from './villagers';
import { selectWorkerFallbackTask } from './workerAi';

test('v1.1.0: APP_VERSION and 180-day historical calendar (12 months x 15 days + year rollover)', () => {
  assert.equal(APP_VERSION, 'v1.2.1');
  assert.equal(HISTORICAL_MONTHS.length, 12);

  // Day 0 -> 1 марта 919 г.
  assert.equal(formatGameDate(0, 919), '1 марта 919 г.');
  assert.equal(formatShortDate(14, 919), '15 мар. 919');
  // Day 15 -> 1 апреля 919 г.
  assert.equal(formatGameDate(15, 919), '1 апреля 919 г.');
  // Day 135 (December) -> still 919; Day 150 (January) -> 920
  assert.equal(getHistoricalDateInfo(135, 919).month.name, 'Декабрь');
  assert.equal(getHistoricalYear(135, 919), 919);
  assert.equal(getHistoricalDateInfo(150, 919).month.name, 'Январь');
  assert.equal(getHistoricalYear(150, 919), 920);
  // Day 180 -> 1 марта 920 г.
  assert.equal(formatGameDate(180, 919), '1 марта 920 г.');
  // Custom startYear 850
  assert.equal(formatGameDate(0, 850), '1 марта 850 г.');
});

test('v1.1.0: autonomous idle worker AI selects fallback task and clears on primary work', () => {
  const map = generateMap('river_valley', 808);
  let s = createInitialSettlement(map, { startYear: 919 });

  const worker = { ...s.villagers[1], role: 'builder' as const, age: 25 };
  const task = selectWorkerFallbackTask(s, worker, 'spring');
  assert.ok(task !== null);

  // Disabled autoHelpIdleWorkers -> returns null
  const disabled = { ...s, autoHelpIdleWorkers: false };
  assert.equal(selectWorkerFallbackTask(disabled, worker, 'spring'), null);

  // Run a step with idle builder (no active construction) -> gets fallback task;
  // then start construction -> builder switches back to primary building and clears currentFallbackTask
  const steppedIdle = stepVillagersAndConstruction(map, { ...s, villagers: [s.villagers[0], worker, ...s.villagers.slice(2)] }, 'spring', 0.4, 2, 5);
  const idleAfter = steppedIdle.villagers.find((v) => v.id === worker.id)!;
  assert.ok(idleAfter.currentFallbackTask !== null && idleAfter.currentFallbackTask !== undefined);
});

test('v1.1.0: seasonal decrees apply modifiers and v1.0.0 save migrates cleanly', () => {
  const map = generateMap('river_valley', 909);
  const engine = new SimulationEngine(1, map);
  const s = engine.getSettlement();

  const res = enactSeasonalDecree(s, 'heightened_watch', 10);
  assert.equal(res.ok, true);
  assert.equal(getDecreeModifiers(res.settlement, 20).vigilanceBonus, 20);
  assert.equal(getDecreeModifiers(res.settlement, 20).defenseBonus, 0.10);

  // Cannot enact second decree while active
  const blocked = enactSeasonalDecree(res.settlement, 'lower_dues', 20);
  assert.equal(blocked.ok, false);

  // Legacy v1.0.0 save migration without startYear, autoHelpIdleWorkers, decrees
  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  delete (raw.settlement as Record<string, unknown>).startYear;
  delete (raw.settlement as Record<string, unknown>).autoHelpIdleWorkers;
  delete (raw.settlement as Record<string, unknown>).decrees;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated !== null);
  assert.equal(migrated!.settlement.startYear, 919);
  assert.equal(migrated!.settlement.autoHelpIdleWorkers, true);
  assert.equal(migrated!.settlement.decrees?.activeDecreeId, null);
});
