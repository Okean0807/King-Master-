import {
  LIVESTOCK_CONFIG,
  LIVESTOCK_ORDER,
  LIVESTOCK_RULES,
  getLivestockSellPrice,
  type LivestockSpeciesId,
} from '../data/livestockConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import type { MerchantChannelId } from '../data/tradeConfig';
import {
  createAnimalRecord,
  getAnimalTraitBonuses,
  livestockKeyToAnimalSpecies,
  nextAnimalId,
  syncHerdAndDogsFromAnimals,
} from './animalBreeding';
import { appendEventLogs, round2 } from './economyHelpers';
import { syncFieldPlots, type FieldPlotState } from './farming';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';
import { isOnMilitaryDuty } from './squads';

export type LivestockHerd = Record<LivestockSpeciesId, number>;

export interface WinterFodderForecast {
  readonly hayKg: number;
  readonly grainKg: number;
}

export interface DraftPowerBonuses {
  readonly farmLaborMultiplier: number;
  readonly logHaulMultiplier: number;
  readonly walkSpeedMultiplier: number;
}

export interface LivestockActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export interface LivestockDailyStepResult {
  readonly herd: Readonly<LivestockHerd>;
  readonly pigBreedProgress: number;
  readonly fieldPlots: Readonly<Record<string, FieldPlotState>>;
  readonly dairyProducedKg: number;
  readonly logs: readonly SettlementEventLogEntry[];
}

export function createEmptyHerd(): LivestockHerd {
  return { chickens: 0, sheep: 0, pig: 0, cow: 0, ox: 0, horse: 0 };
}

export function normalizeLivestockHerd(raw: unknown): LivestockHerd {
  const herd = createEmptyHerd();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return herd;
  const rec = raw as Record<string, unknown>;
  for (const id of LIVESTOCK_ORDER) {
    const val = rec[id];
    herd[id] = typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  }
  return herd;
}

export function getBarnCapacitySlots(buildings: readonly BuildingInstance[]): number {
  const barns = buildings.filter((b) => b.typeId === 'barn' && b.status === 'completed').length;
  return barns * LIVESTOCK_RULES.barnSlotCapacity;
}

export function getUsedLivestockSlots(herd: Readonly<LivestockHerd>): number {
  return LIVESTOCK_ORDER.reduce((sum, id) => sum + (herd[id] ?? 0) * LIVESTOCK_CONFIG[id].slots, 0);
}

export function getFreeLivestockSlots(buildings: readonly BuildingInstance[], herd: Readonly<LivestockHerd>): number {
  return Math.max(0, getBarnCapacitySlots(buildings) - getUsedLivestockSlots(herd));
}

export function getTotalLivestockCount(herd: Readonly<LivestockHerd>): number {
  return LIVESTOCK_ORDER.reduce((sum, id) => sum + (herd[id] ?? 0), 0);
}

export function countManureProducers(herd: Readonly<LivestockHerd>): number {
  return (herd.cow ?? 0) + (herd.ox ?? 0);
}

export function hasActiveHerder(settlement: SettlementState): boolean {
  return settlement.villagers.some((v) => v.role === 'herder' && !isOnMilitaryDuty(settlement, v));
}

export function computeDailyDairyEstimate(herd: Readonly<LivestockHerd>, hasHerder: boolean, dairyTraitMult = 1): number {
  const base = LIVESTOCK_ORDER.reduce((sum, id) => sum + (herd[id] ?? 0) * LIVESTOCK_CONFIG[id].dairyKgPerDay, 0);
  return round2(base * (hasHerder ? 1 + LIVESTOCK_RULES.herderDairyBonus : 1) * dairyTraitMult);
}

export function estimateWinterFodder(herd: Readonly<LivestockHerd>): WinterFodderForecast {
  let hayKg = 0;
  let grainKg = 0;
  for (const id of LIVESTOCK_ORDER) {
    const n = herd[id] ?? 0;
    hayKg += n * LIVESTOCK_CONFIG[id].winterHayKg;
    grainKg += n * LIVESTOCK_CONFIG[id].winterGrainKg;
  }
  return { hayKg: Math.round(hayKg), grainKg: Math.round(grainKg) };
}

