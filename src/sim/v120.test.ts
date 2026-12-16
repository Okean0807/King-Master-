import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_SFX_IDS,
  computeAmbienceMix,
  DEFAULT_AUDIO_SETTINGS,
  parseAudioSettings,
  selectMusicTheme,
  serializeAudioSettings,
  shouldThrottleSfx,
  type SfxId,
} from '../audio/audioConfig';
import { BIOMES_CONFIG } from '../data/biomesConfig';
import { APP_VERSION } from '../data/worldConfig';

test('v1.2.0: APP_VERSION is v1.2.0 and SFX library has 25+ sounds', () => {
  assert.equal(APP_VERSION, 'v2.0.1');
  assert.ok(ALL_SFX_IDS.length >= 25);
});

test('v1.2.0: selectMusicTheme follows priority combat > triumph > fair_feast > winter_night > peace_day', () => {
  assert.equal(
    selectMusicTheme({
      inCombat: true,
      isTriumph: true,
      isFairOrFeast: true,
      season: 'winter',
      isNight: true,
    }),
    'combat',
  );
  assert.equal(
    selectMusicTheme({
      inCombat: false,
      isTriumph: true,
      isFairOrFeast: true,
      season: 'winter',
      isNight: true,
    }),
    'triumph',
  );
  assert.equal(
    selectMusicTheme({
      inCombat: false,
      isTriumph: false,
      isFairOrFeast: true,
      season: 'winter',
      isNight: true,
    }),
    'fair_feast',
  );
  assert.equal(
    selectMusicTheme({
      inCombat: false,
      isTriumph: false,
      isFairOrFeast: false,
      season: 'winter',
      isNight: false,
    }),
    'winter_night',
  );
  assert.equal(
    selectMusicTheme({
      inCombat: false,
      isTriumph: false,
      isFairOrFeast: false,
      season: 'spring',
      isNight: true,
    }),
    'winter_night',
  );
  assert.equal(
    selectMusicTheme({
      inCombat: false,
      isTriumph: false,
      isFairOrFeast: false,
      season: 'summer',
      isNight: false,
    }),
    'peace_day',
  );
});

test('v1.2.0: computeAmbienceMix reacts to weather, time of day, and biome water', () => {
  const dryHeath = BIOMES_CONFIG.dry_heath;
  const riverValley = BIOMES_CONFIG.river_valley;
  assert.equal(dryHeath.hasRiver || dryHeath.hasCoast, false);
  assert.equal(riverValley.hasRiver || riverValley.hasCoast, true);

  const drySummerDay = computeAmbienceMix({
    weather: 'clear',
    season: 'summer',
    isNight: false,
    hasWater: false,
    isWildfire: false,
  });
  assert.equal(drySummerDay.water, 0);
  assert.ok(drySummerDay.birds > 0);
  assert.equal(drySummerDay.crickets, 0);

  const riverStormNight = computeAmbienceMix({
    weather: 'storm',
    season: 'autumn',
    isNight: true,
    hasWater: true,
    isWildfire: true,
  });
  assert.ok(riverStormNight.rain > 0);
  assert.ok(riverStormNight.storm > 0);
  assert.ok(riverStormNight.fire > 0);
  assert.ok(riverStormNight.water > 0);
  assert.equal(riverStormNight.birds, 0);
  assert.equal(riverStormNight.crickets, 0);

  const calmAutumnNight = computeAmbienceMix({
    weather: 'clear',
    season: 'autumn',
    isNight: true,
    hasWater: false,
    isWildfire: false,
  });
  assert.ok(calmAutumnNight.crickets > 0);

  const blizzard = computeAmbienceMix({
    weather: 'blizzard',
    season: 'winter',
    isNight: false,
    hasWater: false,
    isWildfire: false,
  });
  assert.ok(blizzard.blizzard > 0);
});

test('v1.2.0: parseAudioSettings and serializeAudioSettings clamp and validate', () => {
  assert.deepEqual(parseAudioSettings(null), DEFAULT_AUDIO_SETTINGS);
  assert.deepEqual(parseAudioSettings('{invalid json'), DEFAULT_AUDIO_SETTINGS);

  const serialized = serializeAudioSettings({
    muted: true,
    volume: 1.5,
    musicVolume: -0.2,
    ambienceVolume: 0.44,
    sfxVolume: 0.85,
  });
  const parsed = parseAudioSettings(serialized);
  assert.equal(parsed.muted, true);
  assert.equal(parsed.volume, 1);
  assert.equal(parsed.musicVolume, 0);
  assert.equal(parsed.ambienceVolume, 0.44);
  assert.equal(parsed.sfxVolume, 0.85);
});

test('v1.2.0: shouldThrottleSfx enforces per-sound cooldowns', () => {
  const map = new Map<SfxId, number>();
  assert.equal(shouldThrottleSfx(map, 'ui_click_wood', 1000), false);
  assert.equal(shouldThrottleSfx(map, 'ui_click_wood', 1040), true);
  assert.equal(shouldThrottleSfx(map, 'ui_click_wood', 1100), false);
  assert.equal(shouldThrottleSfx(map, 'war_horn', 1100), false);
});
