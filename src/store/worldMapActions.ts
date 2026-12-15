import { buildAllSettlementAlerts } from '../sim/alerts';
import {
  devCompleteAllWorldAgents,
  devRevealAllSaxonyIntel,
  dispatchEnvoyAgent,
  dispatchMilitaryExpedition,
  dispatchSpyAgent,
  dispatchTradeAgent,
} from '../sim/worldAgents';
import type { EnvoyIntentId, ExpeditionModeId, WorldTradeBuyGood } from '../sim/worldTick';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

type StoreSet = (
  partial: Partial<GameStoreState> | ((state: GameStoreState) => Partial<GameStoreState>),
) => void;
type StoreGet = () => GameStoreState;

export type WorldMapStoreActions = Pick<
  GameStoreState,
  | 'toggleWorldMap'
  | 'closeWorldMap'
  | 'sendWorldTradeAgent'
  | 'sendWorldEnvoy'
  | 'sendWorldSpy'
  | 'sendWorldExpedition'
  | 'devFinishWorldAgents'
  | 'devRevealWorldIntel'
>;

export function createWorldMapActions(set: StoreSet, get: StoreGet): WorldMapStoreActions {
  const syncAfterWorld = (): void => {
    const { engine } = get();
    const cal = engine.getCalendar();
    const nextSettlement = engine.getSettlement();
    const savedAt = writeSaveToStorage(engine.exportSaveState()) ? Date.now() : get().lastSavedAt;
    set({
      calendar: cal,
      settlement: nextSettlement,
      lastSavedAt: savedAt,
      alerts: buildAllSettlementAlerts(nextSettlement, cal.season, cal.dayOfYear),
    });
  };

  return {
    toggleWorldMap: () =>
      set((s) => ({
        worldMapOpen: !s.worldMapOpen,
        dynastyOpen: false,
        warehouseOpen: false,
        settingsOpen: false,
        devPanelOpen: false,
        genieOpen: false,
        activeMenu: !s.worldMapOpen ? null : s.activeMenu,
      })),

    closeWorldMap: () => set({ worldMapOpen: false }),

    sendWorldTradeAgent: (targetNodeId: string, viaRiver: boolean, buyGood: WorldTradeBuyGood): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = dispatchTradeAgent(s, targetNodeId, viaRiver, buyGood, cal.season, cal.totalDaysElapsed + 1);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterWorld();
      return res;
    },

    sendWorldEnvoy: (targetNodeId: string, intent: EnvoyIntentId): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = dispatchEnvoyAgent(s, targetNodeId, intent, cal.season, cal.totalDaysElapsed + 1);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterWorld();
      return res;
    },

    sendWorldSpy: (targetNodeId: string): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = dispatchSpyAgent(s, targetNodeId, cal.season, cal.totalDaysElapsed + 1);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterWorld();
      return res;
    },

    sendWorldExpedition: (targetNodeId: string, squadId: string, mode: ExpeditionModeId): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = dispatchMilitaryExpedition(s, targetNodeId, squadId, mode, cal.season, cal.totalDaysElapsed + 1);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterWorld();
      return res;
    },

    devFinishWorldAgents: () => {
      get().engine.applySettlementTransform((s, cal) =>
        devCompleteAllWorldAgents(s, cal.season, cal.totalDaysElapsed + 1, cal.year),
      );
      syncAfterWorld();
    },

    devRevealWorldIntel: () => {
      get().engine.applySettlementTransform((s, cal) =>
        devRevealAllSaxonyIntel(s, cal.totalDaysElapsed + 1),
      );
      syncAfterWorld();
    },
  };
}
