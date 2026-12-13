import { BUILDINGS_CONFIG, type BuildingTypeId } from '../data/buildingsConfig';
import {
  ECONOMY_RULES,
  STARTING_RESOURCES,
  type ResourceInventory,
} from '../data/resourcesConfig';
import type { GlobalPriorityId } from '../data/villagersConfig';
import type { SeasonId } from '../data/worldConfig';
import { getTerrainAt, type WorldMap } from './mapGen';
import { getSettlementStats } from './buildingSystem';
import type { FieldPlotState } from './farming';
import { createInitialTradeChannels, type TradeChannelsState } from './trade';
import {
  INITIAL_OUTCOME,
  INITIAL_YEAR_STATS,
  type GameOutcomeState,
  type SettlementYearStats,
} from './survival';
import { createStartingVillagers, type Villager } from './villagers';

export type BuildingStatus = 'completed' | 'under_construction';

export interface BuildingInstance {
  readonly id: string;
  readonly typeId: BuildingTypeId;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly label: string;
  readonly occupants: number;
  readonly status: BuildingStatus;
  readonly progress: number;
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

export interface SettlementState {
  readonly population: number;
  readonly resources: Readonly<ResourceInventory>;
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
  readonly lastFeastDay: number | null;
  readonly dailyFlows: DailyResourceFlows;
  readonly eventLog: readonly SettlementEventLogEntry[];
  readonly merchants: TradeChannelsState;
  readonly stats: SettlementYearStats;
  readonly outcome: GameOutcomeState;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function canPlaceMeadowFootprint(
  map: WorldMap,
  placed: readonly BuildingInstance[],
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  if (x < 1 || y < 1 || x + width >= map.width - 1 || y + height >= map.height - 1) {
    return false;
  }
  for (let ty = y; ty < y + height; ty += 1) {
    for (let tx = x; tx < x + width; tx += 1) {
      if (getTerrainAt(map, tx, ty) !== 'meadow') {
        return false;
      }
    }
  }
  for (const b of placed) {
    const separated =
      x + width + 1 <= b.x ||
      b.x + b.width + 1 <= x ||
      y + height + 1 <= b.y ||
      b.y + b.height + 1 <= y;
    if (!separated) {
      return false;
    }
  }
  return true;
}

function findSpotNear(
  map: WorldMap,
  placed: readonly BuildingInstance[],
  prefX: number,
  prefY: number,
  width: number,
  height: number,
): { x: number; y: number } {
  for (let radius = 0; radius <= 14; radius += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
        const cx = prefX + dx;
        const cy = prefY + dy;
        if (canPlaceMeadowFootprint(map, placed, cx, cy, width, height)) {
          return { x: cx, y: cy };
        }
      }
    }
  }
  return { x: prefX, y: prefY };
}

export function placeStartingVillage(map: WorldMap): readonly BuildingInstance[] {
  const center = map.landmarks.clearingCenter;
  const placed: BuildingInstance[] = [];

  const langCfg = BUILDINGS_CONFIG.langhaus;
  const speicherCfg = BUILDINGS_CONFIG.speicher;

  const h1 = findSpotNear(
    map,
    placed,
    center.x - 6,
    center.y - 4,
    langCfg.width,
    langCfg.height,
  );
  placed.push({
    id: 'langhaus-1',
    typeId: 'langhaus',
    x: h1.x,
    y: h1.y,
    width: langCfg.width,
    height: langCfg.height,
    label: 'Длинный дом I',
    occupants: 6,
    status: 'completed',
    progress: 1,
  });

  const h2 = findSpotNear(
    map,
    placed,
    center.x + 2,
    center.y - 4,
    langCfg.width,
    langCfg.height,
  );
  placed.push({
    id: 'langhaus-2',
    typeId: 'langhaus',
    x: h2.x,
    y: h2.y,
    width: langCfg.width,
    height: langCfg.height,
    label: 'Длинный дом II',
    occupants: 6,
    status: 'completed',
    progress: 1,
  });

  const sp = findSpotNear(
    map,
    placed,
    center.x - 2,
    center.y + 2,
    speicherCfg.width,
    speicherCfg.height,
  );
  placed.push({
    id: 'speicher-1',
    typeId: 'speicher',
    x: sp.x,
    y: sp.y,
    width: speicherCfg.width,
    height: speicherCfg.height,
    label: 'Амбар',
    occupants: 0,
    status: 'completed',
    progress: 1,
  });

  return placed;
}

export function createInitialSettlement(map: WorldMap): SettlementState {
  const buildings = placeStartingVillage(map);
  const villagers = createStartingVillagers(buildings);
  return {
    population: villagers.length,
    resources: { ...STARTING_RESOURCES },
    buildings,
    villagers,
    globalPriority: 'normal',
    seedReserveLocked: true,
    seedReserveKg: ECONOMY_RULES.seedReserveKg,
    lastDailySummary: null,
    fieldPlots: {},
    toolWearAccumulator: 0,
    huntingProgress: 0,
    huntingCatchCount: 0,
    lastFeastDay: null,
    dailyFlows: {
      grainDeltaKg: 0,
      foodProducedKg: 0,
      firewoodProducedKg: 0,
      logsDelta: 0,
      ironDeltaKg: 0,
      hidesAndFursDelta: 0,
    },
    eventLog: [],
    merchants: createInitialTradeChannels(),
    stats: INITIAL_YEAR_STATS,
    outcome: INITIAL_OUTCOME,
  };
}

export function getBuildingAtTile(
  buildings: readonly BuildingInstance[],
  tx: number,
  ty: number,
): BuildingInstance | null {
  for (const b of buildings) {
    if (tx >= b.x && tx < b.x + b.width && ty >= b.y && ty < b.y + b.height) {
      return b;
    }
  }
  return null;
}

export function calculateDailyDemand(
  settlement: SettlementState,
  season: SeasonId,
): DailyDemand {
  let heatedHouses = 0;
  for (const b of settlement.buildings) {
    if (b.status === 'completed' && BUILDINGS_CONFIG[b.typeId].hasHearth) {
      heatedHouses += 1;
    }
  }
  const perHouse = ECONOMY_RULES.firewoodPerHouseKgPerDay[season];
  return {
    foodKgPerDay: settlement.population * ECONOMY_RULES.foodPerVillagerKgPerDay,
    firewoodKgPerDay: heatedHouses * perHouse,
    heatedHouses,
  };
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

      const eaten = Math.min(available, remainingFoodNeed);
      next[foodId] = round2(stock - eaten);
      remainingFoodNeed = round2(remainingFoodNeed - eaten);
      foodConsumedKg = round2(foodConsumedKg + eaten);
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
  const spoilagePairs: ReadonlyArray<readonly ['offal' | 'meatFresh' | 'meatSalted', number]> = [
    ['offal', spoilageRates.offal],
    ['meatFresh', spoilageRates.meatFresh],
    ['meatSalted', spoilageRates.meatSalted],
  ];

  for (const [id, rate] of spoilagePairs) {
    if (next[id] <= 0) continue;
    const lost = round2(next[id] * rate);
    next[id] = round2(Math.max(0, next[id] - lost));
    spoiledKg = round2(spoiledKg + lost);
  }

  return {
    ...state,
    resources: next,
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
