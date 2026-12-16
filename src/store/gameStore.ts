import { create } from 'zustand';
import { playSound } from '../audio/soundEngine';
import { playTickAudioCues } from '../audio/useAudioSettings';
import { CAMERA_CONFIG } from '../data/worldConfig';
import { clearTerrainCache } from '../render/terrainBaker';
import { clearVillagePathsCache } from '../render/villagePathsPainter';
import { clearWorldMapBordersCache } from '../render/worldMapBorders';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { FIELD_SIZE_BOUNDS } from '../sim/buildingPlacement';
import { findNearestValidPierPlacement, hasEnoughResources } from '../sim/buildingSystem';
import { SimulationEngine } from '../sim/engine';
import { getEffectiveBuildingCost } from '../sim/buildingBiomeRules';
import { canAssignVillagerRole } from '../sim/estates';
import { shouldAutoPauseOnEvent, shouldStopFastForward } from '../sim/fastForward';
import { getAutoPauseOnEvents } from './autoPausePrefs';
import { generateMap } from '../sim/mapGen';
import type { SettlementState } from '../sim/settlement';
import { createDevActions } from './devActions';
import { createDeepTradeActions } from './deepTradeActions';
import { createDynastyActions } from './dynastyActions';
import { createCourtActions } from './courtActions'; import { createEspionageActions } from './espionageActions'; import { createIntrigueActions } from './intrigueActions'; import { createModularActions } from './modularActionsSlice'; import { createReleaseActions } from './releaseActions'; import { createSiegeFleetActions } from './siegeFleetActions';
import { createExpeditionBattleActions } from './expeditionBattleActions';
import { createRaidActions } from './raidActions';
import { createReligionActions } from './religionActions';
import { createWorldMapActions } from './worldMapActions';
import { clearSaveFromStorage, readDevModeFromStorage, writeOnboardingVisibleToStorage, writeSaveToStorage } from './saveStorage';
import {
  EMPTY_PLACEMENT, bootInitialSession, centerAnchorForTile, computeResizedFieldPlacement, computeRotatedPlacement, countCompletedBuildings, shouldAutoStart,
  type ActionResult, type BuildPlacementState, type GamePhase, type GameStoreState, type HudAlert,
} from './storeHelpers';
export type { BuildPlacementState, GamePhase, HudAlert };

const booted = bootInitialSession();

