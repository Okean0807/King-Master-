import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { STARTING_VILLAGER_ROSTER } from '../data/startingVillagers';
import {
  APPEARANCE_PALETTES, TRAITS_CONFIG, VILLAGER_NEEDS_RULES,
  type HeadgearId, type SkillId, type SocialEstateId, type TraitId, type VillagerGender, type VillagerRoleId,
} from '../data/villagersConfig';
import { DAY_DURATION_SECONDS_1X, type SeasonId } from '../data/worldConfig';
import type { WorldMap } from './mapGen';
import type { BuildingInstance, SettlementState } from './settlement';
import { computeDraftBonuses } from './livestock';
import { buildingWorkSpot, chooseWorkDestination, isNearBuilding, steerTowardPoint } from './villagerMovement';
import { buildVillagerAlerts, computeWorkSpeedMultiplier, getFoodMultiplier, reassignHomesAndSyncOccupants, serveVillagerMeal } from './villagerNeeds';
import { applyMortalityAndReassign, updateVillagerHealth } from './survival';

export { buildVillagerAlerts, computeWorkSpeedMultiplier, getFoodMultiplier, reassignHomesAndSyncOccupants, serveVillagerMeal };

export interface VillagerAppearance {
  readonly skinTone: string;
  readonly hairColor: string;
  readonly tunicColor: string;
  readonly cloakColor: string;
  readonly headgear: HeadgearId;
  readonly headgearColor: string;
  readonly hasBeard: boolean;
  readonly beardStyle: 0 | 1 | 2;
}

export interface VillagerNeeds {
  readonly hunger: number;
  readonly warmth: number;
  readonly energy: number;
  readonly mood: number;
}

export type VillagerSkills = Record<SkillId, number>;

export type VillagerActivity = 'sleeping' | 'warming' | 'building' | 'working' | 'idle';

export interface Villager {
  readonly id: string;
  readonly name: string;
  readonly gender: VillagerGender;
  readonly age: number;
  readonly estate: SocialEstateId;
  readonly role: VillagerRoleId;
  readonly hasWarmClothes: boolean;
  readonly homeId: string | null;
  readonly homeSlot: number;
  readonly traits: readonly TraitId[];
  readonly skills: VillagerSkills;
  readonly needs: VillagerNeeds;
  readonly appearance: VillagerAppearance;
  readonly x: number;
  readonly y: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly facing: 1 | -1;
  readonly walkPhase: number;
  readonly activity: VillagerActivity;
  readonly activityLabel: string;
  readonly targetBuildingId: string | null;
  readonly isIndoors: boolean;
  readonly health: number;
}

export interface VillagerAlert {
  readonly id: string;
  readonly kind: 'hungry' | 'cold' | 'homeless';
  readonly severity: 'warning' | 'danger';
  readonly villagerId: string;
  readonly message: string;
}

function clamp100(v: number): number {
  return Math.max(0, Math.min(100, v));
}

export function createStartingVillagers(
  buildings: readonly BuildingInstance[],
): readonly Villager[] {
  const houses = buildings.filter(
    (b) => b.status === 'completed' && BUILDINGS_CONFIG[b.typeId].housingCapacity > 0,
  );

  return STARTING_VILLAGER_ROSTER.map((tpl, idx) => {
    const houseIdx = Math.floor(idx / 6);
    const home = houses[houseIdx] ?? houses[0] ?? null;
    const slot = idx % 6;
    const spawnX = home ? home.x + 0.7 + (slot % 3) * 1.5 : 46 + (idx % 4);
    const spawnY = home ? home.y + home.height + 0.65 + Math.floor(slot / 3) * 0.65 : 46;

    return {
      id: `villager-${idx + 1}`,
      name: tpl.name,
      gender: tpl.gender,
      age: tpl.age,
      estate: tpl.estate,
      role: tpl.role,
      hasWarmClothes: tpl.hasWarmClothes,
      homeId: home?.id ?? null,
      homeSlot: slot,
      traits: tpl.traits,
      skills: tpl.skills,
      needs: {
        hunger: 82 - (idx % 4) * 3,
        warmth: tpl.hasWarmClothes ? 88 : 78,
        energy: 94 - (idx % 3) * 2,
        mood: tpl.traits.includes('grumpy') ? 68 : 78,
      },
      appearance: {
        skinTone: APPEARANCE_PALETTES.skinTones[idx % APPEARANCE_PALETTES.skinTones.length],
        hairColor: APPEARANCE_PALETTES.hairColors[idx % APPEARANCE_PALETTES.hairColors.length],
        tunicColor: APPEARANCE_PALETTES.tunicColors[idx % APPEARANCE_PALETTES.tunicColors.length],
        cloakColor: APPEARANCE_PALETTES.cloakColors[idx % APPEARANCE_PALETTES.cloakColors.length],
        headgear: tpl.headgear,
        headgearColor:
          APPEARANCE_PALETTES.headgearColors[idx % APPEARANCE_PALETTES.headgearColors.length],
        hasBeard: tpl.hasBeard,
        beardStyle: (idx % 3) as 0 | 1 | 2,
      },
      x: spawnX,
      y: spawnY,
      targetX: spawnX,
      targetY: spawnY,
      facing: idx % 2 === 0 ? 1 : -1,
      walkPhase: idx * 0.7,
      activity: 'idle',
      activityLabel: 'Начинает день',
      targetBuildingId: null,
      isIndoors: false,
      health: 100,
    };
  });
}

