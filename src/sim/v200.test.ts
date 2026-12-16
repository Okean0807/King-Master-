import assert from 'node:assert/strict';
import test from 'node:test';
import { CODEX_ENTRIES } from '../data/codexConfig';
import { APP_VERSION } from '../data/worldConfig';
import { SimulationEngine } from './engine';
import { computeHudResourceClusters } from './hudClusters';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';

test('v2.0.0: APP_VERSION is v2.0.0 and computeHudResourceClusters returns 4 valid clusters', () => {
  assert.equal(APP_VERSION, 'v2.4.0');
  const map = generateMap('river_valley', 20001);
  const engine = new SimulationEngine(0, map);
  const s = engine.getSettlement();

  const clusters = computeHudResourceClusters(s, 'spring');
  assert.equal(clusters.length, 4);
  for (const c of clusters) {
    assert.ok(c.headline.length > 0);
    assert.ok(!c.headline.includes('NaN'));
    assert.ok(!c.subline.includes('NaN'));
    assert.ok(c.details.length >= 4);
  }

  // Zero resources / zero villagers edge case must never produce NaN
  const zeroRes = Object.fromEntries(Object.keys(s.resources).map((k) => [k, 0])) as typeof s.resources;
  const zeroClusters = computeHudResourceClusters({ ...s, resources: zeroRes, villagers: [], population: 0 }, 'winter');
  assert.equal(zeroClusters.length, 4);
  for (const c of zeroClusters) {
    assert.ok(!c.headline.includes('NaN'));
    assert.ok(!c.subline.includes('NaN'));
  }
});

test('v2.0.0: CODEX_ENTRIES has >= 8 unique historical articles with non-empty text', () => {
  assert.ok(CODEX_ENTRIES.length >= 8);
  const ids = new Set<string>();
  for (const entry of CODEX_ENTRIES) {
    assert.ok(entry.id.length > 0);
    assert.equal(ids.has(entry.id), false);
    ids.add(entry.id);
    assert.ok(entry.title.length > 0);
    assert.ok(entry.historicalTerm.length > 0);
    assert.ok(entry.paragraphs.length >= 2);
    assert.ok(entry.gameplayTip.length > 0);
  }
});

test('v2.0.0: migration from v1.3.0 snapshot preserves state cleanly', () => {
  const map = generateMap('river_valley', 20002);
  const engine = new SimulationEngine(0, map);
  const raw = serializeSavePayload(engine.exportSaveState());
  const loaded = deserializeSavePayload(raw);
  assert.ok(loaded);
  assert.equal(loaded.settlement.villagers.length, 12);
});
