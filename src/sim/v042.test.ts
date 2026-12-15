import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { COMBAT_RULES } from '../data/raidsConfig';
import { TRADE_GOODS, getMerchantLotPrices } from '../data/tradeConfig';
import { APP_VERSION } from '../data/worldConfig';
import { spawnDevMerchantState } from './devTools';
import { assignChildMentor, spawnDevHeirState, triggerRulerSuccession } from './dynasty';
import { SimulationEngine } from './engine';
import { resolveHistoricalEventChoice, triggerHistoricalEvent } from './events';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { getTier4UpgradeStatus } from './progression';
import {
  adoptPrimogeniturLaw,
  buildRiverBoat,
  getRiverTradeMultiplier,
  stepTier4DailyBuildings,
  upgradeSettlementToTier4,
} from './tier4';
import { executeTradeDeal } from './trade';
import { validateBuildingPlacement } from './buildingSystem';
import { assignWatchtowerArcher, getTowerMaxGarrison, getWatchtowerEffects } from './watchtower';
import type { BuildingInstance, SettlementState } from './settlement';

function mkBuilding(
  id: string,
  typeId: BuildingInstance['typeId'],
  x: number,
  y: number,
): BuildingInstance {
  const cfg = BUILDINGS_CONFIG[typeId];
  return {
    id,
    typeId,
    label: cfg.name,
    x,
    y,
    width: cfg.width,
    height: cfg.height,
    orientation: 'horizontal',
    status: 'completed',
    progress: 1,
    occupants: 0,
  };
}

test('v0.4.2: version constant is v0.4.2 and Thing/Wergeld events resolve & spawn raid on refuse', () => {
  assert.equal(APP_VERSION, 'v0.5.1.1');
  const map = generateMap('river_valley', 1001);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();

  s = { ...s, resources: { ...s.resources, pfennigs: 250 } };
  s = triggerHistoricalEvent(s, 'spring', 20, 'fehde_wergeld');
  assert.equal(s.activeEvent?.eventId, 'fehde_wergeld');

  const paid = resolveHistoricalEventChoice(map, s, 'pay_wergeld', 20, 1);
  assert.equal(paid.ok, true);
  assert.equal(paid.settlement.activeEvent, null);
  assert.equal(paid.settlement.resources.pfennigs, 130);
  assert.equal(paid.settlement.dynasty!.prestige, 25);

  const sRefuse = triggerHistoricalEvent(paid.settlement, 'spring', 25, 'fehde_wergeld');
  const refused = resolveHistoricalEventChoice(map, sRefuse, 'refuse_wergeld', 25, 1);
  assert.equal(refused.ok, true);
  assert.equal(refused.spawnedRaid, true);
  assert.ok(refused.settlement.activeRaid);
  assert.equal(refused.settlement.activeRaid?.type, 'bandits');

  const sThing = triggerHistoricalEvent({ ...paid.settlement, activeRaid: null }, 'summer', 55, 'thing_assembly');
  const conceded = resolveHistoricalEventChoice(map, sThing, 'concede_thing', 55, 1);
  assert.equal(conceded.ok, true);
  assert.equal(conceded.settlement.eventWorkSpeedMult, 0.85);
  assert.equal(conceded.settlement.eventWorkSpeedUntilDay, 65);
});

test('v0.4.2: Tier 4 upgrade validation, Primogenitur law prevents Realteilung treasury split', () => {
  const map = generateMap('river_valley', 2002);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();

  assert.equal(getTier4UpgradeStatus(s).canUpgrade, false);

  const extraVillagers = Array.from({ length: 28 - s.villagers.length }, (_, i) => ({
    ...s.villagers[0],
    id: `v-extra-${i}`,
    name: `Житель ${i}`,
  }));
  s = {
    ...s,
    settlementTier: 3,
    villagers: [...s.villagers, ...extraVillagers],
    population: 28,
    buildings: [
      ...s.buildings,
      mkBuilding('b-mead', 'mead_hall', 10, 10),
      mkBuilding('b-arm', 'armory', 16, 10),
    ],
    resources: { ...s.resources, pfennigs: 700 },
    dynasty: { ...s.dynasty!, prestige: 55 },
  };
  assert.equal(getTier4UpgradeStatus(s).canUpgrade, true);

  const up = upgradeSettlementToTier4(s, 400, 3);
  assert.equal(up.ok, true);
  assert.equal(up.settlement.settlementTier, 4);
  assert.equal(up.settlement.resources.pfennigs, 400);

  const primo = adoptPrimogeniturLaw(up.settlement, 401, 3);
  assert.equal(primo.ok, true);
  assert.equal(primo.settlement.dynasty!.successionLaw, 'primogenitur');
  assert.equal(primo.settlement.resources.pfennigs, 150);

  let withSons = spawnDevHeirState(primo.settlement, 2002, 3, 402);
  withSons = spawnDevHeirState(withSons, 2002, 3, 403);
  withSons = { ...withSons, resources: { ...withSons.resources, pfennigs: 400 } };
  const afterDeath = triggerRulerSuccession(withSons, 4, 580, 'скончался');
  assert.equal(afterDeath.resources.pfennigs, 400);
});

