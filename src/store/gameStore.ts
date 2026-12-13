import { create } from 'zustand';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { CAMERA_CONFIG, DEFAULT_MAP_SEED } from '../data/worldConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { findNearestValidPierPlacement, hasEnoughResources } from '../sim/buildingSystem';
import { SimulationEngine } from '../sim/engine';
import { generateWorldMap } from '../sim/mapGen';
import { createDevActions } from './devActions';
import {
  clearSaveFromStorage,
  readDevModeFromStorage,
  readSaveFromStorage,
  writeSaveToStorage,
} from './saveStorage';
import {
  EMPTY_PLACEMENT,
  centerAnchorForTile,
  countCompletedBuildings,
  shouldAutoStart,
  type BuildPlacementState,
  type GamePhase,
  type GameStoreState,
  type HudAlert,
} from './storeHelpers';

export type { BuildPlacementState, GamePhase, HudAlert };

function bootInitialSession() {
  try {
    const saved = readSaveFromStorage();
    if (saved) {
      const map = generateWorldMap(saved.mapSeed);
      const engine = new SimulationEngine(saved.speed, map);
      engine.loadSaveState(saved);
      return { map, engine, restoredFromSave: true };
    }
  } catch {
    clearSaveFromStorage();
  }
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  const engine = new SimulationEngine(1, map);
  return { map, engine, restoredFromSave: false };
}

