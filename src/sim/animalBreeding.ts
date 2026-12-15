import {
  ANIMAL_SPECIES_CONFIG,
  ANIMAL_TRAITS_CONFIG,
  BREEDING_RULES,
  type AnimalFacility,
  type AnimalSex,
  type AnimalSpeciesId,
  type AnimalStage,
  type AnimalTraitId,
} from '../data/breedingConfig';
import { DOG_NAMES, type DogTypeId } from '../data/dogsConfig';
import { LIVESTOCK_CONFIG, LIVESTOCK_ORDER, type LivestockSpeciesId } from '../data/livestockConfig';
import { round2 } from './economyHelpers';
import type { DogInstance } from './kennel';
import type { LivestockHerd } from './livestock';
import type { BuildingInstance, SettlementState } from './settlement';

export interface AnimalRecord {
  readonly id: string;
  readonly species: AnimalSpeciesId;
  readonly sex: AnimalSex;
  readonly ageDays: number;
  readonly stage: AnimalStage;
  readonly traits: readonly AnimalTraitId[];
  readonly parentIds?: readonly [string, string];
  readonly trainingProgress: number;
  readonly pedigreeQuality: 1 | 2 | 3;
  readonly trainingTarget?: 'warhorse' | 'hunting' | 'war' | null;
  readonly dogRole?: DogTypeId;
  readonly squadId?: string | null;
  readonly name?: string;
  readonly lastBreedDay?: number;
  readonly hungryDays?: number;
}

export interface AnimalTraitBonuses {
  readonly dairyBonusMult: number;
  readonly woolBonusMult: number;
  readonly draftTraitMult: number;
  readonly caravanSpeedMult: number;
  readonly winterFodderMult: number;
  readonly warhorseCount: number;
  readonly warhorsePower: number;
  readonly trackerCount: number;
  readonly wolfhoundCount: number;
  readonly fierceCount: number;
}

export function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function getStableHorseCapacity(buildings: readonly BuildingInstance[]): number {
  let count = 0;
  for (const b of buildings) {
    if (b.typeId === 'stable' && b.status === 'completed') count += 1;
  }
  return count * BREEDING_RULES.stableHorseCapacity;
}

export function getStableHorseCount(animals: readonly AnimalRecord[]): number {
  return animals.filter((a) => a.species === 'work_horse' || a.species === 'warhorse').length;
}

export function getAnimalFacility(species: AnimalSpeciesId, hasStable = true): AnimalFacility {
  if (species === 'dog') return 'kennel';
  if (species === 'warhorse') return 'stable';
  if (species === 'work_horse') return hasStable ? 'stable' : 'barn';
  return 'barn';
}

export function computeStageForAge(species: AnimalSpeciesId, ageDays: number): AnimalStage {
  const cfg = ANIMAL_SPECIES_CONFIG[species];
  if (ageDays < cfg.growDays) return 'young';
  if (ageDays >= cfg.oldAgeDays) return 'old';
  return 'adult';
}

export function rollAnimalTraits(species: AnimalSpeciesId, seed: number, count = 1): readonly AnimalTraitId[] {
  const pool = ANIMAL_SPECIES_CONFIG[species].traitPool;
  if (pool.length === 0) return [];
  const first = pool[Math.floor(hash01(seed + 3) * pool.length) % pool.length];
  if (count <= 1 || pool.length === 1 || hash01(seed + 19) > 0.38) return [first];
  const rest = pool.filter((t) => t !== first);
  const second = rest[Math.floor(hash01(seed + 41) * rest.length) % rest.length];
  return second ? [first, second] : [first];
}

export function nextAnimalId(animals: readonly AnimalRecord[], prefix = 'an'): string {
  let maxNum = 0;
  for (const a of animals) {
    const tail = a.id.split('-').pop() ?? '';
    const n = Number.parseInt(tail, 10);
    if (Number.isFinite(n) && n > maxNum) maxNum = n;
  }
  return `${prefix}-${maxNum + 1}`;
}

