import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUDIO_STORAGE_KEY,
  SoundEngine,
  type AudioSettings,
  type AudioStorageLike,
  type SoundEventId,
} from '../audio/soundEngine';
import { APP_VERSION } from '../data/worldConfig';
import { useGameStore } from '../store/gameStore';
import { deserializeSavePayload, serializeSavePayload } from './persistence';

function createMemoryStorage(): AudioStorageLike & { readonly dump: Record<string, string> } {
  const dump: Record<string, string> = {};
  return {
    dump,
    getItem: (key) => (key in dump ? dump[key] : null),
    setItem: (key, value) => {
      dump[key] = value;
    },
  };
}

test('v0.6.1: SoundEngine headless graceful fallback, mute/volume persistence, and clean New Settlement reset', () => {
  assert.equal(APP_VERSION, 'v1.2.3');

  // 1. Graceful fallback in headless Node environment without AudioContext
  const mem = createMemoryStorage();
  const engine = new SoundEngine(mem);
  assert.equal(engine.isAudioAvailable(), false);
  assert.equal(engine.unlock(), false);

  const events: readonly SoundEventId[] = [
    'uiClick',
    'buildPlace',
    'buildComplete',
    'coinTrade',
    'raidHorn',
    'combatClash',
    'seasonChange',
    'eventBell',
  ];
  for (const ev of events) {
    assert.equal(engine.play(ev), false);
  }

  // 2. Persistence of mute & volume settings + subscriber cleanup
  const seen: AudioSettings[] = [];
  const unsub = engine.subscribe((next) => seen.push(next));

  engine.setVolume(0.8);
  assert.equal(engine.getSettings().volume, 0.8);
  assert.equal(engine.getSettings().muted, false);

  engine.setMuted(true);
  assert.equal(engine.getSettings().muted, true);
  assert.ok(mem.dump[AUDIO_STORAGE_KEY]);

  const reloaded = new SoundEngine(mem);
  assert.equal(reloaded.getSettings().muted, true);
  assert.equal(reloaded.getSettings().volume, 0.8);

  // Positive volume unmutes and clamps out-of-range values
  reloaded.setVolume(1.5);
  assert.equal(reloaded.getSettings().volume, 1);
  assert.equal(reloaded.getSettings().muted, false);

  reloaded.setVolume(0);
  assert.equal(reloaded.getSettings().volume, 0);
  assert.equal(reloaded.getSettings().muted, true);

  unsub();
  const countAfterUnsub = seen.length;
  engine.toggleMuted();
  assert.equal(seen.length, countAfterUnsub);
  engine.dispose();
  reloaded.dispose();

  // 3. Clean state reset on starting a new settlement ("Новое поселение") + raidsRepelled migration
  const store = useGameStore.getState();
  store.openChronicleModal();
  store.openStMartinsSlaughter();
  store.forceUnlockTier5();
  store.addPfennigs(500);
  store.skipDays(12);
  assert.equal(useGameStore.getState().chronicleOpen, true);
  assert.equal(useGameStore.getState().stMartinsSlaughterOpen, true);
  assert.equal(useGameStore.getState().settlement.settlementTier, 5);

  // Verify legacy v0.5.2 save payload without raidsRepelled migrates cleanly to 0
  const exported = useGameStore.getState().engine.exportSaveState();
  const legacyRaw = serializeSavePayload({
    ...exported,
    settlement: {
      ...exported.settlement,
      stats: {
        totalGrainHarvestedKg: 240,
        totalCarcassesHunted: 3,
        deathsCount: 0,
        buildingsBuiltCount: 5,
        lastDeathCause: null,
      },
    },
  });
  const migrated = deserializeSavePayload(legacyRaw);
  assert.ok(migrated);
  assert.equal(migrated.settlement.stats.raidsRepelled, 0);

  // Found a brand new settlement in Harz foothills and verify full clean reset
  store.foundNewSettlement('rocky_foothills', 1420, 'harz_foothills');
  const fresh = useGameStore.getState();
  assert.equal(fresh.phase, 'playing');
  assert.equal(fresh.biomeId, 'rocky_foothills');
  assert.equal(fresh.mapSeed, 1420);
  assert.equal(fresh.calendar.year, 1);
  assert.equal(fresh.calendar.dayOfYear, 1);
  assert.equal(fresh.calendar.totalDaysElapsed, 0);
  assert.equal(fresh.settlement.settlementTier, 1);
  assert.equal(fresh.settlement.stats.raidsRepelled, 0);
  assert.equal(fresh.chronicleOpen, false);
  assert.equal(fresh.stMartinsSlaughterOpen, false);
  assert.equal(fresh.settingsOpen, false);
  assert.equal(fresh.dynastyOpen, false);
  assert.equal(fresh.worldMapOpen, false);
  assert.equal(fresh.selectedBuildingId, null);
  assert.equal(fresh.selectedVillagerId, null);
  assert.equal(fresh.pendingZoomFactor, null);
  assert.equal(fresh.settlement.worldMap?.capitalSiteId, 'harz_foothills');
});
