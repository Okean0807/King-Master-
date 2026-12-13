import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { getLivestockSellPrice, LIVESTOCK_CONFIG } from '../data/livestockConfig';
import { placeBuildingConstruction } from './buildingSystem';
import { processDailyProduction } from './economy';
import { createEmptyFieldPlot, stepDailyFarming, type FieldPlotState } from './farming';
import {
  applyManureToFields,
  computeDailyDairyEstimate,
  computeDraftBonuses,
  createEmptyHerd,
  estimateWinterFodder,
  executeLivestockTradeDeal,
  getBarnCapacitySlots,
  getUsedLivestockSlots,
  slaughterLivestockAnimal,
  stepDailyLivestock,
} from './livestock';
import { generateWorldMap } from './mapGen';
import { deserializeSavePayload, SAVE_SCHEMA_VERSION, serializeSavePayload } from './persistence';
import {
  calculateDailyDemand,
  createInitialSettlement,
  processDailyEconomy,
  type BuildingInstance,
  type SettlementState,
} from './settlement';
import { syncMerchantsForDay } from './trade';

function makeBuilding(id: string, typeId: BuildingInstance['typeId'], x: number, y: number): BuildingInstance {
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

test('Barn requires Tier 2, consumes zero winter firewood, and enforces livestock buy/sell & slot caps', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const cx = map.landmarks.clearingCenter.x;
  const cy = map.landmarks.clearingCenter.y;

  // Barn blocked at Tier 1
  const blocked = placeBuildingConstruction(
    map,
    { ...base, resources: { ...base.resources, logs: 40, stone: 600, clay: 400 } },
    'barn',
    cx - 10,
    cy + 7,
  );
  assert.equal(blocked.ok, false);

  // Completed Barn at Tier 2 adds 12 slots and 0 winter firewood
  const barn = makeBuilding('barn-1', 'barn', cx - 10, cy + 7);
  const tier2NoBarn: SettlementState = {
    ...base,
    settlementTier: 2,
    resources: { ...base.resources, pfennigs: 500 },
  };
  const winterFuelBefore = calculateDailyDemand(tier2NoBarn, 'winter').firewoodKgPerDay;
  const withBarn: SettlementState = { ...tier2NoBarn, buildings: [...base.buildings, barn] };
  assert.equal(calculateDailyDemand(withBarn, 'winter').firewoodKgPerDay, winterFuelBefore);
  assert.equal(getBarnCapacitySlots(withBarn.buildings), 12);

  // Buying without Barn fails
  const overlandNoBarn = syncMerchantsForDay(tier2NoBarn, 1, 'spring', 20, 20);
  assert.ok(overlandNoBarn.merchants.overland);
  const noBarnBuy = executeLivestockTradeDeal(overlandNoBarn, 'overland', 'cow', 'buy', 20);
  assert.equal(noBarnBuy.ok, false);

  // Buying with Barn deducts pfennigs & fills slots; selling returns 60%
  const overlandWithBarn = syncMerchantsForDay(withBarn, 1, 'spring', 20, 20);
  const boughtCow = executeLivestockTradeDeal(overlandWithBarn, 'overland', 'cow', 'buy', 20);
  assert.equal(boughtCow.ok, true);
  assert.equal(boughtCow.settlement.livestock.cow, 1);
  assert.equal(boughtCow.settlement.resources.pfennigs, 500 - LIVESTOCK_CONFIG.cow.buyPfennigs);
  assert.equal(getUsedLivestockSlots(boughtCow.settlement.livestock), 2);

  const soldCow = executeLivestockTradeDeal(boughtCow.settlement, 'overland', 'cow', 'sell', 20);
  assert.equal(soldCow.ok, true);
  assert.equal(soldCow.settlement.livestock.cow, 0);
  assert.equal(soldCow.settlement.resources.pfennigs, 500 - 70 + getLivestockSellPrice('cow'));
  assert.equal(getLivestockSellPrice('cow'), 42);

  // Slot limit prevents exceeding 12 slots (6 cows = 12 slots; 7th fails)
  const fullBarn: SettlementState = {
    ...overlandWithBarn,
    livestock: { ...createEmptyHerd(), cow: 6 },
  };
  const overflowBuy = executeLivestockTradeDeal(fullBarn, 'overland', 'chickens', 'buy', 20);
  assert.equal(overflowBuy.ok, false);

  // Winter fodder forecast pre-laid for v0.2.3
  const fodder = estimateWinterFodder({ chickens: 2, sheep: 2, pig: 1, cow: 1, ox: 1, horse: 1 });
  assert.equal(fodder.hayKg, 2 * 68 + 45 + 270 + 315 + 270);
  assert.equal(fodder.grainKg, 68);
});

