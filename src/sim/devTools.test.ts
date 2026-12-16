import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEV_BUILDING_RESOURCES,
  DEV_SURVIVAL_RESOURCES,
  addBuildingResourcesState,
  addPfennigsState,
  addSurvivalResourcesState,
  finishAllConstructionsState,
  forceUnlockTier2State,
  populateBarnTestHerdState,
  refillVillagerNeedsState,
  spawnDevMerchantState,
  spawnDevVillagersState,
} from './devTools';
import { SimulationEngine } from './engine';
import { generateWorldMap } from './mapGen';

test('Dev tier & construction tools unlock Tier 2 without cost, finish all sites, and support instantBuild', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const cx = map.landmarks.clearingCenter.x;
  const cy = map.landmarks.clearingCenter.y;
  const startPfennigs = engine.getSettlement().resources.pfennigs;

  // 1. Force unlock Tier 2 without spending pfennigs
  engine.applySettlementTransform((s, cal) => forceUnlockTier2State(s, cal.totalDaysElapsed + 1));
  assert.equal(engine.getSettlement().settlementTier, 2);
  assert.equal(engine.getSettlement().resources.pfennigs, startPfennigs);

  // 2. Give building resources and place two sites normally, then finishAllConstructions
  engine.applySettlementTransform((s, cal) => addBuildingResourcesState(s, cal.totalDaysElapsed + 1));
  const p1 = engine.placeConstruction('smithy', cx - 12, cy + 8, false);
  const p2 = engine.placeConstruction('barn', cx + 2, cy + 8, false);
  assert.equal(p1.ok, true);
  assert.equal(p2.ok, true);
  assert.equal(
    engine.getSettlement().buildings.filter((b) => b.status === 'under_construction').length,
    2,
  );

  let finished = 0;
  engine.applySettlementTransform((s, cal) => {
    const res = finishAllConstructionsState(s, cal.totalDaysElapsed + 1);
    finished = res.completedCount;
    return res.settlement;
  });
  assert.equal(finished, 2);
  assert.equal(
    engine.getSettlement().buildings.filter((b) => b.status === 'under_construction').length,
    0,
  );

  // 3. instantBuild completes a newly placed field immediately and registers its field plot
  const instantField = engine.placeConstruction('field', cx - 12, cy + 2, true);
  assert.equal(instantField.ok, true);
  if (!instantField.ok) return;
  assert.equal(instantField.building.status, 'completed');
  assert.equal(instantField.building.progress, 1);
  assert.ok(engine.getSettlement().fieldPlots[instantField.building.id]);
});

test('Dev resource and needs tools add exact quantities and restore all villagers to 100%', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const r0 = { ...engine.getSettlement().resources };

  engine.applySettlementTransform((s, cal) => addPfennigsState(s, 500, cal.totalDaysElapsed + 1));
  engine.applySettlementTransform((s, cal) => addBuildingResourcesState(s, cal.totalDaysElapsed + 1));
  engine.applySettlementTransform((s, cal) => addSurvivalResourcesState(s, cal.totalDaysElapsed + 1));

  const r1 = engine.getSettlement().resources;
  assert.equal(r1.pfennigs, r0.pfennigs + 500);
  assert.equal(r1.logs, r0.logs + DEV_BUILDING_RESOURCES.logs);
  assert.equal(r1.stone, r0.stone + DEV_BUILDING_RESOURCES.stone);
  assert.equal(r1.clay, r0.clay + DEV_BUILDING_RESOURCES.clay);
  assert.equal(r1.iron, r0.iron + DEV_BUILDING_RESOURCES.iron);
  assert.equal(r1.tools, r0.tools + DEV_BUILDING_RESOURCES.tools);
  assert.equal(r1.grain, r0.grain + DEV_SURVIVAL_RESOURCES.grain);
  assert.equal(r1.meatSalted, r0.meatSalted + DEV_SURVIVAL_RESOURCES.meatSalted);
  assert.equal(r1.salt, r0.salt + DEV_SURVIVAL_RESOURCES.salt);
  assert.equal(r1.firewood, r0.firewood + DEV_SURVIVAL_RESOURCES.firewood);
  assert.equal(r1.charcoal, r0.charcoal + DEV_SURVIVAL_RESOURCES.charcoal);
  assert.equal(r1.hides, r0.hides + DEV_SURVIVAL_RESOURCES.hides);

  // Deplete needs then refill
  engine.applySettlementTransform((s) => ({
    ...s,
    villagers: s.villagers.map((v) => ({
      ...v,
      health: 55,
      needs: { hunger: 20, warmth: 15, energy: 10, mood: 30 },
    })),
  }));
  engine.applySettlementTransform((s, cal) => refillVillagerNeedsState(s, cal.totalDaysElapsed + 1));
  for (const v of engine.getSettlement().villagers) {
    assert.equal(v.health, 100);
    assert.deepEqual(v.needs, { hunger: 100, warmth: 100, energy: 100, mood: 100 });
  }
});

