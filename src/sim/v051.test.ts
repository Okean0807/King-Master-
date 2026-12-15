import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SAXONY_HIGHWAYS,
  SAXONY_LOCAL_PATHS,
  SAXONY_NODE_BY_ID,
  SAXONY_NODES,
  SAXONY_RIVERS,
  SAXONY_WORLD_SIZE,
} from '../data/saxonyMapConfig';
import { APP_VERSION } from '../data/worldConfig';
import { assembleDevTestRetinueState } from './devToolsTier3';
import { SimulationEngine } from './engine';
import { generateWorldMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import {
  devCompleteAllWorldAgents,
  devRevealAllSaxonyIntel,
  dispatchEnvoyAgent,
  dispatchMilitaryExpedition,
  dispatchSpyAgent,
  dispatchTradeAgent,
} from './worldAgents';
import { computeOneWayDays, stepWorldMapDaily } from './worldTick';

test('v0.5.1.1: APP_VERSION is v0.5.1.1, Saxony has 39 tiered nodes on 1600x1600 map, and daily worldTick updates', () => {
  assert.equal(APP_VERSION, 'v0.5.1.1');
  assert.equal(SAXONY_WORLD_SIZE, 1600);
  assert.equal(SAXONY_NODES.length, 39);
  assert.equal(SAXONY_RIVERS.length, 4);
  assert.ok(SAXONY_RIVERS.some((r) => r.id === 'leine'), 'Expected Leine river to be defined');
  assert.ok(SAXONY_HIGHWAYS.length >= 25);
  assert.ok(SAXONY_LOCAL_PATHS.length >= 12);

  for (const node of SAXONY_NODES) {
    assert.ok(node.tier >= 1 && node.tier <= 5, `Node ${node.id} must have valid tier 1..5`);
    assert.ok(node.x >= 0 && node.x <= SAXONY_WORLD_SIZE && node.y >= 0 && node.y <= SAXONY_WORLD_SIZE);
  }
  for (const neighborId of ['rethen', 'walsrode', 'schwarmstedt', 'winsen_aller']) {
    const nb = SAXONY_NODE_BY_ID[neighborId];
    assert.ok(nb, `Expected nearby neighbor ${neighborId}`);
    assert.ok(nb.tier <= 2, `Expected nearby neighbor ${neighborId} to be Tier 1-2`);
  }

  const map = generateWorldMap(4242);
  const engine = new SimulationEngine(1, map);
  const before = engine.getSettlement();
  assert.ok(before.worldMap);
  assert.equal(Object.keys(before.worldMap.nodes).length, 39);

  const luneBefore = before.worldMap.nodes.luneburg;
  let cur = before;
  for (let d = 1; d <= 15; d += 1) {
    cur = stepWorldMapDaily(cur, 'winter', d, map.seed);
  }
  const luneAfter = cur.worldMap!.nodes.luneburg;
  assert.ok(luneAfter.foodKg < luneBefore.foodKg, 'Winter should drain foreign settlement food reserves');
  assert.equal(cur.worldMap!.nodes.player_capital.population, cur.population);
});

test('v0.5.1: Winter blocks river boats and slows overland travel by 40%', () => {
  const map = generateWorldMap(4242);
  const engine = new SimulationEngine(1, map);
  const base = { ...engine.getSettlement(), riverBoatsCount: 2, resources: { ...engine.getSettlement().resources, pfennigs: 300, furs: 12 } };

  const springLand = computeOneWayDays('magdeburg', false, 'spring');
  const winterLand = computeOneWayDays('magdeburg', false, 'winter');
  const springRiver = computeOneWayDays('magdeburg', true, 'spring');
  assert.ok(winterLand > springLand, `Expected winter (${winterLand}d) > spring (${springLand}d)`);
  assert.ok(springRiver < springLand, `Expected river boat (${springRiver}d) faster than land (${springLand}d)`);

  const blocked = dispatchTradeAgent(base, 'luneburg', true, 'salt', 'winter', 150);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason ?? '', /льдом/i);
});

test('v0.5.1: Trade caravan & river boat bring cheap salt from Lüneburg (3x cargo on river boat)', () => {
  const map = generateWorldMap(4242);
  const engine = new SimulationEngine(1, map);
  const base = {
    ...engine.getSettlement(),
    riverBoatsCount: 1,
    resources: { ...engine.getSettlement().resources, pfennigs: 300, furs: 18 },
  };

  const landDispatch = dispatchTradeAgent(base, 'luneburg', false, 'salt', 'spring', 10);
  assert.equal(landDispatch.ok, true);
  const landDone = devCompleteAllWorldAgents(landDispatch.settlement, 'spring', 12, 1);
  const landSaltGain = landDone.resources.salt - base.resources.salt;
  assert.ok(landSaltGain >= 20, `Expected land caravan salt gain >= 20kg, got ${landSaltGain}`);

  const boatDispatch = dispatchTradeAgent(base, 'luneburg', true, 'salt', 'spring', 10);
  assert.equal(boatDispatch.ok, true);
  const boatDone = devCompleteAllWorldAgents(boatDispatch.settlement, 'spring', 12, 1);
  const boatSaltGain = boatDone.resources.salt - base.resources.salt;
  assert.ok(boatSaltGain >= landSaltGain * 2, `Expected river boat (${boatSaltGain}kg) >= 2x land (${landSaltGain}kg)`);
});