test('Daily dairy (+25% herder), twice-yearly sheep shearing (Day 25/105), and winter wool weaving work', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const barn = makeBuilding('barn-1', 'barn', 34, 52);
  const tw = makeBuilding('tw-1', 'tannery_weaver', 40, 52);
  const herd = { chickens: 1, sheep: 2, pig: 0, cow: 1, ox: 0, horse: 0 };

  // Dairy: 0.4 + 2*0.3 + 2.5 = 3.5 kg base; with herder = 4.38 kg
  assert.equal(computeDailyDairyEstimate(herd, false), 3.5);
  assert.equal(computeDailyDairyEstimate(herd, true), 4.38);

  const stateWithHerder: SettlementState = {
    ...base,
    settlementTier: 2,
    buildings: [...base.buildings, barn, tw],
    livestock: herd,
    villagers: base.villagers.map((v, i) => ({
      ...v,
      role: i === 0 ? 'herder' : 'builder',
      hasWarmClothes: true,
    })),
    resources: { ...base.resources, dairy: 0, wool: 0, cloth: 0, hides: 0 },
  };

  // Spring Day 25 -> shearing yields +4 kg wool (2 sheep * 2 kg)
  const resSpring25 = { ...stateWithHerder.resources };
  const step25 = stepDailyLivestock(stateWithHerder, resSpring25, 25, 25);
  assert.equal(step25.dairyProducedKg, 4.38);
  assert.equal(resSpring25.dairy, 4.38);
  assert.equal(resSpring25.wool, 4);

  // Non-shearing day -> 0 wool
  const resSpring26 = { ...stateWithHerder.resources };
  stepDailyLivestock(stateWithHerder, resSpring26, 26, 26);
  assert.equal(resSpring26.wool, 0);

  // Autumn Day 105 -> second shearing yields +4 kg wool
  const resAut105 = { ...stateWithHerder.resources };
  stepDailyLivestock(stateWithHerder, resAut105, 105, 105);
  assert.equal(resAut105.wool, 4);

  // Tannery & Weaver weaves wool -> cloth (1 kg -> 2 m, up to 3 kg/day) even in Winter!
  const winterState: SettlementState = {
    ...stateWithHerder,
    resources: { ...stateWithHerder.resources, wool: 5, cloth: 0, hides: 0 },
  };
  const afterWinter = processDailyProduction(winterState, 'winter', 150, 150);
  assert.equal(afterWinter.resources.wool, 2);
  assert.equal(afterWinter.resources.cloth, 6);
});

