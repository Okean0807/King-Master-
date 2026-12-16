import { CAMERA_CONFIG, TILE_SIZE } from '../data/worldConfig';
import type { TileCoord } from '../sim/mapGen';
import { getBuildingAtTile } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';
import { computeModularDragPreview, tryPickModularRoomAtTile } from './modularInputHelper';
import { pickVillagerAtWorld } from './VillagerRenderer';

interface TouchPoint {
  x: number;
  y: number;
}

export interface CameraInputTarget {
  getZoom(): number;
  getRoofAlphas(): ReadonlyMap<string, number>;
  panByScreenDelta(dx: number, dy: number): void;
  zoomAtScreenPoint(nextZoom: number, screenX: number, screenY: number): void;
  screenToTile(clientX: number, clientY: number): TileCoord | null;
  screenToWorld(clientX: number, clientY: number): { x: number; y: number };
  setHoveredTile(tile: TileCoord | null): void;
}

export class CameraInputController {
  private readonly canvas: HTMLCanvasElement;
  private readonly target: CameraInputTarget;

  private isMouseDragging = false;
  private mouseDragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private modularDragStartTile: TileCoord | null = null;

  private readonly activeTouches = new Map<number, TouchPoint>();
  private pinchStartDist = 0;
  private pinchStartZoom: number = CAMERA_CONFIG.defaultZoom;
  private touchMoved = false;
  public readonly heldKeys = new Set<string>();

  public constructor(canvas: HTMLCanvasElement, target: CameraInputTarget) {
    this.canvas = canvas;
    this.target = target;
    this.bind();
  }

