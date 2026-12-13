import type { BuildingTypeId } from '../data/buildingsConfig';
import type { LivestockSpeciesId } from '../data/livestockConfig';
import { VILLAGER_NEEDS_RULES, type GlobalPriorityId, type VillagerRoleId } from '../data/villagersConfig';
import { DAYS_PER_SEASON, DAYS_PER_YEAR, DAY_DURATION_SECONDS_1X, FIXED_DT, SEASON_ORDER, type SeasonId, type SimSpeed } from '../data/worldConfig';
import type { MerchantChannelId, TradeGoodId } from '../data/tradeConfig';
import { cancelBuildingConstruction, placeBuildingConstruction, type PlaceBuildingResult } from './buildingSystem';
import { finishBuildingByIdState } from './devTools';
import { holdHearthFeast, processDailyProduction, type FeastResult } from './economy';
import { syncFieldPlots, toggleFieldFallowMode } from './farming';
import { executeLivestockTradeDeal, slaughterLivestockAnimal, type LivestockActionResult } from './livestock';
import { generateWorldMap, type WorldMap } from './mapGen';
import { SAVE_SCHEMA_VERSION, type SavePayload } from './persistence';
import { stepSettlerImmigration, upgradeSettlementToTier2, type TierUpgradeResult } from './progression';
import { calculateDailyDemand, createInitialSettlement, processDailyEconomy, type DailyDemand, type SettlementState } from './settlement';
import { evaluateGameOutcome } from './survival';
import { executeTradeDeal, syncMerchantsForDay, type TradeDealResult } from './trade';
import { serveVillagerMeal, stepVillagersAndConstruction } from './villagers';

export interface CalendarState {
  readonly year: number;
  readonly season: SeasonId;
  readonly seasonIndex: number;
  readonly dayInSeason: number;
  readonly dayOfYear: number;
  readonly dayProgress: number;
  readonly totalDaysElapsed: number;
}

export interface EngineSnapshot {
  readonly calendar: CalendarState;
  readonly speed: SimSpeed;
  readonly isPaused: boolean;
  readonly totalSimSeconds: number;
  readonly settlement: SettlementState;
}

const MAX_FRAME_DT = 0.1;
const TICKS_PER_SECOND = Math.round(1 / FIXED_DT);
const TICKS_PER_DAY = DAY_DURATION_SECONDS_1X * TICKS_PER_SECOND;
const ACCUM_EPSILON = 1e-9;

function seasonForDayIndex(dayIndexZeroBased: number): SeasonId {
  const dayOfYear = dayIndexZeroBased % DAYS_PER_YEAR;
  const seasonIdx = Math.floor(dayOfYear / DAYS_PER_SEASON);
  return SEASON_ORDER[seasonIdx] ?? 'spring';
}

export class SimulationEngine {
  private readonly map: WorldMap;
  private accumulator = 0;
  private totalTicks = 0;
  private lastProcessedDay = 0;
  private lastMealSlot = -1;
  private speed: SimSpeed = 1;
  private lastNonZeroSpeed: Exclude<SimSpeed, 0> = 1;
  private settlement: SettlementState;

  public constructor(initialSpeed: SimSpeed = 1, map?: WorldMap) {
    this.map = map ?? generateWorldMap();
    this.settlement = createInitialSettlement(this.map);
    this.setSpeed(initialSpeed);
  }

  public getSpeed(): SimSpeed { return this.speed; }
  public setSpeed(nextSpeed: SimSpeed): void {
    this.speed = nextSpeed;
    if (nextSpeed !== 0) this.lastNonZeroSpeed = nextSpeed;
  }
  public togglePause(): SimSpeed {
    this.speed = this.speed === 0 ? this.lastNonZeroSpeed : 0;
    return this.speed;
  }
  public getSettlement(): SettlementState { return this.settlement; }
  public setSeedReserveLocked(locked: boolean): SettlementState {
    if (this.settlement.seedReserveLocked === locked) return this.settlement;
    this.settlement = { ...this.settlement, seedReserveLocked: locked };
    return this.settlement;
  }
  public toggleSeedReserveLocked(): SettlementState { return this.setSeedReserveLocked(!this.settlement.seedReserveLocked); }
  public getDailyDemand(): DailyDemand { return calculateDailyDemand(this.settlement, this.getCalendar().season); }

  public placeConstruction(typeId: BuildingTypeId, x: number, y: number, instant = false): PlaceBuildingResult {
    const result = placeBuildingConstruction(this.map, this.settlement, typeId, x, y);
    if (!result.ok) return result;
    if (instant) {
      const next = finishBuildingByIdState(result.settlement, result.building.id, this.getCalendar().totalDaysElapsed + 1);
      const completed = next.buildings.find((b) => b.id === result.building.id) ?? result.building;
      this.settlement = next;
      return { ok: true, settlement: next, building: completed };
    }
    this.settlement = result.settlement;
    return result;
  }

  public applySettlementTransform(
    fn: (settlement: SettlementState, calendar: CalendarState, map: WorldMap) => SettlementState,
  ): SettlementState {
    this.settlement = fn(this.settlement, this.getCalendar(), this.map);
    return this.settlement;
  }

