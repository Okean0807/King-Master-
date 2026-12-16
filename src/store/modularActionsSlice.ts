import { playSound } from '../audio/soundEngine';
import { BLUEPRINTS_CONFIG } from '../data/blueprintsConfig';
import type { CourtOfficeId } from '../data/courtConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { addGravestoneForDeath, startMapRite } from '../sim/communityRites';
import { assignAdvisorToRoom } from '../sim/courtQuarters';
import {
  applyBlueprint,
  instantCompleteModularBuild,
  queueModularPlacement,
  queueUpgradeToStone,
} from '../sim/modularActions';
import type { ModularToolMode } from '../sim/modularGrid';
import { isRoomSuitableForSeat, relocateSeatOfPower } from '../sim/pfalzSeat';
import type { SettlementState } from '../sim/settlement';
import { resolveStoryArcChoice, startStoryArc } from '../sim/storyArcs';
import { fulfillRandomVillagerDream } from '../sim/villagerMemory';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, StoreGet, StoreSet } from './storeHelpers';

export interface ModularActionsSlice {
  readonly activeModularTool: ModularToolMode | null;
  readonly modularPreviewTiles: ReadonlyArray<{ readonly x: number; readonly y: number }>;
  readonly selectedModularRoomId: string | null;
  readonly showVillagerBarks: boolean;

  selectModularTool: (tool: ModularToolMode | null) => void;
  setModularPreviewTiles: (tiles: ReadonlyArray<{ readonly x: number; readonly y: number }>) => void;
  toggleVillagerBarks: () => void;
  confirmModularPlacement: (tiles: ReadonlyArray<{ readonly x: number; readonly y: number }>) => ActionResult;
  upgradeRoomToStone: (roomId: string) => ActionResult;
  selectModularRoom: (roomId: string | null) => void;
  relocateSeatAction: (roomId: string) => ActionResult;
  assignAdvisorRoomAction: (officeId: CourtOfficeId, roomId: string | null) => ActionResult;
  resolveStoryArcChoiceAction: (choiceIndex: number) => ActionResult;
  instantCompleteModular: () => void;
  buildTestModularLanghaus: () => ActionResult;
  devBuildPfalzOnCastleHill: () => ActionResult;
  devTriggerStoryArc: () => void;
  devTriggerMapRite: () => void;
  devAddGravestone: () => void;
  devFulfillRandomDream: () => void;
}

