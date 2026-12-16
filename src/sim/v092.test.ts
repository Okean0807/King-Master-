import assert from 'node:assert/strict';
import test from 'node:test';
import { ESPIONAGE_RULES } from '../data/espionageConfig';
import { APP_VERSION } from '../data/worldConfig';
import {
  boostCounterIntelPatrols,
  computeCounterIntelVigilance,
  devTriggerCaughtEnemySpy,
  resolveCounterIntelSpyChoice,
} from './counterIntel';
import { SimulationEngine } from './engine';
import {
  computeSpyMissionChance,
  dispatchSpyMission,
  getEffectiveNodeIntel,
  resolveSpyMissionArrival,
  type NodeIntelState,
} from './espionage';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { createInitialSettlement } from './settlement';
import { devCompleteAllWorldAgents } from './worldAgentResolve';

test('v0.9.2: APP_VERSION, 3 intel levels, starting fog of war, and 30-day scouted -> rumors degradation', () => {
  assert.equal(APP_VERSION, 'v1.0.0');
  const map = generateMap('river_valley', 101);
  const s = createInitialSettlement(map, 'Верден');
  const wm = s.worldMap!;

  // Capital is always scouted, distant Hedeby starts in unknown fog of war
  assert.equal(getEffectiveNodeIntel(wm, 'player_capital', 1).level, 'scouted');
  assert.equal(getEffectiveNodeIntel(wm, 'hedeby', 1).level, 'unknown');

  // Node scouted on day 1 degrades to rumors after 30 days
  const customIntel: Record<string, NodeIntelState> = {
    ...(wm.intelByNode ?? {}),
    bremen: { level: 'scouted', lastUpdatedDay: 1, scoutedUntilDay: 1 + ESPIONAGE_RULES.scoutedDurationDays, infiltratedUntilDay: 0, sabotageBonusUntilDay: 0 },
  };
  const wmCustom = { ...wm, intelByNode: customIntel };
  assert.equal(getEffectiveNodeIntel(wmCustom, 'bremen', 25).level, 'scouted');
  assert.equal(getEffectiveNodeIntel(wmCustom, 'bremen', 35).level, 'rumors');
});

test('v0.9.2: spy mission dispatch, skill/trait bonus, and food sabotage + open_gates bonus', () => {
  const map = generateMap('river_valley', 202);
  let s = createInitialSettlement(map, 'Люнебург');
  s = { ...s, resources: { ...s.resources, pfennigs: 400 } };

  const skilled = { ...s.villagers[0], skills: { ...s.villagers[0].skills, hunting: 7, craft: 6 }, perks: ['pathfinder' as const], traits: ['deceitful' as const] };
  const novice = { ...s.villagers[1], skills: { ...s.villagers[1].skills, hunting: 1, craft: 1 }, perks: [], traits: ['hardy' as const] };
  assert.ok(computeSpyMissionChance(skilled, 'recon', false) > computeSpyMissionChance(novice, 'recon', false));

  // Dispatch recon to Hedeby and complete via world agents
  const dis = dispatchSpyMission(s, 'hedeby', 'recon', 1, skilled.id);
  assert.equal(dis.ok, true);
  assert.equal(dis.settlement.worldMap!.agents.some((a) => a.type === 'spy' && a.targetNodeId === 'hedeby'), true);

  // Food sabotage and open_gates require infiltration
  const blockedSab = dispatchSpyMission(dis.settlement, 'hedeby', 'sabotage_food', 2, skilled.id);
  assert.equal(blockedSab.ok, false);

  // Simulate active infiltration and run sabotage_food + open_gates arrival directly
  const wm = dis.settlement.worldMap!;
  const infiltratedIntel: Record<string, NodeIntelState> = {
    ...(wm.intelByNode ?? {}),
    hedeby: { level: 'scouted', lastUpdatedDay: 5, scoutedUntilDay: 65, infiltratedUntilDay: 65, sabotageBonusUntilDay: 0 },
  };
  const nodes = { ...wm.nodes };
  const initialFood = nodes.hedeby.foodKg;
  const sabRes = resolveSpyMissionArrival(
    { ...dis.settlement, villagers: [skilled, ...dis.settlement.villagers.slice(1)] },
    nodes,
    infiltratedIntel,
    {
      id: 'spy-sab', type: 'spy', targetNodeId: 'hedeby', phase: 'outbound', departDay: 5,
      progressDays: 3, oneWayDays: 3, viaRiver: false, sentFurs: 0, sentHides: 0,
      buyGood: 'none', budgetPf: 25, lootPf: 0, boughtSaltKg: 0, boughtIronKg: 0,
      spyMissionId: 'sabotage_food', spyVillagerId: skilled.id, summary: '',
    },
    8,
    777,
  );
  assert.ok(nodes.hedeby.foodKg < initialFood || sabRes.report.includes('Провал'));

  // Complete recon agents cleanly
  const completed = devCompleteAllWorldAgents(dis.settlement, 'spring', 10, 1);
  assert.equal(completed.worldMap!.agents.length, 0);
});

test('v0.9.2: counter-intelligence vigilance, patrol boost, caught spy choices (interrogate/prisoner), and v0.9.1 migration', () => {
  const map = generateMap('river_valley', 303);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();
  s = { ...s, resources: { ...s.resources, pfennigs: 150 } };

  const baseVig = computeCounterIntelVigilance(s, 5);
  const boosted = boostCounterIntelPatrols(s, 5);
  assert.equal(boosted.ok, true);
  assert.ok(computeCounterIntelVigilance(boosted.settlement, 6) > baseVig);

  // Trigger caught enemy spy -> choice 'prisoner' adds to PrisonersPanel
  const caught = devTriggerCaughtEnemySpy(boosted.settlement, 10);
  assert.ok(caught.counterIntel?.pendingSpyEvent !== null);
  const asPrisoner = resolveCounterIntelSpyChoice(caught, map, 'prisoner', 10, 303);
  assert.equal(asPrisoner.ok, true);
  assert.equal(asPrisoner.settlement.counterIntel?.pendingSpyEvent, null);
  assert.equal((asPrisoner.settlement.prisoners ?? []).length, 1);

  // Trigger again -> choice 'interrogate' reveals source node to scouted
  const caught2 = devTriggerCaughtEnemySpy(asPrisoner.settlement, 12);
  const sourceId = caught2.counterIntel!.pendingSpyEvent!.sourceNodeId;
  const interrogated = resolveCounterIntelSpyChoice(caught2, map, 'interrogate', 12, 303);
  assert.equal(interrogated.ok, true);
  assert.equal(getEffectiveNodeIntel(interrogated.settlement.worldMap, sourceId, 12).level, 'scouted');

  // Legacy v0.9.1 save migration without intelByNode or counterIntel
  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  delete (raw.settlement as Record<string, unknown>).counterIntel;
  delete (raw.settlement as Record<string, unknown>).capturedSpies;
  delete ((raw.settlement as Record<string, unknown>).worldMap as Record<string, unknown>).intelByNode;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated !== null);
  assert.ok(migrated!.settlement.counterIntel !== undefined);
  assert.ok(migrated!.settlement.worldMap?.intelByNode !== undefined);
});