export const useGameStore = create<GameStoreState>((set, get) => {
  const applyEngineResult = (
    res: { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState },
    persist = false,
  ): ActionResult => {
    if (res.ok) {
      const { engine } = get();
      const cal = engine.getCalendar();
      const savedAt = persist && writeSaveToStorage(engine.exportSaveState()) ? Date.now() : get().lastSavedAt;
      set({
        settlement: res.settlement,
        lastSavedAt: savedAt,
        alerts: buildAllSettlementAlerts(res.settlement, cal.season, cal.dayOfYear),
      });
    }
    return { ok: res.ok, reason: res.reason };
  };

  return {
    phase: shouldAutoStart() ? 'playing' : 'title',
    map: booted.map,
    mapSeed: booted.map.seed,
    biomeId: booted.map.biomeId,
    engine: booted.engine,
    calendar: booted.engine.getCalendar(),
    settlement: booted.engine.getSettlement(),
    speed: booted.engine.getSpeed(),
    zoom: CAMERA_CONFIG.defaultZoom,
    activeMenu: null, warehouseOpen: false, settingsOpen: false, newSettlementOpen: false,
    dynastyOpen: false, religionOpen: false, familyTreeTargetId: null, chronicleOpen: false, worldMapOpen: false, genieOpen: false, stMartinsSlaughterOpen: false,
    devModeEnabled: readDevModeFromStorage(), devPanelOpen: false, instantBuild: false,
    lastSavedAt: null, restoredFromSave: booted.restoredFromSave,
    selectedTile: null, selectedBuildingId: null, selectedVillagerId: null,
    buildPlacement: EMPTY_PLACEMENT, bannerPlacementSquadId: null, bannerPlacementError: null,
    alerts: booted.alerts,
    cameraActionSeq: 0,
    pendingZoomFactor: null,
    pendingCenterTarget: null,

    startGame: () => set((s) => ({ phase: 'playing', pendingCenterTarget: s.map.landmarks.clearingCenter, cameraActionSeq: s.cameraActionSeq + 1 })),
    setSpeed: (speed) => { const { engine } = get(); engine.setSpeed(speed); set({ speed: engine.getSpeed(), skipToEventActive: false }); },
    togglePause: () => set({ speed: get().engine.togglePause(), skipToEventActive: false }),

    tickEngine: (dtSeconds) => {
      const { engine, calendar, settlement, phase, speed, skipToEventActive } = get();
      if (phase !== 'playing' || !engine.step(dtSeconds)) return;

      const nextCal = engine.getCalendar();
      const nextSettlement = engine.getSettlement();
      const nextSpeed = engine.getSpeed();
      const progressStepChanged = Math.floor(nextCal.dayProgress * 60) !== Math.floor(calendar.dayProgress * 60);
      const prevCompleted = countCompletedBuildings(settlement);
      const nextCompleted = countCompletedBuildings(nextSettlement);
      const completionChanged = nextCompleted !== prevCompleted;
      const resourcesChanged = nextSettlement.resources !== settlement.resources;
      const outcomeChanged = nextSettlement.outcome !== settlement.outcome;
      const raidChanged =
        nextSettlement.activeRaid !== settlement.activeRaid ||
        nextSettlement.lastBattleReport !== settlement.lastBattleReport ||
        nextSettlement.pendingRaidWarning !== settlement.pendingRaidWarning ||
        nextSettlement.activeEvent !== settlement.activeEvent;
      const isAutumnDay35 = nextCal.season === 'autumn' && nextCal.dayInSeason === 35 && (calendar.season !== 'autumn' || calendar.dayInSeason !== 35);
      const autoOpenSlaughter = isAutumnDay35 && Object.values(nextSettlement.livestock).reduce((a, b) => a + b, 0) > 0;
      const ffCheck = skipToEventActive
        ? shouldStopFastForward(calendar, nextCal, settlement, nextSettlement, prevCompleted, nextCompleted)
        : { stop: false };
      const autoPauseReason =
        !ffCheck.stop && getAutoPauseOnEvents()
          ? shouldAutoPauseOnEvent(calendar, nextCal, settlement, nextSettlement)
          : null;
      const shouldPause = autoOpenSlaughter || ffCheck.stop || Boolean(autoPauseReason);
      if (shouldPause) engine.setSpeed(0);
      playTickAudioCues(calendar, nextCal, settlement, nextSettlement, nextCompleted > prevCompleted, autoOpenSlaughter);
      const shouldAutosave = nextCal.season !== calendar.season || Math.floor(nextCal.totalDaysElapsed / 3) !== Math.floor(calendar.totalDaysElapsed / 3) || outcomeChanged;
      if (
        completionChanged || resourcesChanged || outcomeChanged || raidChanged || nextSpeed !== speed ||
        nextCal.totalDaysElapsed !== calendar.totalDaysElapsed || nextCal.season !== calendar.season ||
        nextCal.year !== calendar.year || progressStepChanged || shouldPause
      ) {
        let savedAt = get().lastSavedAt;
        if (shouldAutosave && writeSaveToStorage(engine.exportSaveState())) savedAt = Date.now();
        set({
          calendar: nextCal, settlement: nextSettlement,
          speed: shouldPause ? 0 : nextSpeed,
          skipToEventActive: ffCheck.stop ? false : skipToEventActive,
          skipToEventNotice: ffCheck.stop
            ? (ffCheck.reason ?? 'Событие')
            : autoPauseReason
              ? `Пауза: ${autoPauseReason}`
              : get().skipToEventNotice,
          stMartinsSlaughterOpen: autoOpenSlaughter ? true : get().stMartinsSlaughterOpen,
          lastSavedAt: savedAt, alerts: buildAllSettlementAlerts(nextSettlement, nextCal.season, nextCal.dayOfYear),
        });
      }
    },

    syncZoom: (zoom) => {
      const rounded = Math.round(zoom * 100) / 100;
      if (Math.abs(rounded - get().zoom) >= 0.01) set({ zoom: rounded });
    },

    requestZoomStep: (direction) => {
      const factor = direction === 'in' ? CAMERA_CONFIG.zoomStep : 1 / CAMERA_CONFIG.zoomStep;
      set((s) => ({ pendingZoomFactor: (s.pendingZoomFactor ?? 1) * factor, cameraActionSeq: s.cameraActionSeq + 1 }));
    },

    consumeZoomStep: () => set({ pendingZoomFactor: null }),
    requestCenterOn: (tile) => set((s) => ({ pendingCenterTarget: tile, cameraActionSeq: s.cameraActionSeq + 1 })),
    consumeCenterTarget: () => set({ pendingCenterTarget: null }),
    toggleMenu: (menu) => set((s) => ({
      activeMenu: s.activeMenu === menu ? null : menu, warehouseOpen: false, settingsOpen: false, genieOpen: false,
      buildPlacement: s.activeMenu === menu ? s.buildPlacement : EMPTY_PLACEMENT,
      bannerPlacementSquadId: null, bannerPlacementError: null,
    })),
    closeMenu: () => set({ activeMenu: null }),
    toggleWarehouse: () => set((s) => ({
      warehouseOpen: !s.warehouseOpen, settingsOpen: false, devPanelOpen: false, activeMenu: !s.warehouseOpen ? null : s.activeMenu, genieOpen: false,
    })),
    closeWarehouse: () => set({ warehouseOpen: false }),
    openStMartinsSlaughter: () => set({ stMartinsSlaughterOpen: true }),
    closeStMartinsSlaughter: () => set({ stMartinsSlaughterOpen: false }),
    toggleSettings: () => set((s) => ({
      settingsOpen: !s.settingsOpen, newSettlementOpen: false, warehouseOpen: false, devPanelOpen: false, activeMenu: !s.settingsOpen ? null : s.activeMenu, genieOpen: false,
    })),
    closeSettings: () => set({ settingsOpen: false }),
    openNewSettlementModal: () => set({ newSettlementOpen: true, settingsOpen: false, warehouseOpen: false, devPanelOpen: false, chronicleOpen: false, activeMenu: null, genieOpen: false, buildPlacement: EMPTY_PLACEMENT }),
    closeNewSettlementModal: () => set({ newSettlementOpen: false }),
    openChronicleModal: () => set({ chronicleOpen: true, settingsOpen: false, dynastyOpen: false, warehouseOpen: false, devPanelOpen: false, activeMenu: null }),
    closeChronicleModal: () => set({ chronicleOpen: false }),
    setGenieOpen: (open) => set((s) => ({
      genieOpen: open, activeMenu: open ? null : s.activeMenu, warehouseOpen: open ? false : s.warehouseOpen,
      settingsOpen: open ? false : s.settingsOpen, devPanelOpen: open ? false : s.devPanelOpen, buildPlacement: open ? EMPTY_PLACEMENT : s.buildPlacement,
    })),
    saveNow: () => {
      const ok = writeSaveToStorage(get().engine.exportSaveState());
      if (ok) set({ lastSavedAt: Date.now() });
      return ok;
    },
    startNewGame: () => get().foundNewSettlement(get().biomeId, get().mapSeed),
    foundNewSettlement: (biomeId, seed, startOrId) => {
      clearSaveFromStorage();
      clearTerrainCache();
      clearVillagePathsCache();
      clearWorldMapBordersCache();
      const mapSize = typeof startOrId === 'object' ? startOrId.mapSize : undefined;
      const map = generateMap(biomeId, seed, mapSize, mapSize);
      const engine = new SimulationEngine(0, map, startOrId);
      const cal = engine.getCalendar();
      const nextSettlement = engine.getSettlement();
      writeOnboardingVisibleToStorage(true);
      set((s) => ({
        phase: 'playing', map, mapSeed: map.seed, biomeId: map.biomeId, engine, calendar: cal, settlement: nextSettlement, speed: engine.getSpeed(),
        onboardingVisible: true,
        activeMenu: null, warehouseOpen: false, settingsOpen: false, newSettlementOpen: false, dynastyOpen: false, religionOpen: false, familyTreeTargetId: null, chronicleOpen: false, worldMapOpen: false, genieOpen: false, devPanelOpen: false, stMartinsSlaughterOpen: false,
        lastSavedAt: null, restoredFromSave: false, selectedTile: null, selectedBuildingId: null, selectedVillagerId: null,
        buildPlacement: EMPTY_PLACEMENT, bannerPlacementSquadId: null, bannerPlacementError: null, pendingZoomFactor: null,
        alerts: buildAllSettlementAlerts(nextSettlement, cal.season, cal.dayOfYear),
        pendingCenterTarget: map.landmarks.clearingCenter, cameraActionSeq: s.cameraActionSeq + 1,
      }));
    },

    continueAfterVictory: () => {
      const { engine } = get();
      const nextSettlement = engine.continueAfterVictory();
      const ok = writeSaveToStorage(engine.exportSaveState());
      set({ settlement: nextSettlement, speed: engine.getSpeed(), lastSavedAt: ok ? Date.now() : get().lastSavedAt });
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

    setVillagerRole: (villagerId, role) => {
      const { engine } = get();
      const s = engine.getSettlement();
      const v = s.villagers.find((item) => item.id === villagerId);
      if (!v) return { ok: false, reason: 'Житель не найден' };
      if (v.isMercenary) return { ok: false, reason: 'Роль наёмника менять нельзя' };
      const check = canAssignVillagerRole(v.estate, role);
      if (!check.ok) return check;
      if (role === 'retainer' && v.role !== 'retainer') return applyEngineResult(engine.promoteToRetainer(villagerId));
      if (v.role === 'retainer' && role !== 'retainer') return applyEngineResult(engine.demoteFromRetainer(villagerId, role));
      set({ settlement: engine.setVillagerRole(villagerId, role) });
      return { ok: true };
    },

    setGlobalPriority: (priority) => set({ settlement: get().engine.setGlobalPriority(priority) }),
    toggleSeedReserveLocked: () => set({ settlement: get().engine.toggleSeedReserveLocked() }),

    startBuildingPlacement: (typeId) => set({
      buildPlacement: {
        typeId, anchorTile: null, pinned: false, orientation: 'horizontal',
        fieldWidth: FIELD_SIZE_BOUNDS.defaultWidth, fieldHeight: FIELD_SIZE_BOUNDS.defaultHeight,
      },
      bannerPlacementSquadId: null, bannerPlacementError: null,
      activeMenu: null, warehouseOpen: false, settingsOpen: false,
      selectedTile: null, selectedBuildingId: null, selectedVillagerId: null,
    }),

    setPlacementPreviewTile: (tile) => {
      const bp = get().buildPlacement;
      if (!bp.typeId || bp.pinned) return;
      const nextAnchor = tile
        ? centerAnchorForTile(bp.typeId, tile, bp.orientation, { width: bp.fieldWidth, height: bp.fieldHeight })
        : null;
      if (nextAnchor?.x === bp.anchorTile?.x && nextAnchor?.y === bp.anchorTile?.y) return;
      set({ buildPlacement: { ...bp, anchorTile: nextAnchor } });
    },

    pinPlacementAtTile: (tile) => {
      const bp = get().buildPlacement;
      if (!bp.typeId) return;
      const anchor = centerAnchorForTile(bp.typeId, tile, bp.orientation, { width: bp.fieldWidth, height: bp.fieldHeight });
      set({ buildPlacement: { ...bp, anchorTile: anchor, pinned: true } });
    },

    rotatePlacement: () => set((s) => ({ buildPlacement: computeRotatedPlacement(s.buildPlacement) })),
    setPlacementFieldSize: (width, height) =>
      set((s) => ({ buildPlacement: computeResizedFieldPlacement(s.buildPlacement, width, height) })),

    jumpToValidPierSpot: () => {
      const { map, engine, cameraActionSeq, buildPlacement } = get();
      const targetType = buildPlacement.typeId === 'guild_port' ? 'guild_port' : buildPlacement.typeId === 'river_shipyard' ? 'river_shipyard' : 'river_pier';
      const anchor = findNearestValidPierPlacement(map, engine.getSettlement().buildings, map.landmarks.portSite, targetType);
      const target = anchor ? { x: anchor.x + 2, y: anchor.y + 1 } : map.landmarks.portSite;
      set({
        pendingCenterTarget: target, cameraActionSeq: cameraActionSeq + 1,
        buildPlacement: { ...EMPTY_PLACEMENT, typeId: targetType, anchorTile: anchor, pinned: anchor !== null },
      });
    },

    confirmPlacement: () => {
      const { engine, buildPlacement: bp, instantBuild } = get();
      if (!bp.typeId || !bp.anchorTile) return false;
      const result = engine.placeConstruction(bp.typeId, bp.anchorTile.x, bp.anchorTile.y, instantBuild, {
        orientation: bp.orientation,
        fieldSize: bp.typeId === 'field' ? { width: bp.fieldWidth, height: bp.fieldHeight } : undefined,
      });
      if (!result.ok) return false;
      playSound(instantBuild ? 'buildComplete' : 'buildPlace');
      const keepWall = (bp.typeId === 'palisade' || bp.typeId === 'stone_wall') &&
        hasEnoughResources(result.settlement.resources, getEffectiveBuildingCost(bp.typeId, result.settlement.biomeId, result.settlement.culture)).ok;
      const cal = engine.getCalendar();
      set({
        settlement: result.settlement, selectedBuildingId: keepWall ? null : result.building.id, selectedTile: null,
        buildPlacement: keepWall ? { ...EMPTY_PLACEMENT, typeId: bp.typeId } : EMPTY_PLACEMENT,
        alerts: buildAllSettlementAlerts(result.settlement, cal.season, cal.dayOfYear),
      });
      return true;
    },

    cancelPlacement: () => set({ buildPlacement: EMPTY_PLACEMENT }),
    cancelConstruction: (buildingId) => set({ settlement: get().engine.cancelConstruction(buildingId), selectedBuildingId: null }),
    assignWatchtowerArcher: (buildingId, villagerId) => applyEngineResult(get().engine.assignWatchtowerArcher(buildingId, villagerId), true),
    removeWatchtowerArcher: (buildingId, villagerId) => applyEngineResult(get().engine.removeWatchtowerArcher(buildingId, villagerId), true),
    buyDog: (type) => applyEngineResult(get().engine.buyDog(type), true),
    releaseDog: (dogId) => applyEngineResult(get().engine.releaseDog(dogId), true),
    assignWarDogToSquad: (dogId, squadId) => applyEngineResult(get().engine.assignWarDogToSquad(dogId, squadId), true),
    buyStableHorse: (sp) => { const r = applyEngineResult(get().engine.buyStableHorse(sp), true); if (r.ok) playSound('coinTrade'); return r; },
    startWarhorseTraining: (id) => applyEngineResult(get().engine.startWarhorseTraining(id), true),
    setPuppyTrainingTarget: (id, target) => applyEngineResult(get().engine.setPuppyTrainingTarget(id, target), true),
    sellBreedingAnimal: (id, ch) => { const r = applyEngineResult(get().engine.sellBreedingAnimal(id, ch), true); if (r.ok) playSound('coinTrade'); return r; },
    slaughterAnimalById: (id) => applyEngineResult(get().engine.slaughterAnimalById(id), true),

    executeTrade: (channel, goodId, side) => { const r = applyEngineResult(get().engine.executeTrade(channel, goodId, side)); if (r.ok) playSound('coinTrade'); return r; },
    tradeEquipment: (channel, itemId, side) => { const r = applyEngineResult(get().engine.tradeEquipment(channel, itemId, side)); if (r.ok) playSound('coinTrade'); return r; },
    holdFeast: () => applyEngineResult(get().engine.holdFeast()),
    holdGreatFeast: () => applyEngineResult(get().engine.holdGreatFeast()),
    upgradeToTier2: () => applyEngineResult(get().engine.upgradeToTier2(), true),
    upgradeToTier3: () => applyEngineResult(get().engine.upgradeToTier3(), true),
    promoteToMinisterial: (villagerId) => applyEngineResult(get().engine.promoteToMinisterial(villagerId), true),
    queueArmoryCraft: (itemId) => applyEngineResult(get().engine.queueArmoryCraft(itemId)),
    cancelArmoryCraft: (queueIndex) => applyEngineResult(get().engine.cancelArmoryCraft(queueIndex)),
    equipVillager: (villagerId, itemId) => applyEngineResult(get().engine.equipVillager(villagerId, itemId)),
    unequipVillager: (villagerId, slot) => applyEngineResult(get().engine.unequipVillager(villagerId, slot)),
    slaughterLivestock: (species) => applyEngineResult(get().engine.slaughterLivestock(species)),
    tradeLivestock: (channel, species, side) => { const r = applyEngineResult(get().engine.tradeLivestock(channel, species, side)); if (r.ok) playSound('coinTrade'); return r; },
    toggleMilitia: () => applyEngineResult(get().engine.toggleMilitia(), true),
    promoteToRetainer: (villagerId, squadId) => applyEngineResult(get().engine.promoteToRetainer(villagerId, squadId), true),
    demoteFromRetainer: (villagerId, nextRole) => applyEngineResult(get().engine.demoteFromRetainer(villagerId, nextRole), true),
    hireMercenary: (offerId, squadId) => applyEngineResult(get().engine.hireMercenary(offerId, squadId), true),
    dismissMercenary: (villagerId) => applyEngineResult(get().engine.dismissMercenary(villagerId), true),
    assignToSquad: (villagerId, squadId) => applyEngineResult(get().engine.assignSquad(villagerId, squadId), true),
    setSquadStance: (squadId, stance) => applyEngineResult(get().engine.setSquadStance(squadId, stance), true),
    startBannerPlacement: (squadId) => set({ bannerPlacementSquadId: squadId, bannerPlacementError: null, buildPlacement: EMPTY_PLACEMENT, activeMenu: null, warehouseOpen: false, settingsOpen: false, genieOpen: false }),
    cancelBannerPlacement: () => set({ bannerPlacementSquadId: null, bannerPlacementError: null }),
    placeSquadBanner: (wx, wy) => {
      const squadId = get().bannerPlacementSquadId;
      if (!squadId) return { ok: false, reason: 'Не выбран отряд' };
      const res = applyEngineResult(get().engine.placeSquadBanner(squadId, wx, wy), true);
      set({ bannerPlacementSquadId: res.ok ? null : squadId, bannerPlacementError: res.ok ? null : (res.reason ?? 'Точка недоступна') });
      return res;
    },
    clearSquadBanner: (squadId) => applyEngineResult(get().engine.clearSquadBanner(squadId), true),
    toggleFieldFallow: (buildingId) => {
      const { engine } = get();
      const next = engine.toggleFieldFallow(buildingId);
      const cal = engine.getCalendar();
      set({ settlement: next, alerts: buildAllSettlementAlerts(next, cal.season, cal.dayOfYear) });
    },
    openTradePanel: () => set({ activeMenu: 'trade', warehouseOpen: false, settingsOpen: false, genieOpen: false, buildPlacement: EMPTY_PLACEMENT }),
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
      set((s) => ({ selectedTile: target, selectedBuildingId: null, selectedVillagerId: null, pendingCenterTarget: target, cameraActionSeq: s.cameraActionSeq + 1 }));
    },
    ...createDevActions(set, get),
    ...createRaidActions(set, get),
    ...createDynastyActions(set, get),
    ...createWorldMapActions(set, get),
    ...createReligionActions(set, get, applyEngineResult),
    ...createDeepTradeActions(set, get),
    ...createExpeditionBattleActions(set, get), ...createEspionageActions(set, get), ...createCourtActions(set, get), ...createReleaseActions(set, get), ...createSiegeFleetActions(set, get), ...createIntrigueActions(set, get), ...createModularActions(set, get),
  };
});
