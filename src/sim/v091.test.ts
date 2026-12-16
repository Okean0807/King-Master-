import assert from 'node:assert/strict';
import test from 'node:test';
import { CAVALRY_COMBAT_RULES, PRISONER_RULES } from '../data/expeditionBattleConfig';
import { APP_VERSION } from '../data/worldConfig';
import { createAnimalRecord } from './animalBreeding';
import { computeCavalryChargeEffect, getMountedWarhorsesByFighter } from './cavalryCombat';
import {
  createExpeditionBattleState,
  finalizeExpeditionBattle,
  pickBattlegroundKind,
  type PendingExpeditionEncounter,
} from './expeditionBattle';
import { SimulationEngine } from './engine';
import { stepExpeditionBattle, triggerOrganizedRetreat } from './expeditionBattleEngine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import {
  createPrisonerRecord,
  enslavePrisonerAsKnecht,
  ransomPrisoner,
  recruitPrisonerToRetinue,
  releaseOrSellPrisoner,
} from './prisonersDeep';
import { createInitialSettlement } from './settlement';

test('v0.9.1: APP_VERSION and temporary 48x36 expedition battlefield without mutating capital map', () => {
  assert.equal(APP_VERSION, 'v1.2.0');
  const map = generateMap('river_valley', 842);
  const beforeTile = map.tiles[10 * map.width + 10];
  let s = createInitialSettlement(map);
  s = {
    ...s,
    villagers: s.villagers.map((v, i) => (i < 5 ? { ...v, role: 'retainer' as const } : v)),
  };

  const enc: PendingExpeditionEncounter = {
    id: 'enc-test-1',
    agentId: 'ag-1',
    targetNodeId: 'heide_bandits',
    targetName: 'Пустошь разбойников',
    faction: 'bandits',
    battlegroundKind: pickBattlegroundKind('heide_bandits', 'raid'),
    enemyCount: 5,
    mode: 'raid',
    squadId: 'squad-1',
    fighterIds: s.villagers.slice(0, 5).map((v) => v.id),
    season: 'summer',
  };
  const battle = createExpeditionBattleState(s, enc, map.seed);
  assert.equal(battle.tiles.length, 36);
  assert.equal(battle.tiles[0].length, 48);
  assert.equal(map.tiles[10 * map.width + 10], beforeTile, 'Capital map must remain untouched');
  assert.equal(battle.units.filter((u) => u.side === 'player').length, 5);
  assert.equal(battle.units.filter((u) => u.side === 'enemy').length, 5);
});

test('v0.9.1: victory by enemy rout/flee, organized retreat, and post-battle transfer', () => {
  const map = generateMap('river_valley', 901);
  let s = createInitialSettlement(map);
  const fighters = s.villagers.slice(0, 4).map((v) => ({
    ...v,
    role: 'retainer' as const,
    skills: { ...v.skills, combat: 8 },
    equipment: { ...v.equipment, weapon: 'sword' as const, armor: 'chainmail' as const },
  }));
  s = { ...s, villagers: [...fighters, ...s.villagers.slice(4)], resources: { ...s.resources, pfennigs: 100 } };

  const enc: PendingExpeditionEncounter = {
    id: 'enc-rout-1',
    agentId: 'ag-2',
    targetNodeId: 'heide_bandits',
    targetName: 'Пустошь разбойников',
    faction: 'bandits',
    battlegroundKind: 'forest_ambush',
    enemyCount: 3,
    mode: 'raid',
    squadId: 'squad-1',
    fighterIds: fighters.map((f) => f.id),
    season: 'summer',
  };
  let battle = createExpeditionBattleState(s, enc, map.seed);
  // Force all enemies into routed state near east edge -> step until they flee -> victory
  battle = {
    ...battle,
    units: battle.units.map((u) => (u.side === 'enemy' ? { ...u, status: 'routed' as const, x: 46.5 } : u)),
  };
  for (let i = 0; i < 20; i += 1) {
    battle = stepExpeditionBattle(battle, 0.1);
    if (battle.outcome !== 'ongoing') break;
  }
  assert.equal(battle.outcome, 'victory');

  const afterWin = finalizeExpeditionBattle(s, battle, 12, map.seed);
  assert.ok(afterWin.resources.pfennigs > 100);
  assert.equal(afterWin.activeExpeditionBattle, null);

  // Organized retreat preserves survivors without loot
  const battle2 = triggerOrganizedRetreat(createExpeditionBattleState(s, enc, map.seed));
  assert.equal(battle2.outcome, 'retreated');
  const afterRetreat = finalizeExpeditionBattle(s, battle2, 13, map.seed);
  assert.equal(afterRetreat.resources.pfennigs, 100);
  assert.equal(afterRetreat.villagers.length, s.villagers.length);
});

