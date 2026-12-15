import { playSound } from '../audio/soundEngine';
import type { DisasterId, WeatherId } from '../data/disastersConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { devGrantXpAndPerkPointAll, devInflictTestScarAndInjury } from '../sim/characterProgression';
import { getDisasterFocusTile, setWeatherForDev, stepEnvironmentDaily, triggerDisasterState } from '../sim/disasters';
import { devMarryAndBirthCommoners, devTriggerInfidelityEvent } from '../sim/familyRomance';
import { devAddBreedingPairsState, devBreedAndTrainOneSeasonState } from '../sim/breedingActions';
import { shiftWeatherFrontToCapitalState } from '../sim/worldWeather';
import {
  addBuildingResourcesState,
  addDevEquipmentKitState,
  addDevKennelDogsState,
  addHayState,
  addPfennigsState,
  addSurvivalResourcesState,
  assembleDevTestRetinueState,
  finishAllConstructionsState,
  forceUnlockTier2State,
  forceUnlockTier3State,
  forceUnlockTier4State,
  jumpToStMartinsSlaughterState,
  populateBarnTestHerdState,
  refillVillagerNeedsState,
  spawnDevMerchantState,
  spawnDevVillagersState,
  type DevMerchantTarget,
} from '../sim/devTools';
import { triggerHistoricalEvent } from '../sim/events';
import { addDevSilverState, forceUnlockTier5State } from '../sim/tier5';
import type { SettlementState } from '../sim/settlement';
import type { CalendarState } from '../sim/engine';
import type { WorldMap } from '../sim/mapGen';
import { writeDevModeToStorage, writeSaveToStorage } from './saveStorage';
import type { GameStoreState } from './storeHelpers';

type StoreSet = (
  partial: Partial<GameStoreState> | ((state: GameStoreState) => Partial<GameStoreState>),
) => void;
type StoreGet = () => GameStoreState;

export type DevStoreActions = Pick<
  GameStoreState,
  | 'setDevModeEnabled'
  | 'toggleDevMode'
  | 'toggleDevPanel'
  | 'closeDevPanel'
  | 'toggleInstantBuild'
  | 'forceUnlockTier2'
  | 'forceUnlockTier3'
  | 'forceUnlockTier4'
  | 'forceUnlockTier5'
  | 'addDevSilver'
  | 'triggerDevHistoricalEvent'
  | 'addDevEquipmentKit'
  | 'assembleDevTestRetinue'
  | 'finishAllConstructions'
  | 'addPfennigs'
  | 'addBuildingResources'
  | 'addSurvivalResources'
  | 'refillVillagerNeeds'
  | 'skipDays'
  | 'jumpToNextSeason'
  | 'spawnVillagers'
  | 'spawnMerchant'
  | 'populateBarnTestHerd'
  | 'addDevKennelDogs'
  | 'addHay'
  | 'jumpToStMartinsSlaughter'
  | 'devSetDayPhase'
  | 'devSetWeather'
  | 'devTriggerDisaster'
  | 'devShiftWeatherFrontToCapital'
  | 'devGrantPerkPointsAll'
  | 'devInflictFighterInjury'
  | 'devTriggerDesertersArrival'
  | 'devSocialMarriageAndBirth'
  | 'devSocialInfidelityTest'
  | 'devAddBreedingPairs'
  | 'devBreedAndTrainSeason'
  | 'devSwitchToDryHeath'
>;

