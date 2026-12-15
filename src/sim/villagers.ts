import { SQUAD_STANCES, type MercenaryOriginId } from '../data/armyConfig';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { createEmptyVillagerEquipment, type VillagerEquipment } from '../data/equipmentConfig';
import { STARTING_VILLAGER_ROSTER } from '../data/startingVillagers';
import {
  APPEARANCE_PALETTES, VILLAGER_NEEDS_RULES,
  type HeadgearId, type SkillId, type SocialEstateId, type TraitId, type VillagerGender, type VillagerRoleId,
} from '../data/villagersConfig';
import { DAY_DURATION_SECONDS_1X, type SeasonId } from '../data/worldConfig';
import type { WorldMap } from './mapGen';
import type { BuildingInstance, SettlementState } from './settlement';
import { computeDraftBonuses } from './livestock';
import { getBearerRelativeSlotPoint, getSquadMembers, isOnMilitaryDuty, selectBestBannerBearer, type SquadState } from './squads';
import { buildingWorkSpot, chooseWorkDestination, isNearBuilding, steerTowardPoint } from './villagerMovement';
import {
  buildVillagerAlerts, computeWorkSpeedMultiplier, getFoodMultiplier,
  reassignHomesAndSyncOccupants, serveVillagerMeal, stepSingleVillagerNeeds,
} from './villagerNeeds';
import { applyMortalityAndReassign, updateVillagerHealth } from './survival';
import { getWatchtowerBuildingForVillager, getWatchtowerEffects } from './watchtower';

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
  readonly injuredDays?: number;
  readonly equipment: VillagerEquipment;
  readonly lowMoodDays: number;
  readonly squadId: string | null;
  readonly isMercenary: boolean;
  readonly mercenaryOrigin: MercenaryOriginId | null;
  readonly mercenaryWagePerSeason: number;
}

