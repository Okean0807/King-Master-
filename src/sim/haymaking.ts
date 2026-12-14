import { LIVESTOCK_CONFIG, LIVESTOCK_ORDER, type LivestockSpeciesId } from '../data/livestockConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import { round2 } from './economyHelpers';
import { getBarnCapacitySlots, type LivestockHerd } from './livestock';
import type { SeasonId } from '../data/worldConfig';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { isOnMilitaryDuty } from './squads';

export interface WinterFeedingResult {
  readonly resources: ResourceInventory;
  readonly livestock: LivestockHerd;
  readonly livestockStarving: boolean;
  readonly logs: readonly SettlementEventLogEntry[];
}

export function computeWinterHayRequired(herd: LivestockHerd): number {
  let total = 0;
  for (const sp of LIVESTOCK_ORDER) {
    const count = herd[sp] ?? 0;
    if (count > 0) {
      total += count * LIVESTOCK_CONFIG[sp].winterHayKg;
    }
  }
  return round2(total);
}

export function computeWinterGrainRequired(herd: LivestockHerd): number {
  let total = 0;
  for (const sp of LIVESTOCK_ORDER) {
    const count = herd[sp] ?? 0;
    if (count > 0) {
      total += count * LIVESTOCK_CONFIG[sp].winterGrainKg;
    }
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
      const rainMult = isRaining ? 0.5 : 1.0;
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


  const getRequirement = (sp: LivestockSpeciesId) => {
    const cfg = LIVESTOCK_CONFIG[sp];
    return { hay: cfg.winterHayKg / 45, grain: cfg.winterGrainKg / 45 };
  };

  for (const sp of ['chickens', 'sheep', 'pig', 'cow', 'ox', 'horse'] as const) {
    const count = herd[sp] ?? 0;
    if (count <= 0) continue;
    const req = getRequirement(sp);

    for (let i = 0; i < count; i += 1) {
      // Feed hay
      const hayNeeded = req.hay;
      if (hayNeeded > 0) {
        if (res.hay >= hayNeeded) {
          res.hay = round2(res.hay - hayNeeded);
        } else {
          res.hay = 0;
        }
      }
      // Feed grain (pigs / horses)
      const grainNeeded = req.grain;
      if (grainNeeded > 0) {
        const availableGrain = Math.max(0, res.grain - (state.seedReserveLocked ? state.seedReserveKg : 0));
        if (availableGrain >= grainNeeded) {
          res.grain = round2(res.grain - grainNeeded);
        } else {
          // grain deficit
        }
      }
    }
  }

  return {
    ...state,
    resources: res,
    eventLog: logs.length > 0 ? [...state.eventLog, ...logs] : state.eventLog,
  };
}
