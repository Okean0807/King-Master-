import { create } from 'zustand';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { CAMERA_CONFIG, DEFAULT_MAP_SEED } from '../data/worldConfig';
import {
  findNearestValidPierPlacement,
  hasEnoughResources,
} from '../sim/buildingSystem';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { SimulationEngine } from '../sim/engine';
import { generateWorldMap } from '../sim/mapGen';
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

const initialMap = generateWorldMap(DEFAULT_MAP_SEED);
const initialEngine = new SimulationEngine(1, initialMap);

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: shouldAutoStart() ? 'playing' : 'title',
  map: initialMap,
  engine: initialEngine,
  calendar: initialEngine.getCalendar(),
  settlement: initialEngine.getSettlement(),
  speed: initialEngine.getSpeed(),
  zoom: CAMERA_CONFIG.defaultZoom,
  activeMenu: null,
  warehouseOpen: false,
  genieOpen: false,
  selectedTile: null,
  selectedBuildingId: null,
  selectedVillagerId: null,
  buildPlacement: EMPTY_PLACEMENT,
  alerts: buildAllSettlementAlerts(
    initialEngine.getSettlement(),
    initialEngine.getCalendar().season,
    initialEngine.getCalendar().dayOfYear,
  ),
  cameraActionSeq: 0,
  pendingZoomFactor: null,
  pendingCenterTarget: null,

  startGame: () => {
    set({
      phase: 'playing',
      pendingCenterTarget: get().map.landmarks.clearingCenter,
      cameraActionSeq: get().cameraActionSeq + 1,
    });
  },

  setSpeed: (speed) => {
    const { engine } = get();
    engine.setSpeed(speed);
    set({ speed: engine.getSpeed() });
  },

  togglePause: () => {
    const { engine } = get();
    const nextSpeed = engine.togglePause();
    set({ speed: nextSpeed });
  },

  tickEngine: (dtSeconds) => {
    const { engine, calendar, settlement, phase } = get();
    if (phase !== 'playing') {
      return;
    }
    const stepped = engine.step(dtSeconds);
    if (!stepped) {
      return;
    }
    const nextCal = engine.getCalendar();
    const nextSettlement = engine.getSettlement();
    const progressStepChanged =
      Math.floor(nextCal.dayProgress * 36) !== Math.floor(calendar.dayProgress * 36);
    const completionChanged =
      countCompletedBuildings(nextSettlement) !== countCompletedBuildings(settlement);
    const resourcesChanged = nextSettlement.resources !== settlement.resources;

    if (
      completionChanged ||
      resourcesChanged ||
      nextCal.totalDaysElapsed !== calendar.totalDaysElapsed ||
      nextCal.season !== calendar.season ||
      nextCal.year !== calendar.year ||
      progressStepChanged
    ) {
      set({
        calendar: nextCal,
        settlement: nextSettlement,
        alerts: buildAllSettlementAlerts(nextSettlement, nextCal.season, nextCal.dayOfYear),
      });
    }
  },

  syncZoom: (zoom) => {
    const rounded = Math.round(zoom * 100) / 100;
    if (Math.abs(rounded - get().zoom) >= 0.01) {
      set({ zoom: rounded });
    }
  },

  requestZoomStep: (direction) => {
    const factor =
      direction === 'in' ? CAMERA_CONFIG.zoomStep : 1 / CAMERA_CONFIG.zoomStep;
    set((state) => ({
      pendingZoomFactor: (state.pendingZoomFactor ?? 1) * factor,
      cameraActionSeq: state.cameraActionSeq + 1,
    }));
  },

  consumeZoomStep: () => set({ pendingZoomFactor: null }),
  requestCenterOn: (tile) => set((s) => ({ pendingCenterTarget: tile, cameraActionSeq: s.cameraActionSeq + 1 })),
  consumeCenterTarget: () => set({ pendingCenterTarget: null }),
  toggleMenu: (menu) => set((s) => ({
    activeMenu: s.activeMenu === menu ? null : menu,
    warehouseOpen: false,
    genieOpen: false,
    buildPlacement: s.activeMenu === menu ? s.buildPlacement : EMPTY_PLACEMENT,
  })),
  closeMenu: () => set({ activeMenu: null }),
  toggleWarehouse: () => set((s) => ({
    warehouseOpen: !s.warehouseOpen,
    activeMenu: !s.warehouseOpen ? null : s.activeMenu,
    genieOpen: false,
  })),
  closeWarehouse: () => set({ warehouseOpen: false }),
  setGenieOpen: (open) => set((s) => ({
    genieOpen: open,
    activeMenu: open ? null : s.activeMenu,
    warehouseOpen: open ? false : s.warehouseOpen,
    buildPlacement: open ? EMPTY_PLACEMENT : s.buildPlacement,
  })),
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

  startBuildingPlacement: (typeId) => {
    set({
      buildPlacement: { typeId, anchorTile: null, pinned: false },
      activeMenu: null,
      warehouseOpen: false,
      selectedTile: null,
      selectedBuildingId: null,
      selectedVillagerId: null,
    });
  },

  setPlacementPreviewTile: (tile) => {
    const { buildPlacement } = get();
    if (!buildPlacement.typeId || buildPlacement.pinned) {
      return;
    }
    const nextAnchor = tile ? centerAnchorForTile(buildPlacement.typeId, tile) : null;
    if (
      nextAnchor?.x === buildPlacement.anchorTile?.x &&
      nextAnchor?.y === buildPlacement.anchorTile?.y
    ) {
      return;
    }
    set({
      buildPlacement: {
        ...buildPlacement,
        anchorTile: nextAnchor,
      },
    });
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
    const anchor = findNearestValidPierPlacement(
      map,
      engine.getSettlement().buildings,
      map.landmarks.portSite,
    );
    const target = anchor
      ? { x: anchor.x + 2, y: anchor.y + 1 }
      : map.landmarks.portSite;
    set({
      pendingCenterTarget: target,
      cameraActionSeq: cameraActionSeq + 1,
      buildPlacement: anchor
        ? { typeId: 'river_pier', anchorTile: anchor, pinned: true }
        : { typeId: 'river_pier', anchorTile: null, pinned: false },
    });
  },

  confirmPlacement: () => {
    const { engine, buildPlacement } = get();
    if (!buildPlacement.typeId || !buildPlacement.anchorTile) {
      return false;
    }
    const result = engine.placeConstruction(
      buildPlacement.typeId,
      buildPlacement.anchorTile.x,
      buildPlacement.anchorTile.y,
    );
    if (!result.ok) {
      return false;
    }

    const keepPalisade =
      buildPlacement.typeId === 'palisade' &&
      hasEnoughResources(result.settlement.resources, BUILDINGS_CONFIG.palisade.cost).ok;

    set({
      settlement: result.settlement,
      selectedBuildingId: keepPalisade ? null : result.building.id,
      selectedTile: null,
      buildPlacement: keepPalisade
        ? { typeId: 'palisade', anchorTile: null, pinned: false }
        : EMPTY_PLACEMENT,
    });
    return true;
  },

  cancelPlacement: () => {
    set({ buildPlacement: EMPTY_PLACEMENT });
  },

  cancelConstruction: (buildingId) => {
    const nextSettlement = get().engine.cancelConstruction(buildingId);
    set({ settlement: nextSettlement, selectedBuildingId: null });
  },

  executeTrade: (channel, goodId, side) => {
    const { engine } = get();
    const res = engine.executeTrade(channel, goodId, side);
    if (res.ok) {
      const cal = engine.getCalendar();
      set({
        settlement: res.settlement,
        alerts: buildAllSettlementAlerts(res.settlement, cal.season, cal.dayOfYear),
      });
    }
    return { ok: res.ok, reason: res.reason };
  },

  holdFeast: () => {
    const { engine } = get();
    const res = engine.holdFeast();
    if (res.ok) {
      const cal = engine.getCalendar();
      set({
        settlement: res.settlement,
        alerts: buildAllSettlementAlerts(res.settlement, cal.season, cal.dayOfYear),
      });
    }
    return { ok: res.ok, reason: res.reason };
  },

  openTradePanel: () => {
    set({ activeMenu: 'trade', warehouseOpen: false, genieOpen: false, buildPlacement: EMPTY_PLACEMENT });
  },

  focusBuilding: (buildingId) => {
    const live = get().engine.getSettlement();
    const b = live.buildings.find((item) => item.id === buildingId);
    if (!b) return;
    set((s) => ({
      settlement: live,
      selectedBuildingId: b.id,
      selectedVillagerId: null,
      selectedTile: null,
      pendingCenterTarget: { x: b.x + Math.floor(b.width / 2), y: b.y + Math.floor(b.height / 2) },
      cameraActionSeq: s.cameraActionSeq + 1,
    }));
  },

  focusMerchant: (channel) => {
    const { map, engine } = get();
    const pier = engine.getSettlement().buildings.find((b) => b.typeId === 'river_pier' && b.status === 'completed');
    const target = channel === 'river' && pier
      ? { x: pier.x + 2, y: pier.y + 1 }
      : channel === 'river'
        ? map.landmarks.portSite
        : map.landmarks.roadCenter;
    set((s) => ({ pendingCenterTarget: target, cameraActionSeq: s.cameraActionSeq + 1 }));
  },
}));
