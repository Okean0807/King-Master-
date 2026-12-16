import test from 'node:test';
import assert from 'node:assert/strict';
import { PREY_SPECIES, PRODUCTION_RULES } from '../data/recipesConfig';
import { getMerchantLotPrices } from '../data/tradeConfig';
import { buildAllSettlementAlerts } from './alerts';
import {
  butcherCarcass,
  holdHearthFeast,
  processDailyProduction,
} from './economy';
import { SimulationEngine } from './engine';
import { stepDailyFarming } from './farming';
import { generateWorldMap } from './mapGen';
import {
  createInitialSettlement,
  type BuildingInstance,
  type SettlementState,
} from './settlement';
import {
  executeTradeDeal,
  getNextMerchantSchedule,
  syncMerchantsForDay,
} from './trade';
import { isVillagerHiddenUnderOpaqueRoof } from '../render/VillagerRenderer';

function withCompletedBuilding(
  state: SettlementState,
  id: string,
  typeId: BuildingInstance['typeId'],
  x = 40,
  y = 40,
  width = 4,
  height = 4,
): SettlementState {
  return {
    ...state,
    buildings: [
      ...state.buildings,
      { id, typeId, x, y, width, height, label: id, occupants: 0, status: 'completed', progress: 1 },
    ],
  };
}

test('Seasonal farming sows 60 kg grain in Spring, grows in Summer, harvests 240/270 kg in Autumn, and applies -25% frost after Day 125', () => {
  const map = generateWorldMap(842);
  let state = withCompletedBuilding(createInitialSettlement(map), 'field-1', 'field');
  const res = { ...state.resources, grain: 180 };

  // Spring sowing: consumes 60 kg grain, needs 10 man-days
  let farm = stepDailyFarming(state.buildings, {}, res, 'spring', 5, 5, 5, false);
  assert.equal(res.grain, 120);
  assert.equal(farm.fieldPlots['field-1'].stage, 'sowing');
  assert.equal(farm.fieldPlots['field-1'].sowProgress, 0.5);

  farm = stepDailyFarming(state.buildings, farm.fieldPlots, res, 'spring', 6, 6, 5, false);
  assert.equal(farm.fieldPlots['field-1'].stage, 'growing');

  // Summer growth
  farm = stepDailyFarming(state.buildings, farm.fieldPlots, res, 'summer', 75, 75, 0, false);
  assert.ok(farm.fieldPlots['field-1'].growthProgress >= 0.7);

  // Autumn normal harvest without tool/high skill -> +240 kg grain
  const resBase = { ...res };
  const harvBase = stepDailyFarming(state.buildings, farm.fieldPlots, resBase, 'autumn', 100, 100, 4, false);
  assert.equal(harvBase.fieldPlots['field-1'].stage, 'harvested');
  assert.equal(resBase.grain, 120 + 240);

  // Autumn skilled/tool harvest -> +270 kg grain
  const resSkilled = { ...res };
  stepDailyFarming(state.buildings, farm.fieldPlots, resSkilled, 'autumn', 100, 100, 4, true);
  assert.equal(resSkilled.grain, 120 + 270);

  // Late autumn frost after Day 125 -> -25% penalty (240 * 0.75 = 180 kg)
  const resFrost = { ...res };
  const harvFrost = stepDailyFarming(state.buildings, farm.fieldPlots, resFrost, 'autumn', 128, 128, 4, false);
  assert.equal(harvFrost.fieldPlots['field-1'].frostDamaged, true);
  assert.equal(resFrost.grain, 120 + 180);
});

test('Zero-waste carcass butchery, auto-tailoring warm clothes, auto-salting, smithy, tool wear, and hearth feast', () => {
  const map = generateWorldMap(842);
  let state = createInitialSettlement(map);

  // Verify exact Stag carcass yields
  const stag = PREY_SPECIES.find((p) => p.id === 'stag');
  assert.ok(stag);
  const butcherRes = { ...state.resources, hides: 0, meatFresh: 0, offal: 0, bones: 0 };
  butcherCarcass(butcherRes, stag);
  assert.equal(butcherRes.hides, 1);
  assert.equal(butcherRes.meatFresh, 60);
  assert.equal(butcherRes.offal, 15);
  assert.equal(butcherRes.bones, 14);

  // Setup hunter camp, cellar, smithy, hearth shrine, salt, bog ore, bones
  state = withCompletedBuilding(state, 'hc-1', 'hunter_camp', 34, 34, 3, 3);
  state = withCompletedBuilding(state, 'cs-1', 'cellar_smokehouse', 30, 34, 3, 3);
  state = withCompletedBuilding(state, 'sm-1', 'smithy', 26, 34, 3, 3);
  state = withCompletedBuilding(state, 'hs-1', 'hearth_shrine', 22, 34, 3, 3);
  state = {
    ...state,
    resources: {
      ...state.resources,
      hides: 2,
      bones: 4,
      salt: 5,
      meatFresh: 30,
      bogOre: 20,
      iron: 0,
      tools: 4,
      firewood: 900,
    },
    toolWearAccumulator: 39,
  };

  const beforeClothed = state.villagers.filter((v) => v.hasWarmClothes).length;
  const afterDay = processDailyProduction(state, 'spring', 10, 10);

  // Auto-tailoring equipped 1 unclothed villager (-1 hide, -0.5 kg bones)
  const afterClothed = afterDay.villagers.filter((v) => v.hasWarmClothes).length;
  assert.equal(afterClothed, beforeClothed + 1);
  // Auto-salting converted 2 batches (20 kg fresh + 2 kg salt -> 18 kg salted, on top of 80 kg starting)
  assert.equal(afterDay.resources.meatSalted, 98);
  assert.equal(afterDay.resources.salt, 3);
  // Smith smelted 10 bog ore -> 2 kg iron
  assert.equal(afterDay.resources.iron, 2);
  // Tool wear crossed 40 worker-days -> 1 tool worn out
  assert.equal(afterDay.resources.tools, 3);

  // Hearth feast: -30 kg food, +25 mood to all villagers, 15-day cooldown
  const lowMoodState: SettlementState = {
    ...afterDay,
    resources: { ...afterDay.resources, offal: 0, meatFresh: 50 },
    villagers: afterDay.villagers.map((v) => ({ ...v, needs: { ...v.needs, mood: 60 } })),
  };
  const feastOk = holdHearthFeast(lowMoodState, 12);
  assert.equal(feastOk.ok, true);
  assert.equal(feastOk.settlement.resources.meatFresh, 20);
  assert.ok(feastOk.settlement.villagers.every((v) => v.needs.mood === 85));

  const feastBlocked = holdHearthFeast(feastOk.settlement, 20);
  assert.equal(feastBlocked.ok, false);
  const feastReadyAgain = holdHearthFeast(
    { ...feastOk.settlement, resources: { ...feastOk.settlement.resources, meatFresh: 50 } },
    12 + PRODUCTION_RULES.feast.cooldownDays,
  );
  assert.equal(feastReadyAgain.ok, true);
});