  private bind(): void {
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.onTouchEnd);
    this.canvas.addEventListener('touchcancel', this.onTouchEnd);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public destroy(): void {
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.onTouchEnd);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.activeTouches.clear();
    this.heldKeys.clear();
    this.isMouseDragging = false;
  }

  private readonly onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0 && e.button !== 1) return;
    const state = useGameStore.getState();
    if (state.phase !== 'playing') return;
    if (e.button === 0 && state.activeModularTool) {
      const tile = this.target.screenToTile(e.clientX, e.clientY);
      if (tile) {
        this.modularDragStartTile = tile;
        state.setModularPreviewTiles(computeModularDragPreview(state.activeModularTool, tile, tile));
        return;
      }
    }
    this.isMouseDragging = true;
    this.mouseDragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    const state = useGameStore.getState();
    if (state.phase !== 'playing') return;

    if (this.modularDragStartTile && state.activeModularTool) {
      const tile = this.target.screenToTile(e.clientX, e.clientY);
      if (tile) {
        state.setModularPreviewTiles(computeModularDragPreview(state.activeModularTool, this.modularDragStartTile, tile));
      }
      return;
    }

    if (this.isMouseDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      if (Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 5) {
        this.mouseDragMoved = true;
      }
      this.target.panByScreenDelta(dx, dy);
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    const tile = inside ? this.target.screenToTile(e.clientX, e.clientY) : null;
    this.target.setHoveredTile(tile);
    if (state.buildPlacement.typeId && !state.buildPlacement.pinned) {
      state.setPlacementPreviewTile(tile);
    }
  };

  private pickAtScreenPoint(clientX: number, clientY: number): void {
    const state = useGameStore.getState();
    const worldPt = this.target.screenToWorld(clientX, clientY);
    if (state.bannerPlacementSquadId) {
      state.placeSquadBanner(worldPt.x / TILE_SIZE, worldPt.y / TILE_SIZE);
      return;
    }
    const tile = this.target.screenToTile(clientX, clientY);
    if (state.activeModularTool && tile) {
      state.setModularPreviewTiles(computeModularDragPreview(state.activeModularTool, tile, tile));
      return;
    }
    if (state.buildPlacement.typeId) {
      if (tile) {
        state.pinPlacementAtTile(tile);
      }
      return;
    }
    const liveSettlement = state.engine.getSettlement();
    const villager = pickVillagerAtWorld(
      liveSettlement.villagers,
      liveSettlement.buildings,
      this.target.getRoofAlphas(),
      worldPt.x,
      worldPt.y,
      this.target.getZoom(),
    );
    if (villager) {
      state.selectVillager(villager.id);
      return;
    }
    if (!tile) {
      state.selectTile(null);
      return;
    }
    const building = getBuildingAtTile(liveSettlement.buildings, tile.x, tile.y);
    if (building) {
      state.selectBuilding(building.id);
    } else if (!tryPickModularRoomAtTile(tile)) {
      state.selectTile(tile);
    }
  }

  private readonly onMouseUp = (e: MouseEvent): void => {
    if (this.modularDragStartTile) {
      this.modularDragStartTile = null;
      return;
    }
    if (!this.isMouseDragging) return;
    this.isMouseDragging = false;
    const state = useGameStore.getState();
    if (!this.mouseDragMoved && state.phase === 'playing') {
      this.pickAtScreenPoint(e.clientX, e.clientY);
    }
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (useGameStore.getState().phase !== 'playing') return;
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    this.target.zoomAtScreenPoint(
      this.target.getZoom() * factor,
      e.clientX - rect.left,
      e.clientY - rect.top,
    );
  };

  private readonly onTouchStart = (e: TouchEvent): void => {
    if (useGameStore.getState().phase !== 'playing') return;
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      this.activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
    }
    this.touchMoved = false;
    if (this.activeTouches.size === 2) {
      const pts = Array.from(this.activeTouches.values());
      this.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.pinchStartZoom = this.target.getZoom();
    }
  };

  private readonly onTouchMove = (e: TouchEvent): void => {
    if (useGameStore.getState().phase !== 'playing') return;
    e.preventDefault();

    if (this.activeTouches.size === 1 && e.touches.length === 1) {
      const t = e.touches[0];
      const prev = this.activeTouches.get(t.identifier);
      if (prev) {
        const dx = t.clientX - prev.x;
        const dy = t.clientY - prev.y;
        if (Math.hypot(dx, dy) > 2) {
          this.touchMoved = true;
        }
        this.target.panByScreenDelta(dx, dy);
        this.activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
      return;
    }

    if (e.touches.length >= 2) {
      this.touchMoved = true;
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      this.activeTouches.set(t0.identifier, { x: t0.clientX, y: t0.clientY });
      this.activeTouches.set(t1.identifier, { x: t1.clientX, y: t1.clientY });
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      if (this.pinchStartDist > 8) {
        const rect = this.canvas.getBoundingClientRect();
        const midX = (t0.clientX + t1.clientX) * 0.5 - rect.left;
        const midY = (t0.clientY + t1.clientY) * 0.5 - rect.top;
        this.target.zoomAtScreenPoint(
          this.pinchStartZoom * (dist / this.pinchStartDist),
          midX,
          midY,
        );
      }
    }
  };

  private readonly onTouchEnd = (e: TouchEvent): void => {
    const state = useGameStore.getState();
    const wasSingle = this.activeTouches.size === 1;
    let tapPoint: TouchPoint | null = null;
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      tapPoint = this.activeTouches.get(t.identifier) ?? null;
      this.activeTouches.delete(t.identifier);
    }
    if (wasSingle && !this.touchMoved && tapPoint && state.phase === 'playing') {
      this.pickAtScreenPoint(tapPoint.x, tapPoint.y);
    }
    if (this.activeTouches.size < 2) {
      this.pinchStartDist = 0;
    }
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const state = useGameStore.getState();
    if (state.genieOpen || state.phase !== 'playing') return;

    this.heldKeys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      state.togglePause();
    } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      state.requestZoomStep('in');
    } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      state.requestZoomStep('out');
    } else if (e.code === 'KeyR' && state.buildPlacement.typeId) {
      e.preventDefault();
      state.rotatePlacement();
    } else if (e.code === 'Escape') {
      state.cancelBannerPlacement();
      state.cancelPlacement();
      state.closeMenu();
      state.closeWarehouse();
      state.selectTile(null);
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.heldKeys.clear();
    this.isMouseDragging = false;
    this.activeTouches.clear();
  };
}
