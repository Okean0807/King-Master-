import type { SquadStanceId } from '../data/armyConfig';
import type { BuildingTypeId } from '../data/buildingsConfig';
import type { DogTypeId } from '../data/dogsConfig';
import type { EquipmentItemId, EquipmentSlot } from '../data/equipmentConfig';
import type { LivestockSpeciesId } from '../data/livestockConfig';
import { VILLAGER_NEEDS_RULES, type GlobalPriorityId, type VillagerRoleId } from '../data/villagersConfig';
import { DAYS_PER_SEASON, DAYS_PER_YEAR, DAY_DURATION_SECONDS_1X, FIXED_DT, SEASON_ORDER, type SeasonId, type SimSpeed } from '../data/worldConfig';
import type { MerchantChannelId, TradeGoodId } from '../data/tradeConfig';
import { cancelArmoryOrder, equipVillagerItem, executeEquipmentTradeDeal, queueArmoryOrder, unequipVillagerSlot, type ArmoryActionResult } from './armory';
import { demoteRetainer, dismissMercenary, hireMercenaryOffer, promoteVillagerToRetainer, stepArmyWagesDaily, toggleMilitiaMuster, type ArmyActionResult } from './army';
import { stepReligionAndBishopsDaily } from './bishops';
import type { BuildingPlacementOptions } from './buildingPlacement';
import { cancelBuildingConstruction, placeBuildingConstruction, type PlaceBuildingResult } from './buildingSystem';
import { stepVillagerProgressionDaily } from './characterProgression';
import { getTargetDayProgressForPhase } from './dayNight';
import { stepEnvironmentDaily, stepWildfireContinuous } from './disasters';
import { finishBuildingByIdState } from './devTools';
import { stepDynastyDaily } from './dynasty';
import { holdHearthFeast, holdMeadHallGreatFeast, processDailyProduction, type FeastResult } from './economy';
import { stepEstateDailyEffects, canAssignVillagerRole, promoteKnechtToMinisterial, type EstateActionResult } from './estates';
import { stepHistoricalEventsDaily } from './events';
import { stepSocialAndFamiliesDaily } from './families';
import { syncFieldPlots, toggleFieldFallowMode } from './farming';
import { buyStableHorse, sellBreedingAnimal, setPuppyTrainingTarget, slaughterAnimalById, startWarhorseTraining, type BreedingActionResult } from './breedingActions';
import { assignWarDogToSquad, buyDog, releaseDog, type KennelActionResult } from './kennel';
import { executeLivestockTradeDeal, slaughterLivestockAnimal, type LivestockActionResult } from './livestock';
import { generateWorldMap, type WorldMap } from './mapGen';
import { SAVE_SCHEMA_VERSION, type SavePayload } from './persistence';
import { stepSettlerImmigration, upgradeSettlementToTier2, upgradeSettlementToTier3, type TierUpgradeResult } from './progression';
import { calculateDailyDemand, createInitialSettlement, processDailyEconomy, type DailyDemand, type SettlementStartOptions, type SettlementState } from './settlement';
import type { RaidTypeId } from '../data/raidsConfig';
import { resolveRaidAutoBattle, stepActiveRaidCombat } from './combat';
import { beginManualRaidBattle, dismissBattleReport, resolveRaidPrisoners, spawnRaidState, stepDailyRaidScheduler, type RaidActionResult } from './raids';
import { assignVillagerToSquad, clearSquadRallyPoint, setSquadBannerBearer, setSquadRallyPoint, setSquadStance, type SquadActionResult } from './squads';
import { evaluateGameOutcome } from './survival';
import { executeTradeDeal, syncMerchantsForDay, type TradeDealResult } from './trade';
import { serveVillagerMeal, stepVillagersAndConstruction } from './villagers';
import { assignWatchtowerArcher, removeWatchtowerArcher, type WatchtowerActionResult } from './watchtower';
import { stepCaravanEscortDaily } from './caravanEscort';
import { stepDynamicPricesDaily } from './deepTrade';
import { stepTradeFairsDaily } from './tradeFairs';
import { stepWorldAgentsDaily } from './worldAgents';
import { stepWorldMapDaily } from './worldTick';
import { stepCounterIntelDaily } from './counterIntel'; import { stepV093SystemsDaily } from './courtDailyStep';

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
  return SEASON_ORDER[Math.floor(dayOfYear / DAYS_PER_SEASON)] ?? 'spring';
}

