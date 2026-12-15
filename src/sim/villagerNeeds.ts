import { ARMY_RULES } from '../data/armyConfig';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { DISASTER_RULES, WEATHER_CONFIG, type WeatherId } from '../data/disastersConfig';
import { createEmptyVillagerEquipment } from '../data/equipmentConfig';
import { ESTATES_CONFIG } from '../data/estatesConfig';
import { ECONOMY_RULES, type ResourceInventory } from '../data/resourcesConfig';
import { STARTING_VILLAGER_ROSTER } from '../data/startingVillagers';
import {
  APPEARANCE_PALETTES,
  TRAITS_CONFIG,
  VILLAGER_NEEDS_RULES,
  VILLAGER_ROLES,
} from '../data/villagersConfig';
import { SOCIAL_RULES, type RelationshipMap } from '../data/socialConfig';
import { CULTURES_CONFIG, type CultureId } from '../data/culturesConfig';
import { getStartingVillagerReligion } from '../data/religionConfig';
import type { SeasonId } from '../data/worldConfig';
import { createVillagerIdentityBundle, hasPerk } from './characterProgression';
import { getVillagerInjuryMultipliers } from './combatAbilities';
import { pickCultureVillagerName } from './cultureModifiers';
import { getEstateWorkSpeedBonus } from './estates';
import { hasRareGeneticTrait } from './genetics';
import { getWorkSocialModifiers } from './relationships';
import type { BuildingInstance, SettlementState } from './settlement';
import { isMilitiaActiveMember } from './squads';
import type { Villager, VillagerActivity, VillagerNeeds } from './villagers';

export interface VillagerAlert {
  readonly id: string;
  readonly kind: 'hungry' | 'cold' | 'homeless';
  readonly severity: 'warning' | 'danger';
  readonly villagerId: string;
  readonly message: string;
}

function clamp100(v: number): number { return Math.max(0, Math.min(100, Math.round(v * 10) / 10)); }
function round2(v: number): number { return Math.round(v * 100) / 100; }

export function computeWorkSpeedMultiplier(
  v: Villager,
  allVillagers?: readonly Villager[],
  relationships?: RelationshipMap,
  culture: CultureId = 'saxon',
): number {
  if (v.age <= SOCIAL_RULES.infantMaxAge) return 0;
  let mult = 1 + getEstateWorkSpeedBonus(v.estate, v.role);
  if (v.estate === 'ministerial') mult += CULTURES_CONFIG[culture].ministerialWorkBonus;
  for (const t of v.traits) {
    mult += TRAITS_CONFIG[t].workSpeedMod;
  }
  const primaryKey = VILLAGER_ROLES[v.role].primarySkill;
  const primarySkill = v.skills[primaryKey];
  mult += primarySkill * 0.02 + (v.genes?.skillAptitudes[primaryKey] ?? 0) * 0.025;
  if (v.age <= SOCIAL_RULES.youthMaxAge) mult *= SOCIAL_RULES.youthWorkSpeedMult;
  if (v.role === 'hunter' && hasRareGeneticTrait(v.genes, 'sharp_eye')) mult *= 1.15;
  if (v.role === 'smith' && hasPerk(v, 'master_smith')) mult *= 1.25;
  if (allVillagers && allVillagers.some((o) => o.id !== v.id && hasPerk(o, 'born_leader') && Math.hypot(o.x - v.x, o.y - v.y) <= 6.5)) {
    mult *= 1.1;
  }
  mult *= getWorkSocialModifiers(v, allVillagers, relationships);
  if (v.needs.hunger < VILLAGER_NEEDS_RULES.criticalThreshold) mult *= 1 - VILLAGER_NEEDS_RULES.lowHungerWorkPenalty;
  if (v.needs.warmth < VILLAGER_NEEDS_RULES.criticalThreshold) mult *= 0.8;
  if (v.needs.energy < VILLAGER_NEEDS_RULES.criticalThreshold) mult *= 0.8;
  if ((v.injuredDays ?? 0) > 0) mult *= 0.65;
  mult *= getVillagerInjuryMultipliers(v).workMult;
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
  outdoorColdMult = 1,
  sleepRecoveryMult = 1,
  weather: WeatherId = 'clear',
  inFloodWater = false,
): VillagerNeeds {
  const deltaHours = deltaDays * 24;
  const weatherMeta = WEATHER_CONFIG[weather];
  const keepsWarm = v.hasWarmClothes || v.equipment.armor === 'gambeson';
  const hunger = clamp100(v.needs.hunger - VILLAGER_NEEDS_RULES.hungerDrainPerDay * deltaDays);

  let warmthDelta: number;
  if (isIndoors && hasFirewood) {
    warmthDelta = VILLAGER_NEEDS_RULES.warmthGainIndoorPerDay * deltaDays;
  } else if (isIndoors) {
    warmthDelta = -VILLAGER_NEEDS_RULES.warmthDrainOutdoorPerDay[season] * 0.35 * deltaDays;
  } else {
    let drain = VILLAGER_NEEDS_RULES.warmthDrainOutdoorPerDay[season] * outdoorColdMult;
    if (season === 'winter' && !keepsWarm) drain *= VILLAGER_NEEDS_RULES.winterNoWarmClothesMultiplier;
    const extraWeatherWarmthPerHour = keepsWarm
      ? weatherMeta.warmthLossPerHourWarmClothes
      : weatherMeta.warmthLossPerHour;
    const floodWarmthPerHour = inFloodWater
      ? keepsWarm
        ? DISASTER_RULES.floodWaterWarmthLossPerHourWarmClothes
        : DISASTER_RULES.floodWaterWarmthLossPerHour
      : 0;
    let traitWarmthMod = 1;
    for (const t of v.traits) traitWarmthMod += TRAITS_CONFIG[t].warmthLossMod;
    const ironConstMod = (hasPerk(v, 'iron_constitution') ? 0.5 : 1) * (hasRareGeneticTrait(v.genes, 'longevous') ? 0.85 : 1);
    warmthDelta =
      (-drain * Math.max(0.3, traitWarmthMod) * deltaDays - (extraWeatherWarmthPerHour + floodWarmthPerHour) * deltaHours) *
      ironConstMod;
  }
  const warmth = clamp100(v.needs.warmth + warmthDelta);

  const weatherEnergyLoss = !isIndoors
    ? (weatherMeta.energyLossPerHour + (inFloodWater ? DISASTER_RULES.floodWaterEnergyLossPerHour : 0)) * deltaHours
    : 0;
  const energyDelta =
    activity === 'sleeping' && isIndoors
      ? VILLAGER_NEEDS_RULES.energyGainPerDaySleep * sleepRecoveryMult * deltaDays
      : -VILLAGER_NEEDS_RULES.energyDrainPerDayAwake * deltaDays - weatherEnergyLoss;
  const energy = clamp100(v.needs.energy + energyDelta);

  let moodBias = ESTATES_CONFIG[v.estate].moodModifier + watchtowerMoodBonus;
  if (hasGarrisonHouse) moodBias += 10;
  if (hasMeadHall) moodBias += 15;
  if (!isIndoors && weather === 'rain') moodBias -= 12;
  if (!isIndoors && weather === 'snowstorm') moodBias -= 20;
  if (!isIndoors && inFloodWater) moodBias -= 22;
  if ((v.griefDaysLeft ?? 0) > 0) moodBias += SOCIAL_RULES.griefMoodPenalty;
  for (const t of v.traits) moodBias += TRAITS_CONFIG[t].moodBias;
  const shelterScore = v.homeId ? 85 : 30;
  const targetMood = Math.max(
    5,
    Math.min(100, hunger * 0.34 + warmth * 0.3 + shelterScore * 0.22 + energy * 0.14 + moodBias),
  );
  const weatherMoodDrain = !isIndoors
    ? (weatherMeta.moodLossPerHour + (inFloodWater ? DISASTER_RULES.floodWaterMoodLossPerHour : 0)) * deltaHours
    : 0;
  const baseMoodNext = v.needs.mood + (targetMood - v.needs.mood) * Math.min(1, deltaDays * 3.5);
  const mood = clamp100(baseMoodNext - weatherMoodDrain);
  return { hunger, warmth, energy, mood };
}

