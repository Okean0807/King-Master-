import { ARMY_RULES } from '../data/armyConfig';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { ESTATES_CONFIG } from '../data/estatesConfig';
import { ECONOMY_RULES, type ResourceInventory } from '../data/resourcesConfig';
import {
  TRAITS_CONFIG,
  VILLAGER_NEEDS_RULES,
  VILLAGER_ROLES,
} from '../data/villagersConfig';
import type { SeasonId } from '../data/worldConfig';
import { getEstateWorkSpeedBonus } from './estates';
import type { BuildingInstance, SettlementState } from './settlement';
import { isMilitiaActiveMember } from './squads';
import type { Villager, VillagerActivity, VillagerAlert, VillagerNeeds } from './villagers';

function clamp100(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v * 10) / 10));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function computeWorkSpeedMultiplier(v: Villager): number {
  let mult = 1 + getEstateWorkSpeedBonus(v.estate, v.role);
  for (const t of v.traits) {
    mult += TRAITS_CONFIG[t].workSpeedMod;
  }
  const primarySkill = v.skills[VILLAGER_ROLES[v.role].primarySkill];
  mult += primarySkill * 0.02;
  if (v.needs.hunger < VILLAGER_NEEDS_RULES.criticalThreshold) {
    mult *= 1 - VILLAGER_NEEDS_RULES.lowHungerWorkPenalty;
  }
  if (v.needs.warmth < VILLAGER_NEEDS_RULES.criticalThreshold) {
    mult *= 0.8;
  }
  if (v.needs.energy < VILLAGER_NEEDS_RULES.criticalThreshold) {
    mult *= 0.8;
  }
  if ((v.injuredDays ?? 0) > 0) {
    mult *= 0.65;
  }
  return Math.max(0.25, Math.round(mult * 100) / 100);
}

export function getFoodMultiplier(v: Villager, isMilitiaActive = false): number {
  if (v.isMercenary || v.role === 'retainer') {
    return ARMY_RULES.retainerFoodPerDayKg;
  }
  if (isMilitiaActive) {
    return ARMY_RULES.militiaFoodPerDayKg;
  }
  let mult = ESTATES_CONFIG[v.estate].foodMultiplier;
  for (const t of v.traits) {
    mult += TRAITS_CONFIG[t].foodUseMod;
  }
  return Math.max(0.5, mult);
}

export function getMilitaryOrBaseFoodDemandKg(v: Villager, settlement: SettlementState): number {
  if (v.isMercenary || v.role === 'retainer') return ARMY_RULES.retainerFoodPerDayKg;
  if (isMilitiaActiveMember(settlement, v)) return ARMY_RULES.militiaFoodPerDayKg;
  return ECONOMY_RULES.foodPerVillagerKgPerDay;
}

export function reassignHomesAndSyncOccupants(
  villagers: readonly Villager[],
  buildings: readonly BuildingInstance[],
): { villagers: readonly Villager[]; buildings: readonly BuildingInstance[] } {
  const capByHouse = new Map<string, number>();
  const usedByHouse = new Map<string, number>();
  for (const b of buildings) {
    const cap = b.status === 'completed' ? BUILDINGS_CONFIG[b.typeId].housingCapacity : 0;
    if (cap > 0) {
      capByHouse.set(b.id, cap);
      usedByHouse.set(b.id, 0);
    }
  }

  const nextVillagers = villagers.map((v) => {
    if (v.homeId && capByHouse.has(v.homeId)) {
      const used = usedByHouse.get(v.homeId) ?? 0;
      const cap = capByHouse.get(v.homeId) ?? 0;
      if (used < cap) {
        usedByHouse.set(v.homeId, used + 1);
        return v.homeSlot === used ? v : { ...v, homeSlot: used };
      }
    }
    for (const [houseId, cap] of capByHouse.entries()) {
      const used = usedByHouse.get(houseId) ?? 0;
      if (used < cap) {
        usedByHouse.set(houseId, used + 1);
        return { ...v, homeId: houseId, homeSlot: used };
      }
    }
    return v.homeId === null ? v : { ...v, homeId: null, homeSlot: 0 };
  });

  const nextBuildings = buildings.map((b) => {
    const occ = usedByHouse.get(b.id) ?? 0;
    return b.occupants === occ ? b : { ...b, occupants: occ };
  });
  return { villagers: nextVillagers, buildings: nextBuildings };
}

