import { buildAllSettlementAlerts } from '../sim/alerts';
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

    triggerDevHistoricalEvent: (eventId) => {
      get().engine.applySettlementTransform((s, cal) =>
        triggerHistoricalEvent(s, cal.season, cal.totalDaysElapsed + 1, eventId),
      );
      get().engine.setSpeed(0);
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
  };
}
