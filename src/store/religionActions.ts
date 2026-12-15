import { playSound } from '../audio/soundEngine';
import type { HistoricalEventId } from '../data/eventsConfig';
import type { ReligionId, TitheModeId } from '../data/religionConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import {
  donateToBishopric,
  inflictExcommunication,
  performPublicPenance,
  requestBishopAntiPaganAid,
  sendYoungerSonToAbbey,
} from '../sim/bishops';
import { triggerHistoricalEvent } from '../sim/events';
import {
  adjustRulerPiety,
  convertSettlementReligion,
  performPaganSacrifice,
  setTitheMode,
} from '../sim/religion';
import type { SettlementState } from '../sim/settlement';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

type StoreSet = (
  partial: Partial<GameStoreState> | ((state: GameStoreState) => Partial<GameStoreState>),
) => void;
type StoreGet = () => GameStoreState;
type ApplyResultFn = (
  res: { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState },
  persist?: boolean,
) => ActionResult;

export type ReligionStoreActions = Pick<
  GameStoreState,
  | 'toggleReligionModal'
  | 'closeReligionModal'
  | 'setTitheMode'
  | 'performPaganSacrifice'
  | 'convertSettlementReligion'
  | 'donateToBishopric'
  | 'requestBishopAntiPaganAid'
  | 'sendYoungerSonToAbbey'
  | 'performPublicPenance'
  | 'devAddPiety'
  | 'devToggleExcommunication'
  | 'devTriggerReligiousEvent'
>;

export function createReligionActions(
  set: StoreSet,
  get: StoreGet,
  applyEngineResult: ApplyResultFn,
): ReligionStoreActions {
  const syncDev = () => {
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

  const runAction = (
    fn: (s: SettlementState, day: number, year: number) => { readonly ok: boolean; readonly reason?: string; readonly summary?: string; readonly settlement: SettlementState },
  ): ActionResult & { readonly summary?: string } => {
    let outcome: { ok: boolean; reason?: string; summary?: string; settlement: SettlementState } = {
      ok: false,
      settlement: get().settlement,
    };
    get().engine.applySettlementTransform((s, cal) => {
      outcome = fn(s, cal.totalDaysElapsed + 1, cal.year);
      return outcome.ok ? outcome.settlement : s;
    });
    const res = applyEngineResult(outcome, true);
    if (res.ok) playSound('buildComplete');
    return { ...res, summary: outcome.summary };
  };

  return {
    toggleReligionModal: () =>
      set((s) => ({
        religionOpen: !s.religionOpen,
        dynastyOpen: false,
        worldMapOpen: false,
        warehouseOpen: false,
        settingsOpen: false,
        devPanelOpen: false,
        activeMenu: null,
      })),
    closeReligionModal: () => set({ religionOpen: false }),
    setTitheMode: (mode: TitheModeId) => runAction((s) => setTitheMode(s, mode)),
    performPaganSacrifice: () => runAction((s, day) => performPaganSacrifice(s, day)),
    convertSettlementReligion: (target: ReligionId) =>
      runAction((s, day, year) => convertSettlementReligion(s, target, day, year)),
    donateToBishopric: (nodeId: string) =>
      runAction((s, day, year) => donateToBishopric(s, nodeId, day, year)),
    requestBishopAntiPaganAid: (nodeId: string) =>
      runAction((s, day, year) => requestBishopAntiPaganAid(s, nodeId, day, year)),
    sendYoungerSonToAbbey: (nodeId: string, childId: string) =>
      runAction((s, day, year) => sendYoungerSonToAbbey(s, nodeId, childId, day, year)),
    performPublicPenance: (nodeId: string) =>
      runAction((s, day, year) => performPublicPenance(s, nodeId, day, year)),

    devAddPiety: (amount = 30) => {
      get().engine.applySettlementTransform((s) => adjustRulerPiety(s, amount));
      playSound('buildComplete');
      syncDev();
    },

    devToggleExcommunication: () => {
      get().engine.applySettlementTransform((s, cal) => {
        const d = s.dynasty;
        if (!d) return s;
        if (d.excommunicated) {
          return { ...s, dynasty: { ...d, excommunicated: false } };
        }
        return inflictExcommunication(s, cal.totalDaysElapsed + 1, cal.year, '[DEV] Тест Отлучения от церкви');
      });
      playSound('eventBell');
      syncDev();
    },

    devTriggerReligiousEvent: (eventId?: HistoricalEventId) => {
      const picked: HistoricalEventId = eventId ?? 'bishop_tithe_demand';
      get().engine.applySettlementTransform((s, cal) =>
        triggerHistoricalEvent(s, cal.season, cal.totalDaysElapsed + 1, picked),
      );
      get().engine.setSpeed(0);
      playSound('eventBell');
      set({ devPanelOpen: false });
      syncDev();
    },
  };
}