export function createStartingVillagers(
  buildings: readonly BuildingInstance[],
  culture: CultureId = 'saxon',
): readonly Villager[] {
  const houses = buildings.filter((b) => b.status === 'completed' && BUILDINGS_CONFIG[b.typeId].housingCapacity > 0);
  const usedNames = new Set<string>();
  return STARTING_VILLAGER_ROSTER.map((tpl, idx) => {
    const chosenName = culture === 'saxon' ? tpl.name : pickCultureVillagerName(culture, tpl.gender, idx, usedNames);
    usedNames.add(chosenName);
    const home = houses[Math.floor(idx / 6)] ?? houses[0] ?? null;
    const slot = idx % 6;
    const spawnX = home ? home.x + 0.7 + (slot % 3) * 1.5 : 46 + (idx % 4);
    const spawnY = home ? home.y + home.height + 0.65 + Math.floor(slot / 3) * 0.65 : 46;
    const id = `villager-${idx + 1}`;
    const baseAppearance = {
      skinTone: APPEARANCE_PALETTES.skinTones[idx % APPEARANCE_PALETTES.skinTones.length],
      hairColor: APPEARANCE_PALETTES.hairColors[idx % APPEARANCE_PALETTES.hairColors.length],
      tunicColor: APPEARANCE_PALETTES.tunicColors[idx % APPEARANCE_PALETTES.tunicColors.length],
      cloakColor: APPEARANCE_PALETTES.cloakColors[idx % APPEARANCE_PALETTES.cloakColors.length],
      headgear: tpl.headgear,
      headgearColor: APPEARANCE_PALETTES.headgearColors[idx % APPEARANCE_PALETTES.headgearColors.length],
      hasBeard: tpl.hasBeard,
      beardStyle: (idx % 3) as 0 | 1 | 2,
    };
    const identity = createVillagerIdentityBundle(id, tpl.gender, tpl.estate, tpl.role, tpl.skills, baseAppearance, false);
    return {
      id, name: chosenName, gender: tpl.gender, age: tpl.age,
      estate: tpl.estate, role: tpl.role, religion: getStartingVillagerReligion(culture, tpl.estate, idx), hasWarmClothes: tpl.hasWarmClothes,
      homeId: home?.id ?? null, homeSlot: slot, traits: tpl.traits,
      needs: { hunger: 82 - (idx % 4) * 3, warmth: tpl.hasWarmClothes ? 88 : 78, energy: 94 - (idx % 3) * 2, mood: tpl.traits.includes('grumpy') ? 68 : 78 },
      ...identity,
      x: spawnX, y: spawnY, targetX: spawnX, targetY: spawnY, facing: idx % 2 === 0 ? 1 : -1,
      walkPhase: idx * 0.7, activity: 'idle', activityLabel: 'Начинает день', targetBuildingId: null,
      isIndoors: false, health: 100, equipment: createEmptyVillagerEquipment(), lowMoodDays: 0,
      squadId: null, isMercenary: false, mercenaryOrigin: null, mercenaryWagePerSeason: 0,
    };
  });
}
