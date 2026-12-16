import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_BUILDING_ORDER, BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { BISHOPRIC_NODE_IDS, RELIGION_RULES } from '../data/religionConfig';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { VILLAGER_ROLES } from '../data/villagersConfig';
import { APP_VERSION } from '../data/worldConfig';
import {
  donateToBishopric,
  inflictExcommunication,
  isBishopricNodeConfig,
  performPublicPenance,
  requestBishopAntiPaganAid,
  sendYoungerSonToAbbey,
} from './bishops';
import { computeFighterCombatProfile } from './combatAuto';
import { SimulationEngine } from './engine';
import { pickHistoricalEvent, resolveHistoricalEventChoice, triggerHistoricalEvent } from './events';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import {
  convertSettlementReligion,
  getActiveClericInfo,
  getReligionMoodModifier,
  getSacrificeMoraleBonus,
  getSettlementReligion,
  getVillageReligionBreakdown,
  isBuildingAllowedForReligion,
  performPaganSacrifice,
  setTitheMode,
  stepReligionDaily,
} from './religion';
import { createInitialSettlement } from './settlement';
import { computeSquadMetrics } from './squadMetrics';
import { canPeacefullyVassalize, stepVassalsSeasonal } from './vassals';
import { dispatchMilitaryExpedition } from './worldAgents';
import { devCompleteAllWorldAgents } from './worldAgentResolve';

test('v0.8.3: APP_VERSION, 35 buildings (chapel & sacred_grove), priest role, and 7 imperial bishoprics', () => {
  assert.equal(APP_VERSION, 'v0.9.3');
  assert.equal(ALL_BUILDING_ORDER.length, 35);
  assert.equal(BUILDINGS_CONFIG.chapel.tier, 1);
  assert.equal(BUILDINGS_CONFIG.sacred_grove.tier, 1);
  assert.equal(VILLAGER_ROLES.priest.tool, 'stave');
  assert.equal(BISHOPRIC_NODE_IDS.size, 7);
  for (const id of BISHOPRIC_NODE_IDS) {
    assert.equal(isBishopricNodeConfig(SAXONY_NODE_BY_ID[id]), true, `${id} must be marked as bishopric`);
  }
});

test('v0.8.3: dual faith (двоеверие) at Saxon start vs Frank/Dane/Slav defaults', () => {
  const map = generateMap('river_valley', 101);
  const saxon = createInitialSettlement(map, { culture: 'saxon' });
  const frank = createInitialSettlement(map, { culture: 'frank' });
  const dane = createInitialSettlement(map, { culture: 'dane' });
  const slav = createInitialSettlement(map, { culture: 'slav' });

  assert.equal(getSettlementReligion(saxon), 'christian');
  assert.equal(getSettlementReligion(frank), 'christian');
  assert.equal(getSettlementReligion(dane), 'norse_pagan');
  assert.equal(getSettlementReligion(slav), 'slavic_pagan');

  const saxonBreakdown = getVillageReligionBreakdown(saxon);
  assert.ok(saxonBreakdown.counts.christian > 0 && saxonBreakdown.counts.norse_pagan > 0, 'Saxon start has Christian elite and pagan commoners');
  assert.equal(getVillageReligionBreakdown(frank).counts.norse_pagan, 0);
  assert.equal(getVillageReligionBreakdown(dane).counts.christian, 0);
  assert.equal(getVillageReligionBreakdown(slav).counts.christian, 0);
});

test('v0.8.3: priest in chapel/sacred_grove converts villagers every 6 days and grants +8 mood bonus', () => {
  const map = generateMap('river_valley', 202);
  let s = createInitialSettlement(map, { culture: 'saxon' });
  assert.equal(isBuildingAllowedForReligion('chapel', 'christian').ok, true);
  assert.equal(isBuildingAllowedForReligion('sacred_grove', 'christian').ok, false);
  assert.equal(isBuildingAllowedForReligion('chapel', 'norse_pagan').ok, false);
  assert.equal(isBuildingAllowedForReligion('sacred_grove', 'norse_pagan').ok, true);

  const priest = { ...s.villagers[0], role: 'priest' as const, religion: 'christian' as const };
  const paganVillager = { ...s.villagers[1], role: 'laborer' as const, religion: 'norse_pagan' as const };
  s = {
    ...s,
    villagers: [priest, paganVillager, ...s.villagers.slice(2)],
    buildings: [
      ...s.buildings,
      { id: 'ch-1', typeId: 'chapel', x: 20, y: 20, width: 3, height: 3, label: 'Часовня', occupants: 0, status: 'completed', progress: 1 },
    ],
  };

  assert.equal(getActiveClericInfo(s).active, true);
  assert.equal(getReligionMoodModifier(s, priest, 6), RELIGION_RULES.priestMoodBonus);

  const beforePagans = getVillageReligionBreakdown(s).counts.norse_pagan;
  const afterDay6 = stepReligionDaily(s, 'spring', 6, false);
  const afterPagans = getVillageReligionBreakdown(afterDay6).counts.norse_pagan;
  assert.equal(afterPagans, beforePagans - 1);
});