  public cancelConstruction(buildingId: string): SettlementState {
    this.settlement = cancelBuildingConstruction(this.settlement, buildingId);
    return this.settlement;
  }

  public setVillagerRole(villagerId: string, role: VillagerRoleId): SettlementState {
    this.settlement = {
      ...this.settlement,
      villagers: this.settlement.villagers.map((v) => (v.id === villagerId ? { ...v, role } : v)),
    };
    return this.settlement;
  }

  public setGlobalPriority(priority: GlobalPriorityId): SettlementState {
    if (this.settlement.globalPriority === priority) return this.settlement;
    this.settlement = { ...this.settlement, globalPriority: priority };
    return this.settlement;
  }

  public executeTrade(channel: MerchantChannelId, goodId: TradeGoodId, side: 'sell' | 'buy'): TradeDealResult {
    const cal = this.getCalendar();
    const res = executeTradeDeal(this.settlement, channel, goodId, side, cal.season, cal.totalDaysElapsed + 1);
    if (res.ok) this.settlement = res.settlement;
    return res;
  }

  public holdFeast(): FeastResult {
    const cal = this.getCalendar();
    const res = holdHearthFeast(this.settlement, cal.totalDaysElapsed + 1);
    if (res.ok) this.settlement = res.settlement;
    return res;
  }

  public upgradeToTier2(): TierUpgradeResult {
    const cal = this.getCalendar();
    const res = upgradeSettlementToTier2(this.settlement, cal.totalDaysElapsed + 1);
    if (res.ok) this.settlement = res.settlement;
    return res;
  }

  public toggleFieldFallow(buildingId: string): SettlementState {
    this.settlement = {
      ...this.settlement,
      fieldPlots: toggleFieldFallowMode(this.settlement.buildings, this.settlement.fieldPlots, buildingId),
    };
    return this.settlement;
  }

  public slaughterLivestock(species: LivestockSpeciesId): LivestockActionResult {
    const res = slaughterLivestockAnimal(this.settlement, species, this.getCalendar().totalDaysElapsed + 1);
    if (res.ok) this.settlement = res.settlement;
    return res;
  }

  public tradeLivestock(channel: MerchantChannelId, species: LivestockSpeciesId, side: 'buy' | 'sell'): LivestockActionResult {
    const res = executeLivestockTradeDeal(this.settlement, channel, species, side, this.getCalendar().totalDaysElapsed + 1);
    if (res.ok) this.settlement = res.settlement;
    return res;
  }

  public continueAfterVictory(): SettlementState {
    if (this.settlement.outcome.status === 'victory') {
      this.settlement = {
        ...this.settlement,
        outcome: { status: 'playing', victoryAcknowledged: true },
      };
      if (this.speed === 0) this.setSpeed(1);
    }
    return this.settlement;
  }

  public exportSaveState(savedAtIso = new Date().toISOString()): SavePayload {
    return {
      version: SAVE_SCHEMA_VERSION,
      savedAtIso,
      mapSeed: this.map.seed,
      totalTicks: this.totalTicks,
      lastProcessedDay: this.lastProcessedDay,
      lastMealSlot: this.lastMealSlot,
      speed: this.speed,
      settlement: this.settlement,
    };
  }

  public loadSaveState(payload: SavePayload): void {
    this.accumulator = 0;
    this.totalTicks = payload.totalTicks;
    this.lastProcessedDay = payload.lastProcessedDay;
    this.lastMealSlot = payload.lastMealSlot;
    this.settlement = payload.settlement;
    this.setSpeed(payload.speed);
  }

  public reset(): void {
    this.accumulator = 0;
    this.totalTicks = 0;
    this.lastProcessedDay = 0;
    this.lastMealSlot = -1;
    this.speed = 1;
    this.lastNonZeroSpeed = 1;
    this.settlement = createInitialSettlement(this.map);
  }

  public advanceDays(days: number): EngineSnapshot {
    if (days > 0) {
      const targetTicks = this.totalTicks + Math.round(days * TICKS_PER_DAY);
      if (days <= 10) {
        const chunkTicks = Math.max(1, Math.round(0.5 * TICKS_PER_SECOND));
        while (this.totalTicks < targetTicks) {
          const stepTicks = Math.min(chunkTicks, targetTicks - this.totalTicks);
          this.totalTicks += stepTicks;
          this.advanceSimulationByTicks(stepTicks);
        }
      } else {
        this.totalTicks = targetTicks;
        this.processPendingMeals();
        this.processCompletedDays();
      }
    }
    return this.getSnapshot();
  }

  public jumpToNextSeason(): EngineSnapshot {
    const totalDaysElapsed = Math.floor(this.totalTicks / TICKS_PER_DAY);
    const nextSeasonStartDay = (Math.floor(totalDaysElapsed / DAYS_PER_SEASON) + 1) * DAYS_PER_SEASON;
    this.accumulator = 0;
    this.totalTicks = nextSeasonStartDay * TICKS_PER_DAY;
    this.processPendingMeals();
    this.processCompletedDays();
    return this.getSnapshot();
  }