export class SimulationEngine {
  private readonly map: WorldMap;
  private accumulator = 0;
  private totalTicks = 0;
  private lastProcessedDay = 0;
  private lastMealSlot = -1;
  private speed: SimSpeed = 0;
  private lastNonZeroSpeed: Exclude<SimSpeed, 0> = 1;
  private settlement: SettlementState;
  private readonly startOptions?: string | SettlementStartOptions;

  public constructor(initialSpeed: SimSpeed = 0, map?: WorldMap, startOrId?: string | SettlementStartOptions) {
    this.map = map ?? generateWorldMap();
    this.startOptions = startOrId;
    this.settlement = createInitialSettlement(this.map, startOrId);
    this.setSpeed(initialSpeed);
  }

  public getSpeed(): SimSpeed { return this.speed; }
  public setSpeed(nextSpeed: SimSpeed): void { this.speed = nextSpeed; if (nextSpeed !== 0) this.lastNonZeroSpeed = nextSpeed; }
  public togglePause(): SimSpeed { this.speed = this.speed === 0 ? this.lastNonZeroSpeed : 0; return this.speed; }
  public getSettlement(): SettlementState { return this.settlement; }
  public setSeedReserveLocked(locked: boolean): SettlementState {
    if (this.settlement.seedReserveLocked !== locked) this.settlement = { ...this.settlement, seedReserveLocked: locked };
    return this.settlement;
  }
  public toggleSeedReserveLocked(): SettlementState { return this.setSeedReserveLocked(!this.settlement.seedReserveLocked); }
  public getDailyDemand(): DailyDemand { return calculateDailyDemand(this.settlement, this.getCalendar().season); }

