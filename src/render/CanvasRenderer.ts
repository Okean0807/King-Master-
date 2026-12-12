import {
  CAMERA_CONFIG,
  SEASON_PALETTES,
  TILE_SIZE,
} from '../data/worldConfig';
import type { TileCoord } from '../sim/mapGen';
import { useGameStore } from '../store/gameStore';
import { CameraInputController, type CameraInputTarget } from './cameraInput';
import { getOrBakeTerrainCanvas } from './terrainBaker';
import {
  drawLandmarksAndSelection,
  drawRiverRipples,
} from './worldPropsPainter';

export class CanvasRenderer implements CameraInputTarget {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;
  private readonly input: CameraInputController;

  private viewWidth = 1;
  private viewHeight = 1;
  private dpr = 1;
  private camX: number;
  private camY: number;
  private zoom: number = CAMERA_CONFIG.defaultZoom;
  private hoveredTile: TileCoord | null = null;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private elapsedSec = 0;
  private lastCameraSeq = -1;
  private needsRender = true;
  private lastRenderTime = -1;
  private lastRenderedSeason = '';
  private lastSelectedKey = '';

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
    this.startLoop();
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    this.input.destroy();
  }

  public getZoom(): number {
    return this.zoom;
  }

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

  public zoomAtScreenPoint(nextZoom: number, screenX: number, screenY: number): void {
    const clamped = Math.max(
      CAMERA_CONFIG.minZoom,
      Math.min(CAMERA_CONFIG.maxZoom, nextZoom),
    );
    const worldBeforeX = (screenX - this.viewWidth * 0.5) / this.zoom + this.camX;
    const worldBeforeY = (screenY - this.viewHeight * 0.5) / this.zoom + this.camY;

    this.zoom = clamped;
    this.camX = worldBeforeX - (screenX - this.viewWidth * 0.5) / this.zoom;
    this.camY = worldBeforeY - (screenY - this.viewHeight * 0.5) / this.zoom;
    this.clampCamera();
    this.needsRender = true;
    useGameStore.getState().syncZoom(this.zoom);
  }

  public screenToTile(clientX: number, clientY: number): TileCoord | null {
    const { map } = useGameStore.getState();
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - this.viewWidth * 0.5) / this.zoom + this.camX;
    const wy = (sy - this.viewHeight * 0.5) / this.zoom + this.camY;
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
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
      this.zoom = 1.15;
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

      const selectedKey = store.selectedTile
        ? `${store.selectedTile.x},${store.selectedTile.y}`
        : '';
      if (
        store.calendar.season !== this.lastRenderedSeason ||
        selectedKey !== this.lastSelectedKey
      ) {
        this.needsRender = true;
      }

      const palette = SEASON_PALETTES[store.calendar.season];
      if (!palette.isRiverFrozen && this.elapsedSec - this.lastRenderTime >= 0.14) {
        this.needsRender = true;
      }

      if (this.needsRender) {
        this.render();
        this.needsRender = false;
        this.lastRenderTime = this.elapsedSec;
        this.lastRenderedSeason = store.calendar.season;
        this.lastSelectedKey = selectedKey;
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private render(): void {
    const { map, calendar, selectedTile } = useGameStore.getState();
    const palette = SEASON_PALETTES[calendar.season];
    const terrainSurface = getOrBakeTerrainCanvas(map, calendar.season);
    const ctx = this.ctx;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = palette.snowDust > 0 ? '#1b232a' : '#181410';
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    ctx.save();
    ctx.translate(this.viewWidth * 0.5, this.viewHeight * 0.5);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    // Strict frustum culling: blit only the visible fragment of the cached OffscreenCanvas
    const worldW = map.width * TILE_SIZE;
    const worldH = map.height * TILE_SIZE;
    const halfW = this.viewWidth / (2 * this.zoom);
    const halfH = this.viewHeight / (2 * this.zoom);

    const sx = Math.max(0, Math.floor(this.camX - halfW));
    const sy = Math.max(0, Math.floor(this.camY - halfH));
    const ex = Math.min(worldW, Math.ceil(this.camX + halfW));
    const ey = Math.min(worldH, Math.ceil(this.camY + halfH));
    const sw = ex - sx;
    const sh = ey - sy;

    if (sw > 0 && sh > 0) {
      ctx.drawImage(terrainSurface, sx, sy, sw, sh, sx, sy, sw, sh);
    }

    const minTx = Math.max(0, Math.floor(sx / TILE_SIZE));
    const maxTx = Math.min(map.width - 1, Math.ceil(ex / TILE_SIZE));
    const minTy = Math.max(0, Math.floor(sy / TILE_SIZE));
    const maxTy = Math.min(map.height - 1, Math.ceil(ey / TILE_SIZE));

    // Lightweight river ripples strictly inside visible frustum
    drawRiverRipples(
      ctx,
      map,
      palette,
      minTx,
      maxTx,
      minTy,
      maxTy,
      this.elapsedSec,
      this.zoom,
    );

    // Subtle tactical grid when zoomed close
    if (this.zoom >= 1.85) {
      const alpha = Math.min(0.14, (this.zoom - 1.85) * 0.07 + 0.04);
      ctx.strokeStyle = `rgba(24, 20, 14, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1 / this.zoom;
      ctx.beginPath();
      for (let tx = minTx; tx <= maxTx + 1; tx += 1) {
        const x = tx * TILE_SIZE;
        ctx.moveTo(x, minTy * TILE_SIZE);
        ctx.lineTo(x, (maxTy + 1) * TILE_SIZE);
      }
      for (let ty = minTy; ty <= maxTy + 1; ty += 1) {
        const y = ty * TILE_SIZE;
        ctx.moveTo(minTx * TILE_SIZE, y);
        ctx.lineTo((maxTx + 1) * TILE_SIZE, y);
      }
      ctx.stroke();
    }

    drawLandmarksAndSelection(ctx, map, selectedTile, this.hoveredTile, this.zoom);

    ctx.strokeStyle = 'rgba(199, 148, 67, 0.35)';
    ctx.lineWidth = 2 / this.zoom;
    ctx.strokeRect(0, 0, worldW, worldH);

    ctx.restore();
  }
}