export function serveVillagerMeal(settlement: SettlementState): SettlementState {
  const nextResources: ResourceInventory = { ...settlement.resources };
  const nextVillagers = settlement.villagers.map((v) => {
    const baseNeed =
      VILLAGER_NEEDS_RULES.foodPerMealKg * getFoodMultiplier(v, isMilitiaActiveMember(settlement, v));
    let needed = round2(baseNeed);
    let eatenTotal = 0;

    for (const foodId of ECONOMY_RULES.foodConsumptionOrder) {
      if (needed <= 0) break;
      const stock = nextResources[foodId];
      const available =
        foodId === 'grain' && settlement.seedReserveLocked
          ? Math.max(0, stock - settlement.seedReserveKg)
          : stock;
      if (available <= 0) continue;
      const nutritionMult = foodId === 'flour' ? ECONOMY_RULES.flourNutritionMultiplier : 1;
      const eatenKg = round2(Math.min(available, needed / nutritionMult));
      const satisfied = Math.min(needed, round2(eatenKg * nutritionMult));
      nextResources[foodId] = round2(Math.max(0, stock - eatenKg));
      needed = round2(Math.max(0, needed - satisfied));
      eatenTotal = round2(eatenTotal + satisfied);
    }

    const ratio = eatenTotal / Math.max(0.1, baseNeed);
    const hungerGain = VILLAGER_NEEDS_RULES.hungerGainPerMeal * ratio;
    return {
      ...v,
      needs: {
        ...v.needs,
        hunger: clamp100(v.needs.hunger + hungerGain),
      },
    };
  });

  return {
    ...settlement,
    resources: nextResources,
    villagers: nextVillagers,
  };
}

export function buildVillagerAlerts(villagers: readonly Villager[]): readonly VillagerAlert[] {
  const alerts: VillagerAlert[] = [];
  const hungry = villagers.filter((v) => v.needs.hunger < VILLAGER_NEEDS_RULES.criticalThreshold);
  const cold = villagers.filter((v) => v.needs.warmth < VILLAGER_NEEDS_RULES.criticalThreshold);
  const homeless = villagers.filter((v) => v.homeId === null);

  if (hungry.length > 0) {
    const worst = hungry.reduce((a, b) => (a.needs.hunger <= b.needs.hunger ? a : b));
    alerts.push({
      id: 'alert-hungry',
      kind: 'hungry',
      severity: 'danger',
      villagerId: worst.id,
      message: hungry.length === 1 ? `Голод: ${worst.name}` : `Голодают: ${hungry.length} жит.`,
    });
  }
  if (cold.length > 0) {
    const worst = cold.reduce((a, b) => (a.needs.warmth <= b.needs.warmth ? a : b));
    alerts.push({
      id: 'alert-cold',
      kind: 'cold',
      severity: 'danger',
      villagerId: worst.id,
      message: cold.length === 1 ? `Холод: ${worst.name}` : `Мёрзнут: ${cold.length} жит.`,
    });
  }
  if (homeless.length > 0) {
    alerts.push({
      id: 'alert-homeless',
      kind: 'homeless',
      severity: 'warning',
      villagerId: homeless[0].id,
      message:
        homeless.length === 1
          ? `Без жилья: ${homeless[0].name}`
          : `Без жилья: ${homeless.length} жит.`,
    });
  }
  return alerts;
}

export function stepSingleVillagerNeeds(
  v: Villager,
  season: SeasonId,
  activity: VillagerActivity,
  isIndoors: boolean,
  hasFirewood: boolean,
  hasGarrisonHouse: boolean,
  hasMeadHall: boolean,
  deltaDays: number,
  watchtowerMoodBonus = 0,
): VillagerNeeds {
  const hunger = clamp100(v.needs.hunger - VILLAGER_NEEDS_RULES.hungerDrainPerDay * deltaDays);
  let warmthDelta: number;
  if (isIndoors && hasFirewood) {
    warmthDelta = VILLAGER_NEEDS_RULES.warmthGainIndoorPerDay * deltaDays;
  } else {
    let drain = VILLAGER_NEEDS_RULES.warmthDrainOutdoorPerDay[season];
    const keepsWarm = v.hasWarmClothes || v.equipment.armor === 'gambeson';
    if (season === 'winter' && !keepsWarm) drain *= VILLAGER_NEEDS_RULES.winterNoWarmClothesMultiplier;
    let traitWarmthMod = 1;
    for (const t of v.traits) traitWarmthMod += TRAITS_CONFIG[t].warmthLossMod;
    warmthDelta = -drain * Math.max(0.3, traitWarmthMod) * deltaDays;
  }
  const warmth = clamp100(v.needs.warmth + warmthDelta);
  const energyDelta =
    activity === 'sleeping' && isIndoors
      ? VILLAGER_NEEDS_RULES.energyGainPerDaySleep * deltaDays
      : -VILLAGER_NEEDS_RULES.energyDrainPerDayAwake * deltaDays;
  const energy = clamp100(v.needs.energy + energyDelta);

  let moodBias = ESTATES_CONFIG[v.estate].moodModifier + watchtowerMoodBonus;
  if (hasGarrisonHouse) moodBias += 10;
  if (hasMeadHall) moodBias += 15;
  for (const t of v.traits) moodBias += TRAITS_CONFIG[t].moodBias;
  const shelterScore = v.homeId ? 85 : 30;
  const targetMood = Math.max(
    5,
    Math.min(100, hunger * 0.34 + warmth * 0.3 + shelterScore * 0.22 + energy * 0.14 + moodBias),
  );
  const mood = clamp100(v.needs.mood + (targetMood - v.needs.mood) * Math.min(1, deltaDays * 3.5));
  return { hunger, warmth, energy, mood };
}
