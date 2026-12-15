import {
  DISASTERS_CONFIG,
  DISASTER_RULES,
  WEATHER_CONFIG,
  type DisasterId,
  type WeatherId,
} from '../data/disastersConfig';
import { hasCompletedBuilding } from './economyHelpers';
import type { TileCoord } from './mapGen';
import type { SettlementState } from './settlement';
import type { LandslideArea } from './disasterZones';

export {
  findLandslideArea,
  findNearestDryRefugePoint,
  findWildfireSpots,
  getActiveLandslideArea,
  getDisasterFocusTile,
  getFloodWestEdgeX,
  getRiverBankProfile,
  isBuildingFlooded,
  isTileFlooded,
  isTileInsideLandslide,
  type LandslideArea,
  type RiverBankProfile,
} from './disasterZones';

export interface BurningTileState {
  readonly x: number;
  readonly y: number;
  readonly intensity: number;
  readonly buildingId?: string | null;
}

export interface ActiveDisasterState {
  readonly id: DisasterId;
  readonly startedDay: number;
  readonly daysRemaining: number;
  readonly totalDays: number;
  readonly burningTiles: readonly BurningTileState[];
  readonly spreadTimerSec: number;
  readonly landslideTile: TileCoord | null;
  readonly landslideArea?: LandslideArea | null;
  readonly landslideWorkDone?: number;
  readonly landslideWorkRequired?: number;
  readonly floodDepthTiles?: number;
  readonly floodFocusTile?: TileCoord | null;
  readonly locustApplied: boolean;
}

export interface EnvironmentState {
  readonly weather: WeatherId;
  readonly weatherDaysLeft: number;
  readonly activeDisaster: ActiveDisasterState | null;
  readonly floodFertilityBonusUntilDay: number | null;
  readonly nextDisasterCheckDay: number;
  readonly lastDisasterId: DisasterId | null;
}

export function createInitialEnvironmentState(): EnvironmentState {
  return {
    weather: 'clear',
    weatherDaysLeft: 3,
    activeDisaster: null,
    floodFertilityBonusUntilDay: null,
    nextDisasterCheckDay: 14,
    lastDisasterId: null,
  };
}

export function normalizeEnvironmentState(raw: unknown): EnvironmentState {
  const base = createInitialEnvironmentState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const weather: WeatherId =
    r.weather === 'rain' || r.weather === 'snowstorm' || r.weather === 'clear' ? r.weather : 'clear';
  const weatherDaysLeft =
    typeof r.weatherDaysLeft === 'number' && Number.isFinite(r.weatherDaysLeft)
      ? Math.max(0, Math.floor(r.weatherDaysLeft))
      : 2;

  let activeDisaster: ActiveDisasterState | null = null;
  if (r.activeDisaster && typeof r.activeDisaster === 'object') {
    const ad = r.activeDisaster as Record<string, unknown>;
    if (typeof ad.id === 'string' && ad.id in DISASTERS_CONFIG) {
      const tiles: BurningTileState[] = Array.isArray(ad.burningTiles)
        ? ad.burningTiles
            .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
            .map((t) => ({
              x: typeof t.x === 'number' ? Math.floor(t.x) : 0,
              y: typeof t.y === 'number' ? Math.floor(t.y) : 0,
              intensity: typeof t.intensity === 'number' ? Math.max(0.05, Math.min(1, t.intensity)) : 0.8,
              buildingId: typeof t.buildingId === 'string' ? t.buildingId : null,
            }))
        : [];
      const lt = ad.landslideTile && typeof ad.landslideTile === 'object' ? (ad.landslideTile as Record<string, unknown>) : null;
      const landslideTile =
        lt && typeof lt.x === 'number' && typeof lt.y === 'number'
          ? { x: Math.floor(lt.x), y: Math.floor(lt.y) }
          : null;
      const la = ad.landslideArea && typeof ad.landslideArea === 'object' ? (ad.landslideArea as Record<string, unknown>) : null;
      const landslideArea: LandslideArea | null =
        la && typeof la.x === 'number' && typeof la.y === 'number' && typeof la.width === 'number' && typeof la.height === 'number'
          ? { x: Math.floor(la.x), y: Math.floor(la.y), width: Math.max(3, Math.floor(la.width)), height: Math.max(3, Math.floor(la.height)) }
          : landslideTile
            ? { x: Math.max(1, landslideTile.x - 2), y: Math.max(1, landslideTile.y - 2), width: 4, height: 4 }
            : null;
      const ff = ad.floodFocusTile && typeof ad.floodFocusTile === 'object' ? (ad.floodFocusTile as Record<string, unknown>) : null;
      const floodFocusTile =
        ff && typeof ff.x === 'number' && typeof ff.y === 'number'
          ? { x: Math.floor(ff.x), y: Math.floor(ff.y) }
          : null;
      activeDisaster = {
        id: ad.id as DisasterId,
        startedDay: typeof ad.startedDay === 'number' ? Math.max(1, Math.floor(ad.startedDay)) : 1,
        daysRemaining: typeof ad.daysRemaining === 'number' ? Math.max(1, Math.floor(ad.daysRemaining)) : 3,
        totalDays: typeof ad.totalDays === 'number' ? Math.max(1, Math.floor(ad.totalDays)) : 3,
        burningTiles: tiles,
        spreadTimerSec: typeof ad.spreadTimerSec === 'number' ? Math.max(0, ad.spreadTimerSec) : 0,
        landslideTile,
        landslideArea,
        landslideWorkDone: typeof ad.landslideWorkDone === 'number' && Number.isFinite(ad.landslideWorkDone) ? Math.max(0, ad.landslideWorkDone) : 0,
        landslideWorkRequired:
          typeof ad.landslideWorkRequired === 'number' && Number.isFinite(ad.landslideWorkRequired)
            ? Math.max(0.5, ad.landslideWorkRequired)
            : DISASTER_RULES.landslideWorkDays,
        floodDepthTiles:
          typeof ad.floodDepthTiles === 'number' && Number.isFinite(ad.floodDepthTiles)
            ? Math.max(DISASTER_RULES.floodMinDepthTiles, Math.min(DISASTER_RULES.floodMaxDepthTiles, ad.floodDepthTiles))
            : ad.id === 'flood'
              ? 15
              : undefined,
        floodFocusTile,
        locustApplied: Boolean(ad.locustApplied),
      };
    }
  }

  return {
    weather,
    weatherDaysLeft,
    activeDisaster,
    floodFertilityBonusUntilDay:
      typeof r.floodFertilityBonusUntilDay === 'number' && Number.isFinite(r.floodFertilityBonusUntilDay)
        ? Math.floor(r.floodFertilityBonusUntilDay)
        : null,
    nextDisasterCheckDay:
      typeof r.nextDisasterCheckDay === 'number' && Number.isFinite(r.nextDisasterCheckDay)
        ? Math.max(1, Math.floor(r.nextDisasterCheckDay))
        : 14,
    lastDisasterId:
      typeof r.lastDisasterId === 'string' && r.lastDisasterId in DISASTERS_CONFIG
        ? (r.lastDisasterId as DisasterId)
        : null,
  };
}