export function createDevActions(set: StoreSet, get: StoreGet): DevStoreActions {
  const syncFromEngine = () => {
    const { engine } = get();
    const cal = engine.getCalendar();
    const nextSettlement = engine.getSettlement();
    const okSave = writeSaveToStorage(engine.exportSaveState());
    set({
      calendar: cal,
      settlement: nextSettlement,
      speed: engine.getSpeed(),
      lastSavedAt: okSave ? Date.now() : get().lastSavedAt,
      alerts: buildAllSettlementAlerts(nextSettlement, cal.season, cal.dayOfYear),
    });
  };

  const runTransform = (
    fn: (settlement: SettlementState, calendar: CalendarState, map: WorldMap) => SettlementState,
  ) => {
    get().engine.applySettlementTransform(fn);
    syncFromEngine();
  };

  return {
    setDevModeEnabled: (enabled) => {
      writeDevModeToStorage(enabled);
      set((s) => ({
        devModeEnabled: enabled,
        devPanelOpen: enabled ? s.devPanelOpen : false,
        instantBuild: enabled ? s.instantBuild : false,
      }));
    },

    toggleDevMode: () => {
      const next = !get().devModeEnabled;
      writeDevModeToStorage(next);
      set((s) => ({
        devModeEnabled: next,
        devPanelOpen: next ? s.devPanelOpen : false,
        instantBuild: next ? s.instantBuild : false,
      }));
    },

    toggleDevPanel: () =>
      set((s) => ({
        devPanelOpen: !s.devPanelOpen,
        warehouseOpen: false,
        settingsOpen: false,
        genieOpen: false,
      })),

    closeDevPanel: () => set({ devPanelOpen: false }),

    toggleInstantBuild: () => set((s) => ({ instantBuild: !s.instantBuild })),

    forceUnlockTier2: () =>
      runTransform((s, cal) => forceUnlockTier2State(s, cal.totalDaysElapsed + 1)),

    forceUnlockTier3: () =>
      runTransform((s, cal) => forceUnlockTier3State(s, cal.totalDaysElapsed + 1)),

    forceUnlockTier4: () =>
      runTransform((s, cal) => forceUnlockTier4State(s, cal.totalDaysElapsed + 1)),

    forceUnlockTier5: () =>
      runTransform((s, cal) => forceUnlockTier5State(s, cal.totalDaysElapsed + 1)),

    addDevSilver: (amountKg = 5) =>
      runTransform((s, cal) => addDevSilverState(s, amountKg, cal.totalDaysElapsed + 1)),

    triggerDevHistoricalEvent: (eventId) => {
      get().engine.applySettlementTransform((s, cal) =>
        triggerHistoricalEvent(s, cal.season, cal.totalDaysElapsed + 1, eventId),
      );
      get().engine.setSpeed(0);
      playSound('eventBell');
      set({ devPanelOpen: false });
      syncFromEngine();
    },

    addDevEquipmentKit: () =>
      runTransform((s, cal) => addDevEquipmentKitState(s, cal.totalDaysElapsed + 1)),

    assembleDevTestRetinue: () =>
      runTransform((s, cal) => assembleDevTestRetinueState(s, cal.totalDaysElapsed + 1)),

    finishAllConstructions: () => {
      let completed = 0;
      runTransform((s, cal) => {
        const res = finishAllConstructionsState(s, cal.totalDaysElapsed + 1);
        completed = res.completedCount;
        return res.settlement;
      });
      return completed;
    },

    addPfennigs: (amount) =>
      runTransform((s, cal) => addPfennigsState(s, amount, cal.totalDaysElapsed + 1)),

    addBuildingResources: () =>
      runTransform((s, cal) => addBuildingResourcesState(s, cal.totalDaysElapsed + 1)),

    addSurvivalResources: () =>
      runTransform((s, cal) => addSurvivalResourcesState(s, cal.totalDaysElapsed + 1)),

    refillVillagerNeeds: () =>
      runTransform((s, cal) => refillVillagerNeedsState(s, cal.totalDaysElapsed + 1)),

    skipDays: (days) => {
      if (days <= 0) return;
      get().engine.advanceDays(days);
      syncFromEngine();
    },

    jumpToNextSeason: () => {
      get().engine.jumpToNextSeason();
      syncFromEngine();
    },

    spawnVillagers: (count) =>
      runTransform((s, cal, map) => spawnDevVillagersState(map, s, count, cal.totalDaysElapsed + 1)),

    spawnMerchant: (target: DevMerchantTarget) =>
      runTransform((s, cal) =>
        spawnDevMerchantState(s, target, cal.year, cal.season, cal.dayOfYear, cal.totalDaysElapsed + 1),
      ),

    populateBarnTestHerd: () => {
      let added = 0;
      let reason: string | undefined;
      runTransform((s, cal) => {
        const res = populateBarnTestHerdState(s, cal.totalDaysElapsed + 1);
        added = res.addedCount;
        reason = res.reason;
        return res.settlement;
      });
      return { ok: added > 0, added, reason };
    },

    addDevKennelDogs: () => {
      let added = 0;
      let reason: string | undefined;
      runTransform((s, cal) => {
        const res = addDevKennelDogsState(s, cal.totalDaysElapsed + 1);
        added = res.addedCount;
        reason = res.reason;
        return res.settlement;
      });
      return { ok: added > 0, added, reason };
    },

    addHay: (amount) =>
      runTransform((s, cal) => addHayState(s, amount, cal.totalDaysElapsed + 1)),

    jumpToStMartinsSlaughter: () => {
      const cal = get().engine.getCalendar();
      const res = jumpToStMartinsSlaughterState(get().engine.getSettlement(), cal.totalDaysElapsed);
      get().engine.advanceDays(Math.max(1, (res.targetTotalDays - cal.totalDaysElapsed)));
      get().engine.setSpeed(0);
      set({ stMartinsSlaughterOpen: true });
      syncFromEngine();
    },

    devSetDayPhase: (target: 'day' | 'night') => {
      get().engine.setDayPhaseForDev(target);
      syncFromEngine();
    },

    devSetWeather: (weather: WeatherId) => {
      runTransform((s) => setWeatherForDev(s, weather));
    },

    devTriggerDisaster: (disasterId: DisasterId) => {
      runTransform((s, cal, map) => triggerDisasterState(map, s, disasterId, cal.totalDaysElapsed + 1, 3));
      const { map, settlement } = get();
      const spot = getDisasterFocusTile(map, settlement);
      if (spot) {
        set((st) => ({
          pendingCenterTarget: spot,
          cameraActionSeq: st.cameraActionSeq + 1,
        }));
      }
      playSound('eventBell');
    },

    devShiftWeatherFrontToCapital: () => {
      runTransform((s, cal, map) => {
        const day = cal.totalDaysElapsed + 1;
        const shifted = shiftWeatherFrontToCapitalState(s, cal.season, day, map.seed);
        return stepEnvironmentDaily(map, shifted, cal.season, day);
      });
      playSound('eventBell');
    },

    devGrantPerkPointsAll: () => {
      runTransform((s, cal) => devGrantXpAndPerkPointAll(s, cal.totalDaysElapsed + 1));
      playSound('buildComplete');
    },

    devInflictFighterInjury: () => {
      let info: { ok: boolean; label: string; villagerId: string | null } = { ok: false, label: 'Нет жителей', villagerId: null };
      runTransform((s, cal) => {
        const res = devInflictTestScarAndInjury(s, cal.totalDaysElapsed + 1);
        info = { ok: Boolean(res.villagerId), label: res.label, villagerId: res.villagerId };
        return res.settlement;
      });
      if (info.villagerId) {
        set({ selectedVillagerId: info.villagerId, selectedBuildingId: null, selectedTile: null });
      }
      playSound('eventBell');
      return { ok: info.ok, label: info.label };
    },

    devTriggerDesertersArrival: () => {
      get().engine.applySettlementTransform((s, cal) =>
        triggerHistoricalEvent(s, cal.season, cal.totalDaysElapsed + 1, 'deserter_band'),
      );
      get().engine.setSpeed(0);
      playSound('eventBell');
      set({ devPanelOpen: false });
      syncFromEngine();
    },

    devSocialMarriageAndBirth: () => {
      runTransform((s, cal, map) => devMarryAndBirthCommoners(s, cal.year, cal.totalDaysElapsed + 1, map.seed));
      playSound('buildComplete');
    },

    devSocialInfidelityTest: () => {
      runTransform((s, cal, map) => devTriggerInfidelityEvent(s, cal.year, cal.totalDaysElapsed + 1, map.seed));
      playSound('eventBell');
    },

    devAddBreedingPairs: () => {
      let added = 0;
      let reason: string | undefined;
      runTransform((s, cal) => {
        const res = devAddBreedingPairsState(s, cal.totalDaysElapsed + 1);
        added = res.added;
        reason = res.reason;
        return res.settlement;
      });
      return { ok: added > 0, added, reason };
    },

    devBreedAndTrainSeason: () => {
      runTransform((s, cal, map) => devBreedAndTrainOneSeasonState(s, cal.totalDaysElapsed + 1, map.seed));
      playSound('buildComplete');
    },

    devSwitchToDryHeath: () => {
      get().foundNewSettlement('dry_heath', 1842, { startSiteId: 'luneburg_heath', culture: 'saxon' });
      playSound('buildComplete');
    },
  };
}
