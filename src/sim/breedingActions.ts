import {
  ANIMAL_SPECIES_CONFIG,
  BREEDING_RULES,
  type AnimalSex,
  type AnimalTraitId,
} from '../data/breedingConfig';
import { LIVESTOCK_CONFIG, getLivestockSellPrice } from '../data/livestockConfig';
import type { MerchantChannelId } from '../data/tradeConfig';
import {
  createAnimalRecord,
  getStableHorseCapacity,
  getStableHorseCount,
  nextAnimalId,
  stepAnimalBreedingDaily,
  syncHerdAndDogsFromAnimals,
  type AnimalRecord,
} from './animalBreeding';
import { appendEventLogs, round2 } from './economyHelpers';
import { getBarnCapacitySlots, getUsedLivestockSlots } from './livestock';
import type { SettlementEventLogEntry, SettlementState } from './settlement';

export interface BreedingActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

function withSyncedAnimals(
  state: SettlementState,
  animals: readonly AnimalRecord[],
  extra?: Partial<SettlementState>,
): SettlementState {
  const synced = syncHerdAndDogsFromAnimals(animals, state.dogs);
  return {
    ...state,
    ...extra,
    animals,
    livestock: synced.livestock,
    dogs: synced.dogs,
  };
}

export function buyStableHorse(
  state: SettlementState,
  species: 'work_horse' | 'warhorse',
  dayNumber: number,
  preferredSex?: AnimalSex,
): BreedingActionResult {
  const cap = getStableHorseCapacity(state.buildings);
  if (cap <= 0) return { ok: false, reason: 'Сначала постройте Конюшню (Тир 3)', settlement: state };
  const animals = state.animals ?? [];
  const used = getStableHorseCount(animals);
  if (used >= cap) return { ok: false, reason: `Конюшня заполнена (${used}/${cap})`, settlement: state };

  const cfg = ANIMAL_SPECIES_CONFIG[species];
  if (state.resources.pfennigs < cfg.buyPfennigs) {
    return { ok: false, reason: `Нужно ${cfg.buyPfennigs} пф.`, settlement: state };
  }
  const sex: AnimalSex = preferredSex ?? (used % 2 === 0 ? 'male' : 'female');
  const rec = createAnimalRecord(nextAnimalId(animals, 'an'), species, sex, 'adult', dayNumber * 31 + animals.length * 7);
  const nextAnimals = [...animals, rec];
  const log: SettlementEventLogEntry = {
    id: `buy-horse-${dayNumber}-${rec.id}`,
    day: dayNumber,
    kind: 'trade',
    text: `Конюшня: куплен ${cfg.name.toLowerCase()} (${sex === 'male' ? '♂' : '♀'}, −${cfg.buyPfennigs} пф.).`,
  };
  return {
    ok: true,
    settlement: withSyncedAnimals(state, nextAnimals, {
      resources: { ...state.resources, pfennigs: round2(state.resources.pfennigs - cfg.buyPfennigs) },
      eventLog: appendEventLogs(state.eventLog, [log]),
    }),
  };
}

export function startWarhorseTraining(
  state: SettlementState,
  animalId: string,
  dayNumber: number,
): BreedingActionResult {
  if (getStableHorseCapacity(state.buildings) <= 0) {
    return { ok: false, reason: 'Для выездки боевого коня нужна Конюшня (Тир 3)', settlement: state };
  }
  const animals = state.animals ?? [];
  const target = animals.find((a) => a.id === animalId);
  if (!target) return { ok: false, reason: 'Животное не найдено', settlement: state };
  if (target.species !== 'work_horse') {
    return { ok: false, reason: 'Выезжать можно только рабочую лошадь', settlement: state };
  }
  if (target.stage === 'young') {
    return { ok: false, reason: 'Жеребёнок ещё не дорос до выездки', settlement: state };
  }
  if (target.trainingTarget === 'warhorse') {
    return { ok: false, reason: 'Выездка уже идёт', settlement: state };
  }
  const need = BREEDING_RULES.warhorseSaddleHideOrLeather;
  const useLeather = state.resources.leather >= need;
  const useHides = !useLeather && state.resources.hides >= need;
  if (!useLeather && !useHides) {
    return { ok: false, reason: 'Для седла и упряжи нужна 1 кожа или 1 шкура', settlement: state };
  }
  const res = { ...state.resources };
  if (useLeather) res.leather = round2(res.leather - need);
  else res.hides = round2(res.hides - need);

  const nextAnimals = animals.map((a) =>
    a.id === animalId ? { ...a, trainingTarget: 'warhorse' as const, trainingProgress: Math.max(1, a.trainingProgress) } : a,
  );
  const log: SettlementEventLogEntry = {
    id: `train-wh-${dayNumber}-${animalId}`,
    day: dayNumber,
    kind: 'farm',
    text: `Конюшня: начата выездка боевого коня (${useLeather ? '−1 кожа' : '−1 шкура'}, 45 дн.).`,
  };
  return {
    ok: true,
    settlement: {
      ...state,
      resources: res,
      animals: nextAnimals,
      eventLog: appendEventLogs(state.eventLog, [log]),
    },
  };
}