export function createAnimalRecord(
  id: string,
  species: AnimalSpeciesId,
  sex: AnimalSex,
  stage: AnimalStage,
  seed: number,
  opts?: {
    readonly traits?: readonly AnimalTraitId[];
    readonly parentIds?: readonly [string, string];
    readonly pedigreeQuality?: 1 | 2 | 3;
    readonly dogRole?: DogTypeId;
    readonly squadId?: string | null;
    readonly name?: string;
    readonly trainingProgress?: number;
    readonly trainingTarget?: 'warhorse' | 'hunting' | 'war' | null;
  },
): AnimalRecord {
  const cfg = ANIMAL_SPECIES_CONFIG[species];
  const ageDays = stage === 'young' ? 0 : stage === 'old' ? cfg.oldAgeDays : cfg.growDays;
  const traits = opts?.traits ?? rollAnimalTraits(species, seed, hash01(seed + 71) < 0.35 ? 2 : 1);
  const quality: 1 | 2 | 3 = opts?.pedigreeQuality ?? (traits.length >= 2 ? 2 : 1);
  return {
    id,
    species,
    sex,
    ageDays,
    stage,
    traits,
    parentIds: opts?.parentIds,
    trainingProgress: opts?.trainingProgress ?? (species === 'warhorse' ? 100 : 0),
    pedigreeQuality: quality,
    trainingTarget: opts?.trainingTarget ?? null,
    dogRole: opts?.dogRole,
    squadId: opts?.squadId ?? null,
    name: opts?.name,
    hungryDays: 0,
  };
}

export function livestockKeyToAnimalSpecies(sp: LivestockSpeciesId): AnimalSpeciesId {
  return sp === 'horse' ? 'work_horse' : sp;
}

export function syncHerdAndDogsFromAnimals(
  animals: readonly AnimalRecord[],
  prevDogs: readonly DogInstance[] = [],
): { readonly livestock: LivestockHerd; readonly dogs: readonly DogInstance[] } {
  const herd: LivestockHerd = { chickens: 0, sheep: 0, pig: 0, cow: 0, ox: 0, horse: 0 };
  const dogs: DogInstance[] = [];
  const prevDogMap = new Map(prevDogs.map((d) => [d.id, d]));

  for (const a of animals) {
    if (a.species === 'dog') {
      const old = prevDogMap.get(a.id);
      const role: DogTypeId = a.dogRole ?? old?.type ?? (a.trainingTarget === 'war' ? 'war' : 'hunting');
      const pool = DOG_NAMES[role];
      dogs.push({
        id: a.id,
        type: role,
        name: a.name ?? old?.name ?? pool[dogs.length % pool.length],
        squadId: a.squadId ?? old?.squadId ?? null,
        hungryDays: a.hungryDays ?? old?.hungryDays ?? 0,
      });
    } else if (a.species === 'work_horse') {
      herd.horse += 1;
    } else if (a.species !== 'warhorse') {
      herd[a.species] += 1;
    }
  }
  return { livestock: herd, dogs };
}

export function convertLegacyToAnimals(
  livestock: Readonly<LivestockHerd>,
  dogs: readonly DogInstance[],
  seed = 101,
  existing: readonly AnimalRecord[] = [],
): readonly AnimalRecord[] {
  const list = [...existing];
  let idx = list.length + 1;
  for (const sp of LIVESTOCK_ORDER) {
    const animalSp = livestockKeyToAnimalSpecies(sp);
    const have = list.filter((a) => a.species === animalSp).length;
    const need = Math.max(0, (livestock[sp] ?? 0) - have);
    for (let i = 0; i < need; i += 1) {
      const sex: AnimalSex = (idx + i) % 2 === 0 ? 'male' : 'female';
      list.push(createAnimalRecord(nextAnimalId(list, 'an'), animalSp, sex, 'adult', seed + idx * 17 + i));
      idx += 1;
    }
  }
  const existingDogIds = new Set(list.filter((a) => a.species === 'dog').map((a) => a.id));
  for (let i = 0; i < dogs.length; i += 1) {
    const d = dogs[i];
    if (existingDogIds.has(d.id)) continue;
    const sex: AnimalSex = (idx + i) % 2 === 0 ? 'male' : 'female';
    list.push(
      createAnimalRecord(d.id, 'dog', sex, 'adult', seed + idx * 29 + i, {
        dogRole: d.type,
        squadId: d.squadId,
        name: d.name,
        trainingTarget: d.type,
      }),
    );
    idx += 1;
  }
  return list;
}

