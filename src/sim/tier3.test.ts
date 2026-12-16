import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_BUILDING_ORDER, BUILDINGS_CONFIG, TIER3_BUILDING_ORDER } from '../data/buildingsConfig';
import { createEmptyVillagerEquipment } from '../data/equipmentConfig';
import { APP_VERSION } from '../data/worldConfig';
import {
  cancelArmoryOrder,
  equipVillagerItem,
  executeEquipmentTradeDeal,
  queueArmoryOrder,
  stepArmoryProduction,
  unequipVillagerSlot,
} from './armory';
import { placeBuildingConstruction } from './buildingSystem';
import { addDevEquipmentKitState, forceUnlockTier3State } from './devTools';
import { holdMeadHallGreatFeast } from './economy';
import { SimulationEngine } from './engine';
import { canAssignVillagerRole, promoteKnechtToMinisterial, stepEstateDailyEffects } from './estates';
import { generateWorldMap } from './mapGen';
import { deserializeSavePayload, SAVE_SCHEMA_VERSION, serializeSavePayload } from './persistence';
import { getTier3UpgradeStatus, upgradeSettlementToTier3 } from './progression';
import { createInitialSettlement, type BuildingInstance } from './settlement';
import { syncMerchantsForDay } from './trade';
import { computeWorkSpeedMultiplier, getFoodMultiplier, stepVillagersAndConstruction } from './villagers';

function makeBuilding(id: string, typeId: BuildingInstance['typeId'], x: number, y: number): BuildingInstance {
  const cfg = BUILDINGS_CONFIG[typeId];
  return { id, typeId, x, y, width: cfg.width, height: cfg.height, label: cfg.name, occupants: 0, status: 'completed', progress: 1 };
}

test('Tier 3 version, building catalog, and Tier 2 -> Tier 3 upgrade checks work accurately', () => {
  assert.equal(APP_VERSION, 'v2.3.0');
  assert.equal(TIER3_BUILDING_ORDER.length, 4);
  assert.equal(ALL_BUILDING_ORDER.length, 36);

  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);

  // Blocked at Tier 2 without 20 villagers, Barn + Charcoal Pit, or 300 пф.
  const tier2Base = {
    ...base,
    settlementTier: 2 as const,
    resources: { ...base.resources, pfennigs: 350, logs: 50, stone: 1200, clay: 800 },
  };
  const blocked = placeBuildingConstruction(map, tier2Base, 'armory', 36, 40);
  assert.equal(blocked.ok, false);

  const st0 = getTier3UpgradeStatus(tier2Base);
  assert.equal(st0.populationOk, false);
  assert.equal(st0.buildingsOk, false);
  assert.equal(st0.canUpgrade, false);

  // Make ready: 20 villagers, Barn + Charcoal Pit, >= 300 pfennigs
  const extraVillagers = Array.from({ length: 8 }, (_, i) => ({
    ...base.villagers[1],
    id: `extra-${i}`,
    name: `Житель ${i}`,
  }));
  const ready = {
    ...tier2Base,
    villagers: [...base.villagers, ...extraVillagers],
    population: 20,
    buildings: [
      ...tier2Base.buildings,
      makeBuilding('barn-1', 'barn', 34, 40),
      makeBuilding('pit-1', 'charcoal_pit', 34, 46),
    ],
  };
  assert.equal(getTier3UpgradeStatus(ready).canUpgrade, true);

  const upgraded = upgradeSettlementToTier3(ready, 40);
  assert.equal(upgraded.ok, true);
  assert.equal(upgraded.settlement.settlementTier, 3);
  assert.equal(upgraded.settlement.resources.pfennigs, 200); // 350 - 150

  // Now Armory can be placed
  const placedArmory = placeBuildingConstruction(
    map,
    upgraded.settlement,
    'armory',
    map.landmarks.clearingCenter.x - 12,
    map.landmarks.clearingCenter.y + 8,
  );
  assert.equal(placedArmory.ok, true);
});

