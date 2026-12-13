import { buildAllSettlementAlerts } from '../sim/alerts';
import {
  addBuildingResourcesState,
  addPfennigsState,
  addSurvivalResourcesState,
  finishAllConstructionsState,
  forceUnlockTier2State,
  populateBarnTestHerdState,
  refillVillagerNeedsState,
  spawnDevMerchantState,
  spawnDevVillagersState,
  type DevMerchantTarget,
} from '../sim/devTools';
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
  };
}