test('v0.8.3: Christian tithe modes (eigenkirche vs diocese) deduct surplus grain on season rollover', () => {
  const map = generateMap('river_valley', 303);
  let s = createInitialSettlement(map, { culture: 'saxon' });
  s = {
    ...s,
    resources: { ...s.resources, grain: 500, pfennigs: 50 },
    seedReserveLocked: true,
    seedReserveKg: 100,
    buildings: [
      ...s.buildings,
      { id: 'ch-1', typeId: 'chapel', x: 20, y: 20, width: 3, height: 3, label: 'Часовня', occupants: 0, status: 'completed', progress: 1 },
    ],
  };

  const eig = stepReligionDaily(setTitheMode(s, 'eigenkirche').settlement, 'summer', 36, true);
  assert.equal(eig.resources.grain, 460); // 10% of (500 - 100) = 40 kg
  assert.ok(eig.resources.pfennigs > 50);
  assert.equal(eig.dynasty?.piety, RELIGION_RULES.initialPiety + RELIGION_RULES.eigenkirchePietyPerSeason);

  const bremenBefore = s.worldMap!.nodes.bremen.relations;
  const dio = stepReligionDaily(setTitheMode(s, 'diocese').settlement, 'summer', 36, true);
  assert.equal(dio.resources.grain, 460);
  assert.equal(dio.dynasty?.piety, RELIGION_RULES.initialPiety + RELIGION_RULES.diocesePietyPerSeason);
  assert.equal(dio.worldMap!.nodes.bremen.relations, bremenBefore + RELIGION_RULES.dioceseBishopRelationPerSeason);
});

test('v0.8.3: pagan sacrifice boosts squad & fighter morale (+15) and pagan bishopric raids loot +35%', () => {
  const map = generateMap('sea_coast', 404);
  let dane = createInitialSettlement(map, { startSiteId: 'wagria_bay', culture: 'dane' });
  dane = {
    ...dane,
    livestock: { ...dane.livestock, sheep: 2 },
    resources: { ...dane.resources, grain: 800, meatSalted: 200 },
  };
  const sacRes = performPaganSacrifice(dane, 10);
  assert.equal(sacRes.ok, true);
  assert.equal(sacRes.settlement.livestock.sheep, 1);
  assert.equal(getSacrificeMoraleBonus(sacRes.settlement, 12), RELIGION_RULES.sacrificeMoraleBonus);

  const sq = sacRes.settlement.squads[0];
  const baseMetrics = computeSquadMetrics(dane, sq, 12);
  const sacMetrics = computeSquadMetrics(sacRes.settlement, sq, 12);
  assert.ok(sacMetrics.moralePct >= baseMetrics.moralePct);

  const retainer = sacRes.settlement.villagers.find((v) => v.role === 'retainer') ?? sacRes.settlement.villagers[0];
  const profBase = computeFighterCombatProfile(retainer, 'shieldwall', false, 0, false, false, 'dane', 0);
  const profSac = computeFighterCombatProfile(retainer, 'shieldwall', false, 0, false, false, 'dane', RELIGION_RULES.sacrificeMoraleBonus);
  assert.equal(profSac.moraleBonus, profBase.moraleBonus + RELIGION_RULES.sacrificeMoraleBonus);

  // Force strong squad & raid Bremen as Dane pagan -> +35% silver loot & NO excommunication
  const beefedFighters = sacRes.settlement.villagers.map((v, i) =>
    i < 12 ? { ...v, role: 'retainer' as const, squadId: sq.id, skills: { ...v.skills, combat: 10 }, equipment: { ...v.equipment, weapon: 'sword' as const, armor: 'chainmail' as const, shield: 'roundShield' as const } } : v,
  );
  const ready = { ...sacRes.settlement, villagers: beefedFighters };
  const exp = dispatchMilitaryExpedition(ready, 'bremen', sq.id, 'raid', 'summer', 15);
  assert.equal(exp.ok, true);
  const pfBefore = ready.resources.pfennigs;
  const resolved = devCompleteAllWorldAgents(exp.settlement, 'summer', 20, 1);
  assert.ok(resolved.resources.pfennigs > pfBefore, 'Pagan raid on Bremen should return silver loot');
  assert.equal(resolved.dynasty?.excommunicated, false);
});

