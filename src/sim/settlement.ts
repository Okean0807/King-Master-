import type { MercenaryOffer } from '../data/armyConfig';
import type { BiomeId } from '../data/biomesConfig';
import { BUILDINGS_CONFIG, type BuildingTypeId } from '../data/buildingsConfig';
import { CULTURES_CONFIG, DEFAULT_CULTURE_ID, type CultureId, type ReligionId } from '../data/culturesConfig';
import type { TitheModeId } from '../data/religionConfig';
import type { HistoricalEventId } from '../data/eventsConfig';
import { ECONOMY_RULES, STARTING_RESOURCES, type ResourceInventory } from '../data/resourcesConfig';
import type { GlobalPriorityId, VillagerRoleId } from '../data/villagersConfig';
import type { SeasonId } from '../data/worldConfig';
import { createEmptyEquipmentStock, type EquipmentItemId, type EquipmentStock } from '../data/equipmentConfig';
import type { ArmoryCraftJob } from './armory';
import { getTerrainAt, type WorldMap } from './mapGen';
import type { BuildingOrientation } from './buildingPlacement';
import { getSettlementStats } from './buildingSystem';
import type { ActiveHistoricalEvent } from './events';
import type { FieldPlotState } from './farming';
import type { AnimalRecord } from './animalBreeding';
import type { DogInstance } from './kennel';
import { createEmptyHerd, type LivestockHerd } from './livestock';
import { buildSeasonalMercenaryOffers } from './mercenaries';
import type { ActiveRaidState, BattleReport, PendingRaidWarning } from './raids';
import { createInitialDynasty, type DynastyState } from './dynasty';
import { createInitialSquads, type SquadState } from './squads';
import { createInitialDeepTradeState, type DeepTradeState } from './deepTradeTypes';
import type { ExpeditionBattleState, PendingExpeditionEncounter } from './expeditionBattle';
import type { PrisonerRecord } from './prisonersDeep';
import { createInitialTradeChannels, type TradeChannelsState } from './trade';
import { INITIAL_OUTCOME, INITIAL_YEAR_STATS, type GameOutcomeState, type SettlementYearStats } from './survival';
import { getMilitaryOrBaseFoodDemandKg } from './villagerNeeds';
import { createStartingVillagers, type Villager } from './villagers';
import { createInitialEnvironmentState, type EnvironmentState } from './disasterTypes';
import type { RelationshipMap } from '../data/socialConfig';
import { initializeSettlementGenetics, type AncestorRecord, type ClanRecord } from './geneticsRegistry';
import { initializeStartingRelationships } from './relationships';
import { createInitialWorldMapState, type WorldMapState } from './worldTick';

export type BuildingStatus = 'completed' | 'under_construction';

export interface BuildingInstance {
  readonly id: string;
  readonly typeId: BuildingTypeId;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly orientation?: BuildingOrientation;
  readonly label: string;
  readonly occupants: number;
  readonly status: BuildingStatus;
  readonly progress: number;
  readonly hp?: number;
  readonly maxHp?: number;
}

export interface DailyEconomySummary {
  readonly dayProcessed: number;
  readonly foodConsumedKg: number;
  readonly foodDeficitKg: number;
  readonly firewoodConsumedKg: number;
  readonly firewoodDeficitKg: number;
  readonly spoiledKg: number;
}

export interface DailyDemand {
  readonly foodKgPerDay: number;
  readonly firewoodKgPerDay: number;
  readonly heatedHouses: number;
}

export interface DailyResourceFlows {
  readonly grainDeltaKg: number;
  readonly foodProducedKg: number;
  readonly firewoodProducedKg: number;
  readonly logsDelta: number;
  readonly ironDeltaKg: number;
  readonly hidesAndFursDelta: number;
}

export interface SettlementEventLogEntry {
  readonly id: string;
  readonly day: number;
  readonly kind: 'hunt' | 'farm' | 'craft' | 'trade' | 'feast' | 'warning';
  readonly text: string;
}

export interface SettlementStartOptions {
  readonly startSiteId?: string;
  readonly customCoords?: { readonly x: number; readonly y: number };
  readonly culture?: CultureId; readonly startYear?: number; readonly mapSize?: number;
}