export function getEnvironment(settlement: SettlementState): EnvironmentState {
  return settlement.environment ?? createInitialEnvironmentState();
}

export function getWeather(settlement: SettlementState): WeatherId {
  return getEnvironment(settlement).weather;
}

export function getActiveDisaster(settlement: SettlementState): ActiveDisasterState | null {
  return getEnvironment(settlement).activeDisaster;
}

export function isWildfireActive(settlement: SettlementState): boolean {
  const d = getActiveDisaster(settlement);
  return d?.id === 'wildfire' && d.burningTiles.length > 0;
}

export function isRiverPortFlooded(settlement: SettlementState): boolean {
  return getActiveDisaster(settlement)?.id === 'flood';
}

export function isStoneMiningBlocked(settlement: SettlementState): boolean {
  return getActiveDisaster(settlement)?.id === 'landslide';
}

export function getWeatherWalkSpeedMult(settlement: SettlementState): number {
  return WEATHER_CONFIG[getWeather(settlement)].walkSpeedMult;
}

export function getWeatherBuildSpeedMult(settlement: SettlementState): number {
  return WEATHER_CONFIG[getWeather(settlement)].buildSpeedMult;
}

export function getWeatherOutdoorColdMult(settlement: SettlementState): number {
  return WEATHER_CONFIG[getWeather(settlement)].outdoorColdMult;
}

export function getCropYieldMultiplier(settlement: SettlementState, dayNumber: number): number {
  const env = getEnvironment(settlement);
  let mult = 1;
  if (env.activeDisaster?.id === 'drought') {
    const hasWell = hasCompletedBuilding(settlement.buildings, 'well');
    mult *= hasWell ? DISASTER_RULES.droughtCropMultWithWell : DISASTER_RULES.droughtCropMultNoWell;
  }
  if (env.floodFertilityBonusUntilDay !== null && dayNumber <= env.floodFertilityBonusUntilDay) {
    mult *= DISASTER_RULES.floodPostBonusYieldMult;
  }
  return Math.round(mult * 1000) / 1000;
}

export function getHaymakingDisasterMult(settlement: SettlementState): number {
  return getActiveDisaster(settlement)?.id === 'locusts' ? DISASTER_RULES.locustHayMult : 1;
}

export function findNearestBurningTile(settlement: SettlementState, x: number, y: number): BurningTileState | null {
  const d = getActiveDisaster(settlement);
  if (!d || d.id !== 'wildfire' || d.burningTiles.length === 0) return null;
  let best = d.burningTiles[0];
  let bestDist = Math.hypot(best.x + 0.5 - x, best.y + 0.5 - y);
  for (let i = 1; i < d.burningTiles.length; i += 1) {
    const t = d.burningTiles[i];
    const dist = Math.hypot(t.x + 0.5 - x, t.y + 0.5 - y);
    if (dist < bestDist) {
      best = t;
      bestDist = dist;
    }
  }
  return best;
}
