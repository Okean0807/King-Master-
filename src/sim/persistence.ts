import { DEFAULT_BIOME_ID, isValidBiomeId, type BiomeId } from '../data/biomesConfig';
import { CULTURES_CONFIG, DEFAULT_CULTURE_ID, isValidCultureId, type CultureId, type ReligionId } from '../data/culturesConfig';
import type { TitheModeId } from '../data/religionConfig';
import { EQUIPMENT_CONFIG, type EquipmentItemId } from '../data/equipmentConfig';
import { ECONOMY_RULES } from '../data/resourcesConfig';
import type { GlobalPriorityId } from '../data/villagersConfig';
import { DEFAULT_MAP_SEED, SPEED_OPTIONS, type SimSpeed } from '../data/worldConfig';
import type { ArmoryCraftJob } from './armory';
import { normalizeEquipmentStock } from './armory';
import { normalizeEnvironmentState } from './disasterTypes';
import { normalizeDynastyState } from './dynasty';
import { normalizeSettlementGenetics } from './geneticsRegistry';
import { normalizeFieldPlot, type FieldPlotState } from './farming';
import { normalizeAnimalRecords, syncHerdAndDogsFromAnimals } from './animalBreeding';
import { normalizeDogs } from './kennel';
import { normalizeLivestockHerd } from './livestock';
import { normalizeRelationships } from './relationships';
import { normalizeCourtIntrigueState } from './courtIntrigue';
import { normalizeDucalInfluenceState } from './ducalInfluence';
import { normalizeRiverFleetState } from './riverFleet';
import { normalizeModularTiles } from './modularGrid';
import { recomputeModularRooms } from './roomSystem'; import { normalizeV240SettlementFields } from './storyArcs';
import { normalizeSiegeState } from './siege';
import { normalizeWatchtowerGarrisons } from './watchtower';
import { buildSeasonalMercenaryOffers } from './mercenaries';
import {
  isFiniteNum,
  isRecord,
  normalizeBuilding,
  normalizeDailyFlows,
  normalizeDailySummary,
  normalizeEventLog,
  normalizeMercenaryOffers,
  normalizeMerchantVisit,
  normalizeMilitiaIssuedGear,
  normalizeMilitiaPreviousRoles,
  normalizeResources,
  normalizeSquads,
  normalizeVillager,
} from './persistenceNormalizers';
import type { BuildingInstance, SettlementState } from './settlement';
import { INITIAL_OUTCOME, INITIAL_YEAR_STATS } from './survival';
import { createInitialTradeChannels } from './trade';
import {
  normalizeAchievementsState,
  normalizeCapturedSpies,
  normalizeCounterIntelState,
  normalizeCourtState,
  normalizeDecreesState,
  normalizeDeepTradeState,
  normalizeNobleVisitsState,
  normalizePlayerVassalState,
  normalizePrisoners,
} from './deepTradePersistence';
import { normalizeWorldMapState } from './worldTick';

export const SAVE_STORAGE_KEY = 'king-master-save-v1';
export const SAVE_SCHEMA_VERSION = 1;

export interface SavePayload {
  readonly version: number;
  readonly savedAtIso: string;
  readonly mapSeed: number;
  readonly mapSize?: number;
  readonly biomeId?: BiomeId;
  readonly totalTicks: number;
  readonly lastProcessedDay: number;
  readonly lastMealSlot: number;
  readonly speed: SimSpeed;
  readonly settlement: SettlementState;
}

export function serializeSavePayload(payload: SavePayload): string {
  return JSON.stringify(payload);
}

function normalizeOutcome(raw: unknown): SettlementState['outcome'] {
  if (!isRecord(raw)) return INITIAL_OUTCOME;
  if (raw.status === 'victory') {
    return {
      status: 'victory',
      dayReached: isFiniteNum(raw.dayReached) ? raw.dayReached : 181,
      victoryAcknowledged: Boolean(raw.victoryAcknowledged),
    };
  }
  if (raw.status === 'defeat') {
    return {
      status: 'defeat',
      dayReached: isFiniteNum(raw.dayReached) ? raw.dayReached : 1,
      cause: typeof raw.cause === 'string' && raw.cause ? raw.cause : 'Поселение погибло',
      ...(raw.dynastyExtinct ? { dynastyExtinct: true } : {}),
    };
  }
  return {
    status: 'playing',
    victoryAcknowledged: Boolean(raw.victoryAcknowledged),
  };
}

