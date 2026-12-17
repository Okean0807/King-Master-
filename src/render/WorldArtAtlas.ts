import { WORLD_ART_ASSETS, WORLD_ART_BY_KEY, type WorldArtKey } from '../data/worldArtConfig';
import { TILE_SIZE } from '../data/worldConfig';

export type WorldRenderContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

type WorldArtListener = () => void;

class WorldArtAtlasLoader {
  private readonly images = new Map<WorldArtKey, HTMLImageElement>();
  private readonly patternCache = new WeakMap<WorldRenderContext, Map<string, CanvasPattern>>();
  private readonly listeners = new Set<WorldArtListener>();
  private readonly batchListeners = new Set<WorldArtListener>();
  private started = false;
  private settledCount = 0;
  private batchCompleted = false;

  public ensureStarted(): void {
    if (this.started) return;
    this.started = true;
    if (typeof Image !== 'function') {
      this.batchCompleted = true;
      return;
    }

    for (const asset of WORLD_ART_ASSETS) {
      if (asset.type === 'pattern' || asset.type === 'sprite') {
        this.loadSingle(asset.key, asset.path);
      }
    }
  }

  private loadSingle(key: WorldArtKey, path: string): void {
    let settled = false;
    const finish = (loadedImg: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      if (loadedImg && loadedImg.naturalWidth > 0) {
        this.images.set(key, loadedImg);
      }
      this.settledCount += 1;
      for (const fn of this.listeners) fn();
      if (this.settledCount >= WORLD_ART_ASSETS.length && !this.batchCompleted) {
        this.batchCompleted = true;
        for (const fn of this.batchListeners) fn();
      }
    };

    try {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => finish(img);
      img.onerror = () => finish(null);
      img.src = path;
      if (img.complete && img.naturalWidth > 0) {
        finish(img);
      }
    } catch {
      finish(null);
    }
  }

  public getLoadedCount(): number {
    return this.images.size;
  }

  public getTotalCount(): number {
    return WORLD_ART_ASSETS.length;
  }

  public isBatchCompleted(): boolean {
    return this.batchCompleted;
  }

  public getWorldSprite(key: WorldArtKey): HTMLImageElement | null {
    this.ensureStarted();
    const img = this.images.get(key);
    if (!img || !img.complete || img.naturalWidth <= 0) return null;
    return img;
  }

  public getWorldPattern(
    ctx: WorldRenderContext,
    key: WorldArtKey,
    tileSize: number = TILE_SIZE,
  ): CanvasPattern | null {
    this.ensureStarted();
    const img = this.images.get(key);
    if (!img || !img.complete || img.naturalWidth <= 0) return null;

    let ctxMap = this.patternCache.get(ctx);
    if (!ctxMap) {
      ctxMap = new Map<string, CanvasPattern>();
      this.patternCache.set(ctx, ctxMap);
    }
    const cacheKey = `${key}:${tileSize}`;
    const existing = ctxMap.get(cacheKey);
    if (existing) return existing;

    const pattern = ctx.createPattern(img, 'repeat');
    if (!pattern) return null;

    const cfg = WORLD_ART_BY_KEY[key];
    const targetSpanPx = tileSize * cfg.tileScale;
    const scale = targetSpanPx / Math.max(1, img.naturalWidth);
    if (typeof DOMMatrix === 'function' && typeof pattern.setTransform === 'function') {
      pattern.setTransform(new DOMMatrix().scale(scale, scale));
    }
    ctxMap.set(cacheKey, pattern);
    return pattern;
  }

  public subscribe(listener: WorldArtListener): () => void {
    this.ensureStarted();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public onWorldArtLoaded(listener: WorldArtListener): () => void {
    this.ensureStarted();
    this.batchListeners.add(listener);
    if (this.batchCompleted && this.images.size > 0) {
      listener();
    }
    return () => {
      this.batchListeners.delete(listener);
    };
  }
}

export const worldArtAtlas = new WorldArtAtlasLoader();

export function getWorldPattern(
  ctx: WorldRenderContext,
  key: WorldArtKey,
  tileSize: number = TILE_SIZE,
): CanvasPattern | null {
  return worldArtAtlas.getWorldPattern(ctx, key, tileSize);
}

export function getWorldSprite(key: WorldArtKey): HTMLImageElement | null {
  return worldArtAtlas.getWorldSprite(key);
}

export function onWorldArtLoaded(listener: WorldArtListener): () => void {
  return worldArtAtlas.onWorldArtLoaded(listener);
}