export function computeDraftBonuses(
  herd: Readonly<LivestockHerd>,
  completedFieldsCount: number,
  woodcuttersCount: number,
  draftTraitMult = 1,
): DraftPowerBonuses {
  const oxCount = herd.ox ?? 0;
  const horseCount = herd.horse ?? 0;
  const fieldBase = Math.max(1, completedFieldsCount);
  const woodBase = Math.max(1, woodcuttersCount);

  const oxFarmBonus = Math.min(LIVESTOCK_RULES.oxMaxMultiplier - 1, oxCount / fieldBase);
  const horseFarmBonus = Math.min(LIVESTOCK_RULES.horsePlowBonusMax, (horseCount / fieldBase) * LIVESTOCK_RULES.horsePlowBonusMax);
  const oxLogBonus = Math.min(LIVESTOCK_RULES.oxMaxMultiplier - 1, oxCount / woodBase);
  const walkBonus = Math.min(LIVESTOCK_RULES.horseWalkSpeedBonusMax, horseCount * LIVESTOCK_RULES.horseWalkSpeedBonusPerHorse);

  return {
    farmLaborMultiplier: Math.min(2.3, round2((1 + oxFarmBonus + horseFarmBonus) * draftTraitMult)),
    logHaulMultiplier: Math.min(2.3, round2((1 + oxLogBonus) * draftTraitMult)),
    walkSpeedMultiplier: round2(1 + walkBonus),
  };
}

export function applyManureToFields(
  buildings: readonly BuildingInstance[],
  existingPlots: Readonly<Record<string, FieldPlotState>>,
  herd: Readonly<LivestockHerd>,
  hasHerder: boolean,
): Record<string, FieldPlotState> {
  const plots = syncFieldPlots(buildings, existingPlots);
  const manureSlots = countManureProducers(herd);
  if (manureSlots <= 0) return plots;

  const activeIds = Object.keys(plots).filter((id) => !plots[id].isFallow);
  const alreadyFertilized = activeIds.filter((id) => plots[id].fertilizedByManure);
  const remainingSlots = Math.max(0, manureSlots - alreadyFertilized.length);
  if (remainingSlots <= 0) return plots;

  const candidates = activeIds
    .filter((id) => !plots[id].fertilizedByManure)
    .sort((a, b) => {
      const diff = plots[a].fertility - plots[b].fertility;
      if (diff !== 0) return diff;
      return hasHerder ? plots[b].harvestsCount - plots[a].harvestsCount : a.localeCompare(b);
    });

  for (let i = 0; i < Math.min(remainingSlots, candidates.length); i += 1) {
    const fid = candidates[i];
    plots[fid] = { ...plots[fid], fertilizedByManure: true };
  }
  return plots;
}

