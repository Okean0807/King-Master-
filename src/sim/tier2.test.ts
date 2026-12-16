import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_BUILDING_ORDER, BUILDINGS_CONFIG, TIER2_BUILDING_ORDER } from '../data/buildingsConfig';
import { RESOURCE_META } from '../data/resourcesConfig';
import { placeBuildingConstruction } from './buildingSystem';
import { processDailyProduction } from './economy';
import { createEmptyFieldPlot, stepDailyFarming, toggleFieldFallowMode, type FieldPlotState } from './farming';
import { generateWorldMap } from './mapGen';
import { deserializeSavePayload, SAVE_SCHEMA_VERSION, serializeSavePayload } from './persistence';
import {
  getTier2UpgradeStatus,
  stepSettlerImmigration,
  upgradeSettlementToTier2,
} from './progression';
import {
  createInitialSettlement,
  processDailyEconomy,
  type BuildingInstance,
  type SettlementState,
} from './settlement';
import { executeTradeDeal, syncMerchantsForDay } from './trade';
import { serveVillagerMeal } from './villagerNeeds';

function makeCompletedBuilding(
  id: string,
  typeId: BuildingInstance['typeId'],
  x: number,
  y: number,
): BuildingInstance {
  const cfg = BUILDINGS_CONFIG[typeId];
  return {
    id,
    typeId,
    x,
    y,
    width: cfg.width,
    height: cfg.height,
    label: cfg.name,
    occupants: 0,
    status: 'completed',
    progress: 1,
  };
}

test('Tier 2 upgrade validates population, buildings, treasury (>=100), spends 60 пф., and unlocks Tier 2 buildings', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);

  assert.equal(TIER2_BUILDING_ORDER.length, 6);
  assert.equal(ALL_BUILDING_ORDER.length, 35);
  assert.equal(RESOURCE_META.cloth.unit, 'м');
  assert.equal(base.settlementTier, 1);

  // Blocked while Tier 1
  const blocked = placeBuildingConstruction(
    map,
    { ...base, resources: { ...base.resources, logs: 40, stone: 800, clay: 500 } },
    'mill',
    map.landmarks.clearingCenter.x - 10,
    map.landmarks.clearingCenter.y + 7,
  );
  assert.equal(blocked.ok, false);

  // Missing buildings & treasury (<100)
  const initialStatus = getTier2UpgradeStatus(base);
  assert.equal(initialStatus.populationOk, true);
  assert.equal(initialStatus.buildingsOk, false);
  assert.equal(initialStatus.treasuryOk, false);
  assert.equal(initialStatus.canUpgrade, false);

  // Provide Smithy + Cellar and 100 пф.
  const ready = {
    ...base,
    buildings: [
      ...base.buildings,
      makeCompletedBuilding('smithy-1', 'smithy', 36, 40),
      makeCompletedBuilding('cellar-1', 'cellar_smokehouse', 36, 45),
    ],
    resources: { ...base.resources, pfennigs: 100, logs: 40, stone: 800, clay: 500 },
  };
  assert.equal(getTier2UpgradeStatus(ready).canUpgrade, true);

  const upgraded = upgradeSettlementToTier2(ready, 25);
  assert.equal(upgraded.ok, true);
  assert.equal(upgraded.settlement.settlementTier, 2);
  assert.equal(upgraded.settlement.resources.pfennigs, 40);
  assert.ok(upgraded.settlement.eventLog.some((e) => e.id === 'tier2-upgrade-25'));

  // Now Mill can be placed
  const placedMill = placeBuildingConstruction(
    map,
    upgraded.settlement,
    'mill',
    map.landmarks.clearingCenter.x - 10,
    map.landmarks.clearingCenter.y + 7,
  );
  assert.equal(placedMill.ok, true);
});

