import { buildAllSettlementAlerts } from '../sim/alerts';
import { continueAfterTriumph, dismissAchievementToast } from '../sim/achievements';
import { SimulationEngine } from '../sim/engine';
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
  readonly setOnboardingVisible: (visible: boolean) => void;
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

    setOnboardingVisible: (visible) => {
      writeOnboardingVisibleToStorage(visible);
      set({ onboardingVisible: visible });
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
      const map = generateMap(payload.biomeId, payload.mapSeed);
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
