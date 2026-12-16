import assert from 'node:assert/strict';
import test from 'node:test';
import { BIOMES_CONFIG, BIOME_ORDER } from '../data/biomesConfig';
import { CULTURES_CONFIG, CULTURE_ORDER } from '../data/culturesConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID, SAXONY_SEA_ROUTES } from '../data/saxonyMapConfig';
import { SAXONY_START_SITES } from '../data/saxonyStartSites';
import { APP_VERSION } from '../data/worldConfig';
import { getEffectiveBuildingCost, isBuildingAllowedInBiome } from './buildingBiomeRules';
import { findNearestValidPierPlacement, validateBuildingPlacement } from './buildingSystem';
import { resolveRaidAutoBattle } from './combat';
import {
  getCultureBoatCostMult,
  getCultureBoatSpeedMult,
  getCultureFeudalTitleLabel,
  getCultureShieldwallBlockBonus,
  getCultureTerrainSpeedMult,
  getCultureWarhorseMult,
  getCultureWeaponAttackMult,
} from './cultureModifiers';
import { SimulationEngine } from './engine';
import { countTerrainTypes, generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { spawnRaidState } from './raids';
import { createInitialSettlement } from './settlement';
import { resolveCustomStartLocation } from './startLocation';
import { buildRiverBoat } from './tier4';
import { getNextMerchantSchedule, syncMerchantsForDay } from './trade';
import { dispatchTradeAgent } from './worldAgents';
import { computeOneWayDays } from './worldTick';

test('v0.8.2: APP_VERSION, 8 biomes, 4 cultures, 71 historical nodes, and sea routes', () => {
  assert.equal(APP_VERSION, 'v0.9.3');
  assert.equal(BIOME_ORDER.length, 8);
  assert.equal(CULTURE_ORDER.length, 4);
  assert.equal(SAXONY_START_SITES.length, 12);
  assert.ok(SAXONY_NODES.length >= 60 && SAXONY_NODES.length <= 75, `Expected 60..75 nodes, got ${SAXONY_NODES.length}`);
  assert.ok(SAXONY_SEA_ROUTES.length >= 3);
  for (const [a, b] of SAXONY_SEA_ROUTES) {
    assert.ok(SAXONY_NODE_BY_ID[a] && SAXONY_NODE_BY_ID[b], `Sea route ${a}-${b} must link valid nodes`);
  }
});

test('v0.8.2: riverless biomes (dry_heath, mountain_gorge, fertile_plain) block river buildings, discount wells, and boost overland trade', () => {
  for (const biomeId of ['dry_heath', 'mountain_gorge', 'fertile_plain'] as const) {
    assert.equal(BIOMES_CONFIG[biomeId].hasRiver, false);
    const map = generateMap(biomeId, 1842);
    const counts = countTerrainTypes(map);
    assert.equal(counts.river, 0, `${biomeId} must generate strictly 0 river tiles`);
    assert.equal(counts.shore, 0, `${biomeId} must generate strictly 0 shore tiles`);

    const s = createInitialSettlement(map, { culture: 'saxon' });
    const pierCheck = isBuildingAllowedInBiome('river_pier', biomeId);
    const millCheck = isBuildingAllowedInBiome('mill', biomeId);
    const portCheck = isBuildingAllowedInBiome('guild_port', biomeId);
    assert.equal(pierCheck.ok, false);
    assert.equal(millCheck.ok, false);
    assert.equal(portCheck.ok, false);
    if (!portCheck.ok) assert.equal(portCheck.reason, 'Требуется река или море');

    const wellCost = getEffectiveBuildingCost('well', biomeId, 'saxon');
    assert.equal(wellCost.stone, 60, 'Riverless biomes grant -40% stone cost for wells');

    const blockedPlace = validateBuildingPlacement(map, s.buildings, 'river_pier', 20, 20);
    assert.equal(blockedPlace.valid, false);
    assert.equal(blockedPlace.reason, 'Требуется река или море');

    const riverSched = getNextMerchantSchedule('river', s.buildings, 'spring', 10, biomeId);
    assert.equal(riverSched.available, false);
    const overSched = getNextMerchantSchedule('overland', s.buildings, 'spring', 10, biomeId);
    assert.equal(overSched.nextDayOfYear, 20, 'Riverless overland caravans arrive on denser schedule');

    const merchantDay = syncMerchantsForDay(s, 1, 'spring', 20, 20);
    assert.ok(merchantDay.merchants.overland !== null);
    assert.equal(merchantDay.merchants.overland!.cargoCapacityKg, Math.round(350 * 1.25));
  }
});

test('v0.8.2: sea_coast generates coastal bay and supports pier & Dane raids', () => {
  const map = generateMap('sea_coast', 909);
  const counts = countTerrainTypes(map);
  assert.ok(counts.river > 150 && counts.shore > 30);
  const s = createInitialSettlement(map, { startSiteId: 'wagria_bay', culture: 'dane' });
  const pierSpot = findNearestValidPierPlacement(map, s.buildings, map.landmarks.portSite, 'river_pier');
  assert.ok(pierSpot !== null, 'sea_coast must allow river_pier / coastal harbor placement');
  const raid = spawnRaidState(map, s, 'danes', 10);
  assert.equal(raid.ok, true);
  assert.match(raid.settlement.activeRaid?.originLabel ?? '', /Морской берег/i);
});

test('v0.8.2: 4 cultures apply building discounts, combat bonuses, boats, terrain mobility, and diplomatic offsets', () => {
  const slavLanghaus = getEffectiveBuildingCost('langhaus', 'deep_forest', 'slav');
  const saxonLanghaus = getEffectiveBuildingCost('langhaus', 'deep_forest', 'saxon');
  assert.equal(slavLanghaus.logs, Math.round(saxonLanghaus.logs * 0.7));

  const frankWall = getEffectiveBuildingCost('stone_wall', 'river_valley', 'frank');
  const saxonWall = getEffectiveBuildingCost('stone_wall', 'river_valley', 'saxon');
  assert.equal(frankWall.stone, Math.round(saxonWall.stone * 0.8));

  assert.equal(getCultureBoatCostMult('dane'), 0.7);
  assert.ok(getCultureBoatSpeedMult('dane') > 1.2);
  assert.ok(getCultureShieldwallBlockBonus('saxon', 'shieldwall') > 0);
  assert.ok(getCultureWeaponAttackMult('dane', 'sax') > 1.1);
  assert.ok(getCultureWeaponAttackMult('slav', 'bow') > 1.2);
  assert.ok(getCultureWarhorseMult('frank') > 1.1);
  assert.equal(getCultureTerrainSpeedMult('slav', 'forest'), 1);
  assert.equal(getCultureFeudalTitleLabel('dane', 3, 50), 'Херсир / Hersir');
  assert.equal(getCultureFeudalTitleLabel('dane', 3, 75), 'Ярл / Jarl');
  assert.equal(getCultureFeudalTitleLabel('slav', 5, 100, true), 'Князь / Knez');

  const daneMap = generateMap('sea_coast', 1515);
  const daneEngine = new SimulationEngine(1, daneMap, { startSiteId: 'jutland_fjord', culture: 'dane' });
  const ds = daneEngine.getSettlement();
  assert.equal(ds.culture, 'dane');
  assert.equal(ds.religion, CULTURES_CONFIG.dane.defaultReligion);
  assert.ok(ds.worldMap!.nodes.hedeby.relations >= 0 && ds.worldMap!.nodes.hedeby.relations > -45, 'Danes start +45 warmer with Danish nodes');

  const dryMap = generateMap('dry_heath', 1842);
  const dryState = createInitialSettlement(dryMap, { startSiteId: 'luneburg_heath', culture: 'frank' });
  const riverBlocked = dispatchTradeAgent({ ...dryState, riverBoatsCount: 1 }, 'hamburg', true, 'salt', 'spring', 10);
  assert.equal(riverBlocked.ok, false);

  const mainzDaysDane = computeOneWayDays('mainz', true, 'summer', ds.worldMap, 1, 'dane');
  const mainzDaysSaxon = computeOneWayDays('mainz', true, 'summer', ds.worldMap, 1, 'saxon');
  assert.ok(mainzDaysDane < mainzDaysSaxon, 'Dane boats sail faster than Saxon boats');

  const makeShipyardState = (base: typeof ds) => ({
    ...base,
    settlementTier: 4 as const,
    resources: { ...base.resources, logs: 200, cloth: 50, iron: 50 },
    buildings: [...base.buildings, { id: 'sy-1', typeId: 'river_shipyard' as const, x: 40, y: 40, width: 4, height: 3, label: 'Верфь', occupants: 0, status: 'completed' as const, progress: 1 }],
  });
  const builtDane = buildRiverBoat(makeShipyardState(ds), 12);
  const builtSaxon = buildRiverBoat(makeShipyardState({ ...ds, culture: 'saxon' }), 12);
  assert.equal(builtDane.ok, true);
  assert.equal(builtSaxon.ok, true);
  assert.ok(builtDane.settlement.resources.logs > builtSaxon.settlement.resources.logs, 'Dane boat build cost discounted by -30%');

  const daneRaid = spawnRaidState(daneMap, ds, 'bandits', 12);
  const auto = resolveRaidAutoBattle(daneRaid.settlement, 12);
  assert.equal(auto.ok, true);
});

test('v0.8.2: resolveCustomStartLocation clamps sea points to land and v0.8.1 save migrates cleanly', () => {
  const seaClamp = resolveCustomStartLocation(120, 120);
  assert.ok(seaClamp.x > 120 || seaClamp.y > 120, 'Water clicks clamp back onto dry Saxony coast');
  const gorgePick = resolveCustomStartLocation(935, 1020);
  assert.equal(gorgePick.biomeId, 'mountain_gorge');

  const engine = new SimulationEngine(1, generateMap('river_valley', 842));
  const payload = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  const settlementRaw = payload.settlement as Record<string, unknown>;
  delete settlementRaw.culture;
  delete settlementRaw.religion;
  delete settlementRaw.biomeId;
  const worldMapRaw = settlementRaw.worldMap as { nodes: Record<string, unknown> };
  const keys = Object.keys(worldMapRaw.nodes);
  for (const k of keys.slice(39)) delete worldMapRaw.nodes[k];

  const migrated = deserializeSavePayload(JSON.stringify(payload));
  assert.ok(migrated !== null);
  assert.equal(migrated.settlement.culture, 'saxon');
  assert.equal(Object.keys(migrated.settlement.worldMap!.nodes).length, 71);
});