  public placeConstruction(
    typeId: BuildingTypeId, x: number, y: number, instant = false, options?: BuildingPlacementOptions,
  ): PlaceBuildingResult {
    const result = placeBuildingConstruction(this.map, this.settlement, typeId, x, y, options);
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

  private applyAction<T extends { readonly ok: boolean; readonly settlement: SettlementState }>(res: T): T {
    if (res.ok) this.settlement = res.settlement;
    return res;
  }
  public cancelConstruction(buildingId: string): SettlementState { this.settlement = cancelBuildingConstruction(this.settlement, buildingId); return this.settlement; }

  public setVillagerRole(villagerId: string, role: VillagerRoleId): SettlementState {
    const v = this.settlement.villagers.find((item) => item.id === villagerId);
    if (!v || v.isMercenary || !canAssignVillagerRole(v.estate, role).ok) return this.settlement;
    if (role === 'retainer') return this.applyAction(promoteVillagerToRetainer(this.settlement, villagerId, this.dayNum())).settlement;
    if (v.role === 'retainer') return this.applyAction(demoteRetainer(this.settlement, villagerId, role, this.dayNum())).settlement;
    this.settlement = {
      ...this.settlement,
      villagers: this.settlement.villagers.map((item) => (item.id === villagerId ? { ...item, role } : item)),
    };
    return this.settlement;
  }

  public setGlobalPriority(priority: GlobalPriorityId): SettlementState {
    if (this.settlement.globalPriority !== priority) this.settlement = { ...this.settlement, globalPriority: priority };
    return this.settlement;
  }

  private dayNum(): number { return this.getCalendar().totalDaysElapsed + 1; }

  public executeTrade(channel: MerchantChannelId, goodId: TradeGoodId, side: 'sell' | 'buy'): TradeDealResult {
    const cal = this.getCalendar();
    return this.applyAction(executeTradeDeal(this.settlement, channel, goodId, side, cal.season, cal.totalDaysElapsed + 1));
  }
  public tradeEquipment(channel: MerchantChannelId, itemId: EquipmentItemId, side: 'sell' | 'buy'): ArmoryActionResult {
    const cal = this.getCalendar();
    return this.applyAction(executeEquipmentTradeDeal(this.settlement, channel, itemId, side, cal.season, cal.totalDaysElapsed + 1));
  }
  public holdFeast(): FeastResult { return this.applyAction(holdHearthFeast(this.settlement, this.dayNum())); }
  public holdGreatFeast(): FeastResult { return this.applyAction(holdMeadHallGreatFeast(this.settlement, this.dayNum())); }
  public upgradeToTier2(): TierUpgradeResult { return this.applyAction(upgradeSettlementToTier2(this.settlement, this.dayNum())); }
  public upgradeToTier3(): TierUpgradeResult { return this.applyAction(upgradeSettlementToTier3(this.settlement, this.dayNum())); }
  public promoteToMinisterial(villagerId: string): EstateActionResult { return this.applyAction(promoteKnechtToMinisterial(this.settlement, villagerId, this.dayNum())); }
  public queueArmoryCraft(itemId: EquipmentItemId): ArmoryActionResult { return this.applyAction(queueArmoryOrder(this.settlement, itemId, this.dayNum())); }
  public cancelArmoryCraft(queueIndex: number): ArmoryActionResult { return this.applyAction(cancelArmoryOrder(this.settlement, queueIndex)); }
  public equipVillager(villagerId: string, itemId: EquipmentItemId): ArmoryActionResult { return this.applyAction(equipVillagerItem(this.settlement, villagerId, itemId)); }
  public unequipVillager(villagerId: string, slot: EquipmentSlot): ArmoryActionResult { return this.applyAction(unequipVillagerSlot(this.settlement, villagerId, slot)); }
  public toggleFieldFallow(buildingId: string): SettlementState { this.settlement = { ...this.settlement, fieldPlots: toggleFieldFallowMode(this.settlement.buildings, this.settlement.fieldPlots, buildingId) }; return this.settlement; }
  public slaughterLivestock(species: LivestockSpeciesId): LivestockActionResult { return this.applyAction(slaughterLivestockAnimal(this.settlement, species, this.dayNum())); }
  public tradeLivestock(channel: MerchantChannelId, species: LivestockSpeciesId, side: 'buy' | 'sell'): LivestockActionResult { return this.applyAction(executeLivestockTradeDeal(this.settlement, channel, species, side, this.dayNum())); }

  public toggleMilitia(): ArmyActionResult { return this.applyAction(toggleMilitiaMuster(this.settlement, this.dayNum(), this.map)); }
  public promoteToRetainer(villagerId: string, squadId = 'squad-1'): ArmyActionResult { return this.applyAction(promoteVillagerToRetainer(this.settlement, villagerId, this.dayNum(), squadId)); }
  public demoteFromRetainer(villagerId: string, nextRole: VillagerRoleId = 'laborer'): ArmyActionResult { return this.applyAction(demoteRetainer(this.settlement, villagerId, nextRole, this.dayNum())); }
  public hireMercenary(offerId: string, squadId = 'squad-2'): ArmyActionResult { return this.applyAction(hireMercenaryOffer(this.map, this.settlement, offerId, this.dayNum(), squadId)); }
  public dismissMercenary(villagerId: string): ArmyActionResult { return this.applyAction(dismissMercenary(this.settlement, villagerId, this.dayNum())); }
  public assignSquad(villagerId: string, squadId: string | null): SquadActionResult { return this.applyAction(assignVillagerToSquad(this.settlement, villagerId, squadId)); }
  public setSquadStance(squadId: string, stance: SquadStanceId): SquadActionResult { return this.applyAction(setSquadStance(this.settlement, squadId, stance)); }
  public setSquadBannerBearer(squadId: string, villagerId: string): SquadActionResult { return this.applyAction(setSquadBannerBearer(this.settlement, squadId, villagerId)); }
  public placeSquadBanner(squadId: string, wx: number, wy: number): SquadActionResult { return this.applyAction(setSquadRallyPoint(this.map, this.settlement, squadId, wx, wy)); }
  public clearSquadBanner(squadId: string): SquadActionResult { return this.applyAction(clearSquadRallyPoint(this.settlement, squadId)); }
  public assignWatchtowerArcher(buildingId: string, villagerId: string): WatchtowerActionResult { return this.applyAction(assignWatchtowerArcher(this.settlement, buildingId, villagerId, this.dayNum())); }
  public removeWatchtowerArcher(buildingId: string, villagerId: string): WatchtowerActionResult { return this.applyAction(removeWatchtowerArcher(this.settlement, buildingId, villagerId)); }
  public buyDog(type: DogTypeId): KennelActionResult { return this.applyAction(buyDog(this.settlement, type, this.dayNum())); }
  public releaseDog(dogId: string): KennelActionResult { return this.applyAction(releaseDog(this.settlement, dogId, this.dayNum())); }
  public assignWarDogToSquad(dogId: string, squadId: string | null): KennelActionResult { return this.applyAction(assignWarDogToSquad(this.settlement, dogId, squadId)); }
  public buyStableHorse(sp: 'work_horse' | 'warhorse'): BreedingActionResult { return this.applyAction(buyStableHorse(this.settlement, sp, this.dayNum())); }
  public startWarhorseTraining(id: string): BreedingActionResult { return this.applyAction(startWarhorseTraining(this.settlement, id, this.dayNum())); }
  public setPuppyTrainingTarget(id: string, target: 'hunting' | 'war'): BreedingActionResult { return this.applyAction(setPuppyTrainingTarget(this.settlement, id, target)); }
  public sellBreedingAnimal(id: string, channel: MerchantChannelId | null): BreedingActionResult { return this.applyAction(sellBreedingAnimal(this.settlement, id, channel, this.dayNum())); }
  public slaughterAnimalById(id: string): BreedingActionResult { return this.applyAction(slaughterAnimalById(this.settlement, id, this.dayNum())); }
  public spawnRaid(type: RaidTypeId): RaidActionResult {
    const res = this.applyAction(spawnRaidState(this.map, this.settlement, type, this.dayNum()));
    if (res.ok) this.setSpeed(0);
    return res;
  }
  public beginManualRaidBattle(): RaidActionResult {
    const res = this.applyAction(beginManualRaidBattle(this.settlement));
    if (res.ok && this.speed === 0) this.setSpeed(1);
    return res;
  }
  public resolveRaidAutoBattle(): RaidActionResult {
    const res = this.applyAction(resolveRaidAutoBattle(this.settlement, this.dayNum()));
    if (res.ok) this.setSpeed(0);
    return res;
  }
  public resolveRaidPrisoners(action: 'ransom' | 'knecht'): RaidActionResult { return this.applyAction(resolveRaidPrisoners(this.map, this.settlement, action, this.dayNum())); }
  public dismissBattleReport(): SettlementState { this.settlement = dismissBattleReport(this.settlement); return this.settlement; }

  public continueAfterVictory(): SettlementState {
    if (this.settlement.outcome.status === 'victory') {
      this.settlement = { ...this.settlement, outcome: { status: 'playing', victoryAcknowledged: true } };
      if (this.speed === 0) this.setSpeed(1);
    }
    return this.settlement;
  }

  public exportSaveState(savedAtIso = new Date().toISOString()): SavePayload {
    return { version: SAVE_SCHEMA_VERSION, savedAtIso, mapSeed: this.map.seed, mapSize: this.map.width, biomeId: this.map.biomeId, totalTicks: this.totalTicks, lastProcessedDay: this.lastProcessedDay, lastMealSlot: this.lastMealSlot, speed: this.speed, settlement: this.settlement };
  }
  public loadSaveState(payload: SavePayload): void {
    this.accumulator = 0; this.totalTicks = payload.totalTicks; this.lastProcessedDay = payload.lastProcessedDay;
    this.lastMealSlot = payload.lastMealSlot; this.settlement = payload.settlement; this.setSpeed(payload.speed);
  }
  public reset(): void {
    this.accumulator = 0; this.totalTicks = 0; this.lastProcessedDay = 0; this.lastMealSlot = -1;
    this.speed = 1; this.lastNonZeroSpeed = 1; this.settlement = createInitialSettlement(this.map, this.startOptions);
  }
  public advanceDays(days: number): EngineSnapshot {
    if (days > 0) {
      const targetTicks = this.totalTicks + Math.round(days * TICKS_PER_DAY);
      if (days <= 10) {
        const chunkTicks = Math.max(1, Math.round(0.5 * TICKS_PER_SECOND));
        while (this.totalTicks < targetTicks) {
          const stepTicks = Math.min(chunkTicks, targetTicks - this.totalTicks);
          this.totalTicks += stepTicks; this.advanceSimulationByTicks(stepTicks);
        }
      } else {
        this.totalTicks = targetTicks; this.processPendingMeals(); this.processCompletedDays();
      }
    }
    return this.getSnapshot();
  }

  public jumpToNextSeason(): EngineSnapshot {
    const totalDaysElapsed = Math.floor(this.totalTicks / TICKS_PER_DAY);
    this.accumulator = 0;
    this.totalTicks = (Math.floor(totalDaysElapsed / DAYS_PER_SEASON) + 1) * DAYS_PER_SEASON * TICKS_PER_DAY;
    this.processPendingMeals(); this.processCompletedDays();
    return this.getSnapshot();
  }

  public setDayPhaseForDev(target: 'day' | 'night'): CalendarState {
    const cal = this.getCalendar();
    const dayStart = Math.floor(this.totalTicks / TICKS_PER_DAY) * TICKS_PER_DAY;
    this.accumulator = 0;
    this.totalTicks = dayStart + Math.round(getTargetDayProgressForPhase(cal.season, target) * TICKS_PER_DAY);
    return this.getCalendar();
  }

  public step(rawDtSeconds: number): boolean {
    if (this.speed === 0 || !Number.isFinite(rawDtSeconds) || rawDtSeconds <= 0) return false;
    const clampedDt = Math.min(rawDtSeconds, MAX_FRAME_DT);
    this.accumulator += clampedDt * this.speed;
    let ticksRan = 0;
    while (this.accumulator + ACCUM_EPSILON >= FIXED_DT) {
      this.totalTicks += 1;
      this.accumulator = Math.max(0, this.accumulator - FIXED_DT);
      ticksRan += 1;
    }
    if (ticksRan > 0) this.advanceSimulationByTicks(ticksRan);
    return ticksRan > 0;
  }

  private advanceSimulationByTicks(ticksRan: number): void {
    const cal = this.getCalendar();
    const dtSim = ticksRan * FIXED_DT;
    this.settlement = stepVillagersAndConstruction(this.map, this.settlement, cal.season, cal.dayProgress, dtSim, cal.totalDaysElapsed + 1);
    this.settlement = stepWildfireContinuous(this.map, this.settlement, dtSim, cal.totalDaysElapsed + 1);
    if (this.settlement.activeRaid?.phase === 'battle') {
      const combat = stepActiveRaidCombat(this.map, this.settlement, dtSim, cal.totalDaysElapsed + 1);
      this.settlement = combat.settlement;
      if (combat.battleEnded) this.setSpeed(0);
    }
    this.processPendingMeals(); this.processCompletedDays();
  }

  private processPendingMeals(): void {
    const dayIndex = Math.floor(this.totalTicks / TICKS_PER_DAY);
    const dayProgress = (this.totalTicks % TICKS_PER_DAY) / TICKS_PER_DAY;
    let currentSlot = dayIndex * 2 - 1;
    if (dayProgress >= VILLAGER_NEEDS_RULES.eveningMealProgress) currentSlot = dayIndex * 2 + 1;
    else if (dayProgress >= VILLAGER_NEEDS_RULES.morningMealProgress) currentSlot = dayIndex * 2;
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
      const isSeasonRollover = dayZero > 0 && dayZero % DAYS_PER_SEASON === 0;
      const seasonSeed = yearOfDay * 10 + Math.floor((dayOfYear - 1) / DAYS_PER_SEASON) + 1;
      this.lastProcessedDay += 1;
      this.settlement = processDailyProduction(this.settlement, seasonOfDay, dayOfYear, this.lastProcessedDay);
      this.settlement = processDailyEconomy(this.settlement, seasonOfDay, this.lastProcessedDay, true);
      this.settlement = stepEstateDailyEffects(this.settlement, this.lastProcessedDay);
      this.settlement = stepArmyWagesDaily(this.settlement, this.lastProcessedDay, isSeasonRollover, seasonSeed);
      this.settlement = syncMerchantsForDay(this.settlement, yearOfDay, seasonOfDay, dayOfYear, this.lastProcessedDay);
      this.settlement = stepSettlerImmigration(this.map, this.settlement, this.lastProcessedDay);
      const raidStep = stepDailyRaidScheduler(this.map, this.settlement, seasonOfDay, this.lastProcessedDay);
      const afterDyn = stepSocialAndFamiliesDaily(this.map, stepDynastyDaily(raidStep.settlement, this.map.seed, seasonOfDay, this.lastProcessedDay), seasonOfDay, this.lastProcessedDay, yearOfDay, this.map.seed);
      const afterRel = stepReligionAndBishopsDaily(this.map, afterDyn, seasonOfDay, this.lastProcessedDay, yearOfDay, isSeasonRollover);
      const evtStep = stepHistoricalEventsDaily(afterRel, seasonOfDay, this.lastProcessedDay);
      const afterWorld = stepWorldMapDaily(evtStep.settlement, seasonOfDay, this.lastProcessedDay, this.map.seed);
      const afterEnv = stepEnvironmentDaily(this.map, afterWorld, seasonOfDay, this.lastProcessedDay);
      const afterTrade = stepCaravanEscortDaily(stepTradeFairsDaily(stepDynamicPricesDaily(afterEnv), seasonOfDay, dayOfYear, this.lastProcessedDay, isSeasonRollover), this.lastProcessedDay, this.map.seed);
      this.settlement = stepV093SystemsDaily(stepCounterIntelDaily(stepVillagerProgressionDaily(stepWorldAgentsDaily(afterTrade, seasonOfDay, this.lastProcessedDay, yearOfDay, true), this.lastProcessedDay), this.lastProcessedDay, this.map.seed), seasonOfDay, this.lastProcessedDay, yearOfDay, isSeasonRollover, this.map.seed);
      if (raidStep.raidArrived || evtStep.eventTriggered || this.settlement.pendingExpeditionEncounter || this.settlement.counterIntel?.pendingSpyEvent || this.settlement.nobleVisits?.pendingVisit || this.settlement.playerVassal?.pendingBendKnee) this.setSpeed(0);
    }
    const cal = this.getCalendar();
    this.settlement = syncMerchantsForDay(this.settlement, cal.year, cal.season, cal.dayOfYear, cal.totalDaysElapsed + 1);
    const syncedPlots = syncFieldPlots(this.settlement.buildings, this.settlement.fieldPlots);
    if (Object.keys(syncedPlots).length !== Object.keys(this.settlement.fieldPlots).length) {
      this.settlement = { ...this.settlement, fieldPlots: syncedPlots };
    }
    const evaluated = evaluateGameOutcome(this.settlement, cal.year, cal.season, cal.totalDaysElapsed);
    if (evaluated.outcome !== this.settlement.outcome) this.settlement = { ...this.settlement, outcome: evaluated.outcome };
    if (evaluated.justEnded) this.setSpeed(0);
  }

  public getCalendar(): CalendarState {
    const totalDaysElapsed = Math.floor(this.totalTicks / TICKS_PER_DAY);
    const dayProgress = (this.totalTicks % TICKS_PER_DAY) / TICKS_PER_DAY;
    const year = Math.floor(totalDaysElapsed / DAYS_PER_YEAR) + 1;
    const dayOfYearZeroBased = totalDaysElapsed % DAYS_PER_YEAR;
    const seasonIndex = Math.floor(dayOfYearZeroBased / DAYS_PER_SEASON);
    const season = SEASON_ORDER[seasonIndex] ?? 'spring';
    const dayInSeason = (dayOfYearZeroBased % DAYS_PER_SEASON) + 1;
    return { year, season, seasonIndex, dayInSeason, dayOfYear: dayOfYearZeroBased + 1, dayProgress, totalDaysElapsed };
  }

  public getSnapshot(): EngineSnapshot {
    return { calendar: this.getCalendar(), speed: this.speed, isPaused: this.speed === 0, totalSimSeconds: this.totalTicks / TICKS_PER_SECOND, settlement: this.settlement };
  }
}
