import { SQUAD_STANCES, type MercenaryOriginId } from '../data/armyConfig';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import type { ReligionId } from '../data/culturesConfig';
import type { VillagerEquipment } from '../data/equipmentConfig';
import {
  VILLAGER_NEEDS_RULES,
  type HeadgearId, type SkillId, type SocialEstateId, type TraitId, type VillagerGender, type VillagerRoleId,
} from '../data/villagersConfig';
import { DISASTER_RULES } from '../data/disastersConfig';
import { ECONOMY_RULES } from '../data/resourcesConfig';
import { DAY_DURATION_SECONDS_1X, type SeasonId } from '../data/worldConfig';
import { getDayNightState } from './dayNight';
import { applyLandslideClearWork } from './disasters';
import {
  findNearestBurningTile, findNearestDryRefugePoint, getActiveLandslideArea, getWeather,
  getWeatherBuildSpeedMult, getWeatherOutdoorColdMult, getWeatherWalkSpeedMult,
  isRiverPortFlooded, isTileFlooded, isWildfireActive,
} from './disasterTypes';
import { getTerrainAt, type WorldMap } from './mapGen';
import type { VillagerGenes } from '../data/geneticsConfig';
import { FALLBACK_TASK_LABELS, applyFallbackTasksProduction, selectWorkerFallbackTask, type FallbackTaskId } from './workerAi';
import { advanceModularBuilders, findNearestModularBuildTarget } from './modularWorkerStep';
import { advanceWorkCycleAfterMove, computeNextWorkCycleTarget, resolveDayOneOrFallbackDestination, type VillagerWorkPhase } from './villagerWorkCycle';
import type { BackgroundId, BodyBuildId, HairStyleId, PerkId, VillagerInjuryRecord } from '../data/traitsPerksConfig';
import { getVillagerInjuryMultipliers } from './combatAbilities';
import { hasPerk } from './characterProgression';
import { getCultureTerrainSpeedMult, getSettlementCulture } from './cultureModifiers';
import { getActiveClericInfo, getReligionMoodModifier } from './religion';
import type { BuildingInstance, SettlementState } from './settlement';
import { computeDraftBonuses } from './livestock';
import { getBearerRelativeSlotPoint, getSquadMembers, isOnMilitaryDuty, selectBestBannerBearer, type SquadState } from './squads';
import { buildingWorkSpot, chooseWorkDestination, isNearBuilding, steerTowardPoint } from './villagerMovement';
import { SOCIAL_RULES } from '../data/socialConfig';
import { buildVillagerAlerts, computeWorkSpeedMultiplier, createStartingVillagers, getFoodMultiplier, reassignHomesAndSyncOccupants, serveVillagerMeal, stepSingleVillagerNeeds, type VillagerAlert } from './villagerNeeds';
import { applyMortalityAndReassign, updateVillagerHealth } from './survival';
import { getWatchtowerBuildingForVillager, getWatchtowerEffects } from './watchtower';

export { buildVillagerAlerts, computeWorkSpeedMultiplier, createStartingVillagers, getFoodMultiplier, reassignHomesAndSyncOccupants, serveVillagerMeal, type VillagerAlert };

export interface VillagerAppearance {
  readonly skinTone: string; readonly hairColor: string; readonly tunicColor: string; readonly cloakColor: string;
  readonly headgear: HeadgearId; readonly headgearColor: string; readonly hasBeard: boolean; readonly beardStyle: 0 | 1 | 2;
  readonly hairStyle?: HairStyleId; readonly eyeColor?: string; readonly build?: BodyBuildId;
}

export interface VillagerNeeds { readonly hunger: number; readonly warmth: number; readonly energy: number; readonly mood: number; }
export type VillagerSkills = Record<SkillId, number>;
export type VillagerActivity = 'sleeping' | 'warming' | 'building' | 'working' | 'idle';

