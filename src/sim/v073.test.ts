import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_BIOME_ID } from '../data/biomesConfig';
import { SOCIAL_RULES } from '../data/socialConfig';
import { APP_VERSION, DEFAULT_MAP_SEED } from '../data/worldConfig';
import { promoteVillagerToRetainer } from './army';
import { computeFighterCombatProfile } from './combatAuto';
import { holdHearthFeast } from './economyHelpers';
import {
  ageVillagersByOneYear,
  computeInbreedingCoeff,
  marryCommonersPair,
  spawnCommonerChild,
  stepSocialAndFamiliesDaily,
} from './families';
import { devTriggerInfidelityEvent } from './familyRomance';
import { appendClanChronicleAndDeath } from './geneticsRegistry';
import { generateWorldMap } from './mapGen';
import { deserializeSavePayload, SAVE_SCHEMA_VERSION, serializeSavePayload } from './persistence';
import {
  getRelationshipScore,
  getRelationshipStatus,
  hasCombatBrotherhood,
  setRelationshipEdge,
  stepSocialRelationshipsDaily,
} from './relationships';
import { createInitialSettlement } from './settlement';
import { isMilitiaEligible } from './squads';
import { applyMortalityAndReassign, updateVillagerHealth } from './survival';
import { computeWorkSpeedMultiplier } from './villagerNeeds';

test('v0.7.3: APP_VERSION, relationship graph, feasts, work modifiers, Combat Brotherhood, and death grief', () => {
  assert.equal(APP_VERSION, 'v2.0.1');
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  const base = createInitialSettlement(map);
  assert.ok(base.relationships && Object.keys(base.relationships).length > 0);

  const [v1, v2, v3] = base.villagers;
  let rels = setRelationshipEdge(base.relationships, v1.id, v2.id, 62, 5);
  rels = setRelationshipEdge(rels, v1.id, v3.id, -52, 5);
  assert.equal(getRelationshipStatus(rels, v1.id, v2.id), 'friend');
  assert.equal(getRelationshipStatus(rels, v1.id, v3.id), 'rival');
  assert.equal(getRelationshipStatus(setRelationshipEdge(rels, v1.id, v3.id, -85, 5), v1.id, v3.id), 'blood_enemy');

  // Work speed modifiers (+10% near friend, -10% near rival)
  const nearFriend = [
    { ...v1, x: 40, y: 40 },
    { ...v2, x: 42, y: 41 },
    { ...v3, x: 75, y: 75 },
  ];
  const nearRival = [
    { ...v1, x: 40, y: 40 },
    { ...v2, x: 75, y: 75 },
    { ...v3, x: 42, y: 40 },
  ];
  const baseSpeed = computeWorkSpeedMultiplier({ ...v1, x: 40, y: 40 }, [{ ...v1, x: 40, y: 40 }], rels);
  const friendSpeed = computeWorkSpeedMultiplier(nearFriend[0], nearFriend, rels);
  const rivalSpeed = computeWorkSpeedMultiplier(nearRival[0], nearRival, rels);
  assert.ok(friendSpeed > baseSpeed && Math.abs(friendSpeed / baseSpeed - SOCIAL_RULES.friendWorkSpeedMult) < 0.01);
  assert.ok(rivalSpeed < baseSpeed && Math.abs(rivalSpeed / baseSpeed - SOCIAL_RULES.rivalWorkSpeedMult) < 0.01);

  // Feast boosts scores (requires completed hearth_shrine)
  const beforeScore = getRelationshipScore(rels, v2.id, v3.id);
  const withHearth = {
    ...base,
    relationships: rels,
    buildings: [
      ...base.buildings,
      { ...base.buildings[0], id: 'hearth-test', typeId: 'hearth_shrine' as const, status: 'completed' as const },
    ],
  };
  const feasted = holdHearthFeast(withHearth, 10);
  assert.equal(feasted.ok, true);
  assert.equal(
    getRelationshipScore(feasted.settlement.relationships, v2.id, v3.id),
    beforeScore + SOCIAL_RULES.hearthFeastRelationGain,
  );

  // Combat Brotherhood (+10% defense & +10 morale when friend is in same squad)
  assert.equal(hasCombatBrotherhood(v1, [v1, v2], rels), true);
  assert.equal(hasCombatBrotherhood(v1, [v1, v3], rels), false);
  const soloProf = computeFighterCombatProfile(v1, 'shieldwall', false, 0, false, false);
  const broProf = computeFighterCombatProfile(v1, 'shieldwall', false, 0, false, true);
  assert.ok(broProf.defense > soloProf.defense);
  assert.equal(broProf.moraleBonus, SOCIAL_RULES.brotherhoodMoraleBonus);
  assert.equal(soloProf.moraleBonus, 0);

  // Death grief (-15 mood & 10 days, decrements daily)
  const married = marryCommonersPair({ ...base, relationships: rels }, v1.id, v2.id, 12);
  const afterDeath = applyMortalityAndReassign(
    married,
    married.villagers.filter((x) => x.id !== v2.id),
    [{ villager: v2, cause: 'freezing' }],
    13,
  );
  const survivor = afterDeath.villagers.find((x) => x.id === v1.id)!;
  assert.equal(survivor.spouseId, null);
  assert.equal(survivor.griefDaysLeft, SOCIAL_RULES.griefDaysOnLoss);
  assert.ok(survivor.needs.mood <= v1.needs.mood - 15);
  const nextDay = stepSocialRelationshipsDaily(afterDeath, 14, 'spring');
  assert.equal(nextDay.villagers.find((x) => x.id === v1.id)!.griefDaysLeft, SOCIAL_RULES.griefDaysOnLoss - 1);
});