export interface VillagerAlert {
  readonly id: string;
  readonly kind: 'hungry' | 'cold' | 'homeless';
  readonly severity: 'warning' | 'danger';
  readonly villagerId: string;
  readonly message: string;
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
      equipment: createEmptyVillagerEquipment(),
      lowMoodDays: 0,
      squadId: null,
      isMercenary: false,
      mercenaryOrigin: null,
      mercenaryWagePerSeason: 0,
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
  const hasGarrisonHouse = settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'garrison_house');
  const hasMeadHall = settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'mead_hall');
  const hasBrewery = settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'brewery_tavern');
  const hasChurch = settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'church');
  const civicMoodBonus = getWatchtowerEffects(settlement).securityMoodBonus + (hasBrewery ? 6 : 0) + (hasChurch ? 10 : 0);
  const hasArmoryJob = Boolean(settlement.armoryActiveJob || settlement.armoryQueue.length > 0);
  const houseMap = new Map<string, BuildingInstance>();
  for (const b of settlement.buildings) { if (b.status === 'completed') houseMap.set(b.id, b); }

  const raidActive = Boolean(settlement.activeRaid);
  const shelterHouse = settlement.buildings.find((b) => b.status === 'completed' && (b.typeId === 'mead_hall' || b.typeId === 'langhaus')) ?? null;
  const squadById = new Map<string, SquadState>(settlement.squads.map((s) => [s.id, s]));
  const bearerBySquad = new Map<string, Villager>();
  const followerSlotByVillager = new Map<string, { readonly index: number; readonly total: number }>();
  for (const sq of settlement.squads) {
    const members = getSquadMembers(settlement, sq.id);
    if (members.length === 0) continue;
    const bearer = members.find((m) => m.id === sq.bannerBearerId) ?? selectBestBannerBearer(members)!;
    bearerBySquad.set(sq.id, bearer);
    const followers = members.filter((m) => m.id !== bearer.id);
    followers.forEach((m, i) => followerSlotByVillager.set(m.id, { index: i, total: followers.length }));
  }

  const buildContributionBySite = new Map<string, number>();
  const deaths: Array<{ readonly villager: Villager; readonly cause: 'starvation' | 'freezing' }> = [];
  const nextVillagers: Villager[] = [];
  for (let idx = 0; idx < settlement.villagers.length; idx += 1) {
    const v = settlement.villagers[idx];
    const home = v.homeId ? houseMap.get(v.homeId) ?? null : null;
    const squad = v.squadId ? squadById.get(v.squadId) ?? null : null;
    const onMilitaryDuty = isOnMilitaryDuty(settlement, v);
    const watchtower = getWatchtowerBuildingForVillager(settlement, v.id);
    const hasActiveBanner = onMilitaryDuty && squad !== null && (squad.rallyPoint !== null || raidActive) && squad.stance !== 'retreat';

    const mustSleep = !hasActiveBanner && !raidActive && (v.activity === 'sleeping'
      ? v.needs.energy < VILLAGER_NEEDS_RULES.sleepWakeEnergy || isNight
      : isNight || v.needs.energy < VILLAGER_NEEDS_RULES.sleepTriggerEnergy);
    const mustWarm = !hasActiveBanner && !raidActive && !mustSleep && hasFirewood && home !== null &&
      (v.needs.warmth < 28 || (v.activity === 'warming' && v.needs.warmth < 76));

    let activity: VillagerActivity;
    let activityLabel: string;
    let targetX: number;
    let targetY: number;
    let targetBuildingId: string | null = null;
    let stanceSpeedMult = 1;
    let isSheltering = false;

    if (hasActiveBanner && squad) {
      const bearer = bearerBySquad.get(squad.id);
      const isBearer = bearer?.id === v.id;
      const raidEnemy = raidActive && settlement.activeRaid?.enemies[0];
      const bearerGoal = squad.droppedBannerPos ?? (squad.rallyPoint ?? (raidEnemy ? { x: raidEnemy.x, y: raidEnemy.y } : { x: v.x, y: v.y }));
      stanceSpeedMult = SQUAD_STANCES[squad.stance].speedMultiplier;
      activity = 'idle';
      if (isBearer || !bearer) {
        activityLabel = `Знаменосец: ${squad.name} (${SQUAD_STANCES[squad.stance].shortLabel})`;
        targetX = bearerGoal.x; targetY = bearerGoal.y;
      } else {
        const slot = followerSlotByVillager.get(v.id) ?? { index: 0, total: 1 };
        const pos = getBearerRelativeSlotPoint(map, settlement.buildings, { x: bearer.x, y: bearer.y }, squad.stance, v, slot.index, slot.total);
        activityLabel = `В строю: ${squad.name} (${SQUAD_STANCES[squad.stance].shortLabel})`;
        targetX = pos.x; targetY = pos.y;
      }
    } else if (raidActive && !onMilitaryDuty && !watchtower && (home || shelterHouse)) {
      const refuge = home ?? shelterHouse!;
      const spot = buildingWorkSpot(refuge, v.homeSlot);
      isSheltering = true;
      activity = 'idle'; activityLabel = 'В укрытии от набега';
      targetX = spot.x; targetY = spot.y; targetBuildingId = refuge.id;
    } else if (mustSleep && home) {
      const spot = buildingWorkSpot(home, v.homeSlot);
      activity = 'sleeping'; activityLabel = 'Спит в доме';
      targetX = spot.x; targetY = spot.y; targetBuildingId = home.id;
    } else if (mustWarm && home) {
      const spot = buildingWorkSpot(home, v.homeSlot);
      activity = 'warming'; activityLabel = 'Греется у очага';
      targetX = spot.x; targetY = spot.y; targetBuildingId = home.id;
    } else if (watchtower) {
      activity = 'idle'; activityLabel = `В дозоре: ${watchtower.label}`;
      targetX = watchtower.x + watchtower.width * 0.5; targetY = watchtower.y + watchtower.height + 0.35;
      targetBuildingId = watchtower.id;
    } else if (onMilitaryDuty) {
      const dest = chooseWorkDestination(map, settlement.buildings, 'retainer', 'normal', v.x, v.y, idx, false);
      activity = 'idle';
      activityLabel = v.isMercenary ? 'Наёмник на посту' : v.role === 'retainer' ? dest.label : 'Ополчение в сборе';
      targetX = dest.target.x; targetY = dest.target.y; targetBuildingId = dest.targetBuildingId;
    } else {
      const dest = chooseWorkDestination(map, settlement.buildings, v.role, settlement.globalPriority, v.x, v.y, idx, hasArmoryJob);
      activity = dest.activity; activityLabel = dest.label;
      targetX = dest.target.x; targetY = dest.target.y; targetBuildingId = dest.targetBuildingId;
    }

    const walkStep = VILLAGER_NEEDS_RULES.baseWalkSpeedTilesPerSec * horseWalkMult * stanceSpeedMult * dtSimSeconds;
    const moved = steerTowardPoint(map, settlement.buildings, v.x, v.y, targetX, targetY, walkStep);
    const refugeBuilding = isSheltering ? (home ?? shelterHouse) : home;
    const atRefuge = refugeBuilding !== null && isNearBuilding(moved.x, moved.y, refugeBuilding, 0.35);
    const isIndoors = atRefuge && (activity === 'sleeping' || activity === 'warming' || isSheltering);
    if (activity === 'sleeping' && !isIndoors) activityLabel = 'Идёт спать домой';
    else if (activity === 'warming' && !isIndoors) activityLabel = 'Идёт греться домой';
    else if (isSheltering && !isIndoors) activityLabel = 'Бежит в укрытие';
    else if (hasActiveBanner && squad && Math.hypot(moved.x - targetX, moved.y - targetY) > 0.25) {
      activityLabel = `Идёт к знамени: ${squad.name}`;
    }

    if (!onMilitaryDuty && activity === 'building' && targetBuildingId) {
      const site = settlement.buildings.find((b) => b.id === targetBuildingId && b.status === 'under_construction');
      if (site && isNearBuilding(moved.x, moved.y, site, 1.35)) {
        const contrib = deltaDays * computeWorkSpeedMultiplier(v) * (settlement.eventWorkSpeedMult ?? 1);
        buildContributionBySite.set(site.id, (buildContributionBySite.get(site.id) ?? 0) + contrib);
      } else if (site) {
        activityLabel = `Идёт на стройку: ${BUILDINGS_CONFIG[site.typeId].name}`;
      }
    }

    const nextNeeds = stepSingleVillagerNeeds(
      v, season, activity, isIndoors, hasFirewood, hasGarrisonHouse, hasMeadHall, deltaDays, civicMoodBonus,
    );
    const healthCheck = updateVillagerHealth(v, nextNeeds.hunger, nextNeeds.warmth, deltaDays);
    const updatedVillager: Villager = {
      ...v, x: moved.x, y: moved.y, targetX, targetY, facing: moved.facing,
      walkPhase: moved.moved > 0.005 ? v.walkPhase + moved.moved * 3.8 : v.walkPhase,
      activity, activityLabel, targetBuildingId, isIndoors, health: healthCheck.health, needs: nextNeeds,
    };
    if (healthCheck.fatalCause) deaths.push({ villager: updatedVillager, cause: healthCheck.fatalCause });
    else nextVillagers.push(updatedVillager);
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
        ? { ...settlement.stats, buildingsBuiltCount: settlement.stats.buildingsBuiltCount + completedCount }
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

export function countBuildersAtSite(villagers: readonly Villager[], building: BuildingInstance): number {
  let count = 0;
  for (const v of villagers) {
    if (v.activity === 'building' && v.targetBuildingId === building.id && isNearBuilding(v.x, v.y, building, 1.45)) {
      count += 1;
    }
  }
  return count;
}
