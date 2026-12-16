import assert from 'node:assert/strict';
import test from 'node:test';
import { FLEET_RULES, FLEET_VESSELS_CONFIG } from '../data/fleetConfig';
import { APP_VERSION } from '../data/worldConfig';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import {
  buildFleetVessel,
  canBuildFleetVessel,
  getPortDefenseBonusFromFleet,
  stepRiverFleetWinterIce,
} from './riverFleet';
import {
  applySiegeStarvationDay,
  computeSiegeModifiers,
  startSiegeWeaponBuild,
  stepSiegeWorkshopDaily,
} from './siege';
import { dispatchTradeAgent, dispatchMilitaryExpedition } from './worldAgents';

test('v1.3.0: APP_VERSION is v1.3.0 and siege equipment reduces Tier 4 stone wall penalty', () => {
  assert.equal(APP_VERSION, 'v2.0.1');
  const map = generateMap('river_valley', 13001);
  const engine = new SimulationEngine(0, map);
  let s = engine.getSettlement();
  s = {
    ...s,
    settlementTier: 4,
    buildings: [
      ...s.buildings,
      { id: 'sm-1', typeId: 'smithy', label: 'Кузница', x: 30, y: 30, width: 3, height: 3, status: 'completed', progress: 1, occupants: 0 },
    ],
    resources: { ...s.resources, logs: 100, iron: 40, pfennigs: 500 },
  };
  const buildRam = startSiegeWeaponBuild(s, 'battering_ram', 1, false);
  assert.equal(buildRam.ok, true);
  s = stepSiegeWorkshopDaily(buildRam.settlement, 2);
  s = stepSiegeWorkshopDaily(s, 3);
  assert.equal(s.siegeEquipment?.stock.battering_ram, 1);

  const noSiege = computeSiegeModifiers(4, []);
  const withRamAndTower = computeSiegeModifiers(4, ['battering_ram', 'siege_tower']);
  assert.ok(withRamAndTower.wallBonusMult < noSiege.wallBonusMult);
  assert.ok(withRamAndTower.attackerLossMult < noSiege.attackerLossMult);
});

test('v1.3.0: applySiegeStarvationDay reduces enemy food and garrison', () => {
  const map = generateMap('river_valley', 13002);
  const engine = new SimulationEngine(0, map);
  const s = engine.getSettlement();
  const beforeNode = s.worldMap!.nodes.magdeburg;
  const res = applySiegeStarvationDay(s, 'magdeburg', 10);
  assert.equal(res.ok, true);
  const afterNode = res.settlement.worldMap!.nodes.magdeburg;
  assert.ok(afterNode.foodKg < beforeNode.foodKg);
  assert.ok(afterNode.garrison < beforeNode.garrison);
});

test('v1.3.0: river fleet builds trade_barge and war_longship, blocks dry_heath and winter ice', () => {
  const dryMap = generateMap('dry_heath', 13003);
  const dryEngine = new SimulationEngine(0, dryMap);
  const dryCheck = canBuildFleetVessel(dryEngine.getSettlement(), 'trade_barge');
  assert.equal(dryCheck.ok, false);
  assert.equal(dryCheck.reason, FLEET_RULES.noRiverReason);

  const map = generateMap('river_valley', 13004);
  const engine = new SimulationEngine(0, map);
  let s = engine.getSettlement();
  s = {
    ...s,
    settlementTier: 3,
    buildings: [
      ...s.buildings,
      { id: 'pier-1', typeId: 'river_pier', label: 'Речная пристань', x: 20, y: 20, width: 4, height: 3, status: 'completed', progress: 1, occupants: 0 },
    ],
    resources: { ...s.resources, logs: 120, iron: 40, cloth: 20, pfennigs: 400 },
  };
  const bargeRes = buildFleetVessel(s, 'trade_barge', 5, false);
  assert.equal(bargeRes.ok, true);
  s = bargeRes.settlement;
  assert.equal(FLEET_VESSELS_CONFIG.trade_barge.cargoCapacityKg, 1500);

  const shipRes = buildFleetVessel(s, 'war_longship', 6, false);
  assert.equal(shipRes.ok, true);
  s = shipRes.settlement;
  assert.equal(getPortDefenseBonusFromFleet(s), 0.2);

  // Winter ice blocks new river trade and expedition
  const winterTrade = dispatchTradeAgent(s, 'bremen', true, 'salt', 'winter', 140);
  assert.equal(winterTrade.ok, false);
  assert.equal(winterTrade.reason, FLEET_RULES.winterIceReason);

  const winterExp = dispatchMilitaryExpedition(s, 'bremen', 'squad-1', 'raid', 'winter', 140, [], true);
  assert.equal(winterExp.ok, false);

  // Spring river trade succeeds, then winter freezes and recalls it
  const springTrade = dispatchTradeAgent(s, 'bremen', true, 'salt', 'spring', 10);
  assert.equal(springTrade.ok, true);
  const frozen = stepRiverFleetWinterIce(springTrade.settlement, 'winter', 136);
  assert.equal(frozen.riverFleet?.vessels[0]?.status, 'wintering');
  assert.equal(frozen.worldMap?.agents.some((a) => a.viaRiver && a.phase === 'returning'), true);
});

test('v1.3.0: migration from v1.2.6 snapshot initializes siegeEquipment and riverFleet', () => {
  const map = generateMap('river_valley', 13005);
  const engine = new SimulationEngine(0, map);
  const base = engine.exportSaveState();
  const legacyPayload = JSON.parse(serializeSavePayload(base));
  delete legacyPayload.settlement.siegeEquipment;
  delete legacyPayload.settlement.riverFleet;
  legacyPayload.settlement.riverBoatsCount = 2;

  const migrated = deserializeSavePayload(JSON.stringify(legacyPayload));
  assert.ok(migrated);
  assert.equal(migrated.settlement.siegeEquipment?.stock.battering_ram, 0);
  assert.equal(migrated.settlement.riverFleet?.vessels.length, 2);
});