test('v0.7.3: Commoner marriage, Mendelian childbirth, growth stages (0-5, 6-14, 15+), and role/military locks', () => {
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  let state = createInitialSettlement(map);
  const man = state.villagers.find((v) => v.gender === 'male' && v.estate === 'friling')!;
  const woman = state.villagers.find((v) => v.gender === 'female' && v.estate === 'friling' && v.id !== man.id)!;
  assert.ok(man && woman);

  state = {
    ...state,
    relationships: setRelationshipEdge(state.relationships, man.id, woman.id, 68, 20),
  };
  state = marryCommonersPair(state, man.id, woman.id, 20);
  const husband = state.villagers.find((v) => v.id === man.id)!;
  const wife = state.villagers.find((v) => v.id === woman.id)!;
  assert.equal(husband.spouseId, wife.id);
  assert.equal(wife.spouseId, husband.id);
  assert.equal(husband.homeId, wife.homeId);
  assert.equal(getRelationshipStatus(state.relationships, husband.id, wife.id), 'spouse');

  const born = spawnCommonerChild(state, wife, husband, husband, 1, 22, DEFAULT_MAP_SEED);
  state = born.settlement;
  const child = born.child;
  assert.equal(child.age, 0);
  assert.equal(child.fatherId, husband.id);
  assert.equal(child.motherId, wife.id);
  assert.ok(child.genes);
  assert.equal(computeWorkSpeedMultiplier(child, state.villagers, state.relationships), 0);
  assert.equal(isMilitiaEligible(child), false);
  assert.equal(promoteVillagerToRetainer(state, child.id, 22).ok, false);

  // Infant health drain is harsher (1.45x) than adult in freezing/starving condition
  const adultDrain = updateVillagerHealth({ ...husband, health: 100 }, 0, 0, 0.5, 'snowstorm', false, false);
  const infantDrain = updateVillagerHealth({ ...child, health: 100 }, 0, 0, 0.5, 'snowstorm', false, false);
  assert.ok(infantDrain.health < adultDrain.health);

  // Age child to 6 -> becomes youth (0.55x work, +2 inherited parent skill, still no militia)
  for (let y = 1; y <= 5; y += 1) {
    state = ageVillagersByOneYear(state, 1 + y, 180 * y);
  }
  const beforeYouthSkills = Object.values(state.villagers.find((v) => v.id === child.id)!.skills).reduce((s, n) => s + n, 0);
  state = ageVillagersByOneYear(state, 7, 180 * 6);
  const youth = state.villagers.find((v) => v.id === child.id)!;
  assert.equal(youth.age, 6);
  const totalSkills = Object.values(youth.skills).reduce((s, n) => s + n, 0);
  assert.equal(totalSkills, beforeYouthSkills + SOCIAL_RULES.youthSkillInheritBonus);
  assert.equal(isMilitiaEligible(youth), false);
  assert.equal(promoteVillagerToRetainer(state, youth.id, 1100).ok, false);
  const youthWork = computeWorkSpeedMultiplier(youth, [youth], state.relationships);
  assert.ok(youthWork > 0.45 && youthWork < 0.7);

  // Age youth to 15 -> adult eligible for militia and retinue
  for (let y = 7; y <= 15; y += 1) {
    state = ageVillagersByOneYear(state, 1 + y, 180 * y);
  }
  const adult = state.villagers.find((v) => v.id === child.id)!;
  assert.equal(adult.age, 15);
  assert.equal(isMilitiaEligible(adult), true);
  assert.equal(promoteVillagerToRetainer(state, adult.id, 2700).ok, true);
});