export interface SettlementState {
  readonly biomeId?: BiomeId;
  readonly culture?: CultureId;
  readonly religion?: ReligionId;
  readonly population: number;
  readonly settlementTier: 1 | 2 | 3 | 4 | 5;
  readonly resources: Readonly<ResourceInventory>;
  readonly equipmentStock: Readonly<EquipmentStock>;
  readonly armoryActiveJob: ArmoryCraftJob | null;
  readonly armoryQueue: readonly EquipmentItemId[];
  readonly buildings: readonly BuildingInstance[];
  readonly villagers: readonly Villager[];
  readonly globalPriority: GlobalPriorityId;
  readonly seedReserveLocked: boolean;
  readonly seedReserveKg: number;
  readonly lastDailySummary: DailyEconomySummary | null;
  readonly fieldPlots: Readonly<Record<string, FieldPlotState>>;
  readonly toolWearAccumulator: number;
  readonly huntingProgress: number;
  readonly huntingCatchCount: number;
  readonly charcoalPitProgress: number;
  readonly daysSinceLastImmigration: number;
  readonly nextImmigrationInterval: number;
  readonly immigrationCount: number;
  readonly lastImmigrantDay: number | null;
  readonly lastImmigrantVillagerId: string | null;
  readonly livestock: Readonly<LivestockHerd>;
  readonly animals?: readonly AnimalRecord[];
  readonly livestockStarving?: boolean;
  readonly pigBreedProgress: number;
  readonly lastFeastDay: number | null;
  readonly lastGreatFeastDay: number | null;
  readonly dailyFlows: DailyResourceFlows;
  readonly eventLog: readonly SettlementEventLogEntry[];
  readonly merchants: TradeChannelsState;
  readonly militiaActive: boolean;
  readonly militiaPreviousRoles: Readonly<Record<string, VillagerRoleId>>;
  readonly militiaIssuedGear?: Readonly<Record<string, { readonly weapon?: 'spear'; readonly shield?: 'roundShield' }>>;
  readonly squads: readonly SquadState[];
  readonly mercenaryOffers: readonly MercenaryOffer[];
  readonly mercenaryUnpaidDays: number;
  readonly mercenaryDebtPfennigs: number;
  readonly watchtowerGarrisons: Readonly<Record<string, readonly string[]>>;
  readonly dogs: readonly DogInstance[];
  readonly activeRaid?: ActiveRaidState | null;
  readonly pendingRaidWarning?: PendingRaidWarning | null;
  readonly lastBattleReport?: BattleReport | null;
  readonly nextRaidDay?: number;
  readonly dynasty?: DynastyState;
  readonly activeEvent?: ActiveHistoricalEvent | null;
  readonly lastHistoricalEventId?: HistoricalEventId | null;
  readonly nextHistoricalEventDay?: number;
  readonly eventWorkSpeedMult?: number;
  readonly eventWorkSpeedUntilDay?: number | null;
  readonly riverBoatsCount?: number;
  readonly worldMap?: WorldMapState;
  readonly environment?: EnvironmentState;
  readonly clans?: Readonly<Record<string, ClanRecord>>;
  readonly genealogy?: Readonly<Record<string, AncestorRecord>>;
  readonly relationships?: RelationshipMap;
  readonly titheMode?: TitheModeId;
  readonly sacrificeMoraleUntilDay?: number;
  readonly bishopAidCooldownUntilDay?: number;
  readonly paganApostate?: boolean;
  readonly religionUnrestUntilDay?: number;
  readonly bishopPunitiveRaidDay?: number;
  readonly deepTrade?: DeepTradeState;
  readonly prisoners?: readonly PrisonerRecord[]; readonly capturedSpies?: readonly import('./espionage').CapturedSpyRecord[];
  readonly counterIntel?: import('./counterIntel').CounterIntelState; readonly court?: import('./court').CourtState;
  readonly nobleVisits?: import('./nobleVisits').NobleVisitsState; readonly playerVassal?: import('./vassalPlayer').PlayerVassalState; readonly achievements?: import('./achievements').AchievementsState;
  readonly startYear?: number; readonly autoHelpIdleWorkers?: boolean; readonly decrees?: import('./decrees').DecreesState;
  readonly pendingExpeditionEncounter?: PendingExpeditionEncounter | null; readonly activeExpeditionBattle?: ExpeditionBattleState | null;
  readonly siegeEquipment?: import('./siege').SiegeState; readonly riverFleet?: import('./riverFleet').RiverFleetState;
  readonly courtIntrigue?: import('./courtIntrigue').CourtIntrigueState; readonly ducalInfluence?: import('./ducalInfluence').DucalInfluenceState; readonly playerClaims?: readonly string[]; readonly pfalzSeat?: import('./pfalzSeat').PfalzSeatState; readonly advisorRooms?: import('./courtQuarters').AdvisorRoomsMap;
  readonly modularTiles?: Readonly<Record<string, import('./modularGrid').ModularTile>>; readonly modularRooms?: readonly import('./modularGrid').ModularRoom[];
  readonly gravestones?: readonly import('./communityRites').Gravestone[]; readonly activeRites?: readonly import('./communityRites').ActiveMapRite[];
  readonly storyArcState?: import('./storyArcs').StoryArcState; readonly unlockedCodexIds?: readonly string[];
  readonly lastEmergencyFoodBuyDay?: number;
  readonly stats: SettlementYearStats; readonly outcome: GameOutcomeState;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function canPlaceMeadowFootprint(
  map: WorldMap, placed: readonly BuildingInstance[],
  x: number, y: number, width: number, height: number,
): boolean {
  if (x < 1 || y < 1 || x + width >= map.width - 1 || y + height >= map.height - 1) return false;
  for (let ty = y; ty < y + height; ty += 1) {
    for (let tx = x; tx < x + width; tx += 1) {
      if (getTerrainAt(map, tx, ty) !== 'meadow') return false;
    }
  }
  for (const b of placed) {
    const separated =
      x + width + 1 <= b.x || b.x + b.width + 1 <= x ||
      y + height + 1 <= b.y || b.y + b.height + 1 <= y;
    if (!separated) return false;
  }
  return true;
}

function findSpotNear(
  map: WorldMap, placed: readonly BuildingInstance[],
  prefX: number, prefY: number, width: number, height: number,
): { x: number; y: number } {
  for (let radius = 0; radius <= 14; radius += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
        const cx = prefX + dx;
        const cy = prefY + dy;
        if (canPlaceMeadowFootprint(map, placed, cx, cy, width, height)) return { x: cx, y: cy };
      }
    }
  }
  return { x: prefX, y: prefY };
}

