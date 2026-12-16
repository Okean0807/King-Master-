import {
  SAXON_NOBLE_FEMALE_NAMES,
  SAXON_NOBLE_MALE_NAMES,
  type DynastyTraitId,
} from '../data/dynastyConfig';
import { createDeterministicRng, generateVillagerGenes, inheritGenes, resolvePhenotypeFromGenes } from './genetics';
import { nextDynastyRand, type DynastyMember, type DynastyState } from './dynastyTypes';

export function createChildMember(
  dynasty: DynastyState,
  seed: number,
  forceSon = false,
): { readonly child: DynastyMember; readonly rngCounter: number } {
  let c = dynasty.rngCounter;
  const rGen = nextDynastyRand(seed + 13, c); c = rGen.nextCounter;
  const gender: 'male' | 'female' = forceSon ? 'male' : (rGen.value < 0.62 ? 'male' : 'female');
  const rName = nextDynastyRand(seed + 29, c); c = rName.nextCounter;
  const pool = gender === 'male' ? SAXON_NOBLE_MALE_NAMES : SAXON_NOBLE_FEMALE_NAMES;
  const existing = new Set([dynasty.ruler.name, ...dynasty.children.map((ch) => ch.name)]);
  let name = pool[Math.floor(rName.value * pool.length)] ?? (gender === 'male' ? 'Герман' : 'Ида');
  if (existing.has(name)) {
    name = pool.find((n) => !existing.has(n)) ?? `${name} Младший`;
  }

  const isMesalliance = dynasty.spouse ? dynasty.spouse.estate !== 'edeling' : false;
  const inheritedTraits: DynastyTraitId[] = [];
  if (!isMesalliance) {
    const parentPool = [...dynasty.ruler.traits, ...(dynasty.spouse?.traits ?? [])].filter((t) => t !== 'sickly');
    const rTrait = nextDynastyRand(seed + 47, c); c = rTrait.nextCounter;
    if (parentPool.length > 0 && rTrait.value < 0.65) {
      inheritedTraits.push(parentPool[Math.floor(rTrait.value * parentPool.length)] ?? 'noble_blood');
    }
  }

  const fatherGenes = dynasty.ruler.genes ?? generateVillagerGenes(`dyn:${dynasty.ruler.id}`);
  const motherGenes = dynasty.spouse?.genes ?? generateVillagerGenes(`dyn-sp:${dynasty.spouse?.id ?? seed}`);
  const childGenes = inheritGenes(fatherGenes, motherGenes, createDeterministicRng(`child:${seed}:${c}`));
  const phenotype = resolvePhenotypeFromGenes(childGenes);

  const child: DynastyMember = {
    id: `child-${dynasty.generation}-${dynasty.children.length + 1}-${c}`,
    name,
    clanName: dynasty.houseName,
    gender,
    age: 0,
    estate: 'edeling',
    alive: true,
    relation: 'child',
    traits: inheritedTraits,
    stats: { combat: 1, craft: 1, farming: 1, diplomacy: 1, stewardship: 1 },
    mentorPath: null,
    mentorCompleted: false,
    illegitimate: isMesalliance,
    inClergy: false,
    retinueCommander: false,
    hairColor: phenotype.hairColor,
    tunicColor: '#5c402c',
    cloakColor: '#6f2e28',
    hasBeard: false,
    clanId: dynasty.ruler.clanId,
    fatherId: dynasty.ruler.id,
    motherId: dynasty.spouse?.id ?? null,
    genes: childGenes,
  };
  return { child, rngCounter: c };
}
