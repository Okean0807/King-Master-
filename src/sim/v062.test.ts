import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ALL_SPRITE_KEYS,
  ANIMAL_SPRITE_KEYS,
  BUILDING_SPRITE_KEYS,
  TILE_SPRITE_KEYS,
  UNIT_SPRITE_KEYS,
  isValidSpriteKey,
  parseSpriteManifest,
} from '../data/spritesConfig';
import { APP_VERSION } from '../data/worldConfig';
import {
  GRAPHICS_STORAGE_KEY,
  SpriteAtlasLoader,
  type Drawable2DContext,
  type GraphicsStorageLike,
  type SpriteImageLike,
} from '../render/spriteLoader';

function createMemoryStorage(): GraphicsStorageLike & { dump(): Record<string, string> } {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    dump: () => Object.fromEntries(map.entries()),
  };
}

function createMockCtx() {
  const calls: Array<{ op: string; args: unknown[] }> = [];
  const ctx = {
    globalAlpha: 1,
    save: () => calls.push({ op: 'save', args: [] }),
    restore: () => calls.push({ op: 'restore', args: [] }),
    translate: (x: number, y: number) => calls.push({ op: 'translate', args: [x, y] }),
    rotate: (r: number) => calls.push({ op: 'rotate', args: [r] }),
    scale: (sx: number, sy: number) => calls.push({ op: 'scale', args: [sx, sy] }),
    drawImage: (...args: unknown[]) => calls.push({ op: 'drawImage', args }),
  };
  return { ctx: ctx as unknown as Drawable2DContext, calls };
}

test('v0.6.2: APP_VERSION, sprite key catalog coverage, and public/sprites/manifest.json parsing', () => {
  assert.equal(APP_VERSION, 'v1.2.6');
  assert.equal(TILE_SPRITE_KEYS.length, 7);
  assert.equal(BUILDING_SPRITE_KEYS.length, 35);
  assert.ok(UNIT_SPRITE_KEYS.length >= 20);
  assert.equal(ANIMAL_SPRITE_KEYS.length, 9);
  assert.equal(
    ALL_SPRITE_KEYS.length,
    TILE_SPRITE_KEYS.length +
      BUILDING_SPRITE_KEYS.length +
      UNIT_SPRITE_KEYS.length +
      ANIMAL_SPRITE_KEYS.length,
  );
  assert.equal(isValidSpriteKey('building:pfalz'), true);
  assert.equal(isValidSpriteKey('unit:helmet:iron'), true);
  assert.equal(isValidSpriteKey('animal:dog_war'), true);
  assert.equal(isValidSpriteKey('tile:unknown'), false);

  const manifestPath = path.resolve(process.cwd(), 'public/sprites/manifest.json');
  assert.equal(fs.existsSync(manifestPath), true);
  const rawDisk: unknown = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  const diskParsed = parseSpriteManifest(rawDisk);
  assert.equal(diskParsed.version, 1);
  assert.equal(diskParsed.entries.length, 0);
  assert.equal(diskParsed.ignoredCount, 0);

  const mixed = parseSpriteManifest({
    version: 2,
    sprites: {
      'tile:meadow': 'tiles/meadow.png',
      'building:langhaus': '/sprites/buildings/langhaus.png',
      'unit:armor:chainmail': 'units/chainmail.png',
      'animal:cow': 'animals/cow.png',
      'invalid:key': 'foo.png',
      'tile:road': '   ',
    },
  });
  assert.equal(mixed.version, 2);
  assert.equal(mixed.entries.length, 4);
  assert.equal(mixed.ignoredCount, 2);
});