export function setPuppyTrainingTarget(
  state: SettlementState,
  animalId: string,
  target: 'hunting' | 'war',
): BreedingActionResult {
  const animals = state.animals ?? [];
  const found = animals.find((a) => a.id === animalId && a.species === 'dog');
  if (!found) return { ok: false, reason: 'Собака не найдена', settlement: state };
  const nextAnimals = animals.map((a) =>
    a.id === animalId ? { ...a, trainingTarget: target, dogRole: target } : a,
  );
  return { ok: true, settlement: withSyncedAnimals(state, nextAnimals) };
}

export function getAnimalSellValue(a: AnimalRecord): number {
  if (a.species === 'warhorse') return BREEDING_RULES.warhorseSellByPedigree[a.pedigreeQuality];
  if (a.species === 'dog') return a.dogRole === 'war' ? 35 : 22;
  const legacyKey = ANIMAL_SPECIES_CONFIG[a.species].legacyLivestockKey;
  const base = legacyKey ? getLivestockSellPrice(legacyKey) : 25;
  const stageMult = a.stage === 'young' ? 0.5 : a.stage === 'old' ? 0.7 : 1;
  return Math.max(5, Math.round(base * stageMult * (1 + (a.pedigreeQuality - 1) * 0.15)));
}

export function sellBreedingAnimal(
  state: SettlementState,
  animalId: string,
  channel: MerchantChannelId | null,
  dayNumber: number,
): BreedingActionResult {
  const animals = state.animals ?? [];
  const target = animals.find((a) => a.id === animalId);
  if (!target) return { ok: false, reason: 'Животное не найдено', settlement: state };

  const price = getAnimalSellValue(target);
  const isWarhorseNobleSale = target.species === 'warhorse';
  const activeVisit = channel ? state.merchants[channel] : state.merchants.overland ?? state.merchants.river;
  if (!isWarhorseNobleSale && !activeVisit) {
    return { ok: false, reason: 'Для продажи скота нужен купец у ворот или пристани', settlement: state };
  }

  const nextAnimals = animals.filter((a) => a.id !== animalId);
  const cfg = ANIMAL_SPECIES_CONFIG[target.species];
  const label = isWarhorseNobleSale ? 'рыцарям/графу' : 'купцу';
  const log: SettlementEventLogEntry = {
    id: `sell-an-${dayNumber}-${animalId}`,
    day: dayNumber,
    kind: 'trade',
    text: `Продажа ${label}: ${cfg.name} (${target.pedigreeQuality}★) за +${price} пф.`,
  };
  return {
    ok: true,
    settlement: withSyncedAnimals(state, nextAnimals, {
      resources: { ...state.resources, pfennigs: round2(state.resources.pfennigs + price) },
      eventLog: appendEventLogs(state.eventLog, [log]),
    }),
  };
}

export function slaughterAnimalById(
  state: SettlementState,
  animalId: string,
  dayNumber: number,
): BreedingActionResult {
  const animals = state.animals ?? [];
  const target = animals.find((a) => a.id === animalId);
  if (!target) return { ok: false, reason: 'Животное не найдено', settlement: state };
  if (target.species === 'dog') return { ok: false, reason: 'Собак нельзя забивать на мясо', settlement: state };

  const legacyKey = ANIMAL_SPECIES_CONFIG[target.species].legacyLivestockKey ?? 'horse';
  const cfg = LIVESTOCK_CONFIG[legacyKey];
  const mult = target.stage === 'young' ? 0.5 : 1;
  const nextAnimals = animals.filter((a) => a.id !== animalId);
  const res = {
    ...state.resources,
    meatFresh: round2(state.resources.meatFresh + cfg.slaughter.meatFreshKg * mult),
    offal: round2(state.resources.offal + cfg.slaughter.offalKg * mult),
    bones: round2(state.resources.bones + cfg.slaughter.bonesKg * mult),
    hides: round2(state.resources.hides + cfg.slaughter.hides),
  };
  const nextVillagers = cfg.slaughterMoodPenalty > 0
    ? state.villagers.map((v) => ({ ...v, needs: { ...v.needs, mood: Math.max(0, round2(v.needs.mood - cfg.slaughterMoodPenalty)) } }))
    : state.villagers;
  const log: SettlementEventLogEntry = {
    id: `slaughter-an-${dayNumber}-${animalId}`,
    day: dayNumber,
    kind: 'farm',
    text: `Забой (${ANIMAL_SPECIES_CONFIG[target.species].name}): +${round2(cfg.slaughter.meatFreshKg * mult)} кг мяса.`,
  };
  return {
    ok: true,
    settlement: withSyncedAnimals(state, nextAnimals, {
      resources: res,
      villagers: nextVillagers,
      eventLog: appendEventLogs(state.eventLog, [log]),
    }),
  };
}

