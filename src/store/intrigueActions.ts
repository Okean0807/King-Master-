import { playSound } from '../audio/soundEngine';
import type { CourtPlotDecisionId } from '../data/intrigueConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { formAiMarriageAlliance } from '../sim/aiAlliances';
import { resolveCourtPlotDecision, triggerCourtPlot } from '../sim/courtIntrigue';
import {
  adjustDucalInfluence,
  enactImperialClaim,
  enactMediateAiWar,
  enactRoyalProtection,
} from '../sim/ducalInfluence';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

export interface IntrigueSlice {
  readonly resolveCourtPlotAction: (decision: CourtPlotDecisionId) => ActionResult;
  readonly enactImperialClaimAction: (targetNodeId: string) => ActionResult;
  readonly enactMediateAiWarAction: (warId: string) => ActionResult;
  readonly enactRoyalProtectionAction: () => ActionResult;
  readonly devAddDucalInfluence: (amount?: number) => void;
  readonly devTriggerCourtPlot: () => void;
  readonly devFormAiAlliance: () => void;
}

type SetFn = (partial: Partial<GameStoreState> | ((s: GameStoreState) => Partial<GameStoreState>)) => void;
type GetFn = () => GameStoreState;

export function createIntrigueActions(set: SetFn, get: GetFn): IntrigueSlice {
  const syncAfter = () => {
    const { engine } = get();
    const cal = engine.getCalendar();
    const settlement = engine.getSettlement();
    writeSaveToStorage(engine.exportSaveState());
    set({ settlement, calendar: cal, alerts: buildAllSettlementAlerts(settlement, cal.season, cal.dayOfYear) });
  };

  return {
    resolveCourtPlotAction: (decision) => {
      const { engine, mapSeed } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = resolveCourtPlotDecision(s, decision, day, mapSeed + day);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) {
        playSound('ui_seal');
        syncAfter();
      }
      return out;
    },

    enactImperialClaimAction: (targetNodeId) => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = enactImperialClaim(s, targetNodeId, day);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) {
        playSound('ui_seal');
        syncAfter();
      }
      return out;
    },

    enactMediateAiWarAction: (warId) => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = enactMediateAiWar(s, warId, day);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) {
        playSound('ui_seal');
        syncAfter();
      }
      return out;
    },

    enactRoyalProtectionAction: () => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = enactRoyalProtection(s, day);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) {
        playSound('ui_seal');
        syncAfter();
      }
      return out;
    },

    devAddDucalInfluence: (amount = 40) => {
      get().engine.applySettlementTransform((s) => adjustDucalInfluence(s, amount));
      syncAfter();
    },

    devTriggerCourtPlot: () => {
      const { engine, mapSeed } = get();
      const cal = engine.getCalendar();
      const day = cal.totalDaysElapsed + 1;
      engine.applySettlementTransform((s) => {
        const court = s.court ?? { advisors: {} };
        const firstAdvisor = Object.values(court.advisors)[0];
        if (firstAdvisor) {
          const updated = {
            ...s,
            settlementTier: Math.max(2, s.settlementTier) as 2 | 3 | 4 | 5,
            court: { advisors: { ...court.advisors, [firstAdvisor.officeId]: { ...firstAdvisor, loyalty: 20 } } },
          };
          return triggerCourtPlot(updated, cal.season, day, mapSeed + day, firstAdvisor.officeId);
        }
        const v = s.villagers.find((item) => item.age >= 16) ?? s.villagers[0];
        const withAdvisor = {
          ...s,
          settlementTier: Math.max(2, s.settlementTier) as 2 | 3 | 4 | 5,
          court: {
            advisors: {
              ...court.advisors,
              steward: { officeId: 'steward' as const, villagerId: v.id, name: v.name, loyalty: 20, appointedDay: day },
            },
          },
        };
        return triggerCourtPlot(withAdvisor, cal.season, day, mapSeed + day, 'steward');
      });
      playSound('spy_caught');
      syncAfter();
    },

    devFormAiAlliance: () => {
      const { engine, mapSeed } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      engine.applySettlementTransform((s) => formAiMarriageAlliance(s, day, mapSeed + day));
      playSound('ui_seal');
      syncAfter();
    },
  };
}
