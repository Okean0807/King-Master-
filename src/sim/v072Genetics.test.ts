import assert from 'node:assert/strict';
import test from 'node:test';
import type { VillagerGenes } from '../data/geneticsConfig';
import { DEFAULT_MAP_SEED } from '../data/worldConfig';
import { computeFighterCombatProfile, finalizeRaidBattle } from './combatAuto';
import { executeDynastyMarriage, spawnDevHeirState } from './dynasty';
import { createChildMember } from './dynastyMarriage';
import { createDeterministicRng, inheritGenes, resolvePhenotypeFromGenes } from './genetics';
import { generateWorldMap } from './mapGen';
import { stepSettlerImmigration } from './progression';
import { spawnRaidState } from './raids';
import { createInitialSettlement, type SettlementState } from './settlement';
import { applyMortalityAndReassign } from './survival';
import { computeWorkSpeedMultiplier, stepSingleVillagerNeeds } from './villagerNeeds';
import type { Villager } from './villagers';

test('v0.7.2 genetics: Mendelian allele inheritance respects dominance, aptitudes, and rare traits', () => {
  const fatherGenes: VillagerGenes = {
    faceShape: { a: 'square', b: 'square' }, // homozygous dominant square
    noseType: { a: 'aquiline', b: 'straight' },
    eyeShape: { a: 'stern', b: 'wide' },
    eyeColor: { a: '#3c2a1d', b: '#46637a' },
    hairColor: { a: '#2f241c', b: '#a98548' },
    build: { a: 'stocky', b: 'lean' },
    skillAptitudes: { farming: 2, craft: 1, hunting: 3, smithing: 0, combat: 3 },
    rareTraits: ['bogatyr'],
  };
  const motherGenes: VillagerGenes = {
    faceShape: { a: 'sharp', b: 'sharp' }, // homozygous recessive sharp
    noseType: { a: 'straight', b: 'straight' },
    eyeShape: { a: 'wide', b: 'wide' },
    eyeColor: { a: '#46637a', b: '#46637a' },
    hairColor: { a: '#a98548', b: '#a98548' },
    build: { a: 'lean', b: 'lean' },
    skillAptitudes: { farming: 2, craft: 1, hunting: 3, smithing: 0, combat: 3 },
    rareTraits: ['bogatyr'],
  };

  let sawBogatyr = false;
  for (let i = 0; i < 10; i += 1) {
    const child = inheritGenes(fatherGenes, motherGenes, createDeterministicRng(`mendel:${i}`));
    const phenotype = resolvePhenotypeFromGenes(child);
    // Square is dominant over sharp -> all children of square/square x sharp/sharp express square face
    assert.equal(phenotype.faceShape, 'square');
    assert.ok(child.faceShape.a === 'square' && child.faceShape.b === 'sharp');
    assert.ok(child.skillAptitudes.combat >= 2 && child.skillAptitudes.hunting >= 2);
    if (child.rareTraits.includes('bogatyr')) sawBogatyr = true;
  }
  assert.equal(sawBogatyr, true, 'both parents having bogatyr frequently passes bogatyr to offspring');
});