test('Dev time tools skip days and jump cleanly to Day 1 of every next season including Year 2', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  engine.applySettlementTransform((s, cal) => addSurvivalResourcesState(s, cal.totalDaysElapsed + 1));

  engine.advanceDays(1);
  assert.equal(engine.getCalendar().dayInSeason, 2);
  engine.advanceDays(10);
  assert.equal(engine.getCalendar().dayInSeason, 12);

  // Spring Day 12 -> Summer Day 1
  engine.jumpToNextSeason();
  assert.equal(engine.getCalendar().season, 'summer');
  assert.equal(engine.getCalendar().dayInSeason, 1);
  assert.equal(engine.getCalendar().dayProgress, 0);

  // Summer -> Autumn Day 1
  engine.jumpToNextSeason();
  assert.equal(engine.getCalendar().season, 'autumn');
  assert.equal(engine.getCalendar().dayInSeason, 1);

  // Autumn -> Winter Day 1
  engine.jumpToNextSeason();
  assert.equal(engine.getCalendar().season, 'winter');
  assert.equal(engine.getCalendar().dayInSeason, 1);

  // Winter -> Spring Year 2 Day 1
  engine.jumpToNextSeason();
  assert.equal(engine.getCalendar().year, 2);
  assert.equal(engine.getCalendar().season, 'spring');
  assert.equal(engine.getCalendar().dayInSeason, 1);
});

test('Dev villager & merchant spawns add 2 villagers and keep off-schedule road/river merchants active across ticks', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);

  engine.applySettlementTransform((s, cal, m) =>
    spawnDevVillagersState(m, s, 2, cal.totalDaysElapsed + 1),
  );
  assert.equal(engine.getSettlement().villagers.length, 14);
  assert.equal(engine.getSettlement().population, 14);

  // Spawn both merchants on Day 1 (off-schedule & without river pier)
  engine.applySettlementTransform((s, cal) =>
    spawnDevMerchantState(s, 'road', cal.year, cal.season, cal.dayOfYear, cal.totalDaysElapsed + 1),
  );
  engine.applySettlementTransform((s, cal) =>
    spawnDevMerchantState(s, 'river', cal.year, cal.season, cal.dayOfYear, cal.totalDaysElapsed + 1),
  );
  assert.ok(engine.getSettlement().merchants.overland);
  assert.ok(engine.getSettlement().merchants.river);

  // Step forward 1 day -> both dev-spawned merchants remain active!
  engine.advanceDays(1);
  assert.ok(engine.getSettlement().merchants.overland);
  assert.ok(engine.getSettlement().merchants.river);
  assert.equal(engine.getSettlement().merchants.overland?.daysRemaining, 3);
  assert.equal(engine.getSettlement().merchants.river?.daysRemaining, 4);
});

test('Dev populateBarnTestHerd requires a completed barn and fills cow, ox, sheep, pig, chickens within free slots', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const cx = map.landmarks.clearingCenter.x;
  const cy = map.landmarks.clearingCenter.y;

  // Without barn -> rejected cleanly
  const noBarn = populateBarnTestHerdState(engine.getSettlement(), 1);
  assert.equal(noBarn.addedCount, 0);
  assert.ok(noBarn.reason);

  // Unlock Tier 2, give resources, instant-build a barn (12 slots)
  engine.applySettlementTransform((s, cal) => forceUnlockTier2State(s, cal.totalDaysElapsed + 1));
  engine.applySettlementTransform((s, cal) => addBuildingResourcesState(s, cal.totalDaysElapsed + 1));
  const barnRes = engine.placeConstruction('barn', cx - 4, cy + 7, true);
  assert.equal(barnRes.ok, true);

  // Populate test herd -> adds 1 cow (2), 1 ox (2), 1 sheep (1), 1 pig (1), 1 chickens (1) = 7 slots
  const first = populateBarnTestHerdState(engine.getSettlement(), 1);
  assert.equal(first.addedCount, 5);
  assert.equal(first.settlement.livestock.cow, 1);
  assert.equal(first.settlement.livestock.ox, 1);
  assert.equal(first.settlement.livestock.sheep, 1);
  assert.equal(first.settlement.livestock.pig, 1);
  assert.equal(first.settlement.livestock.chickens, 1);

  // Calling again with 5 free slots adds cow (2), ox (2), sheep (1) -> fills 12/12 slots safely
  const second = populateBarnTestHerdState(first.settlement, 2);
  assert.equal(second.addedCount, 3);
  assert.equal(second.settlement.livestock.cow, 2);
  assert.equal(second.settlement.livestock.ox, 2);
  assert.equal(second.settlement.livestock.sheep, 2);
  assert.equal(second.settlement.livestock.pig, 1);

  // Calling when 12/12 full -> rejected
  const third = populateBarnTestHerdState(second.settlement, 3);
  assert.equal(third.addedCount, 0);
  assert.ok(third.reason);
});