test('Pig breeding adds +1 pig after 50 days with free slot, and slaughter yields resources (+ horse mood penalty)', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const barn = makeBuilding('barn-1', 'barn', 34, 52);

  let pigState: SettlementState = {
    ...base,
    settlementTier: 2,
    buildings: [...base.buildings, barn],
    livestock: { ...createEmptyHerd(), pig: 2, cow: 1, horse: 1 },
  };

  for (let d = 1; d <= 50; d += 1) {
    const resCopy = { ...pigState.resources };
    const step = stepDailyLivestock(pigState, resCopy, d, d);
    pigState = { ...pigState, livestock: step.herd, pigBreedProgress: step.pigBreedProgress };
  }
  assert.equal(pigState.livestock.pig, 3);
  assert.equal(pigState.pigBreedProgress, 0);

  // Slaughter cow -> +120 meat, +25 offal, +22 bones, +1 hide, 0 mood penalty
  const moodBefore = pigState.villagers[0].needs.mood;
  const cowSlaughter = slaughterLivestockAnimal(pigState, 'cow', 51);
  assert.equal(cowSlaughter.ok, true);
  assert.equal(cowSlaughter.settlement.livestock.cow, 0);
  assert.equal(cowSlaughter.settlement.resources.meatFresh, pigState.resources.meatFresh + 120);
  assert.equal(cowSlaughter.settlement.resources.offal, pigState.resources.offal + 25);
  assert.equal(cowSlaughter.settlement.resources.bones, pigState.resources.bones + 22);
  assert.equal(cowSlaughter.settlement.resources.hides, pigState.resources.hides + 1);
  assert.equal(cowSlaughter.settlement.villagers[0].needs.mood, moodBefore);

  // Slaughter horse -> +110 meat, +1 hide, -10 mood to all villagers
  const horseSlaughter = slaughterLivestockAnimal(cowSlaughter.settlement, 'horse', 52);
  assert.equal(horseSlaughter.ok, true);
  assert.equal(horseSlaughter.settlement.livestock.horse, 0);
  assert.equal(
    horseSlaughter.settlement.resources.meatFresh,
    cowSlaughter.settlement.resources.meatFresh + 110,
  );
  assert.equal(
    horseSlaughter.settlement.resources.hides,
    cowSlaughter.settlement.resources.hides + 1,
  );
  for (let i = 0; i < horseSlaughter.settlement.villagers.length; i += 1) {
    assert.equal(
      horseSlaughter.settlement.villagers[i].needs.mood,
      Math.max(0, Math.round((cowSlaughter.settlement.villagers[i].needs.mood - 10) * 10) / 10),
    );
  }
});

test('Manure auto-fertilizes most exhausted active field (108-115% yield, no exhaustion) and draft bonuses scale', () => {
  const map = generateWorldMap(842);
  const f1 = makeBuilding('field-1', 'field', 34, 52);
  const f2 = makeBuilding('field-2', 'field', 40, 52);
  const buildings = [f1, f2];

  const initialPlots: Record<string, FieldPlotState> = {
    'field-1': { ...createEmptyFieldPlot('field-1'), fertility: 100, harvestsCount: 0 },
    'field-2': { ...createEmptyFieldPlot('field-2'), fertility: 55, harvestsCount: 4 },
  };
  const herdOneCow = { ...createEmptyHerd(), cow: 1 };
  const fertilized = applyManureToFields(buildings, initialPlots, herdOneCow, true);
  assert.equal(fertilized['field-2'].fertilizedByManure, true);
  assert.equal(fertilized['field-1'].fertilizedByManure, false);

  // Sow -> grow -> harvest fertilized field-2 with herder (115% -> 276 kg) and zero fertility loss!
  const res = { ...createInitialSettlement(map).resources, grain: 400 };
  let plots: Readonly<Record<string, FieldPlotState>> = { 'field-2': fertilized['field-2'] };
  plots = stepDailyFarming([f2], plots, res, 'spring', 5, 5, 12, false, 1.15).fieldPlots;
  plots = stepDailyFarming([f2], plots, res, 'summer', 80, 80, 0, false, 1.15).fieldPlots;
  const aut = stepDailyFarming([f2], plots, res, 'autumn', 100, 100, 6, false, 1.15);
  assert.equal(aut.harvestedGrainKg, 276);
  assert.equal(aut.fieldPlots['field-2'].fertility, 55);
  assert.equal(aut.fieldPlots['field-2'].harvestsCount, 4);

  // Without herder -> 108% -> Math.round(240 * 1.08) = 259 kg
  const basePlot = { 'field-2': { ...createEmptyFieldPlot('field-2'), fertilizedByManure: true } };
  let pNoHerder: Readonly<Record<string, FieldPlotState>> = basePlot;
  pNoHerder = stepDailyFarming([f2], pNoHerder, res, 'spring', 5, 185, 12, false, 1.08).fieldPlots;
  pNoHerder = stepDailyFarming([f2], pNoHerder, res, 'summer', 80, 260, 0, false, 1.08).fieldPlots;
  const autBase = stepDailyFarming([f2], pNoHerder, res, 'autumn', 100, 280, 6, false, 1.08);
  assert.equal(autBase.harvestedGrainKg, 259);

  // Draft bonuses: 2 oxen + 1 horse for 2 fields & 2 woodcutters
  const draft = computeDraftBonuses({ ...createEmptyHerd(), ox: 2, horse: 1 }, 2, 2);
  assert.equal(draft.farmLaborMultiplier, 2.25); // 1 + 1.0 (ox) + 0.25 (horse/2 fields)
  assert.equal(draft.logHaulMultiplier, 2);
  assert.equal(draft.walkSpeedMultiplier, 1.12);
});

