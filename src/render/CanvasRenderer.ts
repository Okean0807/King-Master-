import { CAMERA_CONFIG, DAY_DURATION_SECONDS_1X, SEASON_PALETTES, TILE_SIZE } from '../data/worldConfig';
import type { TileCoord } from '../sim/mapGen';
import { getBuildingAtTile } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';
import { BuildingRenderer } from './BuildingRenderer';
import { drawSquadBanners } from './bannerPainter';
import { CameraInputController, type CameraInputTarget } from './cameraInput';
import { drawRaidCombat } from './CombatRenderer';
import { drawDayNightAndWeatherOverlay, drawFloodWaterOverlay, drawWorldDisasterEffects } from './environmentOverlayPainter';
import { drawActiveMerchants } from './merchantPainter';
import { drawShorelineHighlights } from './pierPainter';
import { spriteAtlas } from './spriteLoader';
import { drawVisibleTerrainChunks } from './ChunkTerrainCache';
import { drawCachedVillagePaths } from './villagePathsPainter';
import { drawModularLayer, drawModularPreview } from './ModularBuildRenderer';
import { drawCommunityRitesAndGraves } from './RiteVisualRenderer';
import { drawVillagerSpeechBarks } from './VillagerSpeechRenderer';
import { VillagerRenderer } from './VillagerRenderer';
import { drawGroundLandmarks, drawRiverRipples, drawTacticalGrid, drawTileSelection } from './worldPropsPainter';

export class CanvasRenderer implements CameraInputTarget {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;
  private readonly input: CameraInputController;
  private readonly unsubSprites: () => void;
  private readonly buildingRenderer = new BuildingRenderer();
  private readonly villagerRenderer = new VillagerRenderer();

  private viewWidth = 1;
  private viewHeight = 1;
  private dpr = 1;
  private camX: number;
  private camY: number;
  private zoom: number = CAMERA_CONFIG.defaultZoom;
  private hasUserZoomed = false;
  private hoveredTile: TileCoord | null = null;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private elapsedSec = 0;
  private lastCameraSeq = -1;
  private needsRender = true;
  private lastRenderTime = -1;
  private lastRenderedSeason = '';
  private lastSelectedKey = '';
  private lastSelectedBuildingId: string | null = null;
  private lastSelectedVillagerId: string | null = null;
  private lastSettlementVersion = '';
  private lastPlacementKey = '';