test('Settler immigration adds 1-2 settlers every 15-20 days only with free housing beds and avg mood >= 60%', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);

  // Full beds (12/12) -> no immigration even after 25 days
  let fullState = base;
  for (let d = 1; d <= 25; d += 1) {
    fullState = stepSettlerImmigration(map, fullState, d);
  }
  assert.equal(fullState.villagers.length, 12);

  // Free beds (18 capacity), but low mood (<60%) -> no immigration
  const extraHouse = makeCompletedBuilding('langhaus-3', 'langhaus', 34, 52);
  let gloomyState: SettlementState = {
    ...base,
    buildings: [...base.buildings, extraHouse],
    villagers: base.villagers.map((v) => ({ ...v, needs: { ...v.needs, mood: 45 } })),
  };
  for (let d = 1; d <= 25; d += 1) {
    gloomyState = stepSettlerImmigration(map, gloomyState, d);
  }
  assert.equal(gloomyState.villagers.length, 12);

  // Free beds + happy village (mood >= 60%) -> arrives between day 15 and 20
  let happyState: SettlementState = {
    ...base,
    buildings: [...base.buildings, extraHouse],
    villagers: base.villagers.map((v) => ({ ...v, needs: { ...v.needs, mood: 78 } })),
  };
  for (let d = 1; d <= 20; d += 1) {
    happyState = stepSettlerImmigration(map, happyState, d);
  }
  assert.ok(happyState.villagers.length >= 13 && happyState.villagers.length <= 14);
  assert.equal(happyState.population, happyState.villagers.length);
  assert.ok(happyState.villagers.every((v) => v.homeId !== null));
  assert.ok(happyState.eventLog.some((e) => e.id.startsWith('settler-')));
});

test('Soil exhaustion drops yield 100% -> 75% (Year 4) -> 55% (Year 5+) and fallow rest restores to 95%', () => {
  const map = generateWorldMap(842);
  const field = makeCompletedBuilding('field-1', 'field', 40, 52);
  const buildings = [field];
  const res = { ...createInitialSettlement(map).resources, grain: 500 };

  let plots: Readonly<Record<string, FieldPlotState>> = {
    'field-1': createEmptyFieldPlot('field-1'),
  };
  const harvestYields: number[] = [];

  for (let year = 1; year <= 5; year += 1) {
    plots = stepDailyFarming(buildings, plots, res, 'spring', 5, year * 180 + 5, 12, false).fieldPlots;
    plots = stepDailyFarming(buildings, plots, res, 'summer', 80, year * 180 + 80, 0, false).fieldPlots;
    const aut = stepDailyFarming(buildings, plots, res, 'autumn', 100, year * 180 + 100, 6, false);
    plots = aut.fieldPlots;
    harvestYields.push(aut.harvestedGrainKg);
    plots = stepDailyFarming(buildings, plots, res, 'winter', 140, year * 180 + 140, 0, false).fieldPlots;
  }

  assert.deepEqual(harvestYields, [240, 240, 240, 180, 132]);
  assert.equal(plots['field-1'].fertility, 55);
  assert.equal(plots['field-1'].harvestsCount, 5);

  // Toggle fallow in winter -> must NOT instantly restore during same winter
  plots = toggleFieldFallowMode(buildings, plots, 'field-1');
  assert.equal(plots['field-1'].isFallow, true);
  plots = stepDailyFarming(buildings, plots, res, 'winter', 145, 1045, 0, false).fieldPlots;
  assert.equal(plots['field-1'].fertility, 55);

  // Next Spring: fallow field is NOT sown
  const grainBeforeSpring = res.grain;
  plots = stepDailyFarming(buildings, plots, res, 'spring', 5, 1085, 12, false).fieldPlots;
  assert.equal(res.grain, grainBeforeSpring);
  assert.equal(plots['field-1'].stage, 'fallow');

  // Autumn marks restedFullCycle, then Winter restores fertility to 95%
  plots = stepDailyFarming(buildings, plots, res, 'autumn', 100, 1180, 0, false).fieldPlots;
  plots = stepDailyFarming(buildings, plots, res, 'winter', 140, 1220, 0, false).fieldPlots;
  assert.equal(plots['field-1'].fertility, 95);
  assert.equal(plots['field-1'].harvestsCount, 0);
  assert.equal(plots['field-1'].isFallow, false);
});

