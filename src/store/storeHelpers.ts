import { BUILDINGS_CONFIG, type BuildingTypeId } from '../data/buildingsConfig';
import type { LivestockSpeciesId } from '../data/livestockConfig';
import type { MerchantChannelId, TradeGoodId } from '../data/tradeConfig';
import type { GlobalPriorityId, VillagerRoleId } from '../data/villagersConfig';
import type { HudMenuId, SimSpeed } from '../data/worldConfig';
import type { HudAlertItem } from '../sim/alerts';
import type { DevMerchantTarget } from '../sim/devTools';
import type { CalendarState, SimulationEngine } from '../sim/engine';
import type { TileCoord, WorldMap } from '../sim/mapGen';
import type { SettlementState } from '../sim/settlement';

export type GamePhase = 'title' | 'playing';
export type HudAlert = HudAlertItem;

export interface BuildPlacementState {
  readonly typeId: BuildingTypeId | null;
  readonly anchorTile: TileCoord | null;
  readonly pinned: boolean;
}

export interface GameStoreState {
  readonly phase: GamePhase;
  readonly map: WorldMap;
  readonly engine: SimulationEngine;
  readonly calendar: CalendarState;
  readonly settlement: SettlementState;
  readonly speed: SimSpeed;
  readonly zoom: number;
  readonly activeMenu: HudMenuId | null;
  readonly warehouseOpen: boolean;
  readonly settingsOpen: boolean;
  readonly genieOpen: boolean;
  readonly devModeEnabled: boolean;
  readonly devPanelOpen: boolean;
  readonly instantBuild: boolean;
  readonly lastSavedAt: number | null;
  readonly restoredFromSave: boolean;
  readonly selectedTile: TileCoord | null;
  readonly selectedBuildingId: string | null;
  readonly selectedVillagerId: string | null;
  readonly buildPlacement: BuildPlacementState;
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
  toggleWarehouse: () => void;
  closeWarehouse: () => void;
  toggleSettings: () => void;
  closeSettings: () => void;
  setGenieOpen: (open: boolean) => void;
  saveNow: () => boolean;
  startNewGame: () => void;
  continueAfterVictory: () => void;
  selectTile: (tile: TileCoord | null) => void;
  selectBuilding: (buildingId: string | null) => void;
  selectVillager: (villagerId: string | null) => void;
  focusVillager: (villagerId: string) => void;
  setVillagerRole: (villagerId: string, role: VillagerRoleId) => void;
  setGlobalPriority: (priority: GlobalPriorityId) => void;
  toggleSeedReserveLocked: () => void;
  startBuildingPlacement: (typeId: BuildingTypeId) => void;
  setPlacementPreviewTile: (tile: TileCoord | null) => void;
  pinPlacementAtTile: (tile: TileCoord) => void;
  jumpToValidPierSpot: () => void;
  confirmPlacement: () => boolean;
  cancelPlacement: () => void;
  cancelConstruction: (buildingId: string) => void;
  executeTrade: (
    channel: MerchantChannelId,
    goodId: TradeGoodId,
    side: 'sell' | 'buy',
  ) => { ok: boolean; reason?: string };
  holdFeast: () => { ok: boolean; reason?: string };
  upgradeToTier2: () => { ok: boolean; reason?: string };
  toggleFieldFallow: (buildingId: string) => void;
  slaughterLivestock: (species: LivestockSpeciesId) => { ok: boolean; reason?: string };
  tradeLivestock: (
    channel: MerchantChannelId,
    species: LivestockSpeciesId,
    side: 'buy' | 'sell',
  ) => { ok: boolean; reason?: string };
  openTradePanel: () => void;
  focusBuilding: (buildingId: string) => void;
  focusMerchant: (channel: MerchantChannelId) => void;
  setDevModeEnabled: (enabled: boolean) => void;
  toggleDevMode: () => void;
  toggleDevPanel: () => void;
  closeDevPanel: () => void;
  toggleInstantBuild: () => void;
  forceUnlockTier2: () => void;
  finishAllConstructions: () => number;
  addPfennigs: (amount: number) => void;
  addBuildingResources: () => void;
  addSurvivalResources: () => void;
  refillVillagerNeeds: () => void;
  skipDays: (days: number) => void;
  jumpToNextSeason: () => void;
  spawnVillagers: (count: number) => void;
  spawnMerchant: (channel: DevMerchantTarget) => void;
  populateBarnTestHerd: () => { ok: boolean; added: number; reason?: string };
}

export const EMPTY_PLACEMENT: BuildPlacementState = {
  typeId: null,
  anchorTile: null,
  pinned: false,
};

export function centerAnchorForTile(typeId: BuildingTypeId, tile: TileCoord): TileCoord {
  const cfg = BUILDINGS_CONFIG[typeId];
  return {
    x: tile.x - Math.floor((cfg.width - 1) / 2),
    y: tile.y - Math.floor((cfg.height - 1) / 2),
  };
}

export function countCompletedBuildings(settlement: SettlementState): number {
  let n = 0;
  for (const b of settlement.buildings) {
    if (b.status === 'completed') n += 1;
  }
  return n;
}

export function shouldAutoStart(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}
