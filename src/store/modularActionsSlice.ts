import { playSound } from '../audio/soundEngine';
import { BLUEPRINTS_CONFIG } from '../data/blueprintsConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import {
  applyBlueprint,
  instantCompleteModularBuild,
  queueModularPlacement,
  queueUpgradeToStone,
} from '../sim/modularActions';
import type { ModularToolMode } from '../sim/modularGrid';
import type { SettlementState } from '../sim/settlement';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, StoreGet, StoreSet } from './storeHelpers';

export interface ModularActionsSlice {
  readonly activeModularTool: ModularToolMode | null;
  readonly modularPreviewTiles: ReadonlyArray<{ readonly x: number; readonly y: number }>;
  readonly selectedModularRoomId: string | null;

  selectModularTool: (tool: ModularToolMode | null) => void;
  setModularPreviewTiles: (tiles: ReadonlyArray<{ readonly x: number; readonly y: number }>) => void;
  confirmModularPlacement: (tiles: ReadonlyArray<{ readonly x: number; readonly y: number }>) => ActionResult;
  upgradeRoomToStone: (roomId: string) => ActionResult;
  selectModularRoom: (roomId: string | null) => void;
  instantCompleteModular: () => void;
  buildTestModularLanghaus: () => ActionResult;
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
  };
}
