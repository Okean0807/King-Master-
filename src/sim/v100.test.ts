import assert from 'node:assert/strict';
import test from 'node:test';
import type { CultureId } from '../data/culturesConfig';
import { APP_VERSION } from '../data/worldConfig';
import { continueAfterTriumph, evaluateAchievementsDaily } from './achievements';
import { appointCourtAdvisor } from './court';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { createInitialSettlement } from './settlement';

function assertFiniteResources(s: ReturnType<SimulationEngine['getSettlement']>): void {
  for (const [k, v] of Object.entries(s.resources)) {
    assert.ok(Number.isFinite(v) && v >= 0, `Resource ${k} invalid: ${v}`);
  }
  if (s.dynasty) {
    assert.ok(Number.isFinite(s.dynasty.prestige), 'Dynasty prestige must be finite');
    assert.ok(Number.isFinite(s.dynasty.piety ?? 0), 'Dynasty piety must be finite');
  }
  if (s.deepTrade) {
    assert.ok(Number.isFinite(s.deepTrade.tradeReputation), 'tradeReputation must be finite');
    for (const reg of Object.values(s.deepTrade.regionalPrices)) {
      assert.ok(Number.isFinite(reg.salt) && reg.salt > 0);
      assert.ok(Number.isFinite(reg.grain) && reg.grain > 0);
      assert.ok(Number.isFinite(reg.iron) && reg.iron > 0);
    }
  }
  for (const node of Object.values(s.worldMap?.nodes ?? {})) {
    assert.ok(Number.isFinite(node.relations) && Number.isFinite(node.treasuryPf) && Number.isFinite(node.foodKg));
  }
}

test('v1.0.0: 540-day (3-year) headless stress test stability & bounded logs', () => {
  assert.equal(APP_VERSION, 'v2.1.0');
  const map = generateMap('river_valley', 1000);
  const engine = new SimulationEngine(1, map);
  engine.applySettlementTransform((s) => ({
    ...s,
    resources: { ...s.resources, grain: 800, firewood: 1800, meatSalted: 300, pfennigs: 500 },
  }));

  for (let tick = 0; tick < 120000; tick += 1) {
    if (engine.getCalendar().totalDaysElapsed >= 540) break;
    if (engine.getSpeed() === 0) engine.setSpeed(16);
    engine.step(0.1);
  }

  const s = engine.getSettlement();
  assert.ok(engine.getCalendar().totalDaysElapsed >= 540, `Expected >= 540 days, got ${engine.getCalendar().totalDaysElapsed}`);
  assertFiniteResources(s);
  assert.ok(s.eventLog.length <= 120, `eventLog bounded <= 120, got ${s.eventLog.length}`);
  assert.ok((s.dynasty?.chronicle.length ?? 0) <= 150, `chronicle bounded <= 150`);
});

test('v1.0.0: 60-day run for all 4 cultures (saxon, dane, slav, frank) and riverless dry_heath biome', () => {
  const cultures: readonly CultureId[] = ['saxon', 'dane', 'slav', 'frank'];
  for (let i = 0; i < cultures.length; i += 1) {
    const map = generateMap(i === 1 ? 'dry_heath' : 'river_valley', 2000 + i);
    const engine = new SimulationEngine(16, map, { culture: cultures[i] });
    for (let tick = 0; tick < 10000; tick += 1) {
      if (engine.getCalendar().totalDaysElapsed >= 60) break;
      if (engine.getSpeed() === 0) engine.setSpeed(16);
      engine.step(0.1);
    }
    assert.ok(engine.getCalendar().totalDaysElapsed >= 60);
    assertFiniteResources(engine.getSettlement());
  }
});

test('v1.0.0: 14 achievements unlock, Tier 5 Family Triumph, JSON Export/Import, and v0.9.3 migration', () => {
  const map = generateMap('river_valley', 3003);
  const engine = new SimulationEngine(1, map);
  let s = createInitialSettlement(map, 'Верден');

  // Satisfy full_granary, royal_court, burgstadt_tier4, duke_of_saxony
  const v0 = s.villagers[0];
  const v1 = s.villagers[1];
  const v2 = s.villagers[2];
  const v3 = { ...s.villagers[3], role: 'priest' as const };
  s = {
    ...s,
    settlementTier: 5,
    resources: { ...s.resources, grain: 700, meatSalted: 250, pfennigs: 500 },
    villagers: [v0, v1, v2, v3, ...s.villagers.slice(4)],
    buildings: [
      ...s.buildings,
      {
        ...s.buildings[0],
        id: 'b-mint-test',
        typeId: 'mint',
        status: 'completed',
      },
    ],
  };
  s = appointCourtAdvisor(s, 'marshal', v0.id, 1).settlement;
  s = appointCourtAdvisor(s, 'steward', v1.id, 1).settlement;
  s = appointCourtAdvisor(s, 'spymaster', v2.id, 1).settlement;
  s = appointCourtAdvisor(s, 'chaplain', v3.id, 1).settlement;

  const evaled = evaluateAchievementsDaily(s, 185, 2);
  assert.ok(evaled.achievements?.unlocked.first_winter !== undefined);
  assert.ok(evaled.achievements?.unlocked.full_granary !== undefined);
  assert.ok(evaled.achievements?.unlocked.royal_court !== undefined);
  assert.ok(evaled.achievements?.unlocked.burgstadt_tier4 !== undefined);
  assert.ok(evaled.achievements?.unlocked.duke_of_saxony !== undefined);
  assert.equal(evaled.achievements?.triumphOffered, true);

  const cont = continueAfterTriumph(evaled);
  assert.equal(cont.achievements?.triumphOffered, false);
  assert.equal(cont.achievements?.triumphDismissed, true);

  // Export -> Import JSON cycle
  const json = serializeSavePayload(engine.exportSaveState());
  const imported = deserializeSavePayload(json);
  assert.ok(imported !== null);
  const restored = new SimulationEngine(imported!.speed, map);
  restored.loadSaveState(imported!);
  assert.equal(restored.getSettlement().population, engine.getSettlement().population);

  // Legacy v0.9.3 save migration without achievements field
  const raw = JSON.parse(json) as Record<string, unknown>;
  delete (raw.settlement as Record<string, unknown>).achievements;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated !== null);
  assert.deepEqual(migrated!.settlement.achievements?.unlocked, {});
});