test('v0.5.1: Envoy signs trade pact (+15 relations) and Spy reveals target intel for 45 days', () => {
  const map = generateWorldMap(4242);
  const engine = new SimulationEngine(1, map);
  const base = { ...engine.getSettlement(), resources: { ...engine.getSettlement().resources, pfennigs: 200 } };

  const relBefore = base.worldMap!.nodes.luneburg.relations;
  const env = dispatchEnvoyAgent(base, 'luneburg', 'trade_pact', 'spring', 10);
  assert.equal(env.ok, true);
  assert.equal(env.settlement.resources.pfennigs, 170);

  const spy = dispatchSpyAgent(env.settlement, 'luneburg', 'spring', 10);
  assert.equal(spy.ok, true);
  assert.equal(spy.settlement.resources.pfennigs, 145);

  const done = devCompleteAllWorldAgents(spy.settlement, 'spring', 14, 1);
  assert.equal(done.worldMap!.nodes.luneburg.hasTradePact, true);
  assert.equal(done.worldMap!.nodes.luneburg.relations, relBefore + 15);
  assert.equal(done.worldMap!.nodes.luneburg.intelUntilDay, 14 + 45);

  const devIntel = devRevealAllSaxonyIntel(base, 20);
  assert.equal(devIntel.worldMap!.nodes.braunschweig.intelUntilDay, 65);
});

test('v0.5.1: Military expedition clears bandit camp with loot and subjugation sets vassalized flag', () => {
  const map = generateWorldMap(4242);
  const engine = new SimulationEngine(1, map);
  let base = assembleDevTestRetinueState(engine.getSettlement(), 10);
  base = assembleDevTestRetinueState(base, 11);
  base = {
    ...base,
    resources: { ...base.resources, meatSalted: 400, grain: 600 },
  };
  const pfBefore = base.resources.pfennigs;

  const raid = dispatchMilitaryExpedition(base, 'heide_bandits', 'squad-1', 'raid', 'spring', 12);
  assert.equal(raid.ok, true, raid.reason);
  assert.ok(raid.settlement.resources.meatSalted < base.resources.meatSalted, 'Expedition should consume food');

  const afterRaid = devCompleteAllWorldAgents(raid.settlement, 'spring', 15, 1);
  assert.ok(afterRaid.worldMap!.nodes.heide_bandits.clearedUntilDay > 15, 'Bandit camp should be cleared');
  assert.ok(afterRaid.resources.pfennigs > pfBefore, 'Clearing camp should bring loot pfennigs');

  // Subjugation test on weakened neighbor Celle
  const weakCelle = {
    ...afterRaid,
    worldMap: {
      ...afterRaid.worldMap!,
      nodes: {
        ...afterRaid.worldMap!.nodes,
        celle: { ...afterRaid.worldMap!.nodes.celle, garrison: 4 },
      },
    },
  };
  const sub = dispatchMilitaryExpedition(weakCelle, 'celle', 'squad-1', 'subjugate', 'spring', 16);
  assert.equal(sub.ok, true, sub.reason);
  const afterSub = devCompleteAllWorldAgents(sub.settlement, 'spring', 19, 1);
  assert.equal(afterSub.worldMap!.nodes.celle.vassalized, true);
});

test('v0.5.1.1: Safe migration upgrades v0.4.2 (no worldMap) and v0.5.1 (27 nodes) saves to 39 nodes', () => {
  const map = generateWorldMap(777);
  const engine = new SimulationEngine(1, map);
  const payload = engine.exportSaveState();

  // 1) Legacy v0.4.2 without worldMap
  const legacyV042 = JSON.parse(serializeSavePayload(payload)) as Record<string, unknown>;
  delete (legacyV042.settlement as Record<string, unknown>).worldMap;
  const restored042 = deserializeSavePayload(JSON.stringify(legacyV042));
  assert.ok(restored042?.settlement.worldMap);
  assert.equal(Object.keys(restored042.settlement.worldMap.nodes).length, 39);

  // 2) Legacy v0.5.1 with modified luneburg & missing the 12 new Tier 1-2 nodes
  const legacyV051 = JSON.parse(serializeSavePayload(payload)) as {
    settlement: { worldMap: { nodes: Record<string, { relations: number; hasTradePact: boolean }> } };
  };
  legacyV051.settlement.worldMap.nodes.luneburg.relations = 42;
  legacyV051.settlement.worldMap.nodes.luneburg.hasTradePact = true;
  for (const newId of ['rethen', 'walsrode', 'schwarmstedt', 'winsen_aller', 'soltau', 'uelzen']) {
    delete legacyV051.settlement.worldMap.nodes[newId];
  }
  const restored051 = deserializeSavePayload(JSON.stringify(legacyV051));
  assert.ok(restored051?.settlement.worldMap);
  assert.equal(Object.keys(restored051.settlement.worldMap.nodes).length, 39);
  assert.equal(restored051.settlement.worldMap.nodes.luneburg.relations, 42);
  assert.equal(restored051.settlement.worldMap.nodes.luneburg.hasTradePact, true);
  assert.ok(restored051.settlement.worldMap.nodes.rethen, 'New neighbor node rethen must be initialized');
});