test('v0.7.3: Infidelity, secret/exposed bastards, inbreeding coeff, genealogy death archival, and save migration', () => {
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  let state = createInitialSettlement(map);

  // First devTriggerInfidelityEvent spawns secret bastard with lover as biologicalFatherId
  state = devTriggerInfidelityEvent(state, 2, 45, DEFAULT_MAP_SEED);
  const secretBastard = state.villagers.find((v) => v.isBastard && v.isSecretBastard)!;
  assert.ok(secretBastard);
  assert.ok(secretBastard.biologicalFatherId && secretBastard.biologicalFatherId !== secretBastard.fatherId);

  // Second devTriggerInfidelityEvent exposes secret bastard and creates rival / blood_enemy edges
  state = devTriggerInfidelityEvent(state, 2, 46, DEFAULT_MAP_SEED);
  const exposed = state.villagers.find((v) => v.id === secretBastard.id)!;
  assert.equal(exposed.isSecretBastard, false);
  assert.equal(state.genealogy?.[exposed.id]?.isSecretBastard, false);
  assert.equal(
    getRelationshipStatus(state.relationships, exposed.fatherId!, exposed.biologicalFatherId!),
    'blood_enemy',
  );
  assert.equal(
    getRelationshipStatus(state.relationships, exposed.fatherId!, exposed.motherId!),
    'rival',
  );

  // Close-kinship inbreeding coefficient (full siblings => 0.25)
  const [p1, p2] = state.villagers;
  const sib1 = spawnCommonerChild(state, p2, p1, p1, 3, 90, DEFAULT_MAP_SEED);
  const sib2 = spawnCommonerChild(sib1.settlement, p2, p1, p1, 3, 91, DEFAULT_MAP_SEED + 1);
  assert.equal(computeInbreedingCoeff(sib1.child.id, sib2.child.id, sib2.settlement.genealogy), 0.25);

  // Death archival records deathYear & deathCause in settlement.genealogy
  const archived = appendClanChronicleAndDeath(sib2.settlement, sib1.child, 'Погиб в бою', {
    dayNumber: 541,
    cause: 'Погиб в бою',
  });
  assert.equal(archived.genealogy?.[sib1.child.id]?.deathYear, 4);
  assert.equal(archived.genealogy?.[sib1.child.id]?.deathCause, 'Погиб в бою');

  // Legacy migration & infant save roundtrip (age=3 stays 3, missing relationships auto-seeded)
  const withInfant = {
    ...archived,
    villagers: archived.villagers.map((v, idx) => (idx === 0 ? { ...v, age: 3 } : v)),
  };
  const payload = serializeSavePayload({
    version: SAVE_SCHEMA_VERSION,
    savedAtIso: new Date().toISOString(),
    mapSeed: DEFAULT_MAP_SEED,
    biomeId: DEFAULT_BIOME_ID,
    totalTicks: 100,
    lastProcessedDay: 2,
    lastMealSlot: 0,
    speed: 1,
    settlement: { ...withInfant, relationships: undefined },
  });
  const parsed = deserializeSavePayload(payload)!;
  assert.ok(parsed);
  assert.equal(parsed.settlement.villagers[0].age, 3);
  assert.ok(parsed.settlement.relationships && Object.keys(parsed.settlement.relationships).length > 0);
  const stepped = stepSocialAndFamiliesDaily(map, parsed.settlement, 'spring', 45, 1, DEFAULT_MAP_SEED);
  assert.ok(stepped.villagers.length >= parsed.settlement.villagers.length);
});
