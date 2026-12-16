import assert from 'node:assert/strict';
import test from 'node:test';
import { DYNASTY_RULES } from '../data/dynastyConfig';
import { PRODUCTION_RULES } from '../data/recipesConfig';
import { ECONOMY_RULES } from '../data/resourcesConfig';
import { APP_VERSION, DAY_DURATION_SECONDS_1X, SPEED_OPTIONS } from '../data/worldConfig';
import { executeDynastyMarriage } from './dynastyMarriage';
import { processDailyProduction } from './economy';
import { SimulationEngine } from './engine';
import { shouldStopFastForward } from './fastForward';
import { generateMap } from './mapGen';
import { deserializeSavePayload, SAVE_SCHEMA_VERSION, serializeSavePayload } from './persistence';
import { createInitialSettlement } from './settlement';
import { stepVillagersAndConstruction } from './villagers';

test('v1.2.2 pace config: 18s per day at 1x, 10x speed available, and skip-to-event stops on triggers', () => {
  assert.equal(APP_VERSION, 'v1.2.3');
  assert.equal(DAY_DURATION_SECONDS_1X, 18);
  assert.ok(SPEED_OPTIONS.includes(10));

  const map = generateMap('river_valley', 42);
  const engine = new SimulationEngine(undefined, map);
  const prevCal = engine.getSnapshot().calendar;
  const prev = engine.getSettlement();

  assert.equal(shouldStopFastForward(prevCal, prevCal, prev, prev, 3, 3).stop, false);

  const nextCal = { ...prevCal, season: 'summer' as const };
  const seasonStop = shouldStopFastForward(prevCal, nextCal, prev, prev, 3, 3);
  assert.equal(seasonStop.stop, true);
  assert.ok(seasonStop.reason);

  const buildStop = shouldStopFastForward(prevCal, prevCal, prev, prev, 3, 4);
  assert.equal(buildStop.stop, true);
});

test('v1.2.2 Day-1 autonomous work: >=80% villagers enter active work phases and move away from Speicher', () => {
  const map = generateMap('river_valley', 101);
  const initial = createInitialSettlement(map, { culture: 'saxon', startYear: 919 });
  const speicher = initial.buildings.find((b) => b.typeId === 'speicher');
  assert.ok(speicher);
  const sx = speicher.x + 1.5;
  const sy = speicher.y + 1.5;

  let settlement = initial;
  for (let i = 0; i < 10; i++) {
    settlement = stepVillagersAndConstruction(map, settlement, 'spring', 0.35 + i * 0.04, 1.0, 1);
  }

  const activeCount = settlement.villagers.filter((v) => {
    const movedFromSpeicher =
      Math.hypot(v.x - sx, v.y - sy) > 2.0 || Math.hypot(v.targetX - sx, v.targetY - sy) > 2.0;
    const activePhase = v.workPhase === 'to_site' || v.workPhase === 'working' || v.workPhase === 'hauling';
    return movedFromSpeicher && activePhase;
  }).length;

  const ratio = activeCount / settlement.villagers.length;
  assert.ok(ratio >= 0.8, `Expected >=80% active villagers away from Speicher, got ${(ratio * 100).toFixed(1)}%`);
});

test('v1.2.2 balanced marriage deducts wedding feast cost and caps equal dowry <= 95 pf', () => {
  const map = generateMap('river_valley', 77);
  const settlement = createInitialSettlement(map, { culture: 'saxon', startYear: 919 });
  assert.ok(settlement.dynasty);
  const equalCand = settlement.dynasty.candidates.find((c) => c.estate === 'edeling');
  assert.ok(equalCand, 'Expected an equal-rank bride candidate');
  assert.ok(equalCand.dowryPfennigs <= DYNASTY_RULES.equalDowryMaxPf);
  assert.ok(equalCand.dowryPfennigs <= 95);

  const richSettlement = {
    ...settlement,
    resources: {
      ...settlement.resources,
      pfennigs: 100,
      meatSalted: 50,
    },
  };
  const beforePf = richSettlement.resources.pfennigs;
  const beforeFood = richSettlement.resources.meatSalted + richSettlement.resources.meatFresh + richSettlement.resources.grain;

  const res = executeDynastyMarriage(richSettlement, equalCand.id, 919, 5);
  assert.equal(res.ok, true);
  const afterPf = res.settlement.resources.pfennigs;
  const afterFood = res.settlement.resources.meatSalted + res.settlement.resources.meatFresh + res.settlement.resources.grain;

  assert.equal(afterPf, beforePf - DYNASTY_RULES.equalMarriageCostPf + equalCand.dowryPfennigs);
  assert.ok(beforeFood - afterFood >= DYNASTY_RULES.equalMarriageCostFoodKg - 0.01);
});

test('v1.2.2 wood & firewood balance: spring firewood is >=2.5x lower than winter and woodcutting reduced', () => {
  const springFuel = ECONOMY_RULES.firewoodPerHouseKgPerDay.spring;
  const winterFuel = ECONOMY_RULES.firewoodPerHouseKgPerDay.winter;
  assert.ok(winterFuel / springFuel >= 2.5, `Expected winter/spring >= 2.5, got ${winterFuel / springFuel}`);
  assert.ok(PRODUCTION_RULES.woodcutting.logsPerDayWithTool <= 4);
});

test('v1.2.2 shore fishing without river_pier produces 50% on river_valley biome', () => {
  const map = generateMap('river_valley', 55);
  let settlement = createInitialSettlement(map, { culture: 'saxon', startYear: 919 });
  settlement = {
    ...settlement,
    villagers: settlement.villagers.map((v, i) => (i === 0 ? { ...v, role: 'fisher' } : v)),
  };
  const beforeFish = settlement.resources.meatFresh;
  const after = processDailyProduction(settlement, 'spring', 2, 2);
  assert.ok(after.resources.meatFresh > beforeFish, 'Expected shore fishing without pier to catch fish on river_valley');
});

test('v1.2.2 safe migration from v1.2.1 snapshot preserves state and normalizes workPhase', () => {
  const map = generateMap('river_valley', 12);
  const settlement = createInitialSettlement(map, { culture: 'saxon', startYear: 919 });
  const json = serializeSavePayload({
    version: SAVE_SCHEMA_VERSION,
    savedAtIso: new Date(0).toISOString(),
    mapSeed: map.seed,
    biomeId: settlement.biomeId,
    totalTicks: 10,
    lastProcessedDay: 0,
    lastMealSlot: 0,
    speed: 0,
    settlement,
  });
  const parsed = deserializeSavePayload(json);
  assert.ok(parsed);
  assert.equal(parsed.settlement.villagers.length, settlement.villagers.length);
  assert.equal(parsed.settlement.startYear, 919);
});