test('Mill, Charcoal Pit, Smithy charcoal substitution, Tannery/Weaver, and leather/cloth trade work accurately', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);

  // 1. Mill grinds grain above seed reserve (up to 40 kg/day) and flour gives +25% nutrition before grain
  const millState = {
    ...base,
    settlementTier: 2 as const,
    buildings: [...base.buildings, makeCompletedBuilding('mill-1', 'mill', 36, 52)],
    villagers: base.villagers.map((v) => ({ ...v, role: 'builder' as const })),
    resources: { ...base.resources, grain: 250, flour: 0, meatFresh: 0, offal: 0, meatSalted: 0 },
  };
  const afterMill = processDailyProduction(millState, 'summer', 50, 50);
  assert.equal(afterMill.resources.grain, 210);
  assert.equal(afterMill.resources.flour, 40);

  // 12 villagers need 12 kg food -> 12 / 1.25 = 9.6 kg flour consumed, grain untouched
  const afterFlourEat = processDailyEconomy(afterMill, 'summer', 50, false);
  assert.equal(afterFlourEat.resources.flour, 30.4);
  assert.equal(afterFlourEat.resources.grain, 210);
  assert.equal(afterFlourEat.lastDailySummary?.foodDeficitKg, 0);

  // Meal serving also uses flour with +25% efficiency
  const afterMeal = serveVillagerMeal({
    ...afterMill,
    resources: { ...afterMill.resources, flour: 20, grain: 180 },
  });
  assert.ok(afterMeal.resources.flour < 20 && afterMeal.resources.flour > 14);
  assert.equal(afterMeal.resources.grain, 180);

  // 2. Charcoal Pit 3-day cycle (400 kg firewood -> 120 kg charcoal) + Smithy charcoal substitution (8/2 kg)
  const smithAndPit = {
    ...base,
    settlementTier: 2 as const,
    buildings: [
      ...base.buildings,
      makeCompletedBuilding('charcoal_pit-1', 'charcoal_pit', 36, 52),
      makeCompletedBuilding('smithy-1', 'smithy', 40, 52),
    ],
    villagers: base.villagers.map((v, i) => ({ ...v, role: i === 0 ? 'smith' : 'builder' } as typeof v)),
    resources: { ...base.resources, firewood: 700, charcoal: 0, bogOre: 20, iron: 0, bones: 10 },
  };
  const d1 = processDailyProduction(smithAndPit, 'summer', 51, 51);
  assert.equal(d1.charcoalPitProgress, 1);
  assert.equal(d1.resources.firewood, 260); // 700 - 400 (pit) - 40 (smithy on firewood)
  const d2 = processDailyProduction(d1, 'summer', 52, 52);
  assert.equal(d2.charcoalPitProgress, 2);
  const d3 = processDailyProduction(d2, 'summer', 53, 53);
  assert.equal(d3.charcoalPitProgress, 0);
  assert.equal(d3.resources.charcoal, 120);

  // Next day smithy uses 8 kg charcoal instead of 40 kg firewood
  const fwBefore = d3.resources.firewood;
  const d4 = processDailyProduction(
    { ...d3, resources: { ...d3.resources, bogOre: 10, iron: 0 } },
    'summer',
    54,
    54,
  );
  assert.equal(d4.resources.charcoal, 112);
  assert.equal(d4.resources.firewood, fwBefore);

  // 3. Tannery & Weaver: tans 1 hide -> 2 leather, weaves 4 m cloth in summer (0 in winter), fast tailors clothes
  const twState = {
    ...base,
    settlementTier: 2 as const,
    buildings: [...base.buildings, makeCompletedBuilding('tw-1', 'tannery_weaver', 36, 52)],
    villagers: base.villagers.map((v) => ({ ...v, role: 'builder' as const, hasWarmClothes: false })),
    resources: { ...base.resources, hides: 2, leather: 0, cloth: 0, bones: 0 },
  };
  const afterTwSummer = processDailyProduction(twState, 'summer', 60, 60);
  // 1 hide -> 2 leather, +4 m cloth -> 2 warm clothes tailored (-2 leather, -4 m cloth)
  assert.equal(afterTwSummer.resources.hides, 1);
  assert.equal(afterTwSummer.resources.leather, 0);
  assert.equal(afterTwSummer.resources.cloth, 0);
  assert.equal(afterTwSummer.villagers.filter((v) => v.hasWarmClothes).length, 2);

  // In winter, cloth is not woven
  const afterTwWinter = processDailyProduction(
    {
      ...twState,
      villagers: twState.villagers.map((v) => ({ ...v, hasWarmClothes: true })),
      resources: { ...twState.resources, hides: 0, cloth: 0 },
    },
    'winter',
    145,
    145,
  );
  assert.equal(afterTwWinter.resources.cloth, 0);

  // 4. Trade leather (+10/-18 base) and cloth (+4/-8 base) at river merchant (0% markup)
  const portState = {
    ...base,
    buildings: [...base.buildings, makeCompletedBuilding('river_pier-1', 'river_pier', 60, 48)],
    resources: { ...base.resources, leather: 2, cloth: 3, pfennigs: 50 },
  };
  const withRiverMerchant = syncMerchantsForDay(portState, 1, 'spring', 38, 38);
  assert.ok(withRiverMerchant.merchants.river);

  const soldLeather = executeTradeDeal(withRiverMerchant, 'river', 'leather', 'sell', 'spring', 38);
  assert.equal(soldLeather.ok, true);
  assert.equal(soldLeather.settlement.resources.pfennigs, 60); // +10 пф.
  assert.equal(soldLeather.settlement.resources.leather, 1);

  const soldCloth = executeTradeDeal(soldLeather.settlement, 'river', 'cloth', 'sell', 'spring', 38);
  assert.equal(soldCloth.ok, true);
  assert.equal(soldCloth.settlement.resources.pfennigs, 64); // +4 пф.
  assert.equal(soldCloth.settlement.resources.cloth, 2);

  const boughtCloth = executeTradeDeal(soldCloth.settlement, 'river', 'cloth', 'buy', 'spring', 38);
  assert.equal(boughtCloth.ok, true);
  assert.equal(boughtCloth.settlement.resources.pfennigs, 56); // -8 пф.
  assert.equal(boughtCloth.settlement.resources.cloth, 3);
});