test('Dairy eats after offal & before fresh meat, spoils 25% vs 10% with cellar, and migrates v0.2.1 saves', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);

  // 12 villagers need 12 kg food: 4 kg offal + 8 kg dairy consumed -> meatFresh untouched!
  const withDairy: SettlementState = {
    ...base,
    resources: { ...base.resources, offal: 4, dairy: 28, meatFresh: 50, meatSalted: 0 },
  };
  // Remaining dairy after 8 kg eaten = 20 kg -> 25% spoilage = 5 kg spoiled -> 15 kg left
  const noCellar = processDailyEconomy(withDairy, 'spring', 10, false);
  assert.equal(noCellar.resources.offal, 0);
  assert.equal(noCellar.resources.dairy, 15);
  assert.equal(noCellar.resources.meatFresh, 42.5); // 50 * 0.85 (no meat eaten)

  // With Cellar -> dairy spoilage drops 25% -> 10% (20 kg -> 18 kg left)
  const cellar = makeBuilding('cellar-1', 'cellar_smokehouse', 34, 52);
  const withCellar = processDailyEconomy({ ...withDairy, buildings: [...base.buildings, cellar] }, 'spring', 11, false);
  assert.equal(withCellar.resources.dairy, 18);

  // Legacy v0.2.1 save missing dairy, wool, livestock, pigBreedProgress, and fertilizedByManure
  const rawObj = JSON.parse(
    serializeSavePayload({
      version: SAVE_SCHEMA_VERSION,
      savedAtIso: '2026-01-01T00:00:00.000Z',
      mapSeed: map.seed,
      totalTicks: 3600,
      lastProcessedDay: 1,
      lastMealSlot: 0,
      speed: 1,
      settlement: base,
    }),
  );
  delete rawObj.settlement.resources.dairy;
  delete rawObj.settlement.resources.wool;
  delete rawObj.settlement.livestock;
  delete rawObj.settlement.pigBreedProgress;
  rawObj.settlement.fieldPlots = {
    'field-1': {
      buildingId: 'field-1',
      stage: 'growing',
      sowProgress: 1,
      growthProgress: 0.4,
      harvestProgress: 0,
      seedSpent: true,
      frostDamaged: false,
      fertility: 75,
      harvestsCount: 3,
      isFallow: false,
      restedFullCycle: false,
    },
  };

  const restored = deserializeSavePayload(JSON.stringify(rawObj));
  assert.ok(restored, 'v0.2.1 save must deserialize cleanly');
  assert.equal(restored.settlement.resources.dairy, 0);
  assert.equal(restored.settlement.resources.wool, 0);
  assert.deepEqual(restored.settlement.livestock, createEmptyHerd());
  assert.equal(restored.settlement.pigBreedProgress, 0);
  assert.equal(restored.settlement.fieldPlots['field-1'].fertilizedByManure, false);
});