function normalizeGlobalPriority(raw: unknown): GlobalPriorityId {
  if (raw === 'build_and_fields' || raw === 'firewood_survival') return raw;
  return 'normal';
}

export function deserializeSavePayload(raw: string | null): SavePayload | null {
  if (!raw || typeof raw !== 'string') return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  try {
    if (!isRecord(parsed) || parsed.version !== SAVE_SCHEMA_VERSION) return null;
    if (
      !isFiniteNum(parsed.totalTicks) ||
      parsed.totalTicks < 0 ||
      !isFiniteNum(parsed.lastProcessedDay) ||
      parsed.lastProcessedDay < 0 ||
      !isFiniteNum(parsed.lastMealSlot)
    ) {
      return null;
    }
    const mapSeed = isFiniteNum(parsed.mapSeed) ? Math.floor(parsed.mapSeed) : DEFAULT_MAP_SEED;
    const biomeId: BiomeId = isValidBiomeId(parsed.biomeId) ? parsed.biomeId : DEFAULT_BIOME_ID;

    const speedRaw = parsed.speed;
    const speed: SimSpeed = SPEED_OPTIONS.includes(speedRaw as SimSpeed)
      ? (speedRaw as SimSpeed)
      : 1;

    if (!isRecord(parsed.settlement)) return null;
    const s = parsed.settlement;

    const resources = normalizeResources(s.resources);
    if (!resources) return null;

    if (!Array.isArray(s.buildings) || !Array.isArray(s.villagers)) return null;
    const buildings: BuildingInstance[] = [];
    for (const item of s.buildings) {
      const b = normalizeBuilding(item);
      if (!b) return null;
      buildings.push(b);
    }

    const villagers: SettlementState['villagers'][number][] = [];
    for (const item of s.villagers) {
      const v = normalizeVillager(item);
      if (!v) return null;
      villagers.push(v);
    }

    const merchants = isRecord(s.merchants)
      ? {
          overland: normalizeMerchantVisit(s.merchants.overland),
          river: normalizeMerchantVisit(s.merchants.river),
        }
      : createInitialTradeChannels();

    const fieldPlots: Record<string, FieldPlotState> = {};
    if (isRecord(s.fieldPlots)) {
      for (const [key, val] of Object.entries(s.fieldPlots)) {
        if (isRecord(val)) {
          fieldPlots[key] = normalizeFieldPlot(key, val as Partial<FieldPlotState>);
        }
      }
    }

    const stats = isRecord(s.stats)
      ? {
          totalGrainHarvestedKg: isFiniteNum(s.stats.totalGrainHarvestedKg)
            ? s.stats.totalGrainHarvestedKg
            : 0,
          totalCarcassesHunted: isFiniteNum(s.stats.totalCarcassesHunted)
            ? s.stats.totalCarcassesHunted
            : 0,
          deathsCount: isFiniteNum(s.stats.deathsCount) ? s.stats.deathsCount : 0,
          buildingsBuiltCount: isFiniteNum(s.stats.buildingsBuiltCount)
            ? s.stats.buildingsBuiltCount
            : 0,
          raidsRepelled: isFiniteNum(s.stats.raidsRepelled)
            ? Math.max(0, Math.floor(s.stats.raidsRepelled))
            : 0,
          lastDeathCause:
            s.stats.lastDeathCause === 'starvation'
              ? ('starvation' as const)
              : s.stats.lastDeathCause === 'freezing'
                ? ('freezing' as const)
                : null,
        }
      : INITIAL_YEAR_STATS;

    const rawJob = isRecord(s.armoryActiveJob) ? s.armoryActiveJob : null;
    const armoryActiveJob: ArmoryCraftJob | null =
      rawJob && typeof rawJob.itemId === 'string' && EQUIPMENT_CONFIG[rawJob.itemId as EquipmentItemId]
        ? {
            itemId: rawJob.itemId as EquipmentItemId,
            progressDays: isFiniteNum(rawJob.progressDays) ? Math.max(0, rawJob.progressDays) : 0,
            requiredDays: isFiniteNum(rawJob.requiredDays)
              ? Math.max(0.5, rawJob.requiredDays)
              : EQUIPMENT_CONFIG[rawJob.itemId as EquipmentItemId].craftDays,
          }
        : null;
    const armoryQueue: EquipmentItemId[] = Array.isArray(s.armoryQueue)
      ? s.armoryQueue.filter(
          (id): id is EquipmentItemId =>
            typeof id === 'string' && Boolean(EQUIPMENT_CONFIG[id as EquipmentItemId]),
        )
      : [];

    const normHerd = normalizeLivestockHerd(s.livestock);
    const normSquads = normalizeSquads(s.squads);
    const normDogs = normalizeDogs(s.dogs, normSquads);
    const animals = normalizeAnimalRecords(s.animals, normHerd, normDogs, mapSeed);
    const syncedAnimals = animals.length > 0 ? syncHerdAndDogsFromAnimals(animals, normDogs) : null;
    const settlementBiomeId: BiomeId = isValidBiomeId(s.biomeId) ? s.biomeId : biomeId;
    const culture: CultureId = isValidCultureId(s.culture) ? s.culture : DEFAULT_CULTURE_ID;
    const religion: ReligionId = s.religion === 'norse_pagan' || s.religion === 'slavic_pagan' || s.religion === 'christian' ? s.religion : CULTURES_CONFIG[culture].defaultReligion;
    const titheMode: TitheModeId = s.titheMode === 'diocese' ? 'diocese' : 'eigenkirche';
    const settlement: SettlementState = {
      biomeId: settlementBiomeId,
      culture,
      religion,
      titheMode,
      population: villagers.length,
      settlementTier:
        s.settlementTier === 5 ? 5 : s.settlementTier === 4 ? 4 : s.settlementTier === 3 ? 3 : s.settlementTier === 2 ? 2 : 1,
      resources,
      equipmentStock: normalizeEquipmentStock(s.equipmentStock),
      armoryActiveJob,
      armoryQueue,
      buildings,
      villagers,
      globalPriority: normalizeGlobalPriority(s.globalPriority),
      seedReserveLocked: typeof s.seedReserveLocked === 'boolean' ? s.seedReserveLocked : true,
      seedReserveKg: isFiniteNum(s.seedReserveKg) && s.seedReserveKg >= 0
        ? s.seedReserveKg
        : ECONOMY_RULES.seedReserveKg,
      lastDailySummary: normalizeDailySummary(s.lastDailySummary),
      fieldPlots,
      toolWearAccumulator: isFiniteNum(s.toolWearAccumulator) ? Math.max(0, s.toolWearAccumulator) : 0,
      huntingProgress: isFiniteNum(s.huntingProgress) ? Math.max(0, s.huntingProgress) : 0,
      huntingCatchCount: isFiniteNum(s.huntingCatchCount) ? Math.max(0, Math.floor(s.huntingCatchCount)) : 0,
      charcoalPitProgress: isFiniteNum(s.charcoalPitProgress) ? Math.max(0, s.charcoalPitProgress) : 0,
      daysSinceLastImmigration: isFiniteNum(s.daysSinceLastImmigration)
        ? Math.max(0, s.daysSinceLastImmigration)
        : 0,
      nextImmigrationInterval: isFiniteNum(s.nextImmigrationInterval)
        ? Math.max(15, Math.min(20, Math.round(s.nextImmigrationInterval)))
        : 16,
      immigrationCount: isFiniteNum(s.immigrationCount) ? Math.max(0, s.immigrationCount) : 0,
      lastImmigrantDay: isFiniteNum(s.lastImmigrantDay) ? s.lastImmigrantDay : null,
      lastImmigrantVillagerId:
        typeof s.lastImmigrantVillagerId === 'string' ? s.lastImmigrantVillagerId : null,
      livestock: syncedAnimals ? syncedAnimals.livestock : normHerd,
      animals,
      livestockStarving: Boolean(s.livestockStarving),
      pigBreedProgress: isFiniteNum(s.pigBreedProgress) ? Math.max(0, Math.floor(s.pigBreedProgress)) : 0,
      lastFeastDay: isFiniteNum(s.lastFeastDay) ? s.lastFeastDay : null,
      lastGreatFeastDay: isFiniteNum(s.lastGreatFeastDay) ? s.lastGreatFeastDay : null,
      dailyFlows: normalizeDailyFlows(s.dailyFlows),
      eventLog: normalizeEventLog(s.eventLog),
      merchants,
      militiaActive: Boolean(s.militiaActive),
      militiaPreviousRoles: normalizeMilitiaPreviousRoles(s.militiaPreviousRoles),
      militiaIssuedGear: normalizeMilitiaIssuedGear(s.militiaIssuedGear),
      squads: normSquads,
      mercenaryOffers: normalizeMercenaryOffers(s.mercenaryOffers) ?? buildSeasonalMercenaryOffers(buildings, 1),
      mercenaryUnpaidDays: isFiniteNum(s.mercenaryUnpaidDays) ? Math.max(0, Math.floor(s.mercenaryUnpaidDays)) : 0,
      mercenaryDebtPfennigs: isFiniteNum(s.mercenaryDebtPfennigs) ? Math.max(0, s.mercenaryDebtPfennigs) : 0,
      watchtowerGarrisons: normalizeWatchtowerGarrisons(s.watchtowerGarrisons, buildings, villagers),
      dogs: syncedAnimals ? syncedAnimals.dogs : normDogs,
      activeRaid: null,
      pendingRaidWarning:
        isRecord(s.pendingRaidWarning) &&
        (s.pendingRaidWarning.type === 'wolves' || s.pendingRaidWarning.type === 'bandits' || s.pendingRaidWarning.type === 'danes' || s.pendingRaidWarning.type === 'deserters') &&
        isFiniteNum(s.pendingRaidWarning.arrivalDay)
          ? {
              type: s.pendingRaidWarning.type,
              arrivalDay: Math.max(1, Math.floor(s.pendingRaidWarning.arrivalDay)),
              estimatedCount: isFiniteNum(s.pendingRaidWarning.estimatedCount) ? Math.max(1, Math.floor(s.pendingRaidWarning.estimatedCount)) : 5,
              originLabel: typeof s.pendingRaidWarning.originLabel === 'string' ? s.pendingRaidWarning.originLabel : 'Окраина',
            }
          : null,
      lastBattleReport: null,
      nextRaidDay: isFiniteNum(s.nextRaidDay) ? Math.max(1, Math.floor(s.nextRaidDay)) : Math.max(22, Math.floor(parsed.lastProcessedDay) + 18),
      dynasty: normalizeDynastyState(s.dynasty, mapSeed),
      activeEvent: null,
      lastHistoricalEventId: typeof s.lastHistoricalEventId === 'string' ? (s.lastHistoricalEventId as SettlementState['lastHistoricalEventId']) : null,
      nextHistoricalEventDay: isFiniteNum(s.nextHistoricalEventDay) ? Math.max(1, Math.floor(s.nextHistoricalEventDay)) : Math.max(18, Math.floor(parsed.lastProcessedDay) + 16),
      eventWorkSpeedMult: isFiniteNum(s.eventWorkSpeedMult) && s.eventWorkSpeedMult > 0 ? Math.min(2, s.eventWorkSpeedMult) : 1,
      eventWorkSpeedUntilDay: isFiniteNum(s.eventWorkSpeedUntilDay) ? Math.floor(s.eventWorkSpeedUntilDay) : null,
      riverBoatsCount: isFiniteNum(s.riverBoatsCount) ? Math.max(0, Math.min(10, Math.floor(s.riverBoatsCount))) : 0,
      worldMap: normalizeWorldMapState(s.worldMap, mapSeed),
      environment: normalizeEnvironmentState(s.environment),
      relationships: normalizeRelationships(s.relationships),
      ...(isFiniteNum(s.sacrificeMoraleUntilDay) ? { sacrificeMoraleUntilDay: Math.max(0, Math.floor(s.sacrificeMoraleUntilDay)) } : {}),
      ...(isFiniteNum(s.bishopAidCooldownUntilDay) ? { bishopAidCooldownUntilDay: Math.max(0, Math.floor(s.bishopAidCooldownUntilDay)) } : {}),
      ...(typeof s.paganApostate === 'boolean' ? { paganApostate: s.paganApostate } : {}),
      ...(isFiniteNum(s.religionUnrestUntilDay) ? { religionUnrestUntilDay: Math.max(0, Math.floor(s.religionUnrestUntilDay)) } : {}),
      ...(isFiniteNum(s.bishopPunitiveRaidDay) ? { bishopPunitiveRaidDay: Math.max(0, Math.floor(s.bishopPunitiveRaidDay)) } : {}),
      deepTrade: normalizeDeepTradeState(s.deepTrade),
      prisoners: normalizePrisoners(s.prisoners),
      capturedSpies: normalizeCapturedSpies(s.capturedSpies),
      counterIntel: normalizeCounterIntelState(s.counterIntel),
      court: normalizeCourtState(s.court),
      nobleVisits: normalizeNobleVisitsState(s.nobleVisits),
      playerVassal: normalizePlayerVassalState(s.playerVassal),
      achievements: normalizeAchievementsState(s.achievements),
      startYear: isFiniteNum(s.startYear) ? Math.max(800, Math.min(1200, Math.floor(s.startYear))) : 919,
      autoHelpIdleWorkers: typeof s.autoHelpIdleWorkers === 'boolean' ? s.autoHelpIdleWorkers : true,
      decrees: normalizeDecreesState(s.decrees),
      pendingExpeditionEncounter: null,
      activeExpeditionBattle: null,
      siegeEquipment: normalizeSiegeState(s.siegeEquipment),
      riverFleet: normalizeRiverFleetState(s.riverFleet, isFiniteNum(s.riverBoatsCount) ? Math.floor(s.riverBoatsCount) : 0),
      courtIntrigue: normalizeCourtIntrigueState(s.courtIntrigue),
      ducalInfluence: normalizeDucalInfluenceState(s.ducalInfluence),
      playerClaims: Array.isArray(s.playerClaims) ? s.playerClaims.filter((x): x is string => typeof x === 'string') : [],
      modularTiles: normalizeModularTiles(s.modularTiles),
      modularRooms: recomputeModularRooms(normalizeModularTiles(s.modularTiles), isRecord(parsed.map) && isFiniteNum(parsed.map.width) ? parsed.map.width : 160, isRecord(parsed.map) && isFiniteNum(parsed.map.height) ? parsed.map.height : 160),
      pfalzSeat: isRecord(s.pfalzSeat) ? { seatRoomId: typeof s.pfalzSeat.seatRoomId === 'string' ? s.pfalzSeat.seatRoomId : null, isOnCastleHill: Boolean(s.pfalzSeat.isOnCastleHill), hasMovedToHillBefore: Boolean(s.pfalzSeat.hasMovedToHillBefore) } : { seatRoomId: null, isOnCastleHill: false, hasMovedToHillBefore: false },
      advisorRooms: isRecord(s.advisorRooms) ? (s.advisorRooms as SettlementState['advisorRooms']) : {},
      ...normalizeV240SettlementFields(s),
      stats,
      outcome: normalizeOutcome(s.outcome),
    };

    return {
      version: SAVE_SCHEMA_VERSION,
      savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : new Date(0).toISOString(),
      mapSeed,
      mapSize: isFiniteNum(parsed.mapSize) && parsed.mapSize >= 96 ? Math.floor(parsed.mapSize) : 96,
      biomeId,
      totalTicks: Math.floor(parsed.totalTicks),
      lastProcessedDay: Math.floor(parsed.lastProcessedDay),
      lastMealSlot: Math.floor(parsed.lastMealSlot),
      speed,
      settlement: normalizeSettlementGenetics(settlement, s.clans, s.genealogy, mapSeed),
    };
  } catch {
    return null;
  }
}
