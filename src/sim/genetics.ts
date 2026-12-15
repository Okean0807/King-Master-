import {
  BUILD_DOMINANCE,
  EYE_COLOR_DOMINANCE,
  EYE_SHAPE_DOMINANCE,
  FACE_SHAPE_DOMINANCE,
  HAIR_COLOR_DOMINANCE,
  NOSE_TYPE_DOMINANCE,
  RARE_GENETIC_TRAIT_ORDER,
  resolveDominantAllele,
  type AllelePair,
  type BuildAllele,
  type EyeColorAllele,
  type EyeShapeAllele,
  type FaceShapeAllele,
  type HairColorAllele,
  type NoseTypeAllele,
  type RareGeneticTraitId,
  type VillagerGenes,
  type VillagerPhenotype,
} from '../data/geneticsConfig';
import { SKILL_ORDER, type SkillId } from '../data/villagersConfig';

export function hashGeneticsSeed(key: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createDeterministicRng(seedKey: string): () => number {
  let state = (hashGeneticsSeed(seedKey) || 1) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
}

function closestAllele<T extends string>(
  raw: string | undefined,
  dominance: readonly T[],
  rng: () => number,
): T {
  if (raw && (dominance as readonly string[]).includes(raw)) return raw as T;
  return pick(dominance, rng);
}

function makePairWithDominant<T extends string>(
  dominantTarget: T,
  dominance: readonly T[],
  rng: () => number,
): AllelePair<T> {
  const idx = dominance.indexOf(dominantTarget);
  if (idx < 0) {
    return { a: pick(dominance, rng), b: pick(dominance, rng) };
  }
  const recessivePool = dominance.slice(idx);
  const b = pick(recessivePool, rng);
  return rng() < 0.5 ? { a: dominantTarget, b } : { a: b, b: dominantTarget };
}

export function resolvePhenotypeFromGenes(genes: VillagerGenes): VillagerPhenotype {
  return {
    faceShape: resolveDominantAllele(genes.faceShape, FACE_SHAPE_DOMINANCE),
    noseType: resolveDominantAllele(genes.noseType, NOSE_TYPE_DOMINANCE),
    eyeShape: resolveDominantAllele(genes.eyeShape, EYE_SHAPE_DOMINANCE),
    eyeColor: resolveDominantAllele(genes.eyeColor, EYE_COLOR_DOMINANCE),
    hairColor: resolveDominantAllele(genes.hairColor, HAIR_COLOR_DOMINANCE),
    build: resolveDominantAllele(genes.build, BUILD_DOMINANCE),
  };
}

export function generateVillagerGenes(
  seedKey: string,
  hints?: {
    readonly build?: BuildAllele;
    readonly hairColor?: string;
    readonly eyeColor?: string;
    readonly dominantSkill?: SkillId;
  },
): VillagerGenes {
  const rng = createDeterministicRng(`genes:${seedKey}`);
  const faceShape: AllelePair<FaceShapeAllele> = {
    a: pick(FACE_SHAPE_DOMINANCE, rng),
    b: pick(FACE_SHAPE_DOMINANCE, rng),
  };
  const noseType: AllelePair<NoseTypeAllele> = {
    a: pick(NOSE_TYPE_DOMINANCE, rng),
    b: pick(NOSE_TYPE_DOMINANCE, rng),
  };
  const eyeShape: AllelePair<EyeShapeAllele> = {
    a: pick(EYE_SHAPE_DOMINANCE, rng),
    b: pick(EYE_SHAPE_DOMINANCE, rng),
  };
  const eyeColor: AllelePair<EyeColorAllele> = hints?.eyeColor
    ? makePairWithDominant(closestAllele(hints.eyeColor, EYE_COLOR_DOMINANCE, rng), EYE_COLOR_DOMINANCE, rng)
    : { a: pick(EYE_COLOR_DOMINANCE, rng), b: pick(EYE_COLOR_DOMINANCE, rng) };
  const hairColor: AllelePair<HairColorAllele> = hints?.hairColor
    ? makePairWithDominant(closestAllele(hints.hairColor, HAIR_COLOR_DOMINANCE, rng), HAIR_COLOR_DOMINANCE, rng)
    : { a: pick(HAIR_COLOR_DOMINANCE, rng), b: pick(HAIR_COLOR_DOMINANCE, rng) };
  const build: AllelePair<BuildAllele> = hints?.build
    ? makePairWithDominant(hints.build, BUILD_DOMINANCE, rng)
    : { a: pick(BUILD_DOMINANCE, rng), b: pick(BUILD_DOMINANCE, rng) };

  const skillAptitudes = {} as Record<SkillId, number>;
  for (const sk of SKILL_ORDER) {
    const base = sk === hints?.dominantSkill ? 2 : 0;
    skillAptitudes[sk] = Math.min(3, base + Math.floor(rng() * 3));
  }

  const rareTraits: RareGeneticTraitId[] = [];
  if (rng() < 0.1) {
    rareTraits.push(pick(RARE_GENETIC_TRAIT_ORDER, rng));
  }

  return {
    faceShape,
    noseType,
    eyeShape,
    eyeColor,
    hairColor,
    build,
    skillAptitudes,
    rareTraits,
  };
}

function inheritPair<T extends string>(
  father: AllelePair<T>,
  mother: AllelePair<T>,
  rng: () => number,
): AllelePair<T> {
  return {
    a: rng() < 0.5 ? father.a : father.b,
    b: rng() < 0.5 ? mother.a : mother.b,
  };
}

export function inheritGenes(
  fatherGenes: VillagerGenes,
  motherGenes: VillagerGenes,
  rng: () => number,
): VillagerGenes {
  const skillAptitudes = {} as Record<SkillId, number>;
  for (const sk of SKILL_ORDER) {
    const avg = (fatherGenes.skillAptitudes[sk] + motherGenes.skillAptitudes[sk]) * 0.5;
    const roll = rng();
    const mut = roll < 0.18 ? -1 : roll > 0.8 ? 1 : 0;
    skillAptitudes[sk] = Math.max(0, Math.min(3, Math.round(avg) + mut));
  }

  const inheritedRare = new Set<RareGeneticTraitId>();
  const parentRare = new Set<RareGeneticTraitId>([
    ...fatherGenes.rareTraits,
    ...motherGenes.rareTraits,
  ]);
  for (const trait of parentRare) {
    const fromBoth = fatherGenes.rareTraits.includes(trait) && motherGenes.rareTraits.includes(trait);
    if (rng() < (fromBoth ? 0.72 : 0.42)) {
      inheritedRare.add(trait);
    }
  }
  if (inheritedRare.size === 0 && rng() < 0.03) {
    inheritedRare.add(pick(RARE_GENETIC_TRAIT_ORDER, rng));
  }

  return {
    faceShape: inheritPair(fatherGenes.faceShape, motherGenes.faceShape, rng),
    noseType: inheritPair(fatherGenes.noseType, motherGenes.noseType, rng),
    eyeShape: inheritPair(fatherGenes.eyeShape, motherGenes.eyeShape, rng),
    eyeColor: inheritPair(fatherGenes.eyeColor, motherGenes.eyeColor, rng),
    hairColor: inheritPair(fatherGenes.hairColor, motherGenes.hairColor, rng),
    build: inheritPair(fatherGenes.build, motherGenes.build, rng),
    skillAptitudes,
    rareTraits: Array.from(inheritedRare),
  };
}

export function hasRareGeneticTrait(
  genes: VillagerGenes | undefined,
  trait: RareGeneticTraitId,
): boolean {
  return Boolean(genes?.rareTraits.includes(trait));
}

export function isValidVillagerGenes(raw: unknown): raw is VillagerGenes {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const g = raw as Partial<VillagerGenes>;
  return Boolean(
    g.faceShape?.a && g.faceShape?.b &&
    g.noseType?.a && g.noseType?.b &&
    g.eyeShape?.a && g.eyeShape?.b &&
    g.eyeColor?.a && g.eyeColor?.b &&
    g.hairColor?.a && g.hairColor?.b &&
    g.build?.a && g.build?.b &&
    g.skillAptitudes &&
    Array.isArray(g.rareTraits),
  );
}
