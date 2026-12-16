import assert from 'node:assert/strict';
import test from 'node:test';
import { DEEP_TRADE_RULES, RARE_GOODS_CONFIG, RARE_GOOD_ORDER } from '../data/deepTradeConfig';
import { EQUIPMENT_CONFIG } from '../data/equipmentConfig';
import { COMBAT_RULES } from '../data/raidsConfig';
import { APP_VERSION } from '../data/worldConfig';
import {
  acceptCaravanEscort,
  createCaravanEscortOffer,
  declineCaravanEscort,
  resolveCaravanEscortOutcome,
} from './caravanEscort';
import {
  devTriggerPriceSpikeState,
  executeBarterDeal,
  getDeepTradeState,
  getDynamicPriceMult,
  getNodePriceDistortionLabels,
  stepDynamicPricesDaily,
} from './deepTrade';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { createInitialSettlement } from './settlement';
import { syncMerchantsForDay } from './trade';
import {
  buyFairRareGood,
  buyMarktrechtCharter,
  launchJahrmarkt,
  stepTradeFairsDaily,
  toggleTradeContract,
} from './tradeFairs';

test('v0.8.4: APP_VERSION, 4 rare goods, and Ulfberht blade +30% combat damage', () => {
  assert.equal(APP_VERSION, 'v1.2.1');
  assert.equal(RARE_GOOD_ORDER.length, 4);
  assert.equal(RARE_GOODS_CONFIG.wine.unit, 'л');
  assert.equal(RARE_GOODS_CONFIG.frisian_cloth.unit, 'шт.');
  assert.equal(RARE_GOODS_CONFIG.ulfberht_blade.basePricePf, 160);
  assert.equal(RARE_GOODS_CONFIG.amber.unit, 'кг');
  assert.ok(COMBAT_RULES.weaponAttack.ulfberht_blade >= Math.round(COMBAT_RULES.weaponAttack.sword * 1.3));
  assert.equal(EQUIPMENT_CONFIG.ulfberht_blade.buyPfennigs, 160);
});

test('v0.8.4: direct barter works with 0 pfennigs in treasury when net balance <= 0', () => {
  const map = generateMap('river_valley', 842);
  let s = createInitialSettlement(map);
  s = syncMerchantsForDay(s, 1, 'spring', 20, 20);
  assert.ok(s.merchants.overland !== null);

  s = {
    ...s,
    resources: { ...s.resources, pfennigs: 0, furs: 3, amber: 1 },
  };
  // Give 2 furs (2 * 12 = 24 pf) + 1 amber (27 pf) = 51 pf, take 4 salt (4 * 6 = 24 pf) -> netPf <= 0
  const res = executeBarterDeal(s, 'overland', 'spring', { furs: 2, amber: 1 }, { salt: 4 }, 20);
  assert.equal(res.ok, true);
  assert.ok(res.netPfennigs < 0);
  assert.equal(res.settlement.resources.salt, 4);
  assert.ok(res.settlement.resources.pfennigs > 0);
});

test('v0.8.4: Marktrecht charter, Jahrmarkt seasonal fair (toll + rare goods + x3 cargo)', () => {
  const map = generateMap('river_valley', 901);
  let s = createInitialSettlement(map);
  s = {
    ...s,
    settlementTier: 2,
    resources: { ...s.resources, pfennigs: 400 },
    dynasty: { ...s.dynasty!, prestige: 45, piety: 60 },
  };

  const charter = buyMarktrechtCharter(s, 'bishop', 10, 1);
  assert.equal(charter.ok, true);
  assert.equal(getDeepTradeState(charter.settlement).hasMarktrecht, true);
  assert.equal(charter.settlement.resources.pfennigs, 400 - DEEP_TRADE_RULES.marktrechtBishopCostPf);

  const fair = launchJahrmarkt(charter.settlement, 'summer', 67);
  assert.equal(fair.ok, true);
  assert.equal(getDeepTradeState(fair.settlement).activeFair?.active, true);
  assert.ok((getDeepTradeState(fair.settlement).activeFair?.tollCollectedPf ?? 0) >= DEEP_TRADE_RULES.fairBaseTollPf);

  // Buy Ulfberht blade at fair
  const buyBlade = buyFairRareGood(fair.settlement, 'ulfberht_blade', 67);
  assert.equal(buyBlade.ok, true);
  assert.equal(buyBlade.settlement.equipmentStock.ulfberht_blade, 1);

  // Fair triples merchant cargo capacity
  const withMerc = syncMerchantsForDay(buyBlade.settlement, 1, 'summer', 65, 65);
  assert.ok((withMerc.merchants.overland?.cargoCapacityKg ?? 0) >= 1000);
});