test('Saxon Lex Saxonum estates enforce Edeling laborer ban, Knecht bonuses/restrictions, Ministerial promotion, and Friling departure', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const edeling = base.villagers.find((v) => v.estate === 'edeling')!;
  const friling = base.villagers.find((v) => v.estate === 'friling')!;
  const knecht = { ...base.villagers[2], id: 'knecht-1', estate: 'knecht' as const, role: 'laborer' as const };
  const lat = { ...base.villagers[3], id: 'lat-1', estate: 'lat' as const, role: 'farmer' as const };

  // Edeling cannot become laborer
  assert.equal(canAssignVillagerRole('edeling', 'laborer').ok, false);
  assert.equal(canAssignVillagerRole('edeling', 'hunter').ok, true);

  // Friling +10% craft/farming speed; Knecht +15% labor & -15% food intake
  const flatFriling = { ...friling, role: 'farmer' as const, traits: [] as const, needs: { hunger: 80, warmth: 80, energy: 80, mood: 80 } };
  const flatLat = { ...lat, role: 'farmer' as const, traits: [] as const, needs: { hunger: 80, warmth: 80, energy: 80, mood: 80 } };
  assert.ok(computeWorkSpeedMultiplier(flatFriling) > computeWorkSpeedMultiplier(flatLat));
  assert.ok(Math.abs(getFoodMultiplier({ ...knecht, traits: [] }) - 0.85) < 0.001);

  // Knecht blocked from equipping gear
  const stockedState = {
    ...base,
    settlementTier: 2 as const,
    resources: { ...base.resources, pfennigs: 100 },
    villagers: [edeling, knecht, { ...friling, id: 'fr-low', needs: { ...friling.needs, mood: 15 }, lowMoodDays: 5, equipment: { ...createEmptyVillagerEquipment(), spear: undefined, weapon: 'spear' as const } }, { ...lat, needs: { ...lat.needs, mood: 10 }, lowMoodDays: 10 }],
    equipmentStock: { ...base.equipmentStock, sword: 2 },
  };
  const knechtEquip = equipVillagerItem(stockedState, knecht.id, 'sword');
  assert.equal(knechtEquip.ok, false);

  // Promote Knecht to Ministerial for 30 пф.: gains equipment access, Edelings lose 10 mood
  const edMoodBefore = edeling.needs.mood;
  const promoted = promoteKnechtToMinisterial(stockedState, knecht.id, 12);
  assert.equal(promoted.ok, true);
  assert.equal(promoted.settlement.resources.pfennigs, 70);
  const nextMin = promoted.settlement.villagers.find((v) => v.id === knecht.id)!;
  assert.equal(nextMin.estate, 'ministerial');
  assert.equal(promoted.settlement.villagers.find((v) => v.id === edeling.id)!.needs.mood, Math.max(0, edMoodBefore - 10));
  assert.equal(equipVillagerItem(promoted.settlement, knecht.id, 'sword').ok, true);

  // Friling leaves after >5 days with mood < 20% and returns equipped spear; Lat stays despite 10 lowMoodDays
  const afterLeave = stepEstateDailyEffects(promoted.settlement, 13);
  assert.equal(afterLeave.villagers.some((v) => v.id === 'fr-low'), false);
  assert.equal(afterLeave.villagers.some((v) => v.id === lat.id), true);
  assert.equal(afterLeave.equipmentStock.spear, 1);
});

