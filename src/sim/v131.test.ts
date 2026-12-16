import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_VERSION } from '../data/worldConfig';
import { formAiMarriageAlliance, getNodeMarriageAllies } from './aiAlliances';
import { resolveCourtPlotDecision, triggerCourtPlot } from './courtIntrigue';
import {
  adjustDucalInfluence,
  enactImperialClaim,
  enactMediateAiWar,
  enactRoyalProtection,
  hasActiveRoyalProtection,
} from './ducalInfluence';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { devCompleteAllWorldAgents, dispatchMilitaryExpedition } from './worldAgents';

test('v1.3.1: APP_VERSION is v1.3.1 and disloyal advisor triggers court plot with all 4 decisions', () => {
  assert.equal(APP_VERSION, 'v2.0.0');
  const map = generateMap('river_valley', 13101);
  const engine = new SimulationEngine(0, map);
  let s = engine.getSettlement();
  const v = s.villagers[0];
  s = {
    ...s,
    settlementTier: 2,
    resources: { ...s.resources, pfennigs: 200 },
    court: {
      advisors: {
        steward: { officeId: 'steward', villagerId: v.id, name: v.name, loyalty: 20, appointedDay: 1 },
      },
    },
  };

  const plotted = triggerCourtPlot(s, 'winter', 30, 13101, 'steward');
  assert.ok(plotted.courtIntrigue?.activePlot);

  // 1) hush_bribe
  const hush = resolveCourtPlotDecision(plotted, 'hush_bribe', 31, 13101);
  assert.equal(hush.ok, true);
  assert.equal(hush.settlement.courtIntrigue?.activePlot, null);
  assert.equal(hush.settlement.court?.advisors.steward?.loyalty, 40);

  // 2) imprison
  const imp = resolveCourtPlotDecision(plotted, 'imprison', 31, 13101);
  assert.equal(imp.ok, true);
  assert.equal(imp.settlement.court?.advisors.steward, undefined);
  assert.ok((imp.settlement.prisoners ?? []).length >= 1);

  // 3) banish
  const ban = resolveCourtPlotDecision(plotted, 'banish', 31, 13101);
  assert.equal(ban.ok, true);
  assert.equal(ban.settlement.villagers.some((x) => x.id === v.id), false);

  // 4) thing_trial
  const thing = resolveCourtPlotDecision(plotted, 'thing_trial', 31, 13101);
  assert.equal(thing.ok, true);
  assert.equal(thing.settlement.courtIntrigue?.activePlot, null);
});

test('v1.3.1: ducalInfluence (Hoftag) grants claims, mediates AI wars, and activates royal protection', () => {
  const map = generateMap('river_valley', 13102);
  const engine = new SimulationEngine(0, map);
  let s = adjustDucalInfluence(engine.getSettlement(), 80);
  s = {
    ...s,
    resources: { ...s.resources, pfennigs: 300 },
    worldMap: {
      ...s.worldMap!,
      aiWars: [
        {
          id: 'war-test',
          attackerNodeId: 'bremen',
          attackerName: 'Бремен',
          defenderNodeId: 'hamburg',
          defenderName: 'Гамбург',
          startDay: 1,
          endDay: 25,
        },
      ],
    },
  };

  const claimRes = enactImperialClaim(s, 'bremen', 10);
  assert.equal(claimRes.ok, true);
  assert.ok(claimRes.settlement.playerClaims?.includes('bremen'));

  const peaceRes = enactMediateAiWar(claimRes.settlement, 'war-test', 11);
  assert.equal(peaceRes.ok, true);
  assert.equal(peaceRes.settlement.worldMap?.aiWars?.length, 0);

  const protRes = enactRoyalProtection(peaceRes.settlement, 12);
  assert.equal(protRes.ok, true);
  assert.equal(hasActiveRoyalProtection(protRes.settlement, 20), true);
});

test('v1.3.1: AI marriage alliances form and subjugating claimed node grants extra prestige', () => {
  const map = generateMap('river_valley', 13103);
  const engine = new SimulationEngine(0, map);
  let s = formAiMarriageAlliance(engine.getSettlement(), 15, 13103);
  assert.ok((s.worldMap?.aiAlliances?.length ?? 0) >= 1);
  const al = s.worldMap!.aiAlliances![0];
  assert.ok(getNodeMarriageAllies(s.worldMap, al.nodeAId).some((x) => x.id === al.nodeBId));

  // Subjugate with claim gives +27 prestige instead of +12
  const sq = s.squads[0];
  const elite = s.villagers.map((v, i) =>
    i < 10
      ? { ...v, role: 'retainer' as const, squadId: sq.id, skills: { ...v.skills, combat: 9 }, equipment: { ...v.equipment, weapon: 'sword' as const, armor: 'chainmail' as const, shield: 'roundShield' as const } }
      : v,
  );
  s = {
    ...s,
    villagers: elite,
    resources: { ...s.resources, meatSalted: 200, grain: 500 },
    playerClaims: ['verden'],
  };
  const exp = dispatchMilitaryExpedition(s, 'verden', sq.id, 'subjugate', 'summer', 20);
  assert.equal(exp.ok, true);
  const beforePrestige = exp.settlement.dynasty!.prestige;
  const resolved = devCompleteAllWorldAgents(exp.settlement, 'summer', 25, 1);
  assert.ok(resolved.dynasty!.prestige >= beforePrestige + 27);
});

test('v1.3.1: migration from v1.3.0 snapshot initializes ducalInfluence, courtIntrigue, playerClaims, and aiAlliances', () => {
  const map = generateMap('river_valley', 13104);
  const engine = new SimulationEngine(0, map);
  const payload = JSON.parse(serializeSavePayload(engine.exportSaveState()));
  delete payload.settlement.ducalInfluence;
  delete payload.settlement.courtIntrigue;
  delete payload.settlement.playerClaims;
  if (payload.settlement.worldMap) delete payload.settlement.worldMap.aiAlliances;

  const migrated = deserializeSavePayload(JSON.stringify(payload));
  assert.ok(migrated);
  assert.equal(migrated.settlement.ducalInfluence?.influence, 10);
  assert.equal(migrated.settlement.courtIntrigue?.activePlot, null);
  assert.deepEqual(migrated.settlement.playerClaims, []);
  assert.deepEqual(migrated.settlement.worldMap?.aiAlliances, []);
});