export function stepDailyLivestock(
  state: SettlementState,
  res: ResourceInventory,
  dayOfYear: number,
  dayNumber: number,
): LivestockDailyStepResult {
  const herd: LivestockHerd = { ...state.livestock };
  const logs: SettlementEventLogEntry[] = [];
  const hasHerder = hasActiveHerder(state);
  let pigBreedProgress = state.pigBreedProgress;

  const traitBonuses = getAnimalTraitBonuses(state.animals);
  // 1. Daily dairy & egg output (+25% with herder, +30% with high_milk trait)
  const dairyOut = computeDailyDairyEstimate(herd, hasHerder, traitBonuses.dairyBonusMult);
  if (dairyOut > 0) res.dairy = round2(res.dairy + dairyOut);

  // 2. Twice-yearly sheep shearing (Spring Day 25 and Autumn Day 105, +40% with fine_wool)
  if ((LIVESTOCK_RULES.shearingDaysOfYear as readonly number[]).includes(dayOfYear) && herd.sheep > 0) {
    const woolGain = round2(herd.sheep * LIVESTOCK_CONFIG.sheep.woolPerShearKg * traitBonuses.woolBonusMult);
    res.wool = round2(res.wool + woolGain);
    logs.push({
      id: `shear-${dayNumber}`,
      day: dayNumber,
      kind: 'farm',
      text: `Стрижка овец: настрижено +${woolGain} кг шерсти (${herd.sheep} гол.)`,
    });
  }

  // 3. Pig breeding (>=2 pigs + free barn slot -> +1 pig every ~50 days)
  const freeSlots = getFreeLivestockSlots(state.buildings, herd);
  if (herd.pig >= LIVESTOCK_RULES.pigMinCountForBreeding && freeSlots >= LIVESTOCK_CONFIG.pig.slots) {
    pigBreedProgress += 1;
    if (pigBreedProgress >= LIVESTOCK_RULES.pigBreedingIntervalDays) {
      pigBreedProgress = 0;
      herd.pig += 1;
      logs.push({
        id: `pig-breed-${dayNumber}`,
        day: dayNumber,
        kind: 'farm',
        text: `Хлев: свиньи принесли приплод (+1 свинья, всего ${herd.pig})`,
      });
    }
  } else {
    pigBreedProgress = 0;
  }

  // 4. Manure distribution from cows & oxen to most exhausted active fields
  const fieldPlots = applyManureToFields(state.buildings, state.fieldPlots, herd, hasHerder);
  return { herd, pigBreedProgress, fieldPlots, dairyProducedKg: dairyOut, logs };
}

export function slaughterLivestockAnimal(
  state: SettlementState,
  species: LivestockSpeciesId,
  dayNumber: number,
): LivestockActionResult {
  const count = state.livestock[species] ?? 0;
  if (count < 1) return { ok: false, reason: 'В хлеву нет животных этого вида', settlement: state };

  const cfg = LIVESTOCK_CONFIG[species];
  const nextHerd: LivestockHerd = { ...state.livestock, [species]: count - 1 };
  const res: ResourceInventory = {
    ...state.resources,
    meatFresh: round2(state.resources.meatFresh + cfg.slaughter.meatFreshKg),
    offal: round2(state.resources.offal + cfg.slaughter.offalKg),
    bones: round2(state.resources.bones + cfg.slaughter.bonesKg),
    hides: round2(state.resources.hides + cfg.slaughter.hides),
  };

  const nextVillagers =
    cfg.slaughterMoodPenalty > 0
      ? state.villagers.map((v) => ({
          ...v,
          needs: { ...v.needs, mood: Math.max(0, Math.round((v.needs.mood - cfg.slaughterMoodPenalty) * 10) / 10) },
        }))
      : state.villagers;

  const targetSp = livestockKeyToAnimalSpecies(species);
  const animals = state.animals ?? [];
  const dropIdx = animals.findIndex((a) => a.species === targetSp);
  const nextAnimals = dropIdx >= 0 ? animals.filter((_, i) => i !== dropIdx) : animals;
  const moodNote = cfg.slaughterMoodPenalty > 0 ? `, −${cfg.slaughterMoodPenalty} Настроя` : '';
  const log: SettlementEventLogEntry = {
    id: `slaughter-${dayNumber}-${species}-${count}`,
    day: dayNumber,
    kind: 'farm',
    text: `Забой (${cfg.name}): +${cfg.slaughter.meatFreshKg} кг мяса${
      cfg.slaughter.offalKg > 0 ? `, +${cfg.slaughter.offalKg} кг субпр.` : ''
    }${cfg.slaughter.hides > 0 ? `, +${cfg.slaughter.hides} шкура` : ''}${moodNote}`,
  };

  return {
    ok: true,
    settlement: {
      ...state,
      resources: res,
      livestock: nextHerd,
      animals: nextAnimals,
      villagers: nextVillagers,
      eventLog: appendEventLogs(state.eventLog, [log]),
    },
  };
}