test('v0.6.2: SpriteAtlasLoader headless safe fallback on empty/missing manifest without Image', async () => {
  const storage = createMemoryStorage();
  const emptyLoader = new SpriteAtlasLoader({
    storage,
    fetchFn: async () => ({ ok: true, json: async () => ({ version: 1, sprites: {} }) }),
    imageFactory: null,
  });
  const countEmpty = await emptyLoader.loadManifest();
  assert.equal(countEmpty, 0);
  assert.equal(emptyLoader.getSnapshot().manifestLoaded, true);
  assert.equal(emptyLoader.getSnapshot().loadedCount, 0);

  const missingLoader = new SpriteAtlasLoader({
    storage,
    fetchFn: async () => ({ ok: false, json: async () => ({}) }),
    imageFactory: null,
  });
  const countMissing = await missingLoader.loadManifest('/sprites/missing.json');
  assert.equal(countMissing, 0);
  assert.equal(missingLoader.getSnapshot().manifestLoaded, true);

  const { ctx, calls } = createMockCtx();
  let fallbackCalls = 0;
  const drew = missingLoader.drawSpriteOrFallback(
    ctx,
    'building:langhaus',
    0,
    0,
    160,
    96,
    () => {
      fallbackCalls += 1;
    },
  );
  assert.equal(drew, false);
  assert.equal(fallbackCalls, 1);
  assert.equal(calls.length, 0);
});

test('v0.6.2: SpriteAtlasLoader loads manifest PNGs, draws with orientation, toggles mode & persists to storage', async () => {
  const storage = createMemoryStorage();
  const loadedUrls: string[] = [];

  const loader = new SpriteAtlasLoader({
    storage,
    fetchFn: async () => ({
      ok: true,
      json: async () => ({
        version: 1,
        sprites: {
          'tile:meadow': 'tiles/meadow.png',
          'building:langhaus': 'buildings/langhaus.png',
        },
      }),
    }),
    imageFactory: () => {
      const img: SpriteImageLike = {
        complete: true,
        naturalWidth: 64,
        naturalHeight: 64,
        src: '',
      };
      return new Proxy(img, {
        set(target, prop, value) {
          if (prop === 'src' && typeof value === 'string') {
            loadedUrls.push(value);
          }
          (target as unknown as Record<PropertyKey, unknown>)[prop] = value;
          return true;
        },
      });
    },
  });

  let notifyCount = 0;
  const unsub = loader.subscribe(() => {
    notifyCount += 1;
  });

  const loaded = await loader.loadManifest();
  assert.equal(loaded, 2);
  assert.deepEqual(loadedUrls, ['/sprites/tiles/meadow.png', '/sprites/buildings/langhaus.png']);
  assert.equal(loader.hasLoadedCategory('tiles'), true);
  assert.equal(loader.hasLoadedCategory('buildings'), true);
  assert.equal(loader.hasLoadedCategory('units'), false);
  assert.ok(notifyCount >= 1);

  const { ctx, calls } = createMockCtx();
  let fallbackCount = 0;
  const drewVert = loader.drawSpriteOrFallback(
    ctx,
    'building:langhaus',
    32,
    64,
    96,
    160,
    () => {
      fallbackCount += 1;
    },
    { orientation: 'vertical' },
  );
  assert.equal(drewVert, true);
  assert.equal(fallbackCount, 0);
  assert.equal(calls.some((c) => c.op === 'rotate'), true);
  assert.equal(calls.some((c) => c.op === 'drawImage'), true);

  // Switching to procedural mode forces fallback and persists to storage
  loader.toggleUsePngSprites();
  assert.equal(loader.isUsePngSprites(), false);
  assert.equal(loader.hasLoadedCategory('tiles'), false);
  assert.equal(storage.dump()[GRAPHICS_STORAGE_KEY], JSON.stringify({ usePngSprites: false }));

  const drewAfterToggle = loader.drawSpriteOrFallback(
    ctx,
    'building:langhaus',
    0,
    0,
    160,
    96,
    () => {
      fallbackCount += 1;
    },
  );
  assert.equal(drewAfterToggle, false);
  assert.equal(fallbackCount, 1);

  // Restoring from storage preserves procedural preference
  const restored = new SpriteAtlasLoader({ storage, fetchFn: null, imageFactory: null });
  assert.equal(restored.isUsePngSprites(), false);

  const beforeUnsub = notifyCount;
  unsub();
  loader.setUsePngSprites(true);
  assert.equal(notifyCount, beforeUnsub);
});
