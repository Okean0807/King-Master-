import { LIVESTOCK_CONFIG, LIVESTOCK_ORDER, type LivestockSpeciesId } from '../data/livestockConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import { getAnimalTraitBonuses, getAnimalWinterFodderNeed, type AnimalRecord } from './animalBreeding';
import { round2 } from './economyHelpers';
import { getBarnCapacitySlots, type LivestockHerd } from './livestock';
import type { SeasonId } from '../data/worldConfig';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { getHaymakingDisasterMult } from './disasterTypes';
import { isOnMilitaryDuty } from './squads';

export interface WinterFeedingResult {
  readonly resources: ResourceInventory;
  readonly livestock: LivestockHerd;
  readonly livestockStarving: boolean;
  readonly logs: readonly SettlementEventLogEntry[];
}

export function computeWinterHayRequired(herd: LivestockHerd, animals?: readonly AnimalRecord[]): number {
  if (animals && animals.length > 0) return getAnimalWinterFodderNeed(animals, herd).hayKg;
  let total = 0;
  for (const sp of LIVESTOCK_ORDER) {
    const count = herd[sp] ?? 0;
    if (count > 0) total += count * LIVESTOCK_CONFIG[sp].winterHayKg;
  }
  return round2(total);
}

export function computeWinterGrainRequired(herd: LivestockHerd, animals?: readonly AnimalRecord[]): number {
  if (animals && animals.length > 0) return getAnimalWinterFodderNeed(animals, herd).grainKg;
  let total = 0;
  for (const sp of LIVESTOCK_ORDER) {
    const count = herd[sp] ?? 0;
    if (count > 0) total += count * LIVESTOCK_CONFIG[sp].winterGrainKg;
  }
  return round2(total);
}


export function processHaymakingTick(
  state: SettlementState,
  dayOfYear: number,
  season: SeasonId,
  isRaining: boolean,
): SettlementState {
  const hasBarn = getBarnCapacitySlots(state.buildings) > 0;
  if (!hasBarn) return state;

  const res: ResourceInventory = { ...state.resources };
  const logs: SettlementEventLogEntry[] = [];
  const isSummer = season === 'summer';
  const isHaymakingSeason = isSummer && dayOfYear >= 50 && dayOfYear <= 85; // Summer Days 5-40 (assuming Summer starts at day 46)

  // Spoilage for hay stored outside barn / in warehouse
  if (res.hay > 0) {
    const spoilageRate = 0.05; // 5%/day without barn storage
    const spoiled = round2(res.hay * spoilageRate);
    if (spoiled > 0.1) {
      res.hay = Math.max(0, round2(res.hay - spoiled));
    }
  }

  if (isHaymakingSeason) {
    const herders = state.villagers.filter(
      (v) => !isOnMilitaryDuty(state, v) && (v.role === 'herder' || v.role === 'farmer' || v.role === 'laborer'),
    );
    if (herders.length > 0) {
      const baseDailyHay = 60; // 60 kg per worker
      const rainMult = (isRaining ? 0.5 : 1.0) * getHaymakingDisasterMult(state);
      let totalHayGain = 0;
      for (const _w of herders) {
        const hasTools = res.tools >= 1;
        const mult = (hasTools ? 1.45 : 1.0) * rainMult;
        totalHayGain += baseDailyHay * mult;
      }
      totalHayGain = round2(totalHayGain);
      res.hay = round2(res.hay + totalHayGain);
    }
  }

  return {
    ...state,
    resources: res,
    eventLog: logs.length > 0 ? [...state.eventLog, ...logs] : state.eventLog,
  };
}

export function processWinterFeedingTick(
  state: SettlementState,
  season: SeasonId,
): SettlementState {
  if (season !== 'winter') return state;

  const res: ResourceInventory = { ...state.resources };
  const herd: LivestockHerd = { ...state.livestock };
  const logs: SettlementEventLogEntry[] = [];


  const hardyMult = getAnimalTraitBonuses(state.animals).winterFodderMult;
  const getRequirement = (sp: LivestockSpeciesId) => {
    const cfg = LIVESTOCK_CONFIG[sp];
    return { hay: (cfg.winterHayKg / 45) * hardyMult, grain: (cfg.winterGrainKg / 45) * hardyMult };
  };

  for (const sp of ['chickens', 'sheep', 'pig', 'cow', 'ox', 'horse'] as const) {
    const count = herd[sp] ?? 0;
    if (count <= 0) continue;
    const req = getRequirement(sp);

    for (let i = 0; i < count; i += 1) {
      if (req.hay > 0) res.hay = res.hay >= req.hay ? round2(res.hay - req.hay) : 0;
      if (req.grain > 0) {
        const availableGrain = Math.max(0, res.grain - (state.seedReserveLocked ? state.seedReserveKg : 0));
        if (availableGrain >= req.grain) res.grain = round2(res.grain - req.grain);
      }
    }
  }
  const warhorseCount = (state.animals ?? []).filter((a) => a.species === 'warhorse').length;
  if (warhorseCount > 0) {
    const whHay = warhorseCount * (7.0 * hardyMult);
    const whGrain = warhorseCount * (2.5 * hardyMult);
    res.hay = res.hay >= whHay ? round2(res.hay - whHay) : 0;
    const availG = Math.max(0, res.grain - (state.seedReserveLocked ? state.seedReserveKg : 0));
    if (availG >= whGrain) res.grain = round2(res.grain - whGrain);
  }

  return {
    ...state,
    resources: res,
    eventLog: logs.length > 0 ? [...state.eventLog, ...logs] : state.eventLog,
  };
}
