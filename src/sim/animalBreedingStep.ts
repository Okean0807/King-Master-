import {
  ANIMAL_SPECIES_CONFIG,
  BREEDING_RULES,
  type AnimalSex,
  type AnimalSpeciesId,
  type AnimalTraitId,
} from '../data/breedingConfig';
import { LIVESTOCK_RULES } from '../data/livestockConfig';
import type { SeasonId } from '../data/worldConfig';
import {
  computeStageForAge,
  convertLegacyToAnimals,
  createAnimalRecord,
  getAnimalFacility,
  getStableHorseCapacity,
  hash01,
  nextAnimalId,
  type AnimalRecord,
} from './animalBreeding';
import { round2 } from './economyHelpers';
import type { SettlementEventLogEntry, SettlementState } from './settlement';

function inheritOffspringTraits(
  a: AnimalRecord,
  b: AnimalRecord,
  species: AnimalSpeciesId,
  seed: number,
): readonly AnimalTraitId[] {
  const pool = ANIMAL_SPECIES_CONFIG[species].traitPool;
  const combined = Array.from(new Set<AnimalTraitId>([...a.traits, ...b.traits]));
  const picked: AnimalTraitId[] = [];
  for (let i = 0; i < combined.length && picked.length < 2; i += 1) {
    if (hash01(seed + i * 23) < 0.72 || picked.length === 0) picked.push(combined[i]);
  }
  if (picked.length < 2 && hash01(seed + 97) < BREEDING_RULES.traitMutationChance && pool.length > 0) {
    const mut = pool[Math.floor(hash01(seed + 131) * pool.length) % pool.length];
    if (mut && !picked.includes(mut)) picked.push(mut);
  }
  return picked.slice(0, 2);
}

