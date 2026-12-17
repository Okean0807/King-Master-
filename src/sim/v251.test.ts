import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { WORLD_ART_ASSETS, WORLD_ART_BY_KEY, type WorldArtKey } from '../data/worldArtConfig';
import { APP_VERSION } from '../data/worldConfig';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';

const V251_KEYS: readonly WorldArtKey[] = [
  'terrain-water',
  'terrain-crop',
  'prop-hearth',
  'prop-bed',
  'prop-table',
  'prop-forge',
  'prop-throne',
  'prop-barrels',
  'prop-longboat',
  'prop-tent',
];

test('v2.5.1: APP_VERSION is v2.5.1 and WORLD_ART_ASSETS exposes full 20-asset pack (9 patterns + 11 sprites)', () => {
  assert.equal(APP_VERSION, 'v2.5.1');
  assert.equal(WORLD_ART_ASSETS.length, 20);
  const patterns = WORLD_ART_ASSETS.filter((a) => a.type === 'pattern');
  const sprites = WORLD_ART_ASSETS.filter((a) => a.type === 'sprite');
  assert.equal(patterns.length, 9);
  assert.equal(sprites.length, 11);

  const seen = new Set<string>();
  for (const asset of WORLD_ART_ASSETS) {
    assert.equal(seen.has(asset.key), false, `duplicate world art key: ${asset.key}`);
    seen.add(asset.key);
    assert.equal(WORLD_ART_BY_KEY[asset.key].path, asset.path);
  }
});

test('v2.5.1: all 10 new world art assets and 20 total files exist on disk in public/world/ within budget', () => {
  const worldDir = path.join(process.cwd(), 'public', 'world');
  const files = fs.readdirSync(worldDir).filter((f) => !f.startsWith('.'));
  assert.equal(files.length, 20);

  for (const key of V251_KEYS) {
    const asset = WORLD_ART_BY_KEY[key];
    assert.ok(asset, `missing key ${key}`);
    const fullPath = path.join(process.cwd(), 'public', asset.path);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 0, `empty asset ${asset.path}`);
    if (asset.path.endsWith('.webp')) {
      assert.ok(stat.size <= 90 * 1024, `${asset.path} (${stat.size} B) exceeds 90 KB`);
    }
  }
});

test('v2.5.1: v2.5.0 saves migrate cleanly without losing villagers, buildings, resources, or dynasty', () => {
  const engine = new SimulationEngine(1, generateMap('river_valley', 2510));
  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  raw.appVersion = 'v2.5.0';

  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated !== null);
  assert.equal(migrated.settlement.villagers.length, engine.getSettlement().villagers.length);
  assert.equal(migrated.settlement.buildings.length, engine.getSettlement().buildings.length);
  assert.equal(migrated.settlement.resources.grain, engine.getSettlement().resources.grain);
  assert.equal(migrated.settlement.dynasty?.ruler.name, engine.getSettlement().dynasty?.ruler.name);
});