  public step(rawDtSeconds: number): boolean {
    if (this.speed === 0 || !Number.isFinite(rawDtSeconds) || rawDtSeconds <= 0) {
      return false;
    }

    const clampedDt = Math.min(rawDtSeconds, MAX_FRAME_DT);
    this.accumulator += clampedDt * this.speed;

    let ticksRan = 0;
    while (this.accumulator + ACCUM_EPSILON >= FIXED_DT) {
      this.fixedTick();
      this.accumulator = Math.max(0, this.accumulator - FIXED_DT);
      ticksRan += 1;
    }
    if (ticksRan > 0) {
      this.advanceSimulationByTicks(ticksRan);
    }
    return ticksRan > 0;
  }

  private fixedTick(): void {
    this.totalTicks += 1;
  }

  private advanceSimulationByTicks(ticksRan: number): void {
    const cal = this.getCalendar();
    this.settlement = stepVillagersAndConstruction(
      this.map,
      this.settlement,
      cal.season,
      cal.dayProgress,
      ticksRan * FIXED_DT,
      cal.totalDaysElapsed + 1,
    );
    this.processPendingMeals();
    this.processCompletedDays();
  }

  private processPendingMeals(): void {
    const dayIndex = Math.floor(this.totalTicks / TICKS_PER_DAY);
    const dayProgress = (this.totalTicks % TICKS_PER_DAY) / TICKS_PER_DAY;
    let currentSlot = dayIndex * 2 - 1;
    if (dayProgress >= VILLAGER_NEEDS_RULES.eveningMealProgress) {
      currentSlot = dayIndex * 2 + 1;
    } else if (dayProgress >= VILLAGER_NEEDS_RULES.morningMealProgress) {
      currentSlot = dayIndex * 2;
    }
    while (this.lastMealSlot < currentSlot) {
      this.lastMealSlot += 1;
      this.settlement = serveVillagerMeal(this.settlement);
    }
  }

  private processCompletedDays(): void {
    const completedDays = Math.floor(this.totalTicks / TICKS_PER_DAY);
    while (this.lastProcessedDay < completedDays) {
      const dayZero = this.lastProcessedDay;
      const seasonOfDay = seasonForDayIndex(dayZero);
      const dayOfYear = (dayZero % DAYS_PER_YEAR) + 1;
      const yearOfDay = Math.floor(dayZero / DAYS_PER_YEAR) + 1;
      this.lastProcessedDay += 1;
      this.settlement = processDailyProduction(this.settlement, seasonOfDay, dayOfYear, this.lastProcessedDay);
      this.settlement = processDailyEconomy(this.settlement, seasonOfDay, this.lastProcessedDay, true);
      this.settlement = syncMerchantsForDay(this.settlement, yearOfDay, seasonOfDay, dayOfYear, this.lastProcessedDay);
      this.settlement = stepSettlerImmigration(this.map, this.settlement, this.lastProcessedDay);
    }
    const cal = this.getCalendar();
    this.settlement = syncMerchantsForDay(this.settlement, cal.year, cal.season, cal.dayOfYear, cal.totalDaysElapsed + 1);
    const syncedPlots = syncFieldPlots(this.settlement.buildings, this.settlement.fieldPlots);
    if (Object.keys(syncedPlots).length !== Object.keys(this.settlement.fieldPlots).length) {
      this.settlement = { ...this.settlement, fieldPlots: syncedPlots };
    }
    const evaluated = evaluateGameOutcome(this.settlement, cal.year, cal.season, cal.totalDaysElapsed);
    if (evaluated.outcome !== this.settlement.outcome) {
      this.settlement = { ...this.settlement, outcome: evaluated.outcome };
    }
    if (evaluated.justEnded) this.setSpeed(0);
  }

  public getCalendar(): CalendarState {
    const totalDaysElapsed = Math.floor(this.totalTicks / TICKS_PER_DAY);
    const ticksIntoDay = this.totalTicks % TICKS_PER_DAY;
    const dayProgress = ticksIntoDay / TICKS_PER_DAY;

    const year = Math.floor(totalDaysElapsed / DAYS_PER_YEAR) + 1;
    const dayOfYearZeroBased = totalDaysElapsed % DAYS_PER_YEAR;
    const seasonIndex = Math.floor(dayOfYearZeroBased / DAYS_PER_SEASON);
    const season = SEASON_ORDER[seasonIndex] ?? 'spring';
    const dayInSeason = (dayOfYearZeroBased % DAYS_PER_SEASON) + 1;

    return {
      year,
      season,
      seasonIndex,
      dayInSeason,
      dayOfYear: dayOfYearZeroBased + 1,
      dayProgress,
      totalDaysElapsed,
    };
  }

  public getSnapshot(): EngineSnapshot {
    return {
      calendar: this.getCalendar(),
      speed: this.speed,
      isPaused: this.speed === 0,
      totalSimSeconds: this.totalTicks / TICKS_PER_SECOND,
      settlement: this.settlement,
    };
  }
}
