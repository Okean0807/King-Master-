import { create } from 'zustand';
import {
  CAMERA_CONFIG,
  DEFAULT_MAP_SEED,
  type HudMenuId,
  type SimSpeed,
} from '../data/worldConfig';
import { SimulationEngine, type CalendarState } from '../sim/engine';
import { generateWorldMap, type TileCoord, type WorldMap } from '../sim/mapGen';

export type GamePhase = 'title' | 'playing';

export interface HudAlert {
  readonly id: string;
  readonly severity: 'info' | 'warning' | 'danger';
  readonly message: string;
}

interface GameStoreState {
  readonly phase: GamePhase;
  readonly map: WorldMap;
  readonly engine: SimulationEngine;
  readonly calendar: CalendarState;
  readonly speed: SimSpeed;
  readonly zoom: number;
  readonly activeMenu: HudMenuId | null;
  readonly genieOpen: boolean;
  readonly selectedTile: TileCoord | null;
  readonly alerts: readonly HudAlert[];
  readonly cameraActionSeq: number;
  readonly pendingZoomFactor: number | null;
  readonly pendingCenterTarget: TileCoord | null;

  startGame: () => void;
  setSpeed: (speed: SimSpeed) => void;
  togglePause: () => void;
  tickEngine: (dtSeconds: number) => void;
  syncZoom: (zoom: number) => void;
  requestZoomStep: (direction: 'in' | 'out') => void;
  consumeZoomStep: () => void;
  requestCenterOn: (tile: TileCoord) => void;
  consumeCenterTarget: () => void;
  toggleMenu: (menu: HudMenuId) => void;
  closeMenu: () => void;
  setGenieOpen: (open: boolean) => void;
  selectTile: (tile: TileCoord | null) => void;
}

const initialMap = generateWorldMap(DEFAULT_MAP_SEED);
const initialEngine = new SimulationEngine(1);

function shouldAutoStart(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: shouldAutoStart() ? 'playing' : 'title',
  map: initialMap,
  engine: initialEngine,
  calendar: initialEngine.getCalendar(),
  speed: initialEngine.getSpeed(),
  zoom: CAMERA_CONFIG.defaultZoom,
  activeMenu: null,
  genieOpen: false,
  selectedTile: null,
  alerts: [],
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
    const { engine, calendar, phase } = get();
    if (phase !== 'playing') {
      return;
    }
    const stepped = engine.step(dtSeconds);
    if (!stepped) {
      return;
    }
    const nextCal = engine.getCalendar();
    const progressStepChanged =
      Math.floor(nextCal.dayProgress * 24) !== Math.floor(calendar.dayProgress * 24);
    if (
      nextCal.totalDaysElapsed !== calendar.totalDaysElapsed ||
      nextCal.season !== calendar.season ||
      nextCal.year !== calendar.year ||
      progressStepChanged
    ) {
      set({ calendar: nextCal });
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
      pendingZoomFactor: factor,
      cameraActionSeq: state.cameraActionSeq + 1,
    }));
  },

  consumeZoomStep: () => {
    set({ pendingZoomFactor: null });
  },

  requestCenterOn: (tile) => {
    set((state) => ({
      pendingCenterTarget: tile,
      cameraActionSeq: state.cameraActionSeq + 1,
    }));
  },

  consumeCenterTarget: () => {
    set({ pendingCenterTarget: null });
  },

  toggleMenu: (menu) => {
    set((state) => ({
      activeMenu: state.activeMenu === menu ? null : menu,
      genieOpen: false,
    }));
  },

  closeMenu: () => {
    set({ activeMenu: null });
  },

  setGenieOpen: (open) => {
    set({
      genieOpen: open,
      activeMenu: open ? null : get().activeMenu,
    });
  },

  selectTile: (tile) => {
    set({ selectedTile: tile });
  },
}));
