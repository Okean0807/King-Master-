import {
  getSpriteCategory,
  parseSpriteManifest,
  type SpriteCategory,
  type SpriteKey,
} from '../data/spritesConfig';

export const GRAPHICS_STORAGE_KEY = 'king-master-graphics-v1';
export const DEFAULT_SPRITE_MANIFEST_URL = '/sprites/manifest.json';

export type SpriteOrientation = 'horizontal' | 'vertical';

export interface GraphicsStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SpriteImageLike {
  readonly complete?: boolean;
  readonly naturalWidth?: number;
  readonly naturalHeight?: number;
  onload?: ((ev?: unknown) => unknown) | null;
  onerror?: ((ev?: unknown) => unknown) | null;
  src: string;
}

export interface SpriteFetchResponseLike {
  readonly ok: boolean;
  json(): Promise<unknown>;
}

export type SpriteFetchFn = (url: string) => Promise<SpriteFetchResponseLike>;
export type SpriteImageFactory = () => SpriteImageLike;

export interface SpriteAtlasSnapshot {
  readonly usePngSprites: boolean;
  readonly loadedCount: number;
  readonly manifestCount: number;
  readonly loading: boolean;
  readonly manifestLoaded: boolean;
  readonly version: number;
}

export interface DrawSpriteOptions {
  readonly orientation?: SpriteOrientation;
  readonly rotationRad?: number;
  readonly flipX?: boolean;
  readonly alpha?: number;
}

type AtlasListener = () => void;

export type Drawable2DContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

function getDefaultStorage(): GraphicsStorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function getDefaultFetch(): SpriteFetchFn | null {
  return typeof fetch === 'function' ? (url: string) => fetch(url) : null;
}

function getDefaultImageFactory(): SpriteImageFactory | null {
  return typeof Image === 'function' ? () => new Image() as unknown as SpriteImageLike : null;
}

function normalizeSpriteUrl(rawPath: string): string {
  if (
    rawPath.startsWith('/') ||
    rawPath.startsWith('http://') ||
    rawPath.startsWith('https://') ||
    rawPath.startsWith('data:')
  ) {
    return rawPath;
  }
  return `/sprites/${rawPath.replace(/^\.?\//, '')}`;
}

export class SpriteAtlasLoader {
  private readonly sprites = new Map<SpriteKey, SpriteImageLike>();
  private readonly categoryCounts: Record<SpriteCategory, number> = {
    tiles: 0,
    buildings: 0,
    units: 0,
    animals: 0,
  };
  private readonly listeners = new Set<AtlasListener>();
  private readonly storage: GraphicsStorageLike | null;
  private readonly fetchFn: SpriteFetchFn | null;
  private readonly imageFactory: SpriteImageFactory | null;

  private usePngSprites = true;
  private manifestCount = 0;
  private loading = false;
  private manifestLoaded = false;
  private version = 0;
  private inflight: Promise<number> | null = null;
  private cachedSnapshot: SpriteAtlasSnapshot;

  public constructor(opts?: {
    storage?: GraphicsStorageLike | null;
    fetchFn?: SpriteFetchFn | null;
    imageFactory?: SpriteImageFactory | null;
  }) {
    this.storage = opts?.storage !== undefined ? opts.storage : getDefaultStorage();
    this.fetchFn = opts?.fetchFn !== undefined ? opts.fetchFn : getDefaultFetch();
    this.imageFactory = opts?.imageFactory !== undefined ? opts.imageFactory : getDefaultImageFactory();
    this.restoreSettings();
    this.cachedSnapshot = this.buildSnapshot();
  }

  public getSnapshot(): SpriteAtlasSnapshot { return this.cachedSnapshot; }
  public isUsePngSprites(): boolean { return this.usePngSprites; }
  public getLoadedCount(): number { return this.sprites.size; }

  public hasLoadedCategory(category: SpriteCategory): boolean {
    return this.usePngSprites && this.categoryCounts[category] > 0;
  }

  public getSprite(key: SpriteKey): SpriteImageLike | null {
    if (!this.usePngSprites) return null;
    const img = this.sprites.get(key);
    if (!img) return null;
    if (img.complete === false || (img.naturalWidth !== undefined && img.naturalWidth <= 0)) {
      return null;
    }
    return img;
  }

  public registerLoadedImage(key: SpriteKey, image: SpriteImageLike): void {
    this.storeSprite(key, image);
    this.bumpAndNotify();
  }

  public setUsePngSprites(enabled: boolean): void {
    if (this.usePngSprites === enabled) return;
    this.usePngSprites = enabled;
    this.persistSettings();
    this.bumpAndNotify();
  }

  public toggleUsePngSprites(): void {
    this.setUsePngSprites(!this.usePngSprites);
  }

