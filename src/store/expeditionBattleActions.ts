import type { SquadStanceId } from '../data/armyConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import {
  createExpeditionBattleState,
  finalizeExpeditionBattle,
  type PendingExpeditionEncounter,
} from '../sim/expeditionBattle';
import { stepExpeditionBattle, triggerBattleAbility, triggerOrganizedRetreat } from '../sim/expeditionBattleEngine';
import {
  createPrisonerRecord,
  enslavePrisonerAsKnecht,
  ransomPrisoner,
  recruitPrisonerToRetinue,
  releaseOrSellPrisoner,
} from '../sim/prisonersDeep';
import { stepWorldAgentsDaily } from '../sim/worldAgentResolve';
import type { SettlementState } from '../sim/settlement';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

type StoreSet = (
  partial: Partial<GameStoreState> | ((state: GameStoreState) => Partial<GameStoreState>),
) => void;
type StoreGet = () => GameStoreState;

export type ExpeditionBattleStoreActions = Pick<
  GameStoreState,
  | 'startExpeditionTacticalBattle'
  | 'resolveEncounterAutoBattle'
  | 'stepExpeditionBattleTick'
  | 'setExpeditionBattleStance'
  | 'setExpeditionBattleRally'
  | 'toggleExpeditionBattlePause'
  | 'triggerExpeditionBattleAbility'
  | 'retreatExpeditionBattle'
  | 'finishExpeditionBattle'
  | 'ransomPrisoner'
  | 'enslavePrisoner'
  | 'recruitPrisoner'
  | 'releaseOrSellPrisoner'
  | 'devStartTestExpeditionBattle'
  | 'devAddTestPrisoners'
>;