export function normalizeAnimalRecords(
  raw: unknown,
  livestock: Readonly<LivestockHerd>,
  dogs: readonly DogInstance[],
  seed = 101,
): readonly AnimalRecord[] {
  if (!Array.isArray(raw)) {
    return convertLegacyToAnimals(livestock, dogs, seed);
  }
  const validSpecies = new Set<string>(Object.keys(ANIMAL_SPECIES_CONFIG));
  const validTraits = new Set<string>(Object.keys(ANIMAL_TRAITS_CONFIG));
  const out: AnimalRecord[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.id !== 'string' || typeof rec.species !== 'string' || !validSpecies.has(rec.species)) continue;
    const species = rec.species as AnimalSpeciesId;
    const sex: AnimalSex = rec.sex === 'female' ? 'female' : 'male';
    const ageDays = typeof rec.ageDays === 'number' && Number.isFinite(rec.ageDays) ? Math.max(0, Math.floor(rec.ageDays)) : 45;
    const stage: AnimalStage = rec.stage === 'young' || rec.stage === 'old' ? rec.stage : computeStageForAge(species, ageDays);
    const traits = Array.isArray(rec.traits)
      ? rec.traits.filter((t): t is AnimalTraitId => typeof t === 'string' && validTraits.has(t)).slice(0, 2)
      : [];
    const pq = rec.pedigreeQuality === 3 ? 3 : rec.pedigreeQuality === 2 ? 2 : 1;
    out.push({
      id: rec.id,
      species,
      sex,
      ageDays,
      stage,
      traits,
      parentIds: Array.isArray(rec.parentIds) && rec.parentIds.length === 2 ? [String(rec.parentIds[0]), String(rec.parentIds[1])] : undefined,
      trainingProgress: typeof rec.trainingProgress === 'number' && Number.isFinite(rec.trainingProgress) ? Math.max(0, Math.min(100, rec.trainingProgress)) : 0,
      pedigreeQuality: pq,
      trainingTarget: rec.trainingTarget === 'warhorse' || rec.trainingTarget === 'hunting' || rec.trainingTarget === 'war' ? rec.trainingTarget : null,
      dogRole: rec.dogRole === 'war' || rec.dogRole === 'hunting' ? rec.dogRole : undefined,
      squadId: typeof rec.squadId === 'string' ? rec.squadId : null,
      name: typeof rec.name === 'string' ? rec.name : undefined,
      lastBreedDay: typeof rec.lastBreedDay === 'number' && Number.isFinite(rec.lastBreedDay) ? rec.lastBreedDay : undefined,
      hungryDays: typeof rec.hungryDays === 'number' && Number.isFinite(rec.hungryDays) ? Math.max(0, Math.floor(rec.hungryDays)) : 0,
    });
  }
  return out;
}