export function devAddBreedingPairsState(
  state: SettlementState,
  dayNumber: number,
): { readonly settlement: SettlementState; readonly added: number; readonly reason?: string } {
  const hasStable = getStableHorseCapacity(state.buildings) > 0;
  const hasBarn = getBarnCapacitySlots(state.buildings) > 0;
  const hasKennel = state.buildings.some((b) => b.typeId === 'kennel' && b.status === 'completed');
  if (!hasStable && !hasBarn && !hasKennel) {
    return { settlement: state, added: 0, reason: 'Постройте Хлев, Конюшню или Псарню' };
  }
  const next = [...(state.animals ?? [])];
  let added = 0;

  const pushPair = (sp: 'work_horse' | 'dog', traitsA: readonly AnimalTraitId[], traitsB: readonly AnimalTraitId[]) => {
    const idA = nextAnimalId(next, sp === 'dog' ? 'dog' : 'an');
    next.push(createAnimalRecord(idA, sp, 'male', 'adult', dayNumber + added, {
      traits: traitsA, pedigreeQuality: 2, dogRole: sp === 'dog' ? 'war' : undefined, name: sp === 'dog' ? 'Волк-Племенной' : undefined,
    }));
    const idB = nextAnimalId(next, sp === 'dog' ? 'dog' : 'an');
    next.push(createAnimalRecord(idB, sp, 'female', 'adult', dayNumber + added + 1, {
      traits: traitsB, pedigreeQuality: 2, dogRole: sp === 'dog' ? 'hunting' : undefined, name: sp === 'dog' ? 'Ищейка-Племенная' : undefined,
    }));
    added += 2;
  };

  if (hasStable && getStableHorseCount(next) + 2 <= getStableHorseCapacity(state.buildings)) {
    pushPair('work_horse', ['swift', 'hardy'], ['fertile', 'mighty']);
  } else if (hasBarn && getUsedLivestockSlots(syncHerdAndDogsFromAnimals(next).livestock) + 4 <= getBarnCapacitySlots(state.buildings)) {
    pushPair('work_horse', ['swift'], ['fertile']);
  }
  if (hasKennel && next.filter((a) => a.species === 'dog').length + 2 <= 6 * state.buildings.filter((b) => b.typeId === 'kennel' && b.status === 'completed').length) {
    pushPair('dog', ['wolfhound', 'fierce'], ['tracker', 'fertile']);
  }

  if (added === 0) return { settlement: state, added: 0, reason: 'В Конюшне/Псарне нет свободных мест для пар' };
  const log: SettlementEventLogEntry = {
    id: `dev-breed-pair-${dayNumber}`,
    day: dayNumber,
    kind: 'farm',
    text: `[DEV] Добавлено +${added} племенных животных (пара лошадей/собак с чертами).`,
  };
  return { added, settlement: withSyncedAnimals(state, next, { eventLog: appendEventLogs(state.eventLog, [log]) }) };
}

export function devBreedAndTrainOneSeasonState(
  state: SettlementState,
  dayNumber: number,
  seed: number,
): SettlementState {
  const animals = state.animals ?? [];
  const step = stepAnimalBreedingDaily(state, 'spring', dayNumber, seed, true, 45);
  let next = [...step.animals];
  const hasStable = getStableHorseCapacity(state.buildings) > 0;
  // Guarantee at least one offspring if breeding pair exists & no birth rolled yet during batch
  if (next.length === animals.length && ((hasStable && getStableHorseCount(next) < getStableHorseCapacity(state.buildings)) || getBarnCapacitySlots(state.buildings) > 0)) {
    const pairSp = next.find((a) => a.stage === 'adult' && a.sex === 'male' && next.some((b) => b.species === a.species && b.stage === 'adult' && b.sex === 'female'))?.species;
    if (pairSp) {
      const m = next.find((a) => a.species === pairSp && a.stage === 'adult' && a.sex === 'male')!;
      const f = next.find((a) => a.species === pairSp && a.stage === 'adult' && a.sex === 'female')!;
      next.push(createAnimalRecord(nextAnimalId(next, pairSp === 'dog' ? 'dog' : 'an'), pairSp, 'female', 'young', seed + dayNumber, {
        traits: Array.from(new Set([...m.traits, ...f.traits])).slice(0, 2),
        parentIds: [m.id, f.id],
        pedigreeQuality: Math.min(3, Math.max(m.pedigreeQuality, f.pedigreeQuality) + 1) as 1 | 2 | 3,
        dogRole: pairSp === 'dog' ? (f.dogRole ?? 'hunting') : undefined,
      }));
    }
  }
  const log: SettlementEventLogEntry = {
    id: `dev-breed-season-${dayNumber}`,
    day: dayNumber,
    kind: 'farm',
    text: `[DEV] Промотан 1 сезон (45 дн.) роста, приплода и выездки животных.`,
  };
  return withSyncedAnimals(state, next, {
    eventLog: appendEventLogs(state.eventLog, [...step.logs, log]),
  });
}
