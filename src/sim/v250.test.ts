import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { WORLD_ART_ASSETS, WORLD_ART_BY_KEY } from '../data/worldArtConfig';
import { APP_VERSION, CAMERA_CONFIG } from '../data/worldConfig';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';

test('v2.5.0: APP_VERSION is v2.5.1 and CAMERA_CONFIG.defaultZoom shows roofs cleanly (1.15)', () => {
  assert.equal(APP_VERSION, 'v2.5.1');
  assert.equal(CAMERA_CONFIG.defaultZoom, 1.15);
});

test('v2.5.0: WORLD_ART_ASSETS defines base 10+ unique assets and all files exist in public/world/ under budget', () => {
  assert.ok(WORLD_ART_ASSETS.length >= 10);
  const seenKeys = new Set<string>();
  const patterns = WORLD_ART_ASSETS.filter((a) => a.type === 'pattern');
  const sprites = WORLD_ART_ASSETS.filter((a) => a.type === 'sprite');
  assert.ok(patterns.length >= 7);
  assert.ok(sprites.length >= 3);

  for (const asset of WORLD_ART_ASSETS) {
    assert.equal(seenKeys.has(asset.key), false, `duplicate key ${asset.key}`);
    seenKeys.add(asset.key);
    assert.equal(WORLD_ART_BY_KEY[asset.key].path, asset.path);
    assert.ok(asset.path.startsWith('/world/'), `unexpected path ${asset.path}`);
    assert.ok(asset.tileScale > 0);

    const diskPath = path.join(process.cwd(), 'public', asset.path);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 0, `empty asset file ${diskPath}`);
    if (asset.path.endsWith('.webp')) {
      assert.ok(stat.size <= 90 * 1024, `WebP ${asset.path} (${stat.size} B) exceeds 90 KB`);
    }
  }
});

test('v2.5.0: legacy v2.4.0 / v0.8.3 saves migrate cleanly without losing villagers, buildings, or dynasty', () => {
  const engine = new SimulationEngine(1, generateMap('river_valley', 2501));
  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  const sRaw = raw.settlement as Record<string, unknown>;
  delete sRaw.titheMode;
  delete sRaw.animals;
  delete raw.biomeId;

  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated !== null);
  assert.equal(migrated.settlement.villagers.length, engine.getSettlement().villagers.length);
  assert.equal(migrated.settlement.buildings.length, engine.getSettlement().buildings.length);
  assert.equal(migrated.settlement.dynasty?.ruler.name, engine.getSettlement().dynasty?.ruler.name);
});
