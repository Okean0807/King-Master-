import type { MentorPathId } from '../data/dynastyConfig';
import { DAYS_PER_SEASON } from '../data/worldConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import {
  ageDynastyByOneYear,
  assignChildMentor,
  executeDynastyMarriage,
  marryVillageCommoner,
  refreshDynastyCandidates,
  sendSonToClergy,
  spawnDevHeirState,
  triggerRulerSuccession,
} from '../sim/dynasty';
import { resolveHistoricalEventChoice } from '../sim/events';
import { evaluateGameOutcome } from '../sim/survival';
import { adoptPrimogeniturLaw, buildRiverBoat, upgradeSettlementToTier4 } from '../sim/tier4';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

type StoreSet = (
  partial: Partial<GameStoreState> | ((state: GameStoreState) => Partial<GameStoreState>),
) => void;
type StoreGet = () => GameStoreState;

export type DynastyStoreActions = Pick<
  GameStoreState,
  | 'toggleDynastyModal'
  | 'closeDynastyModal'
  | 'openFamilyTree'
  | 'closeFamilyTree'
  | 'searchMarriageCandidates'
  | 'marryDynastyCandidate'
  | 'marryVillageCommoner'
  | 'assignDynastyMentor'
  | 'sendDynastySonToClergy'
  | 'devAgeDynastyOneYear'
  | 'devBirthDynastyHeir'
  | 'devSimulateRulerDeath'
  | 'upgradeToTier4'
  | 'adoptPrimogenitur'
  | 'buildRiverBoat'
  | 'resolveHistoricalEvent'
>;

export function createDynastyActions(set: StoreSet, get: StoreGet): DynastyStoreActions {
  const syncAfterDynasty = (): void => {
    const { engine } = get();
    const cal = engine.getCalendar();
    let nextSettlement = engine.getSettlement();
    const evaluated = evaluateGameOutcome(nextSettlement, cal.year, cal.season, cal.totalDaysElapsed);
    if (evaluated.outcome !== nextSettlement.outcome) {
      nextSettlement = engine.applySettlementTransform((s) => ({ ...s, outcome: evaluated.outcome }));
      if (evaluated.justEnded) engine.setSpeed(0);
    }
    const savedAt = writeSaveToStorage(engine.exportSaveState()) ? Date.now() : get().lastSavedAt;
    set({
      calendar: cal,
      settlement: nextSettlement,
      speed: engine.getSpeed(),
      lastSavedAt: savedAt,
      alerts: buildAllSettlementAlerts(nextSettlement, cal.season, cal.dayOfYear),
    });
  };

  return {
    toggleDynastyModal: () =>
      set((s) => ({
        dynastyOpen: !s.dynastyOpen,
        warehouseOpen: false,
        settingsOpen: false,
        devPanelOpen: false,
        genieOpen: false,
        activeMenu: !s.dynastyOpen ? null : s.activeMenu,
      })),

    closeDynastyModal: () => set({ dynastyOpen: false }),
    openFamilyTree: (personId: string) => set({ familyTreeTargetId: personId }),
    closeFamilyTree: () => set({ familyTreeTargetId: null }),

    searchMarriageCandidates: (): ActionResult => {
      const { engine, map } = get();
      const cal = engine.getCalendar();
      const seasonKey = Math.floor(cal.totalDaysElapsed / DAYS_PER_SEASON) + 1;
      const d = engine.getSettlement().dynasty;
      if (!d || d.extinct) return { ok: false, reason: 'Династия не активна' };
      if (d.spouse?.alive) return { ok: false, reason: 'Правитель уже состоит в браке' };
      if (d.candidates.length > 0 && d.candidatesGeneratedSeasonKey === seasonKey) {
        return { ok: true };
      }
      engine.applySettlementTransform((s) => refreshDynastyCandidates(s, map.seed, seasonKey));
      syncAfterDynasty();
      return { ok: true };
    },

    marryDynastyCandidate: (candidateId: string): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = executeDynastyMarriage(s, candidateId, cal.year, cal.totalDaysElapsed + 1);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterDynasty();
      return res;
    },

    marryVillageCommoner: (villagerId: string): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = marryVillageCommoner(s, villagerId, cal.year, cal.totalDaysElapsed + 1);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterDynasty();
      return res;
    },

    assignDynastyMentor: (childId: string, path: MentorPathId): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = assignChildMentor(s, childId, path, cal.year, cal.totalDaysElapsed + 1);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterDynasty();
      return res;
    },

    sendDynastySonToClergy: (childId: string): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = sendSonToClergy(s, childId, cal.year, cal.totalDaysElapsed + 1);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterDynasty();
      return res;
    },

    devAgeDynastyOneYear: () => {
      get().engine.applySettlementTransform((s, cal, map) =>
        ageDynastyByOneYear(s, map.seed, cal.year, cal.totalDaysElapsed + 1, cal.season),
      );
      syncAfterDynasty();
    },

    devBirthDynastyHeir: () => {
      get().engine.applySettlementTransform((s, cal, map) =>
        spawnDevHeirState(s, map.seed, cal.year, cal.totalDaysElapsed + 1),
      );
      syncAfterDynasty();
    },

    devSimulateRulerDeath: () => {
      get().engine.applySettlementTransform((s, cal) =>
        triggerRulerSuccession(s, cal.year, cal.totalDaysElapsed + 1, 'пал в результате испытания [DEV]'),
      );
      syncAfterDynasty();
    },

    upgradeToTier4: (): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = upgradeSettlementToTier4(s, cal.totalDaysElapsed + 1, cal.year);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterDynasty();
      return res;
    },

    adoptPrimogenitur: (): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = adoptPrimogeniturLaw(s, cal.totalDaysElapsed + 1, cal.year);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterDynasty();
      return res;
    },

    buildRiverBoat: (): ActionResult => {
      let res: ActionResult = { ok: false, reason: 'Ошибка' };
      get().engine.applySettlementTransform((s, cal) => {
        const out = buildRiverBoat(s, cal.totalDaysElapsed + 1);
        res = { ok: out.ok, reason: out.reason };
        return out.ok ? out.settlement : s;
      });
      if (res.ok) syncAfterDynasty();
      return res;
    },

    resolveHistoricalEvent: (choiceId: string) => {
      let res: ActionResult & { readonly summary?: string } = { ok: false, reason: 'Ошибка' };
      let spawnedRaid = false;
      get().engine.applySettlementTransform((s, cal, map) => {
        const out = resolveHistoricalEventChoice(map, s, choiceId, cal.totalDaysElapsed + 1, cal.year);
        res = { ok: out.ok, reason: out.reason, summary: out.summary };
        spawnedRaid = Boolean(out.spawnedRaid);
        return out.ok ? out.settlement : s;
      });
      if (res.ok) {
        if (spawnedRaid) get().engine.setSpeed(0);
        syncAfterDynasty();
      }
      return res;
    },
  };
}