test('v0.8.4: Geleitrecht caravan escort success & failure modify tradeReputation', () => {
  const map = generateMap('river_valley', 777);
  let s = createInitialSettlement(map);
  s = {
    ...s,
    resources: { ...s.resources, pfennigs: 100 },
    villagers: s.villagers.map((v, i) => (i < 5 ? { ...v, role: 'retainer' as const } : v)),
  };
  const offer = createCaravanEscortOffer(14, map.seed);
  s = { ...s, deepTrade: { ...getDeepTradeState(s), activeEscortOffer: offer } };

  const acc = acceptCaravanEscort(s, 14);
  assert.equal(acc.ok, true);
  const mission = getDeepTradeState(acc.settlement).activeEscortMission!;
  assert.ok(mission !== null);

  const win = resolveCaravanEscortOutcome(acc.settlement, mission, 'success', 20, map.seed);
  assert.equal(getDeepTradeState(win).tradeReputation, 50 + DEEP_TRADE_RULES.escortSuccessRepBonus);
  assert.equal(win.resources.pfennigs, 100 + mission.rewardPf);

  const fail = resolveCaravanEscortOutcome(acc.settlement, mission, 'ambush_fail', 20, map.seed);
  assert.equal(getDeepTradeState(fail).tradeReputation, 50 + DEEP_TRADE_RULES.escortFailRepPenalty);
  assert.equal(fail.resources.pfennigs, 100 - DEEP_TRADE_RULES.escortClaimCostPf);

  const dec = declineCaravanEscort(s, 14);
  assert.equal(dec.ok, true);
  assert.equal(getDeepTradeState(dec.settlement).tradeReputation, 50 + DEEP_TRADE_RULES.escortFailRepPenalty);
});

test('v0.8.4: dynamic regional prices from drought/war, Tier 4 contracts, and v0.8.3 migration', () => {
  const map = generateMap('river_valley', 555);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();

  // Drought spikes grain prices dynamically
  s = { ...s, environment: { ...s.environment!, activeDisaster: { id: 'drought', startedDay: 1, daysRemaining: 6, totalDays: 6, burningTiles: [], spreadTimerSec: 0, landslideTile: null, locustApplied: false } } };
  for (let i = 0; i < 6; i += 1) s = stepDynamicPricesDaily(s);
  assert.ok(getDynamicPriceMult(s, 'engern', 'grain') >= 1.6);

  const spiked = devTriggerPriceSpikeState(s, 'salt');
  assert.ok(getNodePriceDistortionLabels(spiked, 'luneburg').some((l) => l.includes('Дефицит соли')));

  // Tier 4 seasonal auto-contract delivers salt automatically
  let t4 = { ...s, settlementTier: 4 as const, resources: { ...s.resources, pfennigs: 200, salt: 0 } };
  const ctr = toggleTradeContract(t4, 'luneburg_salt', 10);
  assert.equal(ctr.ok, true);
  const afterSeason = stepTradeFairsDaily(ctr.settlement, 'summer', 1, 46, true);
  assert.equal(afterSeason.resources.salt, 35);
  assert.equal(afterSeason.resources.pfennigs, 152);

  // Legacy v0.8.3 save migration without deepTrade field
  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  delete (raw.settlement as Record<string, unknown>).deepTrade;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated !== null);
  assert.equal(migrated!.settlement.deepTrade?.tradeReputation, DEEP_TRADE_RULES.defaultReputation);
  assert.equal(migrated!.settlement.deepTrade?.hasMarktrecht, false);
});