const booted = bootInitialSession();

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: booted.restoredFromSave || shouldAutoStart() ? 'playing' : 'title',
  map: booted.map,
  engine: booted.engine,
  calendar: booted.engine.getCalendar(),
  settlement: booted.engine.getSettlement(),
  speed: booted.engine.getSpeed(),
  zoom: CAMERA_CONFIG.defaultZoom,
  activeMenu: null,
  warehouseOpen: false,
  settingsOpen: false,
  genieOpen: false,
  devModeEnabled: readDevModeFromStorage(),
  devPanelOpen: false,
  instantBuild: false,
  lastSavedAt: null,
  restoredFromSave: booted.restoredFromSave,
  selectedTile: null,
  selectedBuildingId: null,
  selectedVillagerId: null,
  buildPlacement: EMPTY_PLACEMENT,
  alerts: buildAllSettlementAlerts(
    booted.engine.getSettlement(),
    booted.engine.getCalendar().season,
    booted.engine.getCalendar().dayOfYear,
  ),
  cameraActionSeq: 0,
  pendingZoomFactor: null,
  pendingCenterTarget: null,

  startGame: () => set((s) => ({ phase: 'playing', pendingCenterTarget: s.map.landmarks.clearingCenter, cameraActionSeq: s.cameraActionSeq + 1 })),

  setSpeed: (speed) => { const { engine } = get(); engine.setSpeed(speed); set({ speed: engine.getSpeed() }); },

  togglePause: () => set({ speed: get().engine.togglePause() }),

  tickEngine: (dtSeconds) => {
    const { engine, calendar, settlement, phase, speed } = get();
    if (phase !== 'playing') return;
    const stepped = engine.step(dtSeconds);
    if (!stepped) return;

    const nextCal = engine.getCalendar();
    const nextSettlement = engine.getSettlement();
    const nextSpeed = engine.getSpeed();
    const progressStepChanged =
      Math.floor(nextCal.dayProgress * 60) !== Math.floor(calendar.dayProgress * 60);
    const completionChanged =
      countCompletedBuildings(nextSettlement) !== countCompletedBuildings(settlement);
    const resourcesChanged = nextSettlement.resources !== settlement.resources;
    const outcomeChanged = nextSettlement.outcome !== settlement.outcome;
    const shouldAutosave =
      nextCal.season !== calendar.season ||
      Math.floor(nextCal.totalDaysElapsed / 3) !== Math.floor(calendar.totalDaysElapsed / 3) ||
      outcomeChanged;

    if (
      completionChanged ||
      resourcesChanged ||
      outcomeChanged ||
      nextSpeed !== speed ||
      nextCal.totalDaysElapsed !== calendar.totalDaysElapsed ||
      nextCal.season !== calendar.season ||
      nextCal.year !== calendar.year ||
      progressStepChanged
    ) {
      let savedAt = get().lastSavedAt;
      if (shouldAutosave && writeSaveToStorage(engine.exportSaveState())) {
        savedAt = Date.now();
      }
      set({
        calendar: nextCal,
        settlement: nextSettlement,
        speed: nextSpeed,
        lastSavedAt: savedAt,
        alerts: buildAllSettlementAlerts(nextSettlement, nextCal.season, nextCal.dayOfYear),
      });
    }
  },

  syncZoom: (zoom) => {
    const rounded = Math.round(zoom * 100) / 100;
    if (Math.abs(rounded - get().zoom) >= 0.01) set({ zoom: rounded });
  },

  requestZoomStep: (direction) => {
    const factor = direction === 'in' ? CAMERA_CONFIG.zoomStep : 1 / CAMERA_CONFIG.zoomStep;
    set((s) => ({
      pendingZoomFactor: (s.pendingZoomFactor ?? 1) * factor,
      cameraActionSeq: s.cameraActionSeq + 1,
    }));
  },

  consumeZoomStep: () => set({ pendingZoomFactor: null }),
  requestCenterOn: (tile) => set((s) => ({ pendingCenterTarget: tile, cameraActionSeq: s.cameraActionSeq + 1 })),
  consumeCenterTarget: () => set({ pendingCenterTarget: null }),
  toggleMenu: (menu) => set((s) => ({
    activeMenu: s.activeMenu === menu ? null : menu, warehouseOpen: false, settingsOpen: false, genieOpen: false,
    buildPlacement: s.activeMenu === menu ? s.buildPlacement : EMPTY_PLACEMENT,
  })),
  closeMenu: () => set({ activeMenu: null }),
  toggleWarehouse: () => set((s) => ({
    warehouseOpen: !s.warehouseOpen, settingsOpen: false, devPanelOpen: false, activeMenu: !s.warehouseOpen ? null : s.activeMenu, genieOpen: false,
  })),
  closeWarehouse: () => set({ warehouseOpen: false }),
  toggleSettings: () => set((s) => ({
    settingsOpen: !s.settingsOpen, warehouseOpen: false, devPanelOpen: false, activeMenu: !s.settingsOpen ? null : s.activeMenu, genieOpen: false,
  })),
  closeSettings: () => set({ settingsOpen: false }),
  setGenieOpen: (open) => set((s) => ({
    genieOpen: open, activeMenu: open ? null : s.activeMenu, warehouseOpen: open ? false : s.warehouseOpen,
    settingsOpen: open ? false : s.settingsOpen, devPanelOpen: open ? false : s.devPanelOpen, buildPlacement: open ? EMPTY_PLACEMENT : s.buildPlacement,
  })),

  saveNow: () => {
    const ok = writeSaveToStorage(get().engine.exportSaveState());
    if (ok) set({ lastSavedAt: Date.now() });
    return ok;
  },

  startNewGame: () => {
    clearSaveFromStorage();
    const { engine, map, cameraActionSeq } = get();
    engine.reset();
    const cal = engine.getCalendar();
    const nextSettlement = engine.getSettlement();
    set({
      phase: 'playing', calendar: cal, settlement: nextSettlement, speed: engine.getSpeed(),
      activeMenu: null, warehouseOpen: false, settingsOpen: false, genieOpen: false, devPanelOpen: false,
      lastSavedAt: null, restoredFromSave: false, selectedTile: null, selectedBuildingId: null,
      selectedVillagerId: null, buildPlacement: EMPTY_PLACEMENT,
      alerts: buildAllSettlementAlerts(nextSettlement, cal.season, cal.dayOfYear),
      pendingCenterTarget: map.landmarks.clearingCenter, cameraActionSeq: cameraActionSeq + 1,
    });
  },

  continueAfterVictory: () => {
    const { engine } = get();
    const nextSettlement = engine.continueAfterVictory();
    const ok = writeSaveToStorage(engine.exportSaveState());
    set({
      settlement: nextSettlement,
      speed: engine.getSpeed(),
      lastSavedAt: ok ? Date.now() : get().lastSavedAt,
    });
  },

  selectTile: (tile) => set({ selectedTile: tile, selectedBuildingId: null, selectedVillagerId: null }),
  selectBuilding: (buildingId) => set({ selectedBuildingId: buildingId, selectedTile: null, selectedVillagerId: null }),
  selectVillager: (villagerId) => set({ selectedVillagerId: villagerId, selectedBuildingId: null, selectedTile: null }),
  focusVillager: (villagerId) => {
    const live = get().engine.getSettlement();
    const v = live.villagers.find((item) => item.id === villagerId);
    if (!v) return;
    set((s) => ({
      settlement: live, selectedVillagerId: v.id, selectedBuildingId: null, selectedTile: null,
      pendingCenterTarget: { x: Math.floor(v.x), y: Math.floor(v.y) }, cameraActionSeq: s.cameraActionSeq + 1,
    }));
  },
  setVillagerRole: (villagerId, role) => set({ settlement: get().engine.setVillagerRole(villagerId, role) }),
  setGlobalPriority: (priority) => set({ settlement: get().engine.setGlobalPriority(priority) }),
  toggleSeedReserveLocked: () => set({ settlement: get().engine.toggleSeedReserveLocked() }),

  startBuildingPlacement: (typeId) => set({
    buildPlacement: { typeId, anchorTile: null, pinned: false },
    activeMenu: null, warehouseOpen: false, settingsOpen: false,
    selectedTile: null, selectedBuildingId: null, selectedVillagerId: null,
  }),

  setPlacementPreviewTile: (tile) => {
    const { buildPlacement } = get();
    if (!buildPlacement.typeId || buildPlacement.pinned) return;
    const nextAnchor = tile ? centerAnchorForTile(buildPlacement.typeId, tile) : null;
    if (nextAnchor?.x === buildPlacement.anchorTile?.x && nextAnchor?.y === buildPlacement.anchorTile?.y) return;
    set({ buildPlacement: { ...buildPlacement, anchorTile: nextAnchor } });
  },

  pinPlacementAtTile: (tile) => {
    const { buildPlacement } = get();
    if (!buildPlacement.typeId) return;
    set({
      buildPlacement: {
        typeId: buildPlacement.typeId,
        anchorTile: centerAnchorForTile(buildPlacement.typeId, tile),
        pinned: true,
      },
    });
  },

  jumpToValidPierSpot: () => {
    const { map, engine, cameraActionSeq } = get();
    const anchor = findNearestValidPierPlacement(map, engine.getSettlement().buildings, map.landmarks.portSite);
    const target = anchor ? { x: anchor.x + 2, y: anchor.y + 1 } : map.landmarks.portSite;
    set({
      pendingCenterTarget: target,
      cameraActionSeq: cameraActionSeq + 1,
      buildPlacement: anchor
        ? { typeId: 'river_pier', anchorTile: anchor, pinned: true }
        : { typeId: 'river_pier', anchorTile: null, pinned: false },
    });
  },

  confirmPlacement: () => {
    const { engine, buildPlacement, instantBuild } = get();
    if (!buildPlacement.typeId || !buildPlacement.anchorTile) return false;
    const result = engine.placeConstruction(buildPlacement.typeId, buildPlacement.anchorTile.x, buildPlacement.anchorTile.y, instantBuild);
    if (!result.ok) return false;
    const keepPalisade =
      buildPlacement.typeId === 'palisade' &&
      hasEnoughResources(result.settlement.resources, BUILDINGS_CONFIG.palisade.cost).ok;
    const cal = engine.getCalendar();
    set({
      settlement: result.settlement,
      selectedBuildingId: keepPalisade ? null : result.building.id,
      selectedTile: null,
      buildPlacement: keepPalisade ? { typeId: 'palisade', anchorTile: null, pinned: false } : EMPTY_PLACEMENT,
      alerts: buildAllSettlementAlerts(result.settlement, cal.season, cal.dayOfYear),
    });
    return true;
  },

  cancelPlacement: () => set({ buildPlacement: EMPTY_PLACEMENT }),
  cancelConstruction: (buildingId) =>
    set({ settlement: get().engine.cancelConstruction(buildingId), selectedBuildingId: null }),

  executeTrade: (channel, goodId, side) => {
    const res = get().engine.executeTrade(channel, goodId, side);
    if (res.ok) {
      const cal = get().engine.getCalendar();
      set({ settlement: res.settlement, alerts: buildAllSettlementAlerts(res.settlement, cal.season, cal.dayOfYear) });
    }
    return { ok: res.ok, reason: res.reason };
  },

  holdFeast: () => {
    const res = get().engine.holdFeast();
    if (res.ok) {
      const cal = get().engine.getCalendar();
      set({ settlement: res.settlement, alerts: buildAllSettlementAlerts(res.settlement, cal.season, cal.dayOfYear) });
    }
    return { ok: res.ok, reason: res.reason };
  },

  upgradeToTier2: () => {
    const { engine } = get();
    const res = engine.upgradeToTier2();
    if (res.ok) {
      const cal = engine.getCalendar();
      const okSave = writeSaveToStorage(engine.exportSaveState());
      set({ settlement: res.settlement, lastSavedAt: okSave ? Date.now() : get().lastSavedAt, alerts: buildAllSettlementAlerts(res.settlement, cal.season, cal.dayOfYear) });
    }
    return { ok: res.ok, reason: res.reason };
  },

  toggleFieldFallow: (buildingId) => {
    const { engine } = get();
    const next = engine.toggleFieldFallow(buildingId);
    const cal = engine.getCalendar();
    set({ settlement: next, alerts: buildAllSettlementAlerts(next, cal.season, cal.dayOfYear) });
  },

  slaughterLivestock: (species) => {
    const res = get().engine.slaughterLivestock(species);
    if (res.ok) {
      const cal = get().engine.getCalendar();
      set({ settlement: res.settlement, alerts: buildAllSettlementAlerts(res.settlement, cal.season, cal.dayOfYear) });
    }
    return { ok: res.ok, reason: res.reason };
  },

  tradeLivestock: (channel, species, side) => {
    const res = get().engine.tradeLivestock(channel, species, side);
    if (res.ok) {
      const cal = get().engine.getCalendar();
      set({ settlement: res.settlement, alerts: buildAllSettlementAlerts(res.settlement, cal.season, cal.dayOfYear) });
    }
    return { ok: res.ok, reason: res.reason };
  },

  openTradePanel: () =>
    set({ activeMenu: 'trade', warehouseOpen: false, settingsOpen: false, genieOpen: false, buildPlacement: EMPTY_PLACEMENT }),

  focusBuilding: (buildingId) => {
    const live = get().engine.getSettlement();
    const b = live.buildings.find((item) => item.id === buildingId);
    if (!b) return;
    set((s) => ({
      settlement: live, selectedBuildingId: b.id, selectedVillagerId: null, selectedTile: null,
      pendingCenterTarget: { x: b.x + Math.floor(b.width / 2), y: b.y + Math.floor(b.height / 2) },
      cameraActionSeq: s.cameraActionSeq + 1,
    }));
  },

  focusMerchant: (channel) => {
    const { map, engine } = get();
    const pier = engine.getSettlement().buildings.find((b) => b.typeId === 'river_pier' && b.status === 'completed');
    const target = channel === 'river' && pier ? { x: pier.x + 2, y: pier.y + 1 } : channel === 'river' ? map.landmarks.portSite : map.landmarks.roadCenter;
    set((s) => ({ pendingCenterTarget: target, cameraActionSeq: s.cameraActionSeq + 1 }));
  },

  ...createDevActions(set, get),
}));