  public constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('HTML5 2D Canvas context unavailable');
    }
    this.ctx = context;

    const { map } = useGameStore.getState();
    this.camX = (map.landmarks.clearingCenter.x + 0.5) * TILE_SIZE;
    this.camY = (map.landmarks.clearingCenter.y + 0.5) * TILE_SIZE;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    this.input = new CameraInputController(canvas, this);
    this.unsubSprites = spriteAtlas.subscribe(() => { this.needsRender = true; });
    this.startLoop();
  }

  public destroy(): void {
    if (this.rafId !== null) { cancelAnimationFrame(this.rafId); this.rafId = null; }
    this.unsubSprites();
    this.resizeObserver.disconnect();
    this.input.destroy();
  }

  public getZoom(): number { return this.zoom; }
  public getRoofAlphas(): ReadonlyMap<string, number> { return this.buildingRenderer.getRoofAlphas(); }

  public setHoveredTile(tile: TileCoord | null): void {
    if (tile?.x !== this.hoveredTile?.x || tile?.y !== this.hoveredTile?.y) {
      this.hoveredTile = tile;
      this.needsRender = true;
    }
  }

  public panByScreenDelta(dx: number, dy: number): void {
    this.camX -= dx / this.zoom;
    this.camY -= dy / this.zoom;
    this.clampCamera();
    this.needsRender = true;
  }

  private getComfortZoom(): number {
    return this.viewWidth < 600 ? CAMERA_CONFIG.portraitDefaultZoom : CAMERA_CONFIG.defaultZoom;
  }

  public zoomAtScreenPoint(nextZoom: number, screenX: number, screenY: number): void {
    const clamped = Math.max(
      CAMERA_CONFIG.minZoom,
      Math.min(CAMERA_CONFIG.maxZoom, nextZoom),
    );
    const worldBeforeX = (screenX - this.viewWidth * 0.5) / this.zoom + this.camX;
    const worldBeforeY = (screenY - this.viewHeight * 0.5) / this.zoom + this.camY;

    this.hasUserZoomed = true;
    this.zoom = clamped;
    this.camX = worldBeforeX - (screenX - this.viewWidth * 0.5) / this.zoom;
    this.camY = worldBeforeY - (screenY - this.viewHeight * 0.5) / this.zoom;
    this.clampCamera();
    this.needsRender = true;
    try { window.sessionStorage.setItem('king_master_zoom', String(this.zoom)); } catch { /* ignore */ }
    useGameStore.getState().syncZoom(this.zoom);
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.viewWidth * 0.5) / this.zoom + this.camX,
      y: (clientY - rect.top - this.viewHeight * 0.5) / this.zoom + this.camY,
    };
  }

  public screenToTile(clientX: number, clientY: number): TileCoord | null {
    const { map } = useGameStore.getState();
    const pt = this.screenToWorld(clientX, clientY);
    const tx = Math.floor(pt.x / TILE_SIZE);
    const ty = Math.floor(pt.y / TILE_SIZE);
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) {
      return null;
    }
    return { x: tx, y: ty };
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.viewWidth = Math.max(1, rect.width);
    this.viewHeight = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewWidth * this.dpr);
    this.canvas.height = Math.round(this.viewHeight * this.dpr);
    if (!this.hasUserZoomed) {
      let restored: number | null = null;
      try {
        const raw = window.sessionStorage.getItem('king_master_zoom');
        if (raw) {
          const parsed = Number(raw);
          if (Number.isFinite(parsed) && parsed >= CAMERA_CONFIG.minZoom && parsed <= CAMERA_CONFIG.maxZoom) {
            restored = parsed;
          }
        }
      } catch { /* ignore */ }
      if (restored !== null) {
        this.zoom = restored;
        this.hasUserZoomed = true;
      } else {
        this.zoom = this.getComfortZoom();
      }
      useGameStore.getState().syncZoom(this.zoom);
    }
    this.clampCamera();
    this.needsRender = true;
  }

  private clampCamera(): void {
    const { map } = useGameStore.getState();
    this.camX = Math.max(0, Math.min(map.width * TILE_SIZE, this.camX));
    this.camY = Math.max(0, Math.min(map.height * TILE_SIZE, this.camY));
  }

  private applyStoreCameraCommands(): void {
    const state = useGameStore.getState();
    if (state.cameraActionSeq === this.lastCameraSeq) return;
    this.lastCameraSeq = state.cameraActionSeq;

    if (state.pendingZoomFactor !== null) {
      this.zoomAtScreenPoint(
        this.zoom * state.pendingZoomFactor,
        this.viewWidth * 0.5,
        this.viewHeight * 0.5,
      );
      state.consumeZoomStep();
    }
    if (state.pendingCenterTarget !== null) {
      this.camX = (state.pendingCenterTarget.x + 0.5) * TILE_SIZE;
      this.camY = (state.pendingCenterTarget.y + 0.5) * TILE_SIZE;
      if ((state.pendingCenterTarget as TileCoord & { readonly resetZoom?: boolean }).resetZoom) {
        this.zoom = this.getComfortZoom();
        this.hasUserZoomed = false;
        useGameStore.getState().syncZoom(this.zoom);
      }
      this.clampCamera();
      this.needsRender = true;
      state.consumeCenterTarget();
    }
  }

  private updateCamera(dt: number): void {
    const state = useGameStore.getState();
    if (state.phase === 'title') {
      const center = state.map.landmarks.clearingCenter;
      this.camX = (center.x + 12 + Math.sin(this.elapsedSec * 0.14) * 14) * TILE_SIZE;
      this.camY = (center.y + Math.cos(this.elapsedSec * 0.11) * 10) * TILE_SIZE;
      this.zoom = this.viewWidth < 600 ? CAMERA_CONFIG.portraitDefaultZoom : 1.1;
      if (this.elapsedSec - this.lastRenderTime >= 0.08) {
        this.needsRender = true;
      }
      return;
    }

    const keys = this.input.heldKeys;
    const panSpeed = 480 / this.zoom;
    let dx = 0;
    let dy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      this.camX += (dx / len) * panSpeed * dt;
      this.camY += (dy / len) * panSpeed * dt;
      this.clampCamera();
      this.needsRender = true;
    }
  }

  private startLoop(): void {
    this.lastFrameMs = performance.now();
    const tick = (nowMs: number): void => {
      const rawDt = Math.min((nowMs - this.lastFrameMs) / 1000, 0.05);
      this.lastFrameMs = nowMs;
      this.elapsedSec += rawDt;

      this.applyStoreCameraCommands();
      const store = useGameStore.getState();
      store.tickEngine(rawDt);
      this.updateCamera(rawDt);

      const liveSettlement = store.engine.getSettlement();
      const roofsAnimating = this.buildingRenderer.updateRoofAlphas(
        rawDt,
        liveSettlement.buildings,
        this.zoom,
        store.selectedBuildingId,
      );
      if (roofsAnimating) {
        this.needsRender = true;
      }

      const selectedKey = store.selectedTile ? `${store.selectedTile.x},${store.selectedTile.y}` : '';
      const squadKey = liveSettlement.squads.map((s) => `${s.stance}:${s.rallyPoint?.x ?? ''},${s.rallyPoint?.y ?? ''}:${s.bannerBearerId ?? ''}:${s.droppedBannerPos ? 1 : 0}`).join('|');
      const garrisonKey = Object.values(liveSettlement.watchtowerGarrisons).reduce((n, ids) => n + ids.length, 0);
      const livestockKey = Object.values(liveSettlement.livestock).reduce((n, c) => n + c, 0);
      const raidKey = liveSettlement.activeRaid ? `${liveSettlement.activeRaid.id}:${liveSettlement.activeRaid.phase}:${liveSettlement.activeRaid.enemies.length}:${liveSettlement.activeRaid.projectiles.length}` : '';
      const ad = liveSettlement.environment?.activeDisaster;
      const envKey = `${Math.round(store.calendar.dayProgress * 100)}:${liveSettlement.environment?.weather ?? 'clear'}:${ad?.id ?? ''}:${ad?.burningTiles.length ?? 0}:${Math.round((ad?.landslideWorkDone ?? 0) * 10)}:${ad?.floodDepthTiles ?? 0}`;
      const modCount = Object.keys(liveSettlement.modularTiles ?? {}).length;
      const settlementVersion = `${store.map.biomeId}:${store.map.seed}:${liveSettlement.buildings.length}:${modCount}:${liveSettlement.villagers.length}:${Math.round(liveSettlement.resources.grain)}:${liveSettlement.seedReserveLocked}:${liveSettlement.dogs.length}:${livestockKey}:${garrisonKey}:${squadKey}:${raidKey}:${envKey}`;
      const bp = store.buildPlacement;
      const placementKey = `${bp.typeId ?? ''}:${bp.anchorTile?.x ?? ''},${bp.anchorTile?.y ?? ''}:${bp.pinned}:${bp.orientation}:${bp.fieldWidth}x${bp.fieldHeight}:${store.bannerPlacementSquadId ?? ''}:${store.activeModularTool?.kind ?? ''}:${store.modularPreviewTiles.length}:${store.selectedModularRoomId ?? ''}`;

      if (
        store.speed > 0 || store.calendar.season !== this.lastRenderedSeason ||
        selectedKey !== this.lastSelectedKey || store.selectedBuildingId !== this.lastSelectedBuildingId ||
        store.selectedVillagerId !== this.lastSelectedVillagerId ||
        settlementVersion !== this.lastSettlementVersion || placementKey !== this.lastPlacementKey
      ) {
        this.needsRender = true;
      }

      const palette = SEASON_PALETTES[store.calendar.season];
      const hasBanners = liveSettlement.squads.some((s) => s.rallyPoint !== null);
      const needsAmbientTick =
        !palette.isRiverFrozen || bp.pinned || bp.typeId === 'river_pier' ||
        store.bannerPlacementSquadId !== null || hasBanners || Boolean(liveSettlement.activeRaid) ||
        this.buildingRenderer.hasAnimatedBuilding(liveSettlement.buildings);
      if (needsAmbientTick && this.elapsedSec - this.lastRenderTime >= 0.1) this.needsRender = true;

      if (!store.worldMapOpen && this.needsRender) {
        try {
          this.render();
        } catch (err) {
          console.error('Canvas render error:', err);
        }
        this.needsRender = false;
        this.lastRenderTime = this.elapsedSec;
        this.lastRenderedSeason = store.calendar.season;
        this.lastSelectedKey = selectedKey;
        this.lastSelectedBuildingId = store.selectedBuildingId;
        this.lastSelectedVillagerId = store.selectedVillagerId;
        this.lastSettlementVersion = settlementVersion;
        this.lastPlacementKey = placementKey;
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private render(): void {
    const state = useGameStore.getState();
    const { map, calendar, engine, selectedTile, selectedBuildingId, selectedVillagerId, buildPlacement } = state;
    const settlement = engine.getSettlement();
    const palette = SEASON_PALETTES[calendar.season];
    const ctx = this.ctx;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = palette.snowDust > 0 ? '#1b232a' : '#181410';
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    ctx.save();
    ctx.translate(this.viewWidth * 0.5, this.viewHeight * 0.5);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    const worldW = map.width * TILE_SIZE;
    const worldH = map.height * TILE_SIZE;
    const halfW = this.viewWidth / (2 * this.zoom);
    const halfH = this.viewHeight / (2 * this.zoom);

    const sx = Math.max(0, Math.floor(this.camX - halfW));
    const sy = Math.max(0, Math.floor(this.camY - halfH));
    const ex = Math.min(worldW, Math.ceil(this.camX + halfW));
    const ey = Math.min(worldH, Math.ceil(this.camY + halfH));

    const minTx = Math.max(0, Math.floor(sx / TILE_SIZE));
    const maxTx = Math.min(map.width - 1, Math.ceil(ex / TILE_SIZE));
    const minTy = Math.max(0, Math.floor(sy / TILE_SIZE));
    const maxTy = Math.min(map.height - 1, Math.ceil(ey / TILE_SIZE));

    drawVisibleTerrainChunks(ctx, map, calendar.season, minTx, maxTx, minTy, maxTy);
    drawCachedVillagePaths(ctx, map, settlement.buildings, calendar.season);

    const liveCal = engine.getCalendar();
    const simTimeSec = (liveCal.totalDaysElapsed + liveCal.dayProgress) * DAY_DURATION_SECONDS_1X;
    drawRiverRipples(ctx, map, palette, minTx, maxTx, minTy, maxTy, simTimeSec, this.zoom);
    drawFloodWaterOverlay(ctx, map, settlement, simTimeSec, minTx, maxTx, minTy, maxTy);
    drawTacticalGrid(ctx, minTx, maxTx, minTy, maxTy, this.zoom, buildPlacement.typeId !== null);
    drawGroundLandmarks(ctx, map);

    if (buildPlacement.typeId === 'river_pier') {
      drawShorelineHighlights(ctx, map, minTx, maxTx, minTy, maxTy, this.elapsedSec);
    }

    this.buildingRenderer.drawBuildings(
      ctx, map, settlement, calendar.season, selectedBuildingId,
      this.elapsedSec, simTimeSec, this.zoom, minTx, maxTx, minTy, maxTy,
    );
    drawModularLayer(
      ctx, settlement.modularTiles, settlement.modularRooms, state.selectedModularRoomId,
      calendar.season, this.zoom, this.elapsedSec, minTx, maxTx, minTy, maxTy,
      settlement.pfalzSeat?.seatRoomId ?? null,
    );
    drawCommunityRitesAndGraves(ctx, settlement, this.elapsedSec, minTx, maxTx, minTy, maxTy);
    drawActiveMerchants(ctx, map, settlement, this.elapsedSec);
    this.villagerRenderer.drawVillagers(
      ctx, map, settlement, selectedVillagerId,
      this.buildingRenderer.getRoofAlphas(), this.elapsedSec, simTimeSec, this.zoom, minTx, maxTx, minTy, maxTy,
    );
    drawVillagerSpeechBarks(ctx, settlement, calendar.season, this.zoom, state.speed, this.elapsedSec, state.showVillagerBarks);
    drawRaidCombat(ctx, settlement, this.elapsedSec, simTimeSec, minTx, maxTx, minTy, maxTy);
    drawWorldDisasterEffects(ctx, map, settlement, simTimeSec, minTx, maxTx, minTy, maxTy);
    drawSquadBanners(ctx, map, settlement, state.bannerPlacementSquadId, this.hoveredTile, this.elapsedSec, this.zoom);

    if (buildPlacement.typeId) {
      this.buildingRenderer.drawPlacementGhost(ctx, map, settlement, buildPlacement, this.zoom, this.elapsedSec);
    }
    drawModularPreview(ctx, state.activeModularTool, state.modularPreviewTiles);
    const terrainHover = !buildPlacement.typeId && this.hoveredTile && !getBuildingAtTile(settlement.buildings, this.hoveredTile.x, this.hoveredTile.y) ? this.hoveredTile : null;
    drawTileSelection(ctx, selectedTile, terrainHover, this.zoom);
    ctx.strokeStyle = 'rgba(199, 148, 67, 0.35)';
    ctx.lineWidth = 2 / this.zoom;
    ctx.strokeRect(0, 0, worldW, worldH);
    ctx.restore();
    drawDayNightAndWeatherOverlay(ctx, settlement, calendar.season, liveCal.dayProgress, simTimeSec, this.viewWidth, this.viewHeight, this.camX, this.camY, this.zoom);
  }
}