  public subscribe(listener: AtlasListener): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  public async loadManifest(url: string = DEFAULT_SPRITE_MANIFEST_URL): Promise<number> {
    if (this.inflight) return this.inflight;
    this.inflight = this.runManifestLoad(url).finally(() => { this.inflight = null; });
    return this.inflight;
  }

  private storeSprite(key: SpriteKey, img: SpriteImageLike): void {
    if (!this.sprites.has(key)) {
      this.categoryCounts[getSpriteCategory(key)] += 1;
    }
    this.sprites.set(key, img);
  }

  private async runManifestLoad(url: string): Promise<number> {
    if (!this.fetchFn) {
      this.manifestLoaded = true;
      this.loading = false;
      this.bumpAndNotify();
      return this.sprites.size;
    }

    this.loading = true;
    this.bumpAndNotify();
    try {
      const response = await this.fetchFn(url);
      if (!response.ok) {
        this.manifestCount = 0;
        this.manifestLoaded = true;
        return this.sprites.size;
      }
      const parsed = parseSpriteManifest(await response.json());
      this.manifestCount = parsed.entries.length;
      this.manifestLoaded = true;
      if (parsed.entries.length === 0 || !this.imageFactory) return this.sprites.size;

      const imageFactory = this.imageFactory;
      await Promise.all(
        parsed.entries.map(([key, path]) => this.loadSingleSprite(key, normalizeSpriteUrl(path), imageFactory)),
      );
      return this.sprites.size;
    } catch {
      this.manifestLoaded = true;
      return this.sprites.size;
    } finally {
      this.loading = false;
      this.bumpAndNotify();
    }
  }

  private loadSingleSprite(key: SpriteKey, url: string, imageFactory: SpriteImageFactory): Promise<void> {
    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      try {
        const img = imageFactory();
        img.onload = () => {
          if (img.naturalWidth === undefined || img.naturalWidth > 0) this.storeSprite(key, img);
          done();
        };
        img.onerror = () => done();
        img.src = url;
        if (img.complete && (img.naturalWidth === undefined || img.naturalWidth > 0)) {
          this.storeSprite(key, img);
          done();
        }
      } catch {
        done();
      }
    });
  }

  public drawSpriteOrFallback(
    ctx: Drawable2DContext,
    key: SpriteKey,
    x: number,
    y: number,
    w: number,
    h: number,
    fallbackFn: () => void,
    opts?: DrawSpriteOptions,
  ): boolean {
    const img = this.getSprite(key);
    if (!img) {
      fallbackFn();
      return false;
    }

    const alpha = opts?.alpha ?? 1;
    const flipX = Boolean(opts?.flipX);
    const rot = (opts?.rotationRad ?? 0) + (opts?.orientation === 'vertical' ? Math.PI * 0.5 : 0);
    if (alpha === 1 && !flipX && rot === 0) {
      ctx.drawImage(img as CanvasImageSource, x, y, w, h);
      return true;
    }

    ctx.save();
    if (alpha !== 1) ctx.globalAlpha *= alpha;
    if (flipX || rot !== 0) {
      ctx.translate(x + w * 0.5, y + h * 0.5);
      if (rot !== 0) ctx.rotate(rot);
      if (flipX) ctx.scale(-1, 1);
      if (opts?.orientation === 'vertical' && (opts?.rotationRad ?? 0) === 0) {
        ctx.drawImage(img as CanvasImageSource, -h * 0.5, -w * 0.5, h, w);
      } else {
        ctx.drawImage(img as CanvasImageSource, -w * 0.5, -h * 0.5, w, h);
      }
    } else {
      ctx.drawImage(img as CanvasImageSource, x, y, w, h);
    }
    ctx.restore();
    return true;
  }

  private restoreSettings(): void {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(GRAPHICS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { usePngSprites?: unknown };
      if (typeof parsed.usePngSprites === 'boolean') this.usePngSprites = parsed.usePngSprites;
    } catch {
      // Ignore malformed storage entry
    }
  }

  private persistSettings(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify({ usePngSprites: this.usePngSprites }));
    } catch {
      // Ignore storage write errors
    }
  }

  private buildSnapshot(): SpriteAtlasSnapshot {
    return {
      usePngSprites: this.usePngSprites,
      loadedCount: this.sprites.size,
      manifestCount: this.manifestCount,
      loading: this.loading,
      manifestLoaded: this.manifestLoaded,
      version: this.version,
    };
  }

  private bumpAndNotify(): void {
    this.version += 1;
    this.cachedSnapshot = this.buildSnapshot();
    for (const listener of this.listeners) listener();
  }
}

export const spriteAtlas = new SpriteAtlasLoader();

export function drawSpriteOrFallback(
  ctx: Drawable2DContext,
  key: SpriteKey,
  x: number,
  y: number,
  w: number,
  h: number,
  fallbackFn: () => void,
  opts?: DrawSpriteOptions,
): boolean {
  return spriteAtlas.drawSpriteOrFallback(ctx, key, x, y, w, h, fallbackFn, opts);
}