export function stepAnimalBreedingDaily(
  state: SettlementState,
  season: SeasonId,
  dayNumber: number,
  seed: number,
  hasActiveHerderFlag: boolean,
  advanceDaysCount = 1,
): { readonly animals: readonly AnimalRecord[]; readonly logs: readonly SettlementEventLogEntry[] } {
  const baseAnimals = state.animals ?? convertLegacyToAnimals(state.livestock, state.dogs, seed);
  if (baseAnimals.length === 0) return { animals: baseAnimals, logs: [] };

  const logs: SettlementEventLogEntry[] = [];
  const hasStable = state.buildings.some((b) => b.typeId === 'stable' && b.status === 'completed');
  const next: AnimalRecord[] = [];

  for (const a of baseAnimals) {
    const nextAge = a.ageDays + advanceDaysCount;
    const nextStage = computeStageForAge(a.species, nextAge);
    let species = a.species;
    let trainingProgress = a.trainingProgress;
    let trainingTarget = a.trainingTarget ?? null;
    let dogRole = a.dogRole;

    if (a.stage === 'young' && nextStage === 'adult') {
      logs.push({
        id: `an-grow-${dayNumber}-${a.id}`,
        day: dayNumber,
        kind: 'farm',
        text: `${ANIMAL_SPECIES_CONFIG[species].youngName} вырос во взрослого (${ANIMAL_SPECIES_CONFIG[species].name}).`,
      });
    }

    if (hasActiveHerderFlag && nextStage === 'adult' && trainingTarget === 'warhorse' && species === 'work_horse' && hasStable) {
      trainingProgress = Math.min(100, trainingProgress + (100 / BREEDING_RULES.warhorseTrainDays) * advanceDaysCount);
      if (trainingProgress >= 100) {
        species = 'warhorse';
        trainingTarget = null;
        logs.push({
          id: `warhorse-ready-${dayNumber}-${a.id}`,
          day: dayNumber,
          kind: 'farm',
          text: 'Конюшня: выезжен боевой конь (Panzerreiter)!',
        });
      }
    } else if (hasActiveHerderFlag && a.species === 'dog' && a.stage === 'young' && trainingTarget) {
      trainingProgress = Math.min(100, trainingProgress + (100 / BREEDING_RULES.puppyTrainDays) * advanceDaysCount);
      if (trainingProgress >= 100 || nextStage === 'adult') {
        dogRole = trainingTarget === 'war' ? 'war' : 'hunting';
        trainingTarget = null;
      }
    }

    next.push({
      ...a,
      species,
      ageDays: nextAge,
      stage: nextStage,
      trainingProgress: round2(trainingProgress),
      trainingTarget,
      dogRole,
    });
  }

  const canSeasonBreed = (season === 'spring' || season === 'summer') && !state.livestockStarving;
  if (canSeasonBreed) {
    const barnCap = state.buildings.filter((b) => b.typeId === 'barn' && b.status === 'completed').length * LIVESTOCK_RULES.barnSlotCapacity;
    const stableCap = getStableHorseCapacity(state.buildings);
    const kennelCap = state.buildings.filter((b) => b.typeId === 'kennel' && b.status === 'completed').length * 6;

    let usedBarn = next
      .filter((a) => a.species !== 'dog' && a.species !== 'warhorse' && (a.species !== 'work_horse' || !hasStable))
      .reduce((s, a) => s + ANIMAL_SPECIES_CONFIG[a.species].slots, 0);
    let usedStable = next.filter((a) => a.species === 'warhorse' || (a.species === 'work_horse' && hasStable)).length;
    let usedKennel = next.filter((a) => a.species === 'dog').length;

    const candidates: AnimalSpeciesId[] = ['chickens', 'sheep', 'pig', 'cow', 'ox', 'work_horse', 'dog'];
    for (let si = 0; si < candidates.length; si += 1) {
      const sp = candidates[si];
      const cfg = ANIMAL_SPECIES_CONFIG[sp];
      const adults = next.filter((a) => a.species === sp && a.stage === 'adult');
      const males = adults.filter((a) => a.sex === 'male');
      const females = adults.filter((a) => a.sex === 'female' && dayNumber - (a.lastBreedDay ?? -999) >= cfg.breedCooldownDays);
      if (males.length === 0 || females.length === 0) continue;

      const fac = getAnimalFacility(sp, hasStable);
      const hasRoom =
        fac === 'barn'
          ? usedBarn + cfg.slots <= barnCap
          : fac === 'stable'
            ? usedStable + 1 <= stableCap
            : usedKennel + 1 <= kennelCap;
      if (!hasRoom) continue;

      const fertileMult = males[0].traits.includes('fertile') || females[0].traits.includes('fertile') ? 1.5 : 1;
      const dailyChance = Math.min(0.65, 0.045 * advanceDaysCount * fertileMult * (hasActiveHerderFlag ? 1.2 : 1));
      if (hash01(seed + dayNumber * 37 + si * 19) >= dailyChance) continue;

      const mother = females[0];
      const father = males[0];
      const childTraits = inheritOffspringTraits(mother, father, sp, seed + dayNumber * 13 + si);
      const childQuality = Math.min(
        3,
        Math.max(mother.pedigreeQuality, father.pedigreeQuality, childTraits.length >= 2 ? 2 : 1) +
          (childTraits.length >= 2 && mother.pedigreeQuality >= 2 ? 1 : 0),
      ) as 1 | 2 | 3;
      const childSex: AnimalSex = hash01(seed + dayNumber + si * 7) < 0.5 ? 'male' : 'female';
      const child = createAnimalRecord(nextAnimalId(next, 'an'), sp, childSex, 'young', seed + dayNumber * 43 + si, {
        traits: childTraits,
        parentIds: [father.id, mother.id],
        pedigreeQuality: childQuality,
        dogRole: sp === 'dog' ? (mother.dogRole ?? 'hunting') : undefined,
        trainingTarget: sp === 'dog' ? (mother.dogRole ?? 'hunting') : null,
      });
      next.push(child);
      const mIdx = next.findIndex((x) => x.id === mother.id);
      if (mIdx >= 0) next[mIdx] = { ...next[mIdx], lastBreedDay: dayNumber };
      if (fac === 'barn') usedBarn += cfg.slots;
      else if (fac === 'stable') usedStable += 1;
      else usedKennel += 1;

      logs.push({
        id: `an-birth-${dayNumber}-${child.id}`,
        day: dayNumber,
        kind: 'farm',
        text: `Приплод: родился ${cfg.youngName.toLowerCase()} (${childSex === 'male' ? '♂' : '♀'}, ${childQuality}★).`,
      });
    }
  }

  return { animals: next, logs };
}