test('deserializeSavePayload smoothly migrates legacy v0.1.6 saves without Tier 2 fields', () => {
  const map = generateWorldMap(842);
  const settlement = createInitialSettlement(map);
  const rawObj = JSON.parse(
    serializeSavePayload({
      version: SAVE_SCHEMA_VERSION,
      savedAtIso: '2026-01-01T00:00:00.000Z',
      mapSeed: map.seed,
      totalTicks: 1800,
      lastProcessedDay: 0,
      lastMealSlot: 0,
      speed: 1,
      settlement,
    }),
  );
  delete rawObj.settlement.settlementTier;
  delete rawObj.settlement.charcoalPitProgress;
  delete rawObj.settlement.daysSinceLastImmigration;
  delete rawObj.settlement.nextImmigrationInterval;
  delete rawObj.settlement.resources.flour;
  delete rawObj.settlement.resources.charcoal;
  delete rawObj.settlement.resources.leather;
  delete rawObj.settlement.resources.cloth;
  rawObj.settlement.fieldPlots = {
    'field-1': {
      buildingId: 'field-1', stage: 'growing', sowProgress: 1,
      growthProgress: 0.5, harvestProgress: 0, seedSpent: true, frostDamaged: false,
    },
  };

  const restored = deserializeSavePayload(JSON.stringify(rawObj));
  assert.ok(restored, 'Legacy v0.1.6 save must deserialize cleanly');
  assert.equal(restored.settlement.settlementTier, 1);
  assert.equal(restored.settlement.resources.flour, 0);
  assert.equal(restored.settlement.resources.charcoal, 0);
  assert.equal(restored.settlement.resources.leather, 0);
  assert.equal(restored.settlement.resources.cloth, 0);
  assert.equal(restored.settlement.fieldPlots['field-1'].fertility, 100);
  assert.equal(restored.settlement.fieldPlots['field-1'].isFallow, false);
});