export function placeStartingVillage(map: WorldMap): readonly BuildingInstance[] {
  const c = map.landmarks.clearingCenter;
  const placed: BuildingInstance[] = [];
  const lang = BUILDINGS_CONFIG.langhaus;
  const spCfg = BUILDINGS_CONFIG.speicher;
  const h1 = findSpotNear(map, placed, c.x - 11, c.y - 7, lang.width, lang.height);
  placed.push({ id: 'langhaus-1', typeId: 'langhaus', x: h1.x, y: h1.y, width: lang.width, height: lang.height, label: 'Длинный дом I', occupants: 6, status: 'completed', progress: 1 });
  const h2 = findSpotNear(map, placed, c.x + 1, c.y - 7, lang.width, lang.height);
  placed.push({ id: 'langhaus-2', typeId: 'langhaus', x: h2.x, y: h2.y, width: lang.width, height: lang.height, label: 'Длинный дом II', occupants: 6, status: 'completed', progress: 1 });
  const sp = findSpotNear(map, placed, c.x - 4, c.y + 2, spCfg.width, spCfg.height);
  placed.push({ id: 'speicher-1', typeId: 'speicher', x: sp.x, y: sp.y, width: spCfg.width, height: spCfg.height, label: 'Амбар', occupants: 0, status: 'completed', progress: 1 });
  return placed;
}