export function stepVillagersAndConstruction(
  map: WorldMap,
  settlement: SettlementState,
  season: SeasonId,
  dayProgress: number,
  dtSimSeconds: number,
  dayNumber = 1,
): SettlementState {
  if (dtSimSeconds <= 0) return settlement;
  const deltaDays = dtSimSeconds / DAY_DURATION_SECONDS_1X;
  const isNight =
    dayProgress >= VILLAGER_NEEDS_RULES.nightStartProgress ||
    dayProgress < VILLAGER_NEEDS_RULES.nightEndProgress;
  const hasFirewood = settlement.resources.firewood > 0.5;
  const horseWalkMult = computeDraftBonuses(settlement.livestock, 1, 1).walkSpeedMultiplier;
  const houseMap = new Map<string, BuildingInstance>();
  for (const b of settlement.buildings) {
    if (b.status === 'completed') houseMap.set(b.id, b);
  }

  const buildContributionBySite = new Map<string, number>();
  const deaths: Array<{ readonly villager: Villager; readonly cause: 'starvation' | 'freezing' }> = [];
  const nextVillagers: Villager[] = [];
  for (let idx = 0; idx < settlement.villagers.length; idx += 1) {
    const v = settlement.villagers[idx];
    const home = v.homeId ? houseMap.get(v.homeId) ?? null : null;
    const mustSleep =
      v.activity === 'sleeping'
        ? v.needs.energy < VILLAGER_NEEDS_RULES.sleepWakeEnergy || isNight
        : isNight || v.needs.energy < VILLAGER_NEEDS_RULES.sleepTriggerEnergy;
    const mustWarm =
      !mustSleep &&
      hasFirewood &&
      home !== null &&
      (v.needs.warmth < 28 || (v.activity === 'warming' && v.needs.warmth < 76));

    let activity: VillagerActivity;
    let activityLabel: string;
    let targetX: number;
    let targetY: number;
    let targetBuildingId: string | null = null;

    if (mustSleep && home) {
      const spot = buildingWorkSpot(home, v.homeSlot);
      activity = 'sleeping';
      activityLabel = 'Спит в доме';
      targetX = spot.x;
      targetY = spot.y;
      targetBuildingId = home.id;
    } else if (mustWarm && home) {
      const spot = buildingWorkSpot(home, v.homeSlot);
      activity = 'warming';
      activityLabel = 'Греется у очага';
      targetX = spot.x;
      targetY = spot.y;
      targetBuildingId = home.id;
    } else {
      const dest = chooseWorkDestination(
        map,
        settlement.buildings,
        v.role,
        settlement.globalPriority,
        v.x,
        v.y,
        idx,
      );
      activity = dest.activity;
      activityLabel = dest.label;
      targetX = dest.target.x;
      targetY = dest.target.y;
      targetBuildingId = dest.targetBuildingId;
    }

    const walkStep = VILLAGER_NEEDS_RULES.baseWalkSpeedTilesPerSec * horseWalkMult * dtSimSeconds;
    const moved = steerTowardPoint(map, settlement.buildings, v.x, v.y, targetX, targetY, walkStep);
    const atHome = home !== null && isNearBuilding(moved.x, moved.y, home, 0.3);
    const isIndoors = atHome && (activity === 'sleeping' || activity === 'warming');
    if (activity === 'sleeping' && !isIndoors) {
      activityLabel = 'Идёт спать домой';
    } else if (activity === 'warming' && !isIndoors) {
      activityLabel = 'Идёт греться домой';
    }

    if (activity === 'building' && targetBuildingId) {
      const site = settlement.buildings.find(
        (b) => b.id === targetBuildingId && b.status === 'under_construction',
      );
      if (site && isNearBuilding(moved.x, moved.y, site, 1.35)) {
        const contrib = deltaDays * computeWorkSpeedMultiplier(v);
        buildContributionBySite.set(
          site.id,
          (buildContributionBySite.get(site.id) ?? 0) + contrib,
        );
      } else if (site) {
        activityLabel = `Идёт на стройку: ${BUILDINGS_CONFIG[site.typeId].name}`;
      }
    }

    // Update 4 needs
    const hunger = clamp100(v.needs.hunger - VILLAGER_NEEDS_RULES.hungerDrainPerDay * deltaDays);

    let warmthDelta: number;
    if (isIndoors && hasFirewood) {
      warmthDelta = VILLAGER_NEEDS_RULES.warmthGainIndoorPerDay * deltaDays;
    } else {
      let drain = VILLAGER_NEEDS_RULES.warmthDrainOutdoorPerDay[season];
      if (season === 'winter' && !v.hasWarmClothes) {
        drain *= VILLAGER_NEEDS_RULES.winterNoWarmClothesMultiplier;
      }
      let traitWarmthMod = 1;
      for (const t of v.traits) {
        traitWarmthMod += TRAITS_CONFIG[t].warmthLossMod;
      }
      warmthDelta = -drain * Math.max(0.3, traitWarmthMod) * deltaDays;
    }
    const warmth = clamp100(v.needs.warmth + warmthDelta);

    const energyDelta =
      activity === 'sleeping' && isIndoors
        ? VILLAGER_NEEDS_RULES.energyGainPerDaySleep * deltaDays
        : -VILLAGER_NEEDS_RULES.energyDrainPerDayAwake * deltaDays;
    const energy = clamp100(v.needs.energy + energyDelta);

    let moodBias = 0;
    for (const t of v.traits) moodBias += TRAITS_CONFIG[t].moodBias;
    const shelterScore = v.homeId ? 85 : 30;
    const targetMood = Math.max(
      5,
      Math.min(100, hunger * 0.34 + warmth * 0.3 + shelterScore * 0.22 + energy * 0.14 + moodBias),
    );
    const mood = clamp100(v.needs.mood + (targetMood - v.needs.mood) * Math.min(1, deltaDays * 3.5));

    const healthCheck = updateVillagerHealth(v, hunger, warmth, deltaDays);
    const updatedVillager: Villager = {
      ...v,
      x: moved.x,
      y: moved.y,
      targetX,
      targetY,
      facing: moved.facing,
      walkPhase: moved.moved > 0.005 ? v.walkPhase + moved.moved * 3.8 : v.walkPhase,
      activity,
      activityLabel,
      targetBuildingId,
      isIndoors,
      health: healthCheck.health,
      needs: { hunger, warmth, energy, mood },
    };
    if (healthCheck.fatalCause) {
      deaths.push({ villager: updatedVillager, cause: healthCheck.fatalCause });
    } else {
      nextVillagers.push(updatedVillager);
    }
  }

  // Advance construction sites strictly from on-site workers
  let completedCount = 0;
  const nextBuildings =
    buildContributionBySite.size === 0
      ? settlement.buildings
      : settlement.buildings.map((b) => {
          if (b.status !== 'under_construction') return b;
          const workDays = buildContributionBySite.get(b.id) ?? 0;
          if (workDays <= 0) return b;
          const cfg = BUILDINGS_CONFIG[b.typeId];
          const nextProgress = Math.min(1, b.progress + workDays / Math.max(0.1, cfg.laborDays));
          if (nextProgress >= 0.9999) {
            completedCount += 1;
            return { ...b, status: 'completed' as const, progress: 1 };
          }
          return { ...b, progress: nextProgress };
        });

  let nextSettlement: SettlementState = {
    ...settlement,
    villagers: nextVillagers,
    buildings: nextBuildings,
    stats:
      completedCount > 0
        ? {
            ...settlement.stats,
            buildingsBuiltCount: settlement.stats.buildingsBuiltCount + completedCount,
          }
        : settlement.stats,
  };
  if (completedCount > 0) {
    const synced = reassignHomesAndSyncOccupants(nextSettlement.villagers, nextSettlement.buildings);
    nextSettlement = { ...nextSettlement, villagers: synced.villagers, buildings: synced.buildings };
  }
  if (deaths.length > 0) {
    nextSettlement = applyMortalityAndReassign(nextSettlement, nextSettlement.villagers, deaths, dayNumber);
  }
  return nextSettlement;
}

export function countBuildersAtSite(
  villagers: readonly Villager[],
  building: BuildingInstance,
): number {
  let count = 0;
  for (const v of villagers) {
    if (
      v.activity === 'building' &&
      v.targetBuildingId === building.id &&
      isNearBuilding(v.x, v.y, building, 1.45)
    ) {
      count += 1;
    }
  }
  return count;
}