test('v0.9.1: Panzerreiter cavalry charge bonus vs spear Shieldwall counter', () => {
  const map = generateMap('river_valley', 777);
  let s = createInitialSettlement(map);
  const warhorse = createAnimalRecord('wh-1', 'warhorse', 'male', 'adult', 4, { traits: ['swift', 'mighty'] });
  s = {
    ...s,
    villagers: s.villagers.map((v, i) => (i === 0 ? { ...v, role: 'retainer' as const } : v)),
    animals: [warhorse],
  };

  const mounts = getMountedWarhorsesByFighter(s);
  const mount = mounts.get(s.villagers[0].id)!;
  assert.ok(mount !== undefined);
  assert.ok(mount.speedMultiplier >= 1 + CAVALRY_COMBAT_RULES.baseSpeedBonus);

  // Charge against infantry NOT in shieldwall -> +45% (+20% mighty) & morale shock -15
  const openCharge = computeCavalryChargeEffect(mount, 5.0, 'charge', false);
  assert.equal(openCharge.isCharge, true);
  assert.ok(openCharge.damageMultiplier >= 1.45);
  assert.equal(openCharge.moraleShock, CAVALRY_COMBAT_RULES.chargeMoraleShock);
  assert.equal(openCharge.counterDamageToRider, 0);

  // Spear Shieldwall nullifies charge and inflicts counter damage
  const countered = computeCavalryChargeEffect(mount, 5.0, 'shieldwall', true);
  assert.equal(countered.isCharge, false);
  assert.ok(countered.damageMultiplier < 1);
  assert.equal(countered.counterDamageToRider, CAVALRY_COMBAT_RULES.spearShieldwallCounterDamage);
});

test('v0.9.1: deep prisoners (ransom, knecht, recruit with deserter stigma, mercy/market) and v0.8.4 migration', () => {
  const map = generateMap('river_valley', 555);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();
  const p1 = createPrisonerRecord('p-1', 'danes', 5, true, 1, 'Хедебю', 1);
  const p2 = createPrisonerRecord('p-2', 'bandits', 3, false, 1, 'Лес', 2);
  const p3 = createPrisonerRecord('p-3', 'slavs', 4, false, 1, 'Старигард', 3);
  const p4 = createPrisonerRecord('p-4', 'franks', 4, false, 1, 'Фульда', 4);
  s = { ...s, prisoners: [p1, p2, p3, p4], resources: { ...s.resources, pfennigs: 200 } };

  // 1. Ransom noble
  const ran = ransomPrisoner(s, 'p-1', 10, 1);
  assert.equal(ran.ok, true);
  assert.equal(ran.settlement.resources.pfennigs, 200 + p1.estimatedRansomPf);

  // 2. Enslave as knecht
  const kn = enslavePrisonerAsKnecht(ran.settlement, map, 'p-2', 11);
  assert.equal(kn.ok, true);
  assert.equal(kn.settlement.villagers.some((v) => v.name === p2.name && v.estate === 'knecht'), true);

  // 3. Recruit into retinue with deserter stigma
  const rec = recruitPrisonerToRetinue(kn.settlement, map, 'p-3', 12);
  assert.equal(rec.ok, true);
  const recruited = rec.settlement.villagers.find((v) => v.name === p3.name)!;
  assert.equal(recruited.role, 'retainer');
  assert.ok(recruited.perks?.includes('deserter'));

  // 4. Release for mercy (+piety)
  const pietyBefore = rec.settlement.dynasty?.piety ?? 15;
  const rel = releaseOrSellPrisoner(rec.settlement, 'p-4', 'mercy', 13);
  assert.equal(rel.ok, true);
  assert.equal(rel.settlement.dynasty?.piety, pietyBefore + PRISONER_RULES.mercyPietyBonus);

  // Legacy v0.8.4 save migration without prisoners/encounter fields
  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  delete (raw.settlement as Record<string, unknown>).prisoners;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated !== null);
  assert.deepEqual(migrated!.settlement.prisoners, []);
});