export function createModularActions(set: StoreSet, get: StoreGet): ModularActionsSlice {
  const applyTransform = (fn: (s: SettlementState) => { ok: boolean; reason?: string; settlement: SettlementState }): ActionResult => {
    const { engine } = get();
    let res: { ok: boolean; reason?: string; settlement: SettlementState } = { ok: false, settlement: engine.getSettlement() };
    engine.applySettlementTransform((s) => {
      res = fn(s);
      return res.settlement;
    });
    if (res.ok) {
      const cal = engine.getCalendar();
      const next = engine.getSettlement();
      writeSaveToStorage(engine.exportSaveState());
      set({ settlement: next, alerts: buildAllSettlementAlerts(next, cal.season, cal.dayOfYear) });
    }
    return { ok: res.ok, reason: res.reason };
  };

  return {
    activeModularTool: null,
    modularPreviewTiles: [],
    selectedModularRoomId: null,
    showVillagerBarks: true,

    toggleVillagerBarks: () => set((s) => ({ showVillagerBarks: !s.showVillagerBarks })),

    selectModularTool: (tool) =>
      set({
        activeModularTool: tool,
        modularPreviewTiles: [],
        selectedModularRoomId: null,
        activeMenu: tool ? null : get().activeMenu,
        selectedBuildingId: null,
        selectedVillagerId: null,
      }),

    setModularPreviewTiles: (tiles) => set({ modularPreviewTiles: tiles }),

    confirmModularPlacement: (tiles) => {
      const { activeModularTool, map } = get();
      if (!activeModularTool) return { ok: false, reason: 'Не выбран инструмент' };
      const res = applyTransform((s) => queueModularPlacement(s, map, activeModularTool, tiles));
      if (res.ok) {
        playSound('buildPlace');
        set({ modularPreviewTiles: [] });
      }
      return res;
    },

    upgradeRoomToStone: (roomId) => {
      const { settlement } = get();
      const room = settlement.modularRooms?.find((r) => r.id === roomId);
      if (!room) return { ok: false, reason: 'Комната не найдена' };
      const coords = new Map<string, { x: number; y: number }>();
      for (const k of room.tileKeys) {
        const comma = k.indexOf(',');
        const x = Number(k.slice(0, comma));
        const y = Number(k.slice(comma + 1));
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            coords.set(`${x + dx},${y + dy}`, { x: x + dx, y: y + dy });
          }
        }
      }
      const res = applyTransform((s) => queueUpgradeToStone(s, Array.from(coords.values())));
      if (res.ok) playSound('buildPlace');
      return res;
    },

    selectModularRoom: (roomId) =>
      set({
        selectedModularRoomId: roomId,
        ...(roomId ? { selectedBuildingId: null, selectedVillagerId: null } : {}),
      }),

    instantCompleteModular: () => {
      const { map } = get();
      applyTransform((s) => instantCompleteModularBuild(s, map));
    },

    buildTestModularLanghaus: () => {
      const { map } = get();
      const c = map.landmarks.clearingCenter;
      const bp = BLUEPRINTS_CONFIG.langhaus_10x6;
      const originX = c.x - Math.floor(bp.width / 2);
      const originY = c.y + 8;
      const res = applyTransform((s) => {
        const placed = applyBlueprint(s, map, 'langhaus_10x6', originX, originY);
        if (!placed.ok) return placed;
        return instantCompleteModularBuild(placed.settlement, map);
      });
      if (res.ok) playSound('buildComplete');
      return res;
    },

    relocateSeatAction: (roomId) => {
      const { map, engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      const res = applyTransform((s) => relocateSeatOfPower(s, map, roomId, day));
      if (res.ok) playSound('ui_seal');
      return res;
    },

    assignAdvisorRoomAction: (officeId, roomId) => {
      const res = applyTransform((s) => assignAdvisorToRoom(s, officeId, roomId));
      if (res.ok) playSound('ui_seal');
      return res;
    },

    devBuildPfalzOnCastleHill: () => {
      const { map, engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      const hill = map.castleHillBounds;
      const bp = BLUEPRINTS_CONFIG.pfalz_core_14x10;
      const originX = hill ? hill.x + Math.floor((hill.width - bp.width) / 2) : map.landmarks.clearingCenter.x + 12;
      const originY = hill ? hill.y + Math.floor((hill.height - bp.height) / 2) : map.landmarks.clearingCenter.y - 4;
      const res = applyTransform((s) => {
        const prepped: SettlementState = {
          ...s,
          settlementTier: (s.settlementTier < 3 ? 3 : s.settlementTier) as 3 | 4 | 5,
          resources: {
            ...s.resources,
            stone: Math.max(s.resources.stone, 1400),
            clay: Math.max(s.resources.clay, 600),
            iron: Math.max(s.resources.iron, 40),
            hides: Math.max(s.resources.hides, 20),
            logs: Math.max(s.resources.logs, 100),
            pfennigs: Math.max(s.resources.pfennigs, 200),
          },
        };
        const placed = applyBlueprint(prepped, map, 'pfalz_core_14x10', originX, originY);
        if (!placed.ok) return placed;
        const done = instantCompleteModularBuild(placed.settlement, map);
        const throneRoom = done.settlement.modularRooms?.find((r) => isRoomSuitableForSeat(r));
        if (!throneRoom) return done;
        return relocateSeatOfPower(done.settlement, map, throneRoom.id, day);
      });
      if (res.ok) playSound('ui_seal');
      return res;
    },

    resolveStoryArcChoiceAction: (choiceIndex) => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      const res = applyTransform((s) => resolveStoryArcChoice(s, choiceIndex, day));
      if (res.ok) playSound('ui_seal');
      return res;
    },

    devTriggerStoryArc: () => {
      const { engine, mapSeed } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      applyTransform((s) => ({ ok: true, settlement: startStoryArc(s, day, mapSeed + day) }));
      playSound('ui_seal');
    },

    devTriggerMapRite: () => {
      const { engine, map } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      const c = map.landmarks.clearingCenter;
      applyTransform((s) => {
        let next = startMapRite(s, 'fair_tents', 'Сезонная ярмарка', c.x + 6, c.y + 4, day + 3);
        next = startMapRite(next, 'wedding_feast', 'Свадебный пир', c.x, c.y + 6, day + 2);
        return { ok: true, settlement: next };
      });
      playSound('buildComplete');
    },

    devAddGravestone: () => {
      const { engine, map } = get();
      const year = engine.getCalendar().year;
      applyTransform((s) => {
        const v = s.villagers[0];
        if (!v) return { ok: false, settlement: s };
        return { ok: true, settlement: addGravestoneForDeath(s, v, map, year, 'Старость') };
      });
    },

    devFulfillRandomDream: () => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      applyTransform((s) => ({ ok: true, settlement: fulfillRandomVillagerDream(s, day) }));
      playSound('ui_seal');
    },
  };
}
