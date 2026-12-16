import { playSound } from '../audio/soundEngine';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { mintSilverCoins, upgradeSettlementToTier5 } from '../sim/tier5';
import {
  assignVassalGovernor,
  callVassalLevy,
  devVassalizeNearestVillage,
  setVassalTributeRate,
  vassalizeNodePeacefully,
  type VassalGovernor,
  type VassalTributeRate,
} from '../sim/vassals';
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
  | 'upgradeToTier5'
  | 'mintSilverCoins'
  | 'vassalizeNodePeacefully'
  | 'assignVassalGovernor'
  | 'setVassalTributeRate'
  | 'callVassalLevy'
  | 'devVassalizeNearestVillage'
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

  const runWorldAction = (
    fn: (s: GameStoreState['settlement'], cal: GameStoreState['calendar']) => {
      readonly ok: boolean;
      readonly reason?: string;
      readonly settlement: GameStoreState['settlement'];
    },
  ): ActionResult => {
    let res: ActionResult = { ok: false, reason: 'Ошибка' };
    get().engine.applySettlementTransform((s, cal) => {
      const out = fn(s, cal);
      res = { ok: out.ok, reason: out.reason };
      return out.ok ? out.settlement : s;
    });
    if (res.ok) syncAfterWorld();
    return res;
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

    sendWorldTradeAgent: (targetNodeId: string, viaRiver: boolean, buyGood: WorldTradeBuyGood): ActionResult =>
      runWorldAction((s, cal) => dispatchTradeAgent(s, targetNodeId, viaRiver, buyGood, cal.season, cal.totalDaysElapsed + 1)),

    sendWorldEnvoy: (targetNodeId: string, intent: EnvoyIntentId): ActionResult =>
      runWorldAction((s, cal) => dispatchEnvoyAgent(s, targetNodeId, intent, cal.season, cal.totalDaysElapsed + 1)),

    sendWorldSpy: (targetNodeId: string): ActionResult =>
      runWorldAction((s, cal) => dispatchSpyAgent(s, targetNodeId, cal.season, cal.totalDaysElapsed + 1)),

    sendWorldExpedition: (
      targetNodeId: string,
      squadId: string,
      mode: ExpeditionModeId,
      siegeLoadout: readonly import('../data/siegeConfig').SiegeWeaponId[] = [],
      viaRiver = false,
    ): ActionResult =>
      runWorldAction((s, cal) =>
        dispatchMilitaryExpedition(s, targetNodeId, squadId, mode, cal.season, cal.totalDaysElapsed + 1, siegeLoadout, viaRiver),
      ),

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

    upgradeToTier5: () =>
      runWorldAction((s, cal) => upgradeSettlementToTier5(s, cal.totalDaysElapsed + 1)),

    mintSilverCoins: () => {
      const res = runWorldAction((s, cal) => mintSilverCoins(s, cal.totalDaysElapsed + 1));
      if (res.ok) playSound('coinTrade');
      return res;
    },

    vassalizeNodePeacefully: (nodeId: string) =>
      runWorldAction((s, cal) => vassalizeNodePeacefully(s, nodeId, cal.totalDaysElapsed + 1)),

    assignVassalGovernor: (nodeId: string, governor: VassalGovernor | null) =>
      runWorldAction((s, cal) => assignVassalGovernor(s, nodeId, governor, cal.totalDaysElapsed + 1)),

    setVassalTributeRate: (nodeId: string, rate: VassalTributeRate) =>
      runWorldAction((s) => setVassalTributeRate(s, nodeId, rate)),

    callVassalLevy: (nodeId: string) =>
      runWorldAction((s, cal) => callVassalLevy(s, nodeId, cal.totalDaysElapsed + 1)),

    devVassalizeNearestVillage: () =>
      runWorldAction((s, cal) => devVassalizeNearestVillage(s, cal.totalDaysElapsed + 1)),
  };
}