export function getAnimalTraitBonuses(animals: readonly AnimalRecord[] | undefined): AnimalTraitBonuses {
  if (!animals || animals.length === 0) {
    return {
      dairyBonusMult: 1, woolBonusMult: 1, draftTraitMult: 1, caravanSpeedMult: 1,
      winterFodderMult: 1, warhorseCount: 0, warhorsePower: 0, trackerCount: 0, wolfhoundCount: 0, fierceCount: 0,
    };
  }
  let highMilk = 0; let fineWool = 0; let heavyDraft = 0; let hardy = 0;
  let horses = 0; let swiftHorses = 0; let warhorses = 0; let mightyWarhorses = 0;
  let trackers = 0; let wolfhounds = 0; let fierceDogs = 0;
  for (const a of animals) {
    if (a.stage === 'young') continue;
    const has = (t: AnimalTraitId) => a.traits.includes(t);
    if ((a.species === 'cow' || a.species === 'sheep') && has('high_milk')) highMilk += 1;
    if (a.species === 'sheep' && has('fine_wool')) fineWool += 1;
    if ((a.species === 'ox' || a.species === 'work_horse') && has('heavy_draft')) heavyDraft += 1;
    if (has('hardy')) hardy += 1;
    if (a.species === 'work_horse' || a.species === 'warhorse') {
      horses += 1;
      if (has('swift')) swiftHorses += 1;
    }
    if (a.species === 'warhorse') {
      warhorses += 1;
      if (has('mighty')) mightyWarhorses += 1;
    }
    if (a.species === 'dog') {
      if (has('tracker')) trackers += 1;
      if (has('wolfhound')) wolfhounds += 1;
      if (has('fierce')) fierceDogs += 1;
    }
  }
  const hardyShare = hardy / Math.max(1, animals.length);
  return {
    dairyBonusMult: highMilk > 0 ? 1.3 : 1,
    woolBonusMult: fineWool > 0 ? 1.4 : 1,
    draftTraitMult: Math.min(1.15, 1 + heavyDraft * 0.08),
    caravanSpeedMult: horses > 0 ? (swiftHorses > 0 ? 1 + BREEDING_RULES.caravanSwiftBonus : 1 + BREEDING_RULES.caravanHorseBonus) : 1,
    winterFodderMult: round2(1 - hardyShare * 0.2),
    warhorseCount: warhorses,
    warhorsePower: warhorses * BREEDING_RULES.warhorseBasePower + mightyWarhorses * BREEDING_RULES.warhorseBasePower * BREEDING_RULES.warhorseMightyBonus,
    trackerCount: trackers,
    wolfhoundCount: wolfhounds,
    fierceCount: fierceDogs,
  };
}

export function getCaravanHorseSpeedMult(settlement?: Pick<SettlementState, 'animals' | 'livestock'>): number {
  if (!settlement) return 1;
  const animals = settlement.animals;
  if (animals && animals.length > 0) return getAnimalTraitBonuses(animals).caravanSpeedMult;
  return (settlement.livestock?.horse ?? 0) > 0 ? 1 + BREEDING_RULES.caravanHorseBonus : 1;
}

export function getAnimalWinterFodderNeed(animals: readonly AnimalRecord[] | undefined, legacyHerd: Readonly<LivestockHerd>): { readonly hayKg: number; readonly grainKg: number } {
  if (!animals || animals.length === 0) {
    let hayKg = 0; let grainKg = 0;
    for (const sp of LIVESTOCK_ORDER) {
      hayKg += (legacyHerd[sp] ?? 0) * LIVESTOCK_CONFIG[sp].winterHayKg;
      grainKg += (legacyHerd[sp] ?? 0) * LIVESTOCK_CONFIG[sp].winterGrainKg;
    }
    return { hayKg: round2(hayKg), grainKg: round2(grainKg) };
  }
  let hay = 0; let grain = 0;
  for (const a of animals) {
    const cfg = ANIMAL_SPECIES_CONFIG[a.species];
    const mult = (a.stage === 'young' ? 0.5 : 1) * (a.traits.includes('hardy') ? 0.8 : 1);
    hay += cfg.winterHayKg * mult;
    grain += cfg.winterGrainKg * mult;
  }
  return { hayKg: round2(hay), grainKg: round2(grain) };
}

export { stepAnimalBreedingDaily } from './animalBreedingStep';