test('v0.7.2 clans & genealogy: starting villagers, immigrants & dynasty heirs get clans, 2 ancestor generations & inherited genes', () => {
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  const s = createInitialSettlement(map);

  assert.ok(s.clans && Object.keys(s.clans).length >= 3, 'starting clans created');
  assert.ok(s.genealogy && Object.keys(s.genealogy).length >= s.villagers.length * 3, '2 ancestor generations created');

  for (const v of s.villagers) {
    assert.ok(v.clanId && s.clans[v.clanId], `villager ${v.id} belongs to clan`);
    assert.ok(v.genes, `villager ${v.id} has genes`);
    assert.ok(v.fatherId && v.motherId, `villager ${v.id} has parents`);
    const father = s.genealogy[v.fatherId];
    assert.ok(father && father.parentIds.length === 2, `villager ${v.id} has grandparents in genealogy`);
  }

  // Dynasty marriage + child birth uses inheritGenes
  assert.ok(s.dynasty?.ruler.genes, 'dynasty ruler has genes');
  const cand = s.dynasty!.candidates[0];
  const married = executeDynastyMarriage(s, cand.id, 1, 5);
  assert.equal(married.ok, true);
  assert.ok(married.settlement.dynasty?.spouse?.genes, 'married spouse has genes');
  const born = createChildMember(married.settlement.dynasty!, 99);
  assert.ok(born.child.genes && born.child.fatherId === married.settlement.dynasty!.ruler.id);
  const withHeir = spawnDevHeirState(married.settlement, 99, 1, 6);
  assert.ok(withHeir.dynasty!.children[0].genes);

  // Immigrant arrival gets clan + ancestors
  const readyForImm: SettlementState = {
    ...s,
    daysSinceLastImmigration: 99,
    villagers: s.villagers.slice(0, 6),
    population: 6,
  };
  const afterImm = stepSettlerImmigration(map, readyForImm, 30);
  const immigrant = afterImm.villagers[afterImm.villagers.length - 1];
  assert.ok(immigrant.clanId && afterImm.clans?.[immigrant.clanId] && immigrant.genes && immigrant.fatherId);
});

test('v0.7.2 rare traits & clan chronicle: bogatyr/sharp_eye/longevous affect gameplay & deaths log into genealogy', () => {
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  const s = createInitialSettlement(map);
  const baseV: Villager = {
    ...s.villagers[0],
    role: 'hunter',
    equipment: { weapon: 'bow', shield: null, armor: null, helmet: null },
    genes: { ...s.villagers[0].genes!, rareTraits: [] },
  };
  const bogatyrV: Villager = { ...baseV, equipment: { ...baseV.equipment, weapon: 'sword' }, genes: { ...baseV.genes!, rareTraits: ['bogatyr'] } };
  const sharpV: Villager = { ...baseV, genes: { ...baseV.genes!, rareTraits: ['sharp_eye'] } };
  const longV: Villager = { ...baseV, genes: { ...baseV.genes!, rareTraits: ['longevous'] } };

  assert.ok(
    computeFighterCombatProfile(bogatyrV, 'charge', false, 0, false).attack >
      computeFighterCombatProfile({ ...bogatyrV, genes: baseV.genes }, 'charge', false, 0, false).attack,
    'bogatyr increases melee attack',
  );
  assert.ok(
    computeFighterCombatProfile(sharpV, 'volley', false, 0, false).attack >
      computeFighterCombatProfile(baseV, 'volley', false, 0, false).attack,
    'sharp_eye increases ranged attack',
  );
  assert.ok(computeWorkSpeedMultiplier(sharpV) > computeWorkSpeedMultiplier(baseV), 'sharp_eye boosts hunter speed');
  const coldBase = stepSingleVillagerNeeds(baseV, 'winter', 'working', false, true, false, false, 0.25, 0, 1, 1, 'snowstorm', false);
  const coldLong = stepSingleVillagerNeeds(longV, 'winter', 'working', false, true, false, false, 0.25, 0, 1, 1, 'snowstorm', false);
  assert.ok(coldLong.warmth > coldBase.warmth, 'longevous reduces cold warmth drain');

  // Death records into genealogy & clan chronicle
  const target = s.villagers[1];
  const afterMort = applyMortalityAndReassign(
    s,
    s.villagers.filter((v) => v.id !== target.id),
    [{ villager: target, cause: 'freezing' }],
    42,
  );
  assert.ok(afterMort.genealogy?.[target.id]?.deathCause?.includes('Замёрз'));
  assert.ok(afterMort.clans?.[target.clanId!]?.chronicle.some((l) => l.includes('погиб от мороза')));

  // Combat death logs into genealogy too
  const target2 = s.villagers[2];
  const dummyRaid = spawnRaidState(map, s, 'bandits', 50).settlement.activeRaid!;
  const afterCombat = finalizeRaidBattle(s, dummyRaid, 'auto', 'victory', 50, 3, 0, new Set([target2.id]), new Set(), []);
  assert.ok(afterCombat.genealogy?.[target2.id]?.deathCause?.includes('Пал в бою'));
});