export function createInitialSettlement(
  map: WorldMap,
  startOrId?: string | SettlementStartOptions,
): SettlementState {
  const opts: SettlementStartOptions = typeof startOrId === 'string' ? { startSiteId: startOrId } : (startOrId ?? {});
  const culture = opts.culture ?? DEFAULT_CULTURE_ID;
  const religion = CULTURES_CONFIG[culture].defaultReligion;
  const buildings = placeStartingVillage(map);
  const villagers = createStartingVillagers(buildings, culture);
  const withGen = initializeSettlementGenetics({
    biomeId: map.biomeId, culture, religion, titheMode: 'eigenkirche',
    population: villagers.length, settlementTier: 1, resources: { ...STARTING_RESOURCES },
    equipmentStock: createEmptyEquipmentStock(), armoryActiveJob: null, armoryQueue: [], buildings, villagers,
    globalPriority: 'normal', seedReserveLocked: true, seedReserveKg: ECONOMY_RULES.seedReserveKg,
    lastDailySummary: null, fieldPlots: {}, toolWearAccumulator: 0, huntingProgress: 0, huntingCatchCount: 0,
    charcoalPitProgress: 0, daysSinceLastImmigration: 0, nextImmigrationInterval: 16, immigrationCount: 0,
    lastImmigrantDay: null, lastImmigrantVillagerId: null, livestock: createEmptyHerd(), animals: [], pigBreedProgress: 0,
    lastFeastDay: null, lastGreatFeastDay: null,
    dailyFlows: { grainDeltaKg: 0, foodProducedKg: 0, firewoodProducedKg: 0, logsDelta: 0, ironDeltaKg: 0, hidesAndFursDelta: 0 },
    eventLog: [], merchants: createInitialTradeChannels(), militiaActive: false, militiaPreviousRoles: {}, militiaIssuedGear: {},
    squads: createInitialSquads(), mercenaryOffers: buildSeasonalMercenaryOffers(buildings, 1),
    mercenaryUnpaidDays: 0, mercenaryDebtPfennigs: 0, watchtowerGarrisons: {}, dogs: [],
    activeRaid: null, pendingRaidWarning: null, lastBattleReport: null, nextRaidDay: 22,
    dynasty: createInitialDynasty(map.seed, culture), activeEvent: null, lastHistoricalEventId: null, nextHistoricalEventDay: 18,
    eventWorkSpeedMult: 1, eventWorkSpeedUntilDay: null, riverBoatsCount: 0,
    worldMap: createInitialWorldMapState(map.seed, { startSiteId: opts.startSiteId, customCoords: opts.customCoords, culture }),
    environment: createInitialEnvironmentState(), deepTrade: createInitialDeepTradeState(), stats: INITIAL_YEAR_STATS, outcome: INITIAL_OUTCOME,
  }, map.seed);
  return { ...withGen, startYear: opts.startYear ?? 919, autoHelpIdleWorkers: true, relationships: initializeStartingRelationships(withGen.villagers, map.seed) };
}

export function getBuildingAtTile(buildings: readonly BuildingInstance[], tx: number, ty: number): BuildingInstance | null {
  for (const b of buildings) {
    if (tx >= b.x && tx < b.x + b.width && ty >= b.y && ty < b.y + b.height) return b;
  }
  return null;
}

export function calculateDailyDemand(
  settlement: SettlementState,
  season: SeasonId,
  isNight = false,
): DailyDemand {
  let heatedHouses = 0;
  for (const b of settlement.buildings) {
    if (b.status === 'completed' && BUILDINGS_CONFIG[b.typeId].hasHearth) {
      heatedHouses += 1;
    }
  }
  const perHouse = ECONOMY_RULES.firewoodPerHouseKgPerDay[season] * (season === 'winter' && isNight ? 1.25 : 1);
  const foodKgPerDay =
    settlement.villagers.length > 0
      ? round2(settlement.villagers.reduce((sum, v) => sum + getMilitaryOrBaseFoodDemandKg(v, settlement), 0))
      : settlement.population * ECONOMY_RULES.foodPerVillagerKgPerDay;
  const maxSavePct = settlement.modularRooms && settlement.modularRooms.length > 0
    ? Math.max(...settlement.modularRooms.map((r) => r.firewoodSavePct))
    : 0;
  const roomFuelFactor = Math.max(0.65, 1 - maxSavePct / 100);
  return { foodKgPerDay, firewoodKgPerDay: round2(heatedHouses * perHouse * roomFuelFactor), heatedHouses };
}