test('Overland caravan & river ladya schedules, markups, cargo limits, deals, alerts, and roof occlusion fix', () => {
  const map = generateWorldMap(842);
  let state = createInitialSettlement(map);

  // Day 20 Spring: overland arrives (4 days, 350 kg, +15% markup); river absent without pier
  state = syncMerchantsForDay(state, 1, 'spring', 20, 20);
  assert.ok(state.merchants.overland);
  assert.equal(state.merchants.overland.daysRemaining, 4);
  assert.equal(state.merchants.overland.cargoCapacityKg, 350);
  assert.equal(state.merchants.river, null);

  // Buy 1 kg salt from overland (+15% on 5 pf = 6 pf)
  const overlandSaltBuy = getMerchantLotPrices('salt', 'overland', 'spring').buyPfennigs;
  assert.equal(overlandSaltBuy, 6);
  const buyRes = executeTradeDeal(state, 'overland', 'salt', 'buy', 'spring', 20);
  assert.equal(buyRes.ok, true);
  assert.equal(buyRes.settlement.resources.salt, 1);
  assert.equal(buyRes.settlement.resources.pfennigs, 80 - overlandSaltBuy);

  // Winter overland sled has +25% markup (5 * 1.25 = 6.25 -> 6, tools 26 * 1.25 = 33)
  assert.equal(getMerchantLotPrices('tools', 'overland', 'winter').buyPfennigs, 33);
  assert.equal(getMerchantLotPrices('tools', 'river', 'summer').buyPfennigs, 26);

  // River ladya docks on Day 38 only when completed river_pier exists; frozen in winter
  let withPier = withCompletedBuilding(state, 'pier-1', 'river_pier', 60, 40, 4, 3);
  withPier = syncMerchantsForDay(withPier, 1, 'spring', 38, 38);
  assert.ok(withPier.merchants.river);
  assert.equal(withPier.merchants.river.cargoCapacityKg, 1500);
  assert.equal(withPier.merchants.river.daysRemaining, 5);

  const winterRiver = syncMerchantsForDay(withPier, 1, 'winter', 155, 155);
  assert.equal(winterRiver.merchants.river, null);
  assert.ok(winterRiver.merchants.overland?.isWinterSled);
  assert.equal(getNextMerchantSchedule('river', withPier.buildings, 'winter', 155).available, false);

  // Alerts include merchant arrival, low winter firewood, and frost harvest warning
  const alertState: SettlementState = {
    ...withPier,
    resources: { ...withPier.resources, firewood: 120 },
    fieldPlots: {
      'field-1': {
        buildingId: 'field-1',
        stage: 'ready',
        sowProgress: 1,
        growthProgress: 1,
        harvestProgress: 0,
        seedSpent: true,
        frostDamaged: false,
        fertility: 100,
        harvestsCount: 0,
        isFallow: false,
        fertilizedByManure: false,
        wasSownThisYear: true,
        restedFullCycle: false,
      },
    },
  };
  const alerts = buildAllSettlementAlerts(alertState, 'autumn', 120);
  assert.ok(alerts.some((a) => a.kind === 'merchant'));
  assert.ok(alerts.some((a) => a.kind === 'firewood_winter'));
  assert.ok(alerts.some((a) => a.kind === 'frost_harvest'));

  // Roof occlusion fix: indoor villager hidden when roofAlpha >= 0.65, revealed when translucent (< 0.65)
  const engine = new SimulationEngine(1, map);
  const langhaus = engine.getSettlement().buildings.find((b) => b.typeId === 'langhaus')!;
  const indoorVillager = {
    ...engine.getSettlement().villagers[0],
    homeId: langhaus.id,
    isIndoors: true,
    x: langhaus.x + 1.5,
    y: langhaus.y + 1.2,
  };
  assert.equal(
    isVillagerHiddenUnderOpaqueRoof(indoorVillager, engine.getSettlement().buildings, new Map([[langhaus.id, 1.0]])),
    true,
  );
  assert.equal(
    isVillagerHiddenUnderOpaqueRoof(indoorVillager, engine.getSettlement().buildings, new Map([[langhaus.id, 0.16]])),
    false,
  );
});