test('Armory crafting, cancel refund, equip/unequip, gambeson warmth, merchant equipment trade, and Mead Hall Great Feast work', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const smith = { ...base.villagers[1], role: 'smith' as const, estate: 'friling' as const, traits: [] as const, needs: { hunger: 80, warmth: 80, energy: 80, mood: 80 } };
  const armoryState = {
    ...base,
    settlementTier: 3 as const,
    buildings: [...base.buildings, makeBuilding('armory-1', 'armory', 36, 42), makeBuilding('mead-1', 'mead_hall', 42, 42)],
    villagers: [base.villagers[0], smith, ...base.villagers.slice(2)],
    resources: { ...base.resources, iron: 20, logs: 20, charcoal: 20, cloth: 10, leather: 10, pfennigs: 500, meatFresh: 100 },
  };

  // Queue spear craft (0.8 iron, 1 log, 1 day) & queue + cancel refund
  const q1 = queueArmoryOrder(armoryState, 'spear', 10);
  assert.equal(q1.ok, true);
  assert.equal(Math.round(q1.settlement.resources.iron * 10) / 10, 19.2);
  const q2 = queueArmoryOrder(q1.settlement, 'helmet', 10);
  assert.equal(q2.ok, true);
  const cancelled = cancelArmoryOrder(q2.settlement, 0);
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.settlement.armoryQueue.length, 0);

  // Step 1 day of armory production -> +1 spear crafted
  let prodState = cancelled.settlement;
  for (let d = 1; d <= 2; d += 1) {
    const res = stepArmoryProduction(prodState, prodState.villagers, 10 + d);
    prodState = { ...prodState, ...res };
  }
  assert.equal(prodState.equipmentStock.spear, 1);
  assert.equal(prodState.armoryActiveJob, null);

  // Equip spear & DEV kit gambeson -> protects against winter chill like warm clothes
  const equipped = equipVillagerItem(prodState, base.villagers[0].id, 'spear');
  assert.equal(equipped.ok, true);
  assert.equal(equipped.settlement.equipmentStock.spear, 0);
  const unequipped = unequipVillagerSlot(equipped.settlement, base.villagers[0].id, 'weapon');
  assert.equal(unequipped.ok, true);
  assert.equal(unequipped.settlement.equipmentStock.spear, 1);

  const devKitState = addDevEquipmentKitState(forceUnlockTier3State(base, 5), 5);
  assert.ok(devKitState.equipmentStock.sword >= 2 && devKitState.equipmentStock.gambeson >= 3);
  const bareWithGambeson = {
    ...devKitState.villagers[1],
    id: 'v-gamb',
    hasWarmClothes: false,
    traits: [] as const,
    equipment: { ...createEmptyVillagerEquipment(), armor: 'gambeson' as const },
    needs: { hunger: 80, warmth: 90, energy: 80, mood: 80 },
  };
  const bareNoWarm = {
    ...bareWithGambeson,
    id: 'v-cold',
    equipment: createEmptyVillagerEquipment(),
  };
  const afterChill = stepVillagersAndConstruction(map, { ...devKitState, villagers: [bareWithGambeson, bareNoWarm] }, 'winter', 0.4, 3);
  assert.ok(afterChill.villagers[0].needs.warmth > afterChill.villagers[1].needs.warmth);

  // Merchant equipment buy & sell on Day 20 overland visit
  const withMerchant = syncMerchantsForDay(devKitState, 1, 'spring', 20, 20);
  const boughtHelm = executeEquipmentTradeDeal(withMerchant, 'overland', 'helmet', 'buy', 'spring', 20);
  assert.equal(boughtHelm.ok, true);
  const soldSword = executeEquipmentTradeDeal(boughtHelm.settlement, 'overland', 'sword', 'sell', 'spring', 20);
  assert.equal(soldSword.ok, true);

  // Mead Hall Great Feast (-50 kg food, +35 mood)
  const feastReady = {
    ...armoryState,
    villagers: armoryState.villagers.map((v) => ({ ...v, needs: { ...v.needs, mood: 50 } })),
  };
  const feasted = holdMeadHallGreatFeast(feastReady, 15);
  assert.equal(feasted.ok, true);
  assert.equal(feasted.settlement.resources.meatFresh, 50);
  assert.equal(feasted.settlement.villagers[0].needs.mood, 85);
});

test('deserializeSavePayload migrates legacy v0.2.3 saves (liti -> lat, default equipment & armory fields)', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const rawObj = JSON.parse(
    serializeSavePayload({
      version: SAVE_SCHEMA_VERSION,
      savedAtIso: '2026-01-01T00:00:00.000Z',
      mapSeed: map.seed,
      totalTicks: 1200,
      lastProcessedDay: 0,
      lastMealSlot: 0,
      speed: 1,
      settlement: engine.getSettlement(),
    }),
  );
  rawObj.settlement.villagers[1].estate = 'liti';
  delete rawObj.settlement.villagers[1].equipment;
  delete rawObj.settlement.villagers[1].lowMoodDays;
  delete rawObj.settlement.villagers[1].traits;
  delete rawObj.settlement.villagers[1].skills;
  delete rawObj.settlement.villagers[1].appearance;
  delete rawObj.settlement.dailyFlows;
  delete rawObj.settlement.equipmentStock;
  delete rawObj.settlement.armoryActiveJob;
  delete rawObj.settlement.armoryQueue;
  delete rawObj.settlement.lastGreatFeastDay;

  const restored = deserializeSavePayload(JSON.stringify(rawObj));
  assert.ok(restored);
  assert.equal(restored.settlement.villagers[1].estate, 'lat');
  assert.deepEqual(restored.settlement.villagers[1].equipment, createEmptyVillagerEquipment());
  assert.equal(restored.settlement.villagers[1].skills.farming, 1);
  assert.equal(restored.settlement.villagers[1].traits.length, 0);
  assert.equal(restored.settlement.dailyFlows.grainDeltaKg, 0);
  assert.equal(restored.settlement.equipmentStock.spear, 0);
  assert.equal(restored.settlement.armoryQueue.length, 0);
  assert.equal(restored.settlement.lastGreatFeastDay, null);

  // Unknown building typeId is safely rejected instead of crashing renderer
  rawObj.settlement.buildings.push({
    id: 'bad-1',
    typeId: 'non_existent_building',
    x: 10,
    y: 10,
    width: 3,
    height: 3,
    status: 'completed',
    progress: 1,
  });
  assert.equal(deserializeSavePayload(JSON.stringify(rawObj)), null);
});
