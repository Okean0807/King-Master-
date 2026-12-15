import type { SpyMissionId } from '../data/espionageConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import {
  boostCounterIntelPatrols,
  devTriggerCaughtEnemySpy,
  resolveCounterIntelSpyChoice,
} from '../sim/counterIntel';
import {
  abandonCapturedSpy,
  buildInitialIntelByNode,
  dispatchSpyMission,
  ransomCapturedSpy,
} from '../sim/espionage';
import { getCapitalNodeCoords } from '../data/saxonyStartSites';
import type { WorldMap } from '../sim/mapGen';
import type { SettlementState } from '../sim/settlement';
import { devCompleteAllWorldAgents, devRevealAllSaxonyIntel } from '../sim/worldAgentResolve';
import { createInitialWorldMapState } from '../sim/worldTick';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

export interface EspionageSlice {
  readonly espionageOpen: boolean;
  readonly openEspionageModal: () => void;
  readonly closeEspionageModal: () => void;
  readonly sendSpyMission: (targetNodeId: string, missionId: SpyMissionId, villagerId?: string) => ActionResult;
  readonly ransomSpyAction: (spyId: string) => ActionResult;
  readonly abandonSpyAction: (spyId: string) => ActionResult;
  readonly boostPatrolsAction: () => ActionResult;
  readonly resolveCounterIntelChoiceAction: (choice: 'interrogate' | 'prisoner' | 'execute') => ActionResult;
  readonly devToggleFogAction: () => void;
  readonly devFinishSpiesAction: () => void;
  readonly devCatchEnemySpyAction: () => void;
}

type SetFn = (partial: Partial<GameStoreState> | ((s: GameStoreState) => Partial<GameStoreState>)) => void;
type GetFn = () => GameStoreState;

export function createEspionageActions(set: SetFn, get: GetFn): EspionageSlice {
  const syncAfter = () => {
    const { engine } = get();
    const cal = engine.getCalendar();
    const settlement = engine.getSettlement();
    writeSaveToStorage(engine.exportSaveState());
    set({
      settlement,
      calendar: cal,
      alerts: buildAllSettlementAlerts(settlement, cal.season, cal.dayOfYear),
    });
  };

  const runAction = (
    fn: (s: SettlementState, map: WorldMap, dayNumber: number, seed: number) => {
      readonly ok: boolean;
      readonly reason?: string;
      readonly settlement: SettlementState;
    },
  ): ActionResult => {
    const { engine, map, mapSeed } = get();
    const cal = engine.getCalendar();
    const day = cal.totalDaysElapsed + 1;
    let out: ActionResult = { ok: false, reason: 'Неизвестная ошибка' };
    engine.applySettlementTransform((s) => {
      const res = fn(s, map, day, mapSeed);
      out = { ok: res.ok, reason: res.reason };
      return res.ok ? res.settlement : s;
    });
    if (out.ok) syncAfter();
    return out;
  };

  return {
    espionageOpen: false,
    openEspionageModal: () => set({ espionageOpen: true }),
    closeEspionageModal: () => set({ espionageOpen: false }),

    sendSpyMission: (targetNodeId, missionId, villagerId) =>
      runAction((s, _m, day) => dispatchSpyMission(s, targetNodeId, missionId, day, villagerId)),

    ransomSpyAction: (spyId) =>
      runAction((s, _m, day) => ransomCapturedSpy(s, spyId, day)),

    abandonSpyAction: (spyId) =>
      runAction((s, _m, day) => abandonCapturedSpy(s, spyId, day)),

    boostPatrolsAction: () =>
      runAction((s, _m, day) => boostCounterIntelPatrols(s, day)),

    resolveCounterIntelChoiceAction: (choice) =>
      runAction((s, map, day, seed) => resolveCounterIntelSpyChoice(s, map, choice, day, seed)),

    devToggleFogAction: () => {
      const { engine, mapSeed } = get();
      engine.applySettlementTransform((s, cal) => {
        const day = cal.totalDaysElapsed + 1;
        const wm = s.worldMap ?? createInitialWorldMapState(mapSeed);
        const allScouted = Object.values(wm.intelByNode ?? {}).every((i) => i.level === 'scouted');
        if (allScouted) {
          const capCoords = getCapitalNodeCoords(wm);
          const nextNodes = Object.fromEntries(
            Object.entries(wm.nodes).map(([id, n]) => [id, { ...n, intelUntilDay: id === 'player_capital' ? 999999 : 0 }]),
          );
          return {
            ...s,
            worldMap: {
              ...wm,
              nodes: nextNodes,
              intelByNode: buildInitialIntelByNode(nextNodes, capCoords, day),
              lastReport: '[DEV] Туман войны восстановлен.',
            },
          };
        }
        return devRevealAllSaxonyIntel(s, day);
      });
      syncAfter();
    },

    devFinishSpiesAction: () => {
      const { engine } = get();
      engine.applySettlementTransform((s, cal) =>
        devCompleteAllWorldAgents(s, cal.season, cal.totalDaysElapsed + 1, cal.year),
      );
      syncAfter();
    },

    devCatchEnemySpyAction: () => {
      const { engine } = get();
      engine.applySettlementTransform((s, cal) =>
        devTriggerCaughtEnemySpy(s, cal.totalDaysElapsed + 1),
      );
      syncAfter();
    },
  };
}