test('v0.8.3: bishop diplomacy, Kirchenbann excommunication, Christian vassal block & penance', () => {
  const map = generateMap('river_valley', 505);
  let s = createInitialSettlement(map, { culture: 'saxon' });
  s = {
    ...s,
    resources: { ...s.resources, pfennigs: 500 },
    dynasty: {
      ...s.dynasty!,
      prestige: 60,
      piety: 30,
      children: [
        { ...s.dynasty!.ruler, id: 'heir-1', name: 'Генрих', age: 20, gender: 'male', alive: true, traits: [], mentorPath: null, inClergy: false, illegitimate: false },
        { ...s.dynasty!.ruler, id: 'son-2', name: 'Бруно', age: 17, gender: 'male', alive: true, traits: [], mentorPath: null, inClergy: false, illegitimate: false },
      ],
    },
    worldMap: {
      ...s.worldMap!,
      nodes: {
        ...s.worldMap!.nodes,
        verden: { ...s.worldMap!.nodes.verden, vassalized: true, vassalLoyalty: 70 },
        bremen: { ...s.worldMap!.nodes.bremen, relations: 25 },
      },
    },
  };

  const don = donateToBishopric(s, 'bremen', 10, 1);
  assert.equal(don.ok, true);
  assert.equal(don.settlement.dynasty?.piety, 30 + RELIGION_RULES.bishopDonationPiety);
  assert.equal(don.settlement.worldMap!.nodes.bremen.relations, 25 + RELIGION_RULES.bishopDonationRelations);

  const aid = requestBishopAntiPaganAid(don.settlement, 'bremen', 11, 1);
  assert.equal(aid.ok, true);
  assert.equal(aid.settlement.worldMap!.pendingLevyBonus, RELIGION_RULES.bishopAidLevyFighters);

  const abbey = sendYoungerSonToAbbey(aid.settlement, 'bremen', 'son-2', 12, 1);
  assert.equal(abbey.ok, true);
  assert.equal(abbey.settlement.dynasty!.children.find((c) => c.id === 'son-2')?.inClergy, true);

  // Christian vassalization blocked when excommunicated
  const excomm = inflictExcommunication(abbey.settlement, 15, 1, 'Тестовое отлучение');
  assert.equal(excomm.dynasty?.excommunicated, true);
  assert.equal(excomm.worldMap!.nodes.verden.vassalLoyalty, 40);
  const vasCheck = canPeacefullyVassalize(
    { ...excomm, settlementTier: 4, dynasty: { ...excomm.dynasty!, prestige: 120 } },
    'stade',
  );
  assert.equal(vasCheck.ok, false);

  const eroded = stepVassalsSeasonal(excomm, 36);
  assert.ok((eroded.worldMap!.nodes.verden.vassalLoyalty ?? 99) < 40);

  const penance = performPublicPenance(eroded, 'bremen', 37, 1);
  assert.equal(penance.ok, true);
  assert.equal(penance.settlement.dynasty?.excommunicated, false);
});

test('v0.8.3: baptism/apostasy, 3 religious events, and v0.8.2 save migration', () => {
  const map = generateMap('sea_coast', 606);
  const dane = createInitialSettlement(map, { startSiteId: 'wagria_bay', culture: 'dane' });
  const bap = convertSettlementReligion({ ...dane, resources: { ...dane.resources, pfennigs: 300, grain: 300 } }, 'christian', 8, 1);
  assert.equal(bap.ok, true);
  assert.equal(bap.settlement.religion, 'christian');

  // Trigger and resolve all 3 religious events
  const e1 = resolveHistoricalEventChoice(map, triggerHistoricalEvent(bap.settlement, 'spring', 10, 'secret_pagan_shrine'), 'destroy_shrine', 10, 1);
  assert.equal(e1.ok, true);
  const e2 = resolveHistoricalEventChoice(map, triggerHistoricalEvent(e1.settlement, 'spring', 11, 'wandering_preacher'), 'sponsor_preacher', 11, 1);
  assert.equal(e2.ok, true);
  const e3 = resolveHistoricalEventChoice(map, triggerHistoricalEvent(e2.settlement, 'spring', 12, 'bishop_tithe_demand'), 'pay_bishop_demand', 12, 1);
  assert.equal(e3.ok, true);

  // Apostasy back to old gods cancels bishop events and sets paganApostate
  const apo = convertSettlementReligion(e3.settlement, 'norse_pagan', 14, 1);
  assert.equal(apo.ok, true);
  assert.equal(apo.settlement.paganApostate, true);
  assert.notEqual(pickHistoricalEvent(apo.settlement, 'spring', 99), 'bishop_tithe_demand');

  // v0.8.2 save migration preserves defaults safely
  const engine = new SimulationEngine(1, generateMap('river_valley', 707));
  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  const sRaw = raw.settlement as Record<string, unknown>;
  delete sRaw.titheMode;
  delete sRaw.sacrificeMoraleUntilDay;
  delete (sRaw.dynasty as Record<string, unknown>).piety;
  delete (sRaw.dynasty as Record<string, unknown>).excommunicated;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated !== null);
  assert.equal(migrated.settlement.titheMode, 'eigenkirche');
  assert.equal(migrated.settlement.dynasty?.piety, RELIGION_RULES.initialPiety);
  assert.equal(migrated.settlement.dynasty?.excommunicated, false);
});