export interface Villager {
  readonly id: string;
  readonly name: string;
  readonly gender: VillagerGender;
  readonly age: number;
  readonly estate: SocialEstateId;
  readonly role: VillagerRoleId;
  readonly religion?: ReligionId;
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
  readonly backgroundId?: BackgroundId;
  readonly nickname?: string | null;
  readonly perks?: readonly PerkId[];
  readonly perkPoints?: number;
  readonly injuries?: readonly VillagerInjuryRecord[];
  readonly biography?: readonly string[];
  readonly killsCount?: number;
  readonly deserterWinsWithoutFlee?: number;
  readonly clanId?: string;
  readonly fatherId?: string | null;
  readonly motherId?: string | null;
  readonly genes?: VillagerGenes;
  readonly biologicalFatherId?: string;
  readonly isBastard?: boolean;
  readonly isSecretBastard?: boolean;
  readonly inbreedingCoeff?: number;
  readonly spouseId?: string | null;
  readonly loverId?: string | null;
  readonly griefDaysLeft?: number;
  readonly currentFallbackTask?: FallbackTaskId | null;
  readonly workPhase?: VillagerWorkPhase;
  readonly workPhaseTimer?: number;
  readonly carriedBatch?: number;
  readonly memories?: readonly import('../data/villagerLifeConfig').VillagerMemory[];
  readonly dream?: import('../data/villagerLifeConfig').VillagerDream | null;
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
  const dayNight = getDayNightState(season, dayProgress);
  const isNight = dayNight.isNight;
  const weather = getWeather(settlement);
  const outdoorColdMult = dayNight.outdoorColdMultiplier * getWeatherOutdoorColdMult(settlement);
  const weatherWalkMult = getWeatherWalkSpeedMult(settlement);
  const weatherBuildMult = getWeatherBuildSpeedMult(settlement);
  const wildfireOn = isWildfireActive(settlement);
  const floodActive = isRiverPortFlooded(settlement);
  const isFloodForbidden = floodActive ? (tx: number, ty: number) => isTileFlooded(map, settlement, tx, ty) : undefined;
  const landslideArea = getActiveLandslideArea(settlement);
  const hasFirewood = settlement.resources.firewood > 0.5;
  const horseWalkMult = computeDraftBonuses(settlement.livestock, 1, 1).walkSpeedMultiplier;
  const hasGarrisonHouse = settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'garrison_house');
  const hasMeadHall = settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'mead_hall');
  const hasB = (id: BuildingInstance['typeId']) => settlement.buildings.some((b) => b.status === 'completed' && b.typeId === id);
  const civicMoodBonus = getWatchtowerEffects(settlement).securityMoodBonus + (hasB('brewery_tavern') ? 6 : 0) + (hasB('church') ? 10 : 0) + (hasB('pfalz') ? 25 : 0) + (hasB('cathedral') ? 25 : 0);
  const clericActive = getActiveClericInfo(settlement).active;
  const hasArmoryJob = Boolean(settlement.armoryActiveJob || settlement.armoryQueue.length > 0);
  const houseMap = new Map<string, BuildingInstance>();
  let heatedHouses = 0;
  for (const b of settlement.buildings) {
    if (b.status !== 'completed') continue;
    houseMap.set(b.id, b);
    if (BUILDINGS_CONFIG[b.typeId].hasHearth) heatedHouses += 1;
  }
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

  const speicherB = settlement.buildings.find((b) => b.status === 'completed' && b.typeId === 'speicher');
  const speicherSpot = speicherB ? buildingWorkSpot(speicherB, 0) : { x: map.landmarks.clearingCenter.x + 0.5, y: map.landmarks.clearingCenter.y + 0.5 };
  const buildContributionBySite = new Map<string, number>();
  let landslideWorkTotal = 0;
  const deaths: Array<{ readonly villager: Villager; readonly cause: 'starvation' | 'freezing' }> = [];
  const nextVillagers: Villager[] = [];
  for (let idx = 0; idx < settlement.villagers.length; idx += 1) {
    const v = settlement.villagers[idx];
    const home = v.homeId ? houseMap.get(v.homeId) ?? null : null;
    const squad = v.squadId ? squadById.get(v.squadId) ?? null : null;
    const onMilitaryDuty = isOnMilitaryDuty(settlement, v);
    const watchtower = getWatchtowerBuildingForVillager(settlement, v.id);
    const hasActiveBanner = onMilitaryDuty && squad !== null && (squad.rallyPoint !== null || raidActive) && squad.stance !== 'retreat';

    const onGuardPost = watchtower !== null || onMilitaryDuty;
    const mustSleep = !hasActiveBanner && !raidActive && !wildfireOn && !onGuardPost && (v.activity === 'sleeping'
      ? v.needs.energy < VILLAGER_NEEDS_RULES.sleepWakeEnergy || isNight
      : isNight || v.needs.energy < VILLAGER_NEEDS_RULES.sleepTriggerEnergy);
    const mustWarm = !hasActiveBanner && !raidActive && !wildfireOn && !mustSleep && hasFirewood && home !== null &&
      (v.needs.warmth < 28 || (v.activity === 'warming' && v.needs.warmth < 76));

    let activity: VillagerActivity;
    let activityLabel: string;
    let targetX: number;
    let targetY: number;
    let targetBuildingId: string | null = null;
    let stanceSpeedMult = 1;
    let isSheltering = false;

    const inFloodWaterNow = floodActive && !v.isIndoors && isTileFlooded(map, settlement, Math.floor(v.x), Math.floor(v.y));
    const isInfant = v.age <= SOCIAL_RULES.infantMaxAge;
    let clearingLandslide = false;
    if (isInfant && !inFloodWaterNow) {
      const refuge = home ?? shelterHouse;
      const spot = refuge ? buildingWorkSpot(refuge, v.homeSlot) : { x: v.x, y: v.y };
      isSheltering = refuge !== null;
      activity = 'idle'; activityLabel = 'Младенец в доме';
      targetX = spot.x; targetY = spot.y; targetBuildingId = refuge?.id ?? null;
    } else if (hasActiveBanner && squad) {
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
    } else if (inFloodWaterNow) {
      const dry = findNearestDryRefugePoint(map, settlement, home, shelterHouse, v.x, v.y);
      activity = dry.buildingId ? 'warming' : 'idle';
      activityLabel = 'Спасается от паводка на сушу';
      targetX = dry.x; targetY = dry.y; targetBuildingId = dry.buildingId;
    } else if (wildfireOn && !onMilitaryDuty && !watchtower && v.age >= SOCIAL_RULES.adultMinAge) {
      const fire = findNearestBurningTile(settlement, v.x, v.y);
      activity = 'working'; activityLabel = 'Тушит пожар водой!';
      targetX = fire ? fire.x + 0.5 : v.x; targetY = fire ? fire.y + 0.5 : v.y;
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
      const dest = chooseWorkDestination(map, settlement.buildings, 'retainer', 'normal', v.x, v.y, idx, false, isFloodForbidden);
      activity = 'idle';
      activityLabel = v.isMercenary ? 'Наёмник на посту' : v.role === 'retainer' ? dest.label : 'Ополчение в сборе';
      targetX = dest.target.x; targetY = dest.target.y; targetBuildingId = dest.targetBuildingId;
    } else if (landslideArea && v.age >= SOCIAL_RULES.adultMinAge && (v.role === 'builder' || v.role === 'laborer')) {
      clearingLandslide = true;
      activity = 'working'; activityLabel = 'Расчищает завал камней';
      targetX = landslideArea.x - 0.55; targetY = landslideArea.y + 0.5 + ((idx % landslideArea.height) * 0.85);
    } else if (dayNight.isMiddayRest && v.age >= SOCIAL_RULES.adultMinAge) {
      const restHub = shelterHouse ?? settlement.buildings.find((b) => b.status === 'completed' && (b.typeId === 'well' || b.typeId === 'hearth_shrine' || b.typeId === 'speicher'));
      const spot = restHub ? { x: restHub.x + restHub.width * 0.5, y: restHub.y + restHub.height + 0.55 } : speicherSpot;
      activity = 'idle'; activityLabel = 'Полдень — обед и отдых';
      targetX = spot.x; targetY = spot.y; targetBuildingId = restHub?.id ?? null;
    } else {
      const baseDest = chooseWorkDestination(map, settlement.buildings, v.role, settlement.globalPriority, v.x, v.y, idx, hasArmoryJob, isFloodForbidden);
      const modTarget = (v.role === 'builder' || v.role === 'laborer') && baseDest.activity !== 'building' ? findNearestModularBuildTarget(settlement, v.x, v.y) : null;
      if (modTarget) {
        activity = 'building'; activityLabel = 'Строит модульное здание'; targetX = modTarget.x; targetY = modTarget.y; targetBuildingId = null;
      } else {
        const isIdleFb = baseDest.activity === 'idle' || baseDest.label === 'Готовит брёвна у амбара' || baseDest.label === 'Помогает по хозяйству';
        const fb = isIdleFb ? selectWorkerFallbackTask(settlement, v, season) : null;
        const dest = resolveDayOneOrFallbackDestination(map, settlement, v, baseDest, fb, idx, isFloodForbidden);
        activity = dest.activity; activityLabel = isInfant ? 'Младенец в доме' : dest.label;
        targetX = dest.target.x; targetY = dest.target.y; targetBuildingId = dest.targetBuildingId;
      }
    }

    const isCycleJob = !clearingLandslide && !onMilitaryDuty && !isInfant && !isSheltering && !inFloodWaterNow && !mustSleep && !mustWarm && !watchtower && !dayNight.isMiddayRest && activity === 'working';
    const cycleGoal = computeNextWorkCycleTarget(v, targetX, targetY, speicherSpot, isCycleJob);
    const floodWalkMult = inFloodWaterNow ? DISASTER_RULES.floodWalkSpeedMult : 1;
    const terrain = getTerrainAt(map, Math.floor(v.x), Math.floor(v.y));
    const terrainMult = (terrain === 'forest' && hasPerk(v, 'pathfinder') ? 1.25 : 1) * getCultureTerrainSpeedMult(getSettlementCulture(settlement), terrain);
    const nightHurryMult = mustSleep ? 1.3125 : 1;
    const walkStep = VILLAGER_NEEDS_RULES.baseWalkSpeedTilesPerSec * horseWalkMult * stanceSpeedMult * weatherWalkMult * floodWalkMult * terrainMult * nightHurryMult * getVillagerInjuryMultipliers(v).speedMult * dtSimSeconds;
    const moved = steerTowardPoint(map, settlement.buildings, v.x, v.y, cycleGoal.targetX, cycleGoal.targetY, walkStep, landslideArea);
    const cycleAfter = advanceWorkCycleAfterMove(cycleGoal.phase, v.workPhaseTimer ?? 0, v.carriedBatch ?? 0, moved.x, moved.y, cycleGoal.targetX, cycleGoal.targetY, dtSimSeconds, idx, isCycleJob);
    if (cycleAfter.labelOverride) activityLabel = cycleAfter.labelOverride;
    const refugeBuilding = isSheltering ? (home ?? shelterHouse) : home;
    const atRefuge = refugeBuilding !== null && isNearBuilding(moved.x, moved.y, refugeBuilding, 0.35);
    const isIndoors = atRefuge && (activity === 'sleeping' || activity === 'warming' || isSheltering);
    if (inFloodWaterNow && !isIndoors) activityLabel = 'Спасается от паводка на сушу';
    else if (isInfant && isIndoors) activityLabel = 'Младенец в доме';
    else if (activity === 'sleeping' && !isIndoors) activityLabel = 'Идёт спать домой';
    else if (activity === 'warming' && !isIndoors) activityLabel = 'Идёт греться домой';
    else if (isSheltering && !isIndoors) activityLabel = 'Бежит в укрытие';
    else if (hasActiveBanner && squad && Math.hypot(moved.x - targetX, moved.y - targetY) > 0.25) activityLabel = `Идёт к знамени: ${squad.name}`;

    const culture = getSettlementCulture(settlement);
    if (clearingLandslide && landslideArea) {
      const cx = Math.max(landslideArea.x, Math.min(landslideArea.x + landslideArea.width, moved.x));
      const cy = Math.max(landslideArea.y, Math.min(landslideArea.y + landslideArea.height, moved.y));
      if (Math.hypot(moved.x - cx, moved.y - cy) <= 1.8) landslideWorkTotal += deltaDays * computeWorkSpeedMultiplier(v, settlement.villagers, settlement.relationships, culture) * (settlement.eventWorkSpeedMult ?? 1);
      else activityLabel = 'Идёт расчищать завал';
    } else if (!onMilitaryDuty && !isInfant && activity === 'building' && targetBuildingId) {
      const site = settlement.buildings.find((b) => b.id === targetBuildingId && b.status === 'under_construction');
      if (site && isNearBuilding(moved.x, moved.y, site, 1.35)) {
        const contrib = deltaDays * computeWorkSpeedMultiplier(v, settlement.villagers, settlement.relationships, culture) * (settlement.eventWorkSpeedMult ?? 1) * weatherBuildMult;
        buildContributionBySite.set(site.id, (buildContributionBySite.get(site.id) ?? 0) + contrib);
      } else if (site) activityLabel = `Идёт на стройку: ${BUILDINGS_CONFIG[site.typeId].name}`;
    }

    const isFallbackEligible = !clearingLandslide && !onMilitaryDuty && !isInfant && !isSheltering && !inFloodWaterNow && (activity === 'idle' || activityLabel === 'Готовит брёвна у амбара' || activityLabel === 'Помогает по хозяйству' || targetBuildingId === null);
    const nextFallbackTask: FallbackTaskId | null = isFallbackEligible ? selectWorkerFallbackTask(settlement, v, season) : null;
    if (nextFallbackTask && cycleAfter.workPhase !== 'hauling' && targetBuildingId === null && activity === 'idle') {
      activity = 'working'; activityLabel = `Помогает: ${FALLBACK_TASK_LABELS[nextFallbackTask]}`;
    }

    const nextNeeds = stepSingleVillagerNeeds(
      v, season, activity, isIndoors, hasFirewood, hasGarrisonHouse, hasMeadHall, deltaDays,
      civicMoodBonus + getReligionMoodModifier(settlement, v, dayNumber, clericActive), outdoorColdMult, dayNight.nightSleepRecoveryMultiplier, weather, inFloodWaterNow,
    );
    const healthCheck = updateVillagerHealth(v, nextNeeds.hunger, nextNeeds.warmth, deltaDays, weather, isIndoors, inFloodWaterNow);
    const updatedVillager: Villager = {
      ...v, x: moved.x, y: moved.y, targetX: cycleGoal.targetX, targetY: cycleGoal.targetY, facing: moved.facing,
      walkPhase: moved.moved > 0.005 ? v.walkPhase + Math.min(moved.moved, VILLAGER_NEEDS_RULES.baseWalkSpeedTilesPerSec * (1 / 60) * 2.5) * 3.8 : v.walkPhase,
      activity, activityLabel, targetBuildingId, isIndoors, health: healthCheck.health,
      injuredDays: healthCheck.caughtCold ? Math.max(v.injuredDays ?? 0, 2) : v.injuredDays,
      needs: nextNeeds, currentFallbackTask: nextFallbackTask,
      workPhase: cycleAfter.workPhase, workPhaseTimer: cycleAfter.workPhaseTimer, carriedBatch: cycleAfter.carriedBatch,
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

  const extraWinterNightBurn =
    dayNight.winterNightFirewoodMultiplier > 1 && heatedHouses > 0 && settlement.resources.firewood > 0
      ? Math.round(heatedHouses * ECONOMY_RULES.firewoodPerHouseKgPerDay.winter * (dayNight.winterNightFirewoodMultiplier - 1) * deltaDays * 100) / 100
      : 0;
  let nextSettlement: SettlementState = {
    ...settlement,
    resources: extraWinterNightBurn > 0 ? { ...settlement.resources, firewood: Math.max(0, Math.round((settlement.resources.firewood - extraWinterNightBurn) * 100) / 100) } : settlement.resources,
    villagers: nextVillagers,
    buildings: nextBuildings,
    stats: completedCount > 0 ? { ...settlement.stats, buildingsBuiltCount: settlement.stats.buildingsBuiltCount + completedCount } : settlement.stats,
  };
  if (completedCount > 0) {
    const synced = reassignHomesAndSyncOccupants(nextSettlement.villagers, nextSettlement.buildings);
    nextSettlement = { ...nextSettlement, villagers: synced.villagers, buildings: synced.buildings };
  }
  nextSettlement = advanceModularBuilders(map, nextSettlement, nextVillagers, deltaDays).settlement;
  if (landslideWorkTotal > 0) nextSettlement = applyLandslideClearWork(nextSettlement, landslideWorkTotal, dayNumber);
  if (deaths.length > 0) nextSettlement = applyMortalityAndReassign(nextSettlement, nextSettlement.villagers, deaths, dayNumber);
  return applyFallbackTasksProduction(nextSettlement, deltaDays);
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