export function executeLivestockTradeDeal(
  state: SettlementState,
  channel: MerchantChannelId,
  species: LivestockSpeciesId,
  side: 'buy' | 'sell',
  dayNumber: number,
): LivestockActionResult {
  const visit = state.merchants[channel];
  if (!visit) return { ok: false, reason: 'Купец сейчас отсутствует', settlement: state };

  const cfg = LIVESTOCK_CONFIG[species];
  const res: ResourceInventory = { ...state.resources };
  const nextHerd: LivestockHerd = { ...state.livestock };

  if (side === 'buy') {
    if (getBarnCapacitySlots(state.buildings) <= 0) {
      return { ok: false, reason: 'Сначала постройте Хлев и Сенник (Тир 2)', settlement: state };
    }
    const free = getFreeLivestockSlots(state.buildings, nextHerd);
    if (free < cfg.slots) {
      return { ok: false, reason: `Недостаточно места в хлеву (нужно ${cfg.slots} сл., свободно ${free})`, settlement: state };
    }
    if (res.pfennigs < cfg.buyPfennigs) {
      return { ok: false, reason: 'Недостаточно пфеннигов в казне', settlement: state };
    }
    res.pfennigs = round2(res.pfennigs - cfg.buyPfennigs);
    nextHerd[species] = (nextHerd[species] ?? 0) + 1;
    const baseAnimals = state.animals ?? [];
    const targetSp = livestockKeyToAnimalSpecies(species);
    const nextAnimals = [...baseAnimals, createAnimalRecord(nextAnimalId(baseAnimals, 'an'), targetSp, nextHerd[species] % 2 === 0 ? 'female' : 'male', 'adult', dayNumber * 17 + baseAnimals.length)];

    const updatedVisit = { ...visit, pfennigs: visit.pfennigs + cfg.buyPfennigs };
    const log: SettlementEventLogEntry = {
      id: `buy-livestock-${dayNumber}-${species}-${nextHerd[species]}`,
      day: dayNumber,
      kind: 'trade',
      text: `Куплен скот: ${cfg.name} за −${cfg.buyPfennigs} пф.`,
    };
    const nextPlots = applyManureToFields(state.buildings, state.fieldPlots, nextHerd, hasActiveHerder(state));
    return {
      ok: true,
      settlement: {
        ...state,
        resources: res,
        livestock: nextHerd,
        animals: nextAnimals,
        fieldPlots: nextPlots,
        merchants: { ...state.merchants, [channel]: updatedVisit },
        eventLog: appendEventLogs(state.eventLog, [log]),
      },
    };
  }

  if ((nextHerd[species] ?? 0) < 1) {
    return { ok: false, reason: 'В хлеву нет животных этого вида', settlement: state };
  }
  const sellPrice = getLivestockSellPrice(species);
  if (visit.pfennigs < sellPrice) {
    return { ok: false, reason: 'У купца не хватает пфеннигов', settlement: state };
  }
  nextHerd[species] -= 1;
  res.pfennigs = round2(res.pfennigs + sellPrice);
  const targetSp = livestockKeyToAnimalSpecies(species);
  const baseAnimals = state.animals ?? [];
  const dropIdx = baseAnimals.findIndex((a) => a.species === targetSp);
  const nextAnimals = dropIdx >= 0 ? baseAnimals.filter((_, i) => i !== dropIdx) : baseAnimals;
  void syncHerdAndDogsFromAnimals;

  const updatedVisit = { ...visit, pfennigs: visit.pfennigs - sellPrice };
  const log: SettlementEventLogEntry = {
    id: `sell-livestock-${dayNumber}-${species}-${nextHerd[species]}`,
    day: dayNumber,
    kind: 'trade',
    text: `Продан скот: ${cfg.name} за +${sellPrice} пф.`,
  };
  return {
    ok: true,
    settlement: {
      ...state,
      resources: res,
      livestock: nextHerd,
      animals: nextAnimals,
      merchants: { ...state.merchants, [channel]: updatedVisit },
      eventLog: appendEventLogs(state.eventLog, [log]),
    },
  };
}
