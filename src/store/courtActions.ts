import type { CourtOfficeId } from '../data/courtConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { startRandomAiWar, supportAiWarFaction } from '../sim/aiWars';
import { appointCourtAdvisor, dismissCourtAdvisor, rewardCourtAdvisor } from '../sim/court';
import { devTriggerNobleVisit, resolveNobleVisitChoice } from '../sim/nobleVisits';
import type { SettlementState } from '../sim/settlement';
import { declareIndependenceRebellion, resolveBendKneeChoice, triggerBendKneeOffer } from '../sim/vassalPlayer';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

export interface CourtSlice {
  readonly appointCourtAdvisorAction: (officeId: CourtOfficeId, villagerId: string) => ActionResult;
  readonly dismissCourtAdvisorAction: (officeId: CourtOfficeId) => ActionResult;
  readonly rewardCourtAdvisorAction: (officeId: CourtOfficeId) => ActionResult;
  readonly supportAiWarAction: (nodeId: string) => ActionResult;
  readonly resolveNobleVisitAction: (choice: 'feast' | 'modest' | 'refuse', includeGift: boolean) => ActionResult;
  readonly resolveBendKneeAction: (choice: 'bend' | 'fight_to_end') => ActionResult;
  readonly declareIndependenceAction: () => ActionResult;
  readonly devStartAiWarAction: () => void;
  readonly devTriggerNobleVisitAction: () => void;
  readonly devTriggerBendKneeAction: () => void;
}

type SetFn = (partial: Partial<GameStoreState> | ((s: GameStoreState) => Partial<GameStoreState>)) => void;
type GetFn = () => GameStoreState;

export function createCourtActions(set: SetFn, get: GetFn): CourtSlice {
  const syncAfter = () => {
    const { engine } = get();
    const cal = engine.getCalendar();
    const settlement = engine.getSettlement();
    writeSaveToStorage(engine.exportSaveState());
    set({ settlement, calendar: cal, alerts: buildAllSettlementAlerts(settlement, cal.season, cal.dayOfYear) });
  };

  const runAction = (
    fn: (s: SettlementState, dayNumber: number, year: number, seed: number) => {
      readonly ok: boolean;
      readonly reason?: string;
      readonly settlement: SettlementState;
    },
  ): ActionResult => {
    const { engine, mapSeed } = get();
    const cal = engine.getCalendar();
    let out: ActionResult = { ok: false, reason: 'Ошибка' };
    engine.applySettlementTransform((s) => {
      const res = fn(s, cal.totalDaysElapsed + 1, cal.year, mapSeed);
      out = { ok: res.ok, reason: res.reason };
      return res.ok ? res.settlement : s;
    });
    if (out.ok) syncAfter();
    return out;
  };

  return {
    appointCourtAdvisorAction: (officeId, villagerId) =>
      runAction((s, day) => appointCourtAdvisor(s, officeId, villagerId, day)),

    dismissCourtAdvisorAction: (officeId) =>
      runAction((s) => dismissCourtAdvisor(s, officeId)),

    rewardCourtAdvisorAction: (officeId) =>
      runAction((s, day) => rewardCourtAdvisor(s, officeId, day)),

    supportAiWarAction: (nodeId) =>
      runAction((s, day) => supportAiWarFaction(s, nodeId, day)),

    resolveNobleVisitAction: (choice, includeGift) =>
      runAction((s, day, _y, seed) => resolveNobleVisitChoice(s, choice, includeGift, day, seed)),

    resolveBendKneeAction: (choice) =>
      runAction((s, day, year) => resolveBendKneeChoice(s, choice, day, year)),

    declareIndependenceAction: () =>
      runAction((s, day, year) => declareIndependenceRebellion(s, day, year)),

    devStartAiWarAction: () => {
      const { engine, mapSeed } = get();
      engine.applySettlementTransform((s, cal) => startRandomAiWar(s, cal.totalDaysElapsed + 1, mapSeed));
      syncAfter();
    },

    devTriggerNobleVisitAction: () => {
      const { engine } = get();
      engine.applySettlementTransform((s, cal) => devTriggerNobleVisit(s, cal.totalDaysElapsed + 1));
      syncAfter();
    },

    devTriggerBendKneeAction: () => {
      const { engine } = get();
      engine.applySettlementTransform((s, cal) => triggerBendKneeOffer(s, 'bandits', cal.totalDaysElapsed + 1));
      syncAfter();
    },
  };
}
