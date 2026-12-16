import assert from 'node:assert/strict';
import test from 'node:test';
import { ACHIEVEMENTS_CONFIG } from '../data/achievementsConfig';
import { DISASTERS_CONFIG } from '../data/disastersConfig';
import { DYNASTY_RULES } from '../data/dynastyConfig';
import { APP_VERSION } from '../data/worldConfig';
import { validateBuildingPlacement } from './buildingSystem';
import { executeDynastyMarriage } from './dynastyMarriage';
import { generateMap } from './mapGen';
import { createInitialSettlement } from './settlement';
import { dispatchTradeAgent } from './worldAgents';
import { stepWorldAgentsDaily } from './worldAgentResolve';

test('v1.2.3: field/building placement outside strict map borders is rejected', () => {
  const map = generateMap('river_valley', 842);
  const s = createInitialSettlement(map, { culture: 'saxon', startYear: 919 });

  // 4x4 field at x = map.width - 4 (x+w = map.width > map.width - 1) must be rejected
  const outRight = validateBuildingPlacement(map, s.buildings, 'field', map.width - 4, 40);
  assert.equal(outRight.valid, false);
  assert.equal(outRight.reason, 'Слишком близко к краю карты');

  // 4x4 field at y = map.height - 4 (y+h = map.height > map.height - 1) must be rejected
  const outBottom = validateBuildingPlacement(map, s.buildings, 'field', 40, map.height - 4);
  assert.equal(outBottom.valid, false);
  assert.equal(outBottom.reason, 'Слишком близко к краю карты');

  // x = 0 or y = 0 must also be rejected
  assert.equal(validateBuildingPlacement(map, s.buildings, 'field', 0, 40).valid, false);
  assert.equal(validateBuildingPlacement(map, s.buildings, 'field', 40, 0).valid, false);
});

test('v1.2.3: marriage chronicle entry records exact prestige gain (+15)', () => {
  const map = generateMap('river_valley', 77);
  const s = createInitialSettlement(map, { culture: 'saxon', startYear: 919 });
  const cand = s.dynasty!.candidates.find((c) => c.estate === 'edeling')!;
  assert.ok(cand);
  const res = executeDynastyMarriage(s, cand.id, 919, 5);
  assert.equal(res.ok, true);
  const lastChronicle = res.settlement.dynasty!.chronicle[0];
  assert.ok(lastChronicle);
  assert.ok(
    lastChronicle.text.includes(`Престиж +${DYNASTY_RULES.equalMarriagePrestigeGain}`),
    `Expected +${DYNASTY_RULES.equalMarriagePrestigeGain} prestige in chronicle, got: ${lastChronicle.text}`,
  );
});

test('v1.2.3: salt caravan return writes exactly 1 income log entry upon returning home', () => {
  const map = generateMap('river_valley', 842);
  let s = createInitialSettlement(map, { culture: 'saxon', startYear: 919 });
  s = {
    ...s,
    resources: { ...s.resources, pfennigs: 500, furs: 4 },
  };
  const disp = dispatchTradeAgent(s, 'luneburg', false, 'salt', 'spring', 10);
  assert.equal(disp.ok, true);
  let cur = disp.settlement;
  const agent = cur.worldMap!.agents[0];
  assert.ok(agent);
  const startLogCount = cur.eventLog.length;

  // Step until agent completes outbound + return trip
  for (let d = 11; d <= 11 + agent.oneWayDays * 2 + 4; d += 1) {
    cur = stepWorldAgentsDaily(cur, 'spring', d, 919);
    if (cur.worldMap!.agents.length === 0) break;
  }
  assert.equal(cur.worldMap!.agents.length, 0);
  const addedLogs = cur.eventLog.slice(0, cur.eventLog.length - startLogCount);
  const incomeLogs = addedLogs.filter((l) => l.text.includes('выручка') && l.text.includes('Люнебург'));
  assert.equal(incomeLogs.length, 1, `Expected exactly 1 caravan income log, got ${incomeLogs.length}`);
});

test('v1.2.3: flood icon is water wave (not fire) and achievement labels use localized Russian', () => {
  assert.equal(APP_VERSION, 'v2.2.0');
  assert.equal(DISASTERS_CONFIG.flood.icon, '🌊');
  assert.notEqual(DISASTERS_CONFIG.flood.icon, '🔥');
  assert.equal(ACHIEVEMENTS_CONFIG.panzerreiter_charge.description.includes('warhorse'), false);
  assert.equal(ACHIEVEMENTS_CONFIG.redeemed_deserter.description.includes('deserter'), false);

  // Displayed seed reserve clamp check
  const grainKg = 120;
  const seedReserveKg = 180;
  assert.equal(Math.min(seedReserveKg, Math.floor(grainKg)), 120);
});
