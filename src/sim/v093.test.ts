import assert from 'node:assert/strict';
import test from 'node:test';
import { COURT_RULES, PLAYER_VASSAL_RULES } from '../data/courtConfig';
import { APP_VERSION } from '../data/worldConfig';
import { startRandomAiWar, stepAiWarsDaily, supportAiWarFaction } from './aiWars';
import { appointCourtAdvisor, getCourtBonuses, rewardCourtAdvisor } from './court';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { devTriggerNobleVisit, resolveNobleVisitChoice } from './nobleVisits';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { createInitialSettlement } from './settlement';
import {
  declareIndependenceRebellion,
  resolveBendKneeChoice,
  stepPlayerVassalSeasonal,
  triggerBendKneeOffer,
} from './vassalPlayer';

test('v0.9.3: APP_VERSION, 4 court advisors, bonuses, low-loyalty penalty, and reward', () => {
  assert.equal(APP_VERSION, 'v2.0.0');
  const map = generateMap('river_valley', 404);
  let s = createInitialSettlement(map, 'Верден');
  s = { ...s, settlementTier: 2, resources: { ...s.resources, pfennigs: 200 } };

  const v0 = s.villagers[0];
  const v1 = s.villagers[1];
  const v2 = s.villagers[2];
  const v3 = { ...s.villagers[3], role: 'priest' as const };
  s = { ...s, villagers: [v0, v1, v2, v3, ...s.villagers.slice(4)] };

  s = appointCourtAdvisor(s, 'marshal', v0.id, 1).settlement;
  s = appointCourtAdvisor(s, 'steward', v1.id, 1).settlement;
  s = appointCourtAdvisor(s, 'spymaster', v2.id, 1).settlement;
  s = appointCourtAdvisor(s, 'chaplain', v3.id, 1).settlement;

  const bonuses = getCourtBonuses(s);
  assert.ok(bonuses.marshalMoraleBonus >= 0.10);
  assert.ok(bonuses.marshalUpkeepMult < 1);
  assert.ok(bonuses.stewardFairIncomeMult > 1);
  assert.ok(bonuses.spymasterVigilanceDelta >= COURT_RULES.spymasterVigilanceBonus);
  assert.equal(bonuses.chaplainPietyPerSeason, COURT_RULES.chaplainPietyPerSeason);

  // Low loyalty (< 25) halves bonuses and applies -15 counter-intel penalty
  const disloyal = {
    ...s,
    court: {
      advisors: {
        ...s.court!.advisors,
        spymaster: { ...s.court!.advisors.spymaster!, loyalty: 15 },
      },
    },
  };
  const lowBonuses = getCourtBonuses(disloyal);
  assert.equal(lowBonuses.spymasterVigilanceDelta, COURT_RULES.lowLoyaltyCounterIntelPenalty);
  assert.ok(lowBonuses.disloyalOffices.includes('spymaster'));

  // Reward increases loyalty by +20
  const rewarded = rewardCourtAdvisor(disloyal, 'spymaster', 2);
  assert.equal(rewarded.ok, true);
  assert.equal(rewarded.settlement.court!.advisors.spymaster!.loyalty, 35);
});

test('v0.9.3: AI neighbor wars start, support gift, attrition, and peace resolution', () => {
  const map = generateMap('river_valley', 505);
  let s = createInitialSettlement(map, 'Верден');
  s = { ...s, resources: { ...s.resources, pfennigs: 150 } };

  s = startRandomAiWar(s, 10, 505);
  const wars = s.worldMap!.aiWars ?? [];
  assert.equal(wars.length, 1);

  const war = wars[0];
  const sup = supportAiWarFaction(s, war.attackerNodeId, 11);
  assert.equal(sup.ok, true);
  assert.ok(sup.settlement.dynasty!.prestige > s.dynasty!.prestige);

  // Step past war endDay -> resolves cleanly with chronicle entry
  const ended = stepAiWarsDaily(sup.settlement, war.endDay + 1, 1, 505);
  assert.equal((ended.worldMap!.aiWars ?? []).some((w) => w.id === war.id), false);
});

test('v0.9.3: noble visits (feast, modest, refuse) update relations and prestige', () => {
  const map = generateMap('river_valley', 606);
  let s = createInitialSettlement(map, 'Верден');
  s = {
    ...s,
    settlementTier: 2,
    resources: { ...s.resources, grain: 100, ale: 30, frisian_cloth: 2 },
  };

  // Feast with gift
  const v1 = devTriggerNobleVisit(s, 15);
  const src1 = v1.nobleVisits!.pendingVisit!.sourceNodeId;
  const relBefore1 = v1.worldMap!.nodes[src1].relations;
  const feastRes = resolveNobleVisitChoice(v1, 'feast', true, 15, 606);
  assert.equal(feastRes.ok, true);
  assert.ok(feastRes.settlement.worldMap!.nodes[src1].relations >= relBefore1 + 28);

  // Modest reception
  const v2 = devTriggerNobleVisit(feastRes.settlement, 20);
  const modestRes = resolveNobleVisitChoice(v2, 'modest', false, 20, 606);
  assert.equal(modestRes.ok, true);

  // Refuse
  const v3 = devTriggerNobleVisit(modestRes.settlement, 25);
  const src3 = v3.nobleVisits!.pendingVisit!.sourceNodeId;
  const relBefore3 = v3.worldMap!.nodes[src3].relations;
  const refuseRes = resolveNobleVisitChoice(v3, 'refuse', false, 25, 606);
  assert.equal(refuseRes.ok, true);
  assert.equal(refuseRes.settlement.worldMap!.nodes[src3].relations, Math.max(-100, relBefore3 - 15));
});

test('v0.9.3: Bend the Knee vassalization, seasonal tribute, independence rebellion, and v0.9.2 migration', () => {
  const map = generateMap('river_valley', 707);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();
  s = { ...s, resources: { ...s.resources, pfennigs: 100 } };

  // Bend the knee saves dynasty & assigns overlord
  const offered = triggerBendKneeOffer(s, 'bandits', 30);
  assert.ok(offered.playerVassal?.pendingBendKnee !== null);
  const bent = resolveBendKneeChoice(offered, 'bend', 30, 1);
  assert.equal(bent.ok, true);
  assert.ok(bent.settlement.playerVassal?.overlordNodeId !== null);
  assert.equal(bent.settlement.outcome.status, 'playing');

  // Seasonal tribute deducts >= 25 pf
  const afterTribute = stepPlayerVassalSeasonal(bent.settlement, 46);
  assert.ok(afterTribute.resources.pfennigs <= 100 - PLAYER_VASSAL_RULES.minSeasonalTributePf);

  // Declare independence rebellion
  const rebel = declareIndependenceRebellion(afterTribute, 50, 1);
  assert.equal(rebel.ok, true);
  assert.equal(rebel.settlement.playerVassal?.overlordNodeId, null);
  assert.equal(rebel.settlement.playerVassal?.rebellionActive, true);

  // Legacy v0.9.2 save migration without court / nobleVisits / playerVassal / aiWars
  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  delete (raw.settlement as Record<string, unknown>).court;
  delete (raw.settlement as Record<string, unknown>).nobleVisits;
  delete (raw.settlement as Record<string, unknown>).playerVassal;
  delete ((raw.settlement as Record<string, unknown>).worldMap as Record<string, unknown>).aiWars;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated !== null);
  assert.ok(migrated!.settlement.court !== undefined);
  assert.ok(migrated!.settlement.nobleVisits !== undefined);
  assert.ok(migrated!.settlement.playerVassal !== undefined);
  assert.deepEqual(migrated!.settlement.worldMap?.aiWars, []);
});