export function processDailyEconomy(
  state: SettlementState,
  season: SeasonId,
  dayNumber: number,
  skipFood = false,
): SettlementState {
  const next: ResourceInventory = { ...state.resources };
  const demand = calculateDailyDemand(state, season);

  // 1. Feeding 12 residents in strict order: offal -> meatFresh -> meatSalted -> grain
  // (skipped when SimulationEngine already served morning & evening meals directly)
  let remainingFoodNeed = skipFood ? 0 : demand.foodKgPerDay;
  let foodConsumedKg = skipFood ? demand.foodKgPerDay : 0;

  if (!skipFood) {
    for (const foodId of ECONOMY_RULES.foodConsumptionOrder) {
      if (remainingFoodNeed <= 0) break;
      const stock = next[foodId];
      const available =
        foodId === 'grain' && state.seedReserveLocked
          ? Math.max(0, stock - state.seedReserveKg)
          : stock;
      if (available <= 0) continue;

      const nutritionMult = foodId === 'flour' ? ECONOMY_RULES.flourNutritionMultiplier : 1;
      const maxEatableKg = remainingFoodNeed / nutritionMult;
      const eatenKg = round2(Math.min(available, maxEatableKg));
      const satisfiedNeed = Math.min(remainingFoodNeed, round2(eatenKg * nutritionMult));
      next[foodId] = round2(Math.max(0, stock - eatenKg));
      remainingFoodNeed = round2(Math.max(0, remainingFoodNeed - satisfiedNeed));
      foodConsumedKg = round2(foodConsumedKg + eatenKg);
    }
  }

  // 2. Heating longhouses according to current season
  const firewoodAvailable = next.firewood;
  const firewoodConsumedKg = round2(Math.min(firewoodAvailable, demand.firewoodKgPerDay));
  const firewoodDeficitKg = round2(demand.firewoodKgPerDay - firewoodConsumedKg);
  next.firewood = round2(firewoodAvailable - firewoodConsumedKg);

  // 3. Daily food spoilage (grain in Speicher = 0%; cellar/smokehouse reduces fresh meat & offal spoilage)
  const { spoilageRates } = getSettlementStats(state);
  let spoiledKg = 0;
  const spoilagePairs: ReadonlyArray<
    readonly ['offal' | 'dairy' | 'meatFresh' | 'meatSalted', number]
  > = [
    ['offal', spoilageRates.offal],
    ['dairy', spoilageRates.dairy],
    ['meatFresh', spoilageRates.meatFresh],
    ['meatSalted', spoilageRates.meatSalted],
  ];

  for (const [id, rate] of spoilagePairs) {
    if (next[id] <= 0) continue;
    const lost = round2(next[id] * rate);
    next[id] = round2(Math.max(0, next[id] - lost));
    spoiledKg = round2(spoiledKg + lost);
  }

  const hasCellar = getSettlementStats(state).hasCellarSmokehouse;
  const nextLogs =
    spoiledKg > 10
      ? [
          {
            id: `spoil-${dayNumber}`,
            day: dayNumber,
            kind: 'warning' as const,
            text: hasCellar
              ? `Порча припасов: пропало ${Math.round(spoiledKg)} кг (проверьте соль для засолки).`
              : `Порча припасов: пропало ${Math.round(spoiledKg)} кг (постройте Погреб).`,
          },
          ...state.eventLog,
        ].slice(0, 40)
      : state.eventLog;

  return {
    ...state,
    resources: next,
    eventLog: nextLogs,
    lastDailySummary: {
      dayProcessed: dayNumber,
      foodConsumedKg,
      foodDeficitKg: remainingFoodNeed,
      firewoodConsumedKg,
      firewoodDeficitKg,
      spoiledKg,
    },
  };
}