export function createExpeditionBattleActions(set: StoreSet, get: StoreGet): ExpeditionBattleStoreActions {
  const sync = (persist = true) => {
    const { engine } = get();
    const cal = engine.getCalendar();
    const next = engine.getSettlement();
    const savedAt = persist && writeSaveToStorage(engine.exportSaveState()) ? Date.now() : get().lastSavedAt;
    set({
      settlement: next,
      speed: engine.getSpeed(),
      lastSavedAt: savedAt,
      alerts: buildAllSettlementAlerts(next, cal.season, cal.dayOfYear),
    });
  };

  const applyPrisonerRes = (
    fn: (s: SettlementState, dayNum: number, year: number) => {
      readonly ok: boolean;
      readonly reason?: string;
      readonly summary?: string;
      readonly settlement: SettlementState;
    },
  ): ActionResult & { readonly summary?: string } => {
    const { engine } = get();
    const cal = engine.getCalendar();
    let resOut: { ok: boolean; reason?: string; summary?: string } = { ok: false };
    engine.applySettlementTransform((s) => {
      const r = fn(s, cal.totalDaysElapsed + 1, cal.year);
      resOut = { ok: r.ok, reason: r.reason, summary: r.summary };
      return r.ok ? r.settlement : s;
    });
    if (resOut.ok) sync(true);
    return resOut;
  };

  return {
    startExpeditionTacticalBattle: () => {
      const { engine, map } = get();
      const s = engine.getSettlement();
      const enc = s.pendingExpeditionEncounter;
      if (!enc) return;
      const battle = createExpeditionBattleState(s, enc, map.seed + engine.getCalendar().totalDaysElapsed);
      engine.applySettlementTransform((cur) => ({ ...cur, pendingExpeditionEncounter: null, activeExpeditionBattle: battle }));
      engine.setSpeed(0);
      sync(false);
    },
    resolveEncounterAutoBattle: () => {
      const { engine } = get();
      const cal = engine.getCalendar();
      engine.applySettlementTransform((s) => {
        const cleared = { ...s, pendingExpeditionEncounter: null };
        return stepWorldAgentsDaily(cleared, cal.season, cal.totalDaysElapsed + 1, cal.year, false);
      });
      sync(true);
    },
    stepExpeditionBattleTick: (dtSec: number) => {
      const { engine } = get();
      const cur = engine.getSettlement();
      if (!cur.activeExpeditionBattle || cur.activeExpeditionBattle.paused || cur.activeExpeditionBattle.outcome !== 'ongoing') return;
      const nextBattle = stepExpeditionBattle(cur.activeExpeditionBattle, dtSec);
      engine.applySettlementTransform((s) => ({ ...s, activeExpeditionBattle: nextBattle }));
      set({ settlement: engine.getSettlement() });
    },
    setExpeditionBattleStance: (stance: SquadStanceId) => {
      get().engine.applySettlementTransform((s) =>
        s.activeExpeditionBattle ? { ...s, activeExpeditionBattle: { ...s.activeExpeditionBattle, playerStance: stance } } : s,
      );
      set({ settlement: get().engine.getSettlement() });
    },
    setExpeditionBattleRally: (x: number, y: number) => {
      get().engine.applySettlementTransform((s) =>
        s.activeExpeditionBattle ? { ...s, activeExpeditionBattle: { ...s.activeExpeditionBattle, playerRallyPoint: { x, y } } } : s,
      );
      set({ settlement: get().engine.getSettlement() });
    },
    toggleExpeditionBattlePause: () => {
      get().engine.applySettlementTransform((s) =>
        s.activeExpeditionBattle
          ? { ...s, activeExpeditionBattle: { ...s.activeExpeditionBattle, paused: !s.activeExpeditionBattle.paused } }
          : s,
      );
      set({ settlement: get().engine.getSettlement() });
    },
    triggerExpeditionBattleAbility: () => {
      get().engine.applySettlementTransform((s) =>
        s.activeExpeditionBattle ? { ...s, activeExpeditionBattle: triggerBattleAbility(s.activeExpeditionBattle) } : s,
      );
      set({ settlement: get().engine.getSettlement() });
    },
    retreatExpeditionBattle: () => {
      get().engine.applySettlementTransform((s) =>
        s.activeExpeditionBattle ? { ...s, activeExpeditionBattle: triggerOrganizedRetreat(s.activeExpeditionBattle) } : s,
      );
      set({ settlement: get().engine.getSettlement() });
    },
    finishExpeditionBattle: () => {
      const { engine, map } = get();
      const cal = engine.getCalendar();
      engine.applySettlementTransform((s) =>
        s.activeExpeditionBattle ? finalizeExpeditionBattle(s, s.activeExpeditionBattle, cal.totalDaysElapsed + 1, map.seed) : s,
      );
      sync(true);
    },
    ransomPrisoner: (id) => applyPrisonerRes((s, d, y) => ransomPrisoner(s, id, d, y)),
    enslavePrisoner: (id) => applyPrisonerRes((s, d) => enslavePrisonerAsKnecht(s, get().map, id, d)),
    recruitPrisoner: (id) => applyPrisonerRes((s, d) => recruitPrisonerToRetinue(s, get().map, id, d)),
    releaseOrSellPrisoner: (id, mode) => applyPrisonerRes((s, d) => releaseOrSellPrisoner(s, id, mode, d)),

    devStartTestExpeditionBattle: () => {
      const { engine, map } = get();
      const cal = engine.getCalendar();
      const s = engine.getSettlement();
      const fighters = s.villagers.filter((v) => v.role === 'retainer' || v.role === 'hunter' || v.role === 'builder').slice(0, 6);
      const enc: PendingExpeditionEncounter = {
        id: `dev-enc-${cal.totalDaysElapsed + 1}`,
        agentId: 'dev-agent',
        targetNodeId: 'heide_bandits',
        targetName: 'Пустошь разбойников',
        faction: 'bandits',
        battlegroundKind: 'forest_ambush',
        enemyCount: 6,
        mode: 'raid',
        squadId: 'squad-1',
        fighterIds: fighters.map((f) => f.id),
        season: cal.season,
      };
      const battle = createExpeditionBattleState(s, enc, map.seed + 91);
      engine.applySettlementTransform((cur) => ({ ...cur, pendingExpeditionEncounter: null, activeExpeditionBattle: battle }));
      engine.setSpeed(0);
      set({ devPanelOpen: false });
      sync(false);
    },
    devAddTestPrisoners: () => {
      const { engine } = get();
      const dayNum = engine.getCalendar().totalDaysElapsed + 1;
      engine.applySettlementTransform((s) => {
        const cur = s.prisoners ?? [];
        const added = [
          createPrisonerRecord(`dev-pris-${dayNum}-1`, 'danes', 4, false, dayNum, 'Хедебю', cur.length + 1),
          createPrisonerRecord(`dev-pris-${dayNum}-2`, 'bandits', 3, false, dayNum, 'Пустошь разбойников', cur.length + 2),
          createPrisonerRecord(`dev-pris-${dayNum}-3`, 'saxon_counts', 6, true, dayNum, 'Целле', cur.length + 3),
        ];
        return { ...s, prisoners: [...cur, ...added] };
      });
      sync(true);
    },
  };
}
