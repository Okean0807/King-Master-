import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAllSettlementAlerts } from './alerts';
import { SimulationEngine } from './engine';
import { generateWorldMap } from './mapGen';
import {
  SAVE_SCHEMA_VERSION,
  deserializeSavePayload,
  serializeSavePayload,
} from './persistence';
import { calculateWinterForecast } from './survival';
import { stepVillagersAndConstruction } from './villagers';

test('Save/load roundtrip preserves full game state and safely rejects corrupted payloads', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(2, map);
  engine.setGlobalPriority('build_and_fields');
  engine.setVillagerRole('villager-1', 'hunter');
  engine.advanceDays(5);

  const exported = engine.exportSaveState('2026-12-13T10:00:00.000Z');
  assert.equal(exported.version, SAVE_SCHEMA_VERSION);
  const raw = serializeSavePayload(exported);
  const parsed = deserializeSavePayload(raw);
  assert.ok(parsed, 'Valid serialized save must deserialize cleanly');

  const restoredMap = generateWorldMap(parsed.mapSeed);
  const restoredEngine = new SimulationEngine(1, restoredMap);
  restoredEngine.loadSaveState(parsed);

  assert.equal(restoredEngine.getCalendar().totalDaysElapsed, 5);
  assert.equal(restoredEngine.getSpeed(), 2);
  assert.equal(restoredEngine.getSettlement().globalPriority, 'build_and_fields');
  assert.equal(restoredEngine.getSettlement().villagers[0].role, 'hunter');
  assert.deepEqual(
    restoredEngine.getSettlement().resources,
    engine.getSettlement().resources,
  );

  // Corrupted or incompatible saves must return null without throwing
  assert.equal(deserializeSavePayload(null), null);
  assert.equal(deserializeSavePayload('{not valid json'), null);
  assert.equal(deserializeSavePayload(JSON.stringify({ version: 999 })), null);
  assert.equal(
    deserializeSavePayload(JSON.stringify({ ...exported, totalTicks: -5 })),
    null,
  );
});

test('Prolonged starvation/frostbite kills villagers, logs death alert, and triggers defeat when 0 remain', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const startSettlement = engine.getSettlement();

  // Force 1 villager into critical starvation (hunger=0, health=10) -> dies in < 1 day
  const doomed = {
    ...startSettlement.villagers[0],
    needs: { hunger: 0, warmth: 80, energy: 80, mood: 30 },
    health: 10,
  };
  const oneVillagerState = {
    ...startSettlement,
    population: 1,
    villagers: [doomed],
  };

  const afterStarve = stepVillagersAndConstruction(map, oneVillagerState, 'spring', 0.3, 60, 12);
  assert.equal(afterStarve.villagers.length, 0, 'Starving villager at 10 health must perish');
  assert.equal(afterStarve.population, 0);
  assert.equal(afterStarve.stats.deathsCount, 1);
  assert.ok(afterStarve.eventLog.some((e) => e.id.startsWith('death-')));

  const alerts = buildAllSettlementAlerts(afterStarve, 'spring', 12);
  assert.ok(alerts.some((a) => a.kind === 'death'), 'Death alert must appear in HUD alerts');

  // Load 0-villager state into engine -> triggers defeat & pauses simulation
  const payload = {
    ...engine.exportSaveState(),
    settlement: afterStarve,
  };
  engine.loadSaveState(payload);
  engine.advanceDays(0.1);
  assert.equal(engine.getSettlement().outcome.status, 'defeat');
  assert.equal(engine.getSpeed(), 0, 'Defeat must pause simulation');
});

test('Reaching Spring Day 1 Year 2 triggers Victory, pauses game, and allows Year 2+ sandbox continuation', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(3, map);
  // Provision enough salted meat & firewood so villagers survive through Day 180 and into Year 2
  const stocked = engine.exportSaveState();
  engine.loadSaveState({
    ...stocked,
    settlement: {
      ...stocked.settlement,
      resources: { ...stocked.settlement.resources, meatSalted: 3000, firewood: 8000 },
    },
  });
  engine.advanceDays(180);

  const cal = engine.getCalendar();
  assert.equal(cal.year, 2);
  assert.equal(cal.season, 'spring');
  assert.equal(cal.dayInSeason, 1);
  assert.equal(engine.getSettlement().outcome.status, 'victory');
  assert.equal(engine.getSpeed(), 0, 'Victory screen must pause simulation');

  engine.continueAfterVictory();
  assert.equal(engine.getSettlement().outcome.status, 'playing');
  assert.equal(engine.getSpeed(), 1, 'Continuing after victory resumes game at 1x');

  // Advancing further into Year 2 with food must stay playing and not re-open victory
  engine.advanceDays(10);
  assert.equal(engine.getSettlement().outcome.status, 'playing');
});

test('calculateWinterForecast accurately estimates firewood and food needed through end of winter', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const s = engine.getSettlement(); // 2 Langhaus, 12 villagers

  // Day 136 = first day of Winter (45 days left): 2*45*45 = 4050 kg firewood, 12*1*45 = 540 kg food
  const winterStart = calculateWinterForecast(s, 136);
  assert.equal(winterStart.isWinterNow, true);
  assert.equal(winterStart.winterDaysLeft, 45);
  assert.equal(winterStart.firewoodNeededKg, 4050);
  assert.equal(winterStart.foodNeededKg, 540);
  assert.equal(winterStart.firewoodDeficitKg, 4050 - 900);

  // Day 160 = 21 winter days remaining: 2*45*21 = 1890 kg firewood, 12*21 = 252 kg food
  const midWinter = calculateWinterForecast(s, 160);
  assert.equal(midWinter.winterDaysLeft, 21);
  assert.equal(midWinter.firewoodNeededKg, 1890);
  assert.equal(midWinter.foodNeededKg, 252);
});
