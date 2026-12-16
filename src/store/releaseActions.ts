import type { BuildingTypeId } from '../data/buildingsConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { continueAfterTriumph, dismissAchievementToast } from '../sim/achievements';
import { SimulationEngine } from '../sim/engine';
import { buyEmergencyFood, slaughterEmergencyLivestock } from '../sim/foodEmergency';
import { generateMap } from '../sim/mapGen';
import { deserializeSavePayload, serializeSavePayload } from '../sim/persistence';
import { clearTerrainCache } from '../render/terrainBaker';
import { clearVillagePathsCache } from '../render/villagePathsPainter';
import { clearWorldMapBordersCache } from '../render/worldMapBorders';
import { enactSeasonalDecree, type SeasonalDecreeId } from '../sim/decrees';
import {
  readOnboardingVisibleFromStorage,
  writeOnboardingVisibleToStorage,
  writeSaveToStorage,
} from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

export interface ReleaseSlice {
  readonly onboardingVisible: boolean;
  readonly highlightedBuildId: BuildingTypeId | null;
  readonly emergencyFoodOpen: boolean;
  readonly disasterModalOpen: boolean;
  readonly skipToEventActive: boolean;
  readonly skipToEventNotice: string | null;
  readonly setOnboardingVisible: (visible: boolean) => void;
  readonly setHighlightedBuildId: (id: BuildingTypeId | null) => void;
  readonly openBuildMenuForBuilding: (id: BuildingTypeId) => void;
  readonly openEmergencyFood: () => void;
  readonly closeEmergencyFood: () => void;
  readonly openDisasterModal: () => void;
  readonly closeDisasterModal: () => void;
  readonly startSkipToEvent: () => void;
  readonly cancelSkipToEvent: () => void;
  readonly clearSkipToEventNotice: () => void;
  readonly buyEmergencyFoodAction: () => ActionResult;
  readonly slaughterEmergencyLivestockAction: () => ActionResult;
  readonly dismissAchievementToastAction: () => void;
  readonly continueAfterTriumphAction: () => void;
  readonly exportSaveJsonAction: () => string;
  readonly importSaveJsonAction: (rawJson: string) => ActionResult;
  readonly toggleAutoHelpIdleWorkersAction: () => void;
  readonly enactSeasonalDecreeAction: (decreeId: SeasonalDecreeId) => ActionResult;
}

type SetFn = (partial: Partial<GameStoreState> | ((s: GameStoreState) => Partial<GameStoreState>)) => void;
type GetFn = () => GameStoreState;

export function createReleaseActions(set: SetFn, get: GetFn): ReleaseSlice {
  const syncAfter = () => {
    const { engine } = get();
    const cal = engine.getCalendar();
    const settlement = engine.getSettlement();
    writeSaveToStorage(engine.exportSaveState());
    set({ settlement, calendar: cal, alerts: buildAllSettlementAlerts(settlement, cal.season, cal.dayOfYear) });
  };

  return {
    onboardingVisible: readOnboardingVisibleFromStorage(),
    highlightedBuildId: null,
    emergencyFoodOpen: false,
    disasterModalOpen: false,
    skipToEventActive: false,
    skipToEventNotice: null,

    setOnboardingVisible: (visible) => {
      writeOnboardingVisibleToStorage(visible);
      set({ onboardingVisible: visible });
    },

    setHighlightedBuildId: (id) => set({ highlightedBuildId: id }),

    openBuildMenuForBuilding: (id) =>
      set({ activeMenu: 'build', highlightedBuildId: id, warehouseOpen: false }),

    openEmergencyFood: () => set({ emergencyFoodOpen: true }),
    closeEmergencyFood: () => set({ emergencyFoodOpen: false }),
    openDisasterModal: () => set({ disasterModalOpen: true }),
    closeDisasterModal: () => set({ disasterModalOpen: false }),
    startSkipToEvent: () => {
      const { engine } = get();
      engine.setSpeed(16);
      set({
        settlement: engine.getSettlement(),
        calendar: engine.getCalendar(),
        speed: 16,
        skipToEventActive: true,
        skipToEventNotice: null,
      });
    },
    cancelSkipToEvent: () => {
      const { engine } = get();
      engine.setSpeed(0);
      set({ speed: 0, skipToEventActive: false });
    },
    clearSkipToEventNotice: () => set({ skipToEventNotice: null }),

    buyEmergencyFoodAction: (): ActionResult => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = buyEmergencyFood(s, day);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) syncAfter();
      return out;
    },

    slaughterEmergencyLivestockAction: (): ActionResult => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = slaughterEmergencyLivestock(s, day);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) syncAfter();
      return out;
    },

    dismissAchievementToastAction: () => {
      get().engine.applySettlementTransform((s) => dismissAchievementToast(s));
      syncAfter();
    },

    continueAfterTriumphAction: () => {
      get().engine.applySettlementTransform((s) => continueAfterTriumph(s));
      syncAfter();
    },

    exportSaveJsonAction: () => serializeSavePayload(get().engine.exportSaveState()),

    importSaveJsonAction: (rawJson): ActionResult => {
      const payload = deserializeSavePayload(rawJson);
      if (!payload) return { ok: false, reason: 'Некорректный или повреждённый JSON сохранения' };
      const map = generateMap(payload.biomeId, payload.mapSeed, payload.mapSize, payload.mapSize);
      const engine = new SimulationEngine(payload.speed, map);
      engine.loadSaveState(payload);
      const cal = engine.getCalendar();
      const settlement = engine.getSettlement();
      clearTerrainCache();
      clearVillagePathsCache();
      clearWorldMapBordersCache();
      writeSaveToStorage(payload);
      set({
        phase: 'playing',
        map,
        mapSeed: payload.mapSeed,
        biomeId: payload.biomeId,
        engine,
        calendar: cal,
        settlement,
        speed: engine.getSpeed(),
        alerts: buildAllSettlementAlerts(settlement, cal.season, cal.dayOfYear),
        pendingCenterTarget: map.landmarks.clearingCenter,
        cameraActionSeq: get().cameraActionSeq + 1,
        selectedTile: null,
        selectedBuildingId: null,
        selectedVillagerId: null,
      });
      return { ok: true };
    },

    toggleAutoHelpIdleWorkersAction: () => {
      get().engine.applySettlementTransform((s) => ({
        ...s,
        autoHelpIdleWorkers: s.autoHelpIdleWorkers === false,
      }));
      syncAfter();
    },

    enactSeasonalDecreeAction: (decreeId): ActionResult => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = enactSeasonalDecree(s, decreeId, day);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) syncAfter();
      return out;
    },
  };
}
