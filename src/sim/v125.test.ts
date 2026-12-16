import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { PRODUCTION_RULES } from '../data/recipesConfig';
import { APP_VERSION, CAMERA_CONFIG } from '../data/worldConfig';
import { pickHistoricalEvent } from './events';
import { generateMap } from './mapGen';
import { createInitialSettlement, processDailyEconomy } from './settlement';

test('v1.2.5: river_pier is Tier 1 in food category and camera portraitDefaultZoom is zoomed out', () => {
  assert.equal(APP_VERSION, 'v1.3.0');
  assert.equal(BUILDINGS_CONFIG.river_pier.tier, 1);
  assert.equal(BUILDINGS_CONFIG.river_pier.category, 'food');
  assert.ok(CAMERA_CONFIG.portraitDefaultZoom <= 0.85);
  assert.ok(CAMERA_CONFIG.portraitDefaultZoom < CAMERA_CONFIG.defaultZoom);
  assert.ok(CAMERA_CONFIG.minZoom <= 0.45);
});

test('v1.2.5: soldier-loss events (fehde_wergeld, duke_envoy) never trigger when settlement has 0 retainers', () => {
  const map = generateMap('river_valley', 842);
  const base = createInitialSettlement(map, { culture: 'saxon', startYear: 919 });
  const noRetainers = {
    ...base,
    villagers: base.villagers.map((v) => ({ ...v, role: 'builder' as const, isMercenary: false })),
  };
  for (let seed = 1; seed <= 80; seed += 1) {
    const ev = pickHistoricalEvent(noRetainers, 'spring', seed);
    assert.notEqual(ev, 'fehde_wergeld', `fehde_wergeld triggered with 0 retainers at seed=${seed}`);
    assert.notEqual(ev, 'duke_envoy', `duke_envoy triggered with 0 retainers at seed=${seed}`);
  }
});

test('v1.2.5: large daily food spoilage (>10 kg) writes a clear warning entry into eventLog', () => {
  const map = generateMap('river_valley', 842);
  const base = createInitialSettlement(map, { culture: 'saxon', startYear: 919 });
  const richMeat = {
    ...base,
    resources: { ...base.resources, meatFresh: 300 },
  };
  const after = processDailyEconomy(richMeat, 'summer', 12);
  assert.ok((after.lastDailySummary?.spoiledKg ?? 0) > 10);
  assert.ok(
    after.eventLog.some((e) => e.day === 12 && e.text.includes('Порча припасов')),
    'Expected spoilage warning in eventLog when spoiledKg > 10',
  );
});

test('v1.2.5: early food/wood production rates tuned down to prevent runaway surplus', () => {
  assert.ok(PRODUCTION_RULES.hunting.baseDaysPerCatch >= 2.5);
  assert.ok(PRODUCTION_RULES.woodcutting.logsPerDayWithTool <= 3);
  assert.ok(PRODUCTION_RULES.woodcutting.chopFirewoodWithToolKg <= 230);
});