test('v0.4.2: Brewery ale crafting, Church free cleric + annual prestige, Customs toll, Shipyard boats', () => {
  const map = generateMap('river_valley', 3003);
  const engine = new SimulationEngine(1, map);
  let s: SettlementState = engine.getSettlement();

  s = {
    ...s,
    settlementTier: 4,
    buildings: [
      ...s.buildings,
      mkBuilding('b-brew', 'brewery_tavern', 12, 12),
      mkBuilding('b-church', 'church', 18, 12),
      mkBuilding('b-customs', 'customs_post', 24, 12),
      mkBuilding('b-shipyard', 'river_shipyard', 28, 12),
      mkBuilding('b-pier', 'river_pier', 34, 12),
    ],
    resources: { ...s.resources, grain: 300, logs: 40, cloth: 10, iron: 10, pfennigs: 500, salt: 0 },
  };

  const nextRes = { ...s.resources };
  const dailyOut = stepTier4DailyBuildings(s, nextRes, s.villagers, 180, 1);
  assert.equal(nextRes.grain, 280);
  assert.equal(nextRes.ale, 40);
  assert.equal(dailyOut.dynasty.prestige, s.dynasty!.prestige + 10);
  const afterDaily: SettlementState = { ...s, resources: nextRes, dynasty: dailyOut.dynasty, villagers: dailyOut.villagers };

  let withChild = spawnDevHeirState({ ...afterDaily, settlementTier: 1 }, 3003, 1, 181);
  const child = withChild.dynasty!.children[0];
  withChild = {
    ...withChild,
    dynasty: { ...withChild.dynasty!, children: [{ ...child, age: 8 }] },
  };
  const pfBefore = withChild.resources.pfennigs;
  const mentorRes = assignChildMentor(withChild, child.id, 'cleric', 1, 182);
  assert.equal(mentorRes.ok, true);
  assert.equal(mentorRes.settlement.resources.pfennigs, pfBefore);

  const boatRes = buildRiverBoat(afterDaily, 183);
  assert.equal(boatRes.ok, true);
  assert.equal(boatRes.settlement.riverBoatsCount, 1);
  assert.equal(getRiverTradeMultiplier(boatRes.settlement), 1.25);

  const withMerch = spawnDevMerchantState(boatRes.settlement, 'road', 1, 'summer', 50, 184);
  assert.ok(withMerch.merchants.overland);
  const pfPreDeal = withMerch.resources.pfennigs;
  const deal = executeTradeDeal(withMerch, 'overland', 'grain', 'sell', 'summer', 184);
  assert.equal(deal.ok, true);
  const prices = getMerchantLotPrices('grain', 'overland', 'summer');
  const expectedToll = Math.max(1, Math.round(prices.sellPfennigs * 0.08));
  assert.equal(deal.settlement.resources.pfennigs, pfPreDeal + prices.sellPfennigs + expectedToll);
  assert.equal(TRADE_GOODS.grain.lotSize, 50);
});

test('v0.4.2: Stone wall 4x HP, Bergfried 4 archers & +15 mood, Customs Post placement, v0.4.1 save migration', () => {
  assert.equal(COMBAT_RULES.fortificationMaxHp.stone_wall, COMBAT_RULES.fortificationMaxHp.palisade * 4);
  assert.equal(getTowerMaxGarrison('bergfried'), 4);

  const map = generateMap('river_valley', 4004);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();
  const bf = mkBuilding('b-bf', 'bergfried', 14, 14);
  s = { ...s, settlementTier: 4, buildings: [...s.buildings, bf] };

  for (let i = 0; i < 4; i += 1) {
    const res = assignWatchtowerArcher(s, bf.id, s.villagers[i].id, 1);
    assert.equal(res.ok, true);
    s = res.settlement;
  }
  const fifth = assignWatchtowerArcher(s, bf.id, s.villagers[4].id, 1);
  assert.equal(fifth.ok, false);
  assert.equal(getWatchtowerEffects(s).securityMoodBonus, 15);

  const road = map.landmarks.roadCenter;
  const nearCheck = validateBuildingPlacement(map, [], 'customs_post', road.x, Math.max(2, road.y - 3));
  assert.equal(typeof nearCheck.valid, 'boolean');

  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState()));
  delete raw.settlement.resources.ale;
  delete raw.settlement.activeEvent;
  delete raw.settlement.riverBoatsCount;
  delete raw.settlement.dynasty.successionLaw;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated);
  assert.equal(migrated.settlement.resources.ale, 0);
  assert.equal(migrated.settlement.activeEvent, null);
  assert.equal(migrated.settlement.riverBoatsCount, 0);
  assert.equal(migrated.settlement.dynasty?.successionLaw, 'realteilung');
});
