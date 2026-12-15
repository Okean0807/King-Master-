import test from 'node:test';
import assert from 'node:assert/strict';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { getCapitalNodeCoords } from '../data/saxonyStartSites';
import { APP_VERSION } from '../data/worldConfig';
import { stepEnvironmentDaily } from './disasters';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { dispatchTradeAgent, stepWorldAgentsDaily } from './worldAgents';
import { computeOneWayDays, stepWorldMapDaily, type WorldNodeRuntimeState } from './worldTick';
import {
  formatNodeWeatherSummary,
  getNodeFoodPriceMultiplier,
  getRouteWeatherImpact,
  shiftWeatherFrontToCapitalState,
  stepNodeWeatherDaily,
  type WeatherFront,
} from './worldWeather';

test('v0.7.1.3: APP_VERSION is v0.7.1.3, rain front raises soilMoisture to regional flood (>=82) & spring snowmelt boosts moisture', () => {
  assert.equal(APP_VERSION, 'v0.8.3');
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  const s0 = engine.getSettlement();
  const wm = s0.worldMap!;
  assert.ok((wm.weatherFronts?.length ?? 0) >= 2 && (wm.weatherFronts?.length ?? 0) <= 3);

  // Pick a river node (minden) and place a stationary storm front directly over it
  const riverCfg = SAXONY_NODE_BY_ID.minden;
  assert.equal(riverCfg.hasRiver, true);
  let node: WorldNodeRuntimeState = { ...wm.nodes.minden, soilMoisture: 50, snowDepth: 0, flooded: false };
  const stormFront: readonly WeatherFront[] = [
    { id: 'wf-test', type: 'storm', x: riverCfg.x, y: riverCfg.y, radius: 400, vx: 0, vy: 0, intensity: 1 },
  ];

  // After 2 days of storm (+18/day): 50 -> 68 -> 86 (>= 82) -> regional Flood!
  node = stepNodeWeatherDaily(riverCfg, node, stormFront, 'spring', 10, 842);
  assert.ok((node.soilMoisture ?? 0) >= 65 && !node.flooded);
  node = stepNodeWeatherDaily(riverCfg, node, stormFront, 'spring', 11, 842);
  assert.ok((node.soilMoisture ?? 0) >= 82, `Expected soilMoisture >= 82, got ${node.soilMoisture}`);
  assert.equal(node.flooded, true, 'River node with soilMoisture >= 82 must flood');
  assert.ok(formatNodeWeatherSummary(node, 'spring').text.includes('Паводок'));

  // Spring snowmelt converts accumulated winter snowDepth into extra soilMoisture
  const snowyNode = { ...wm.nodes.minden, soilMoisture: 60, snowDepth: 40, flooded: false };
  const melted = stepNodeWeatherDaily(riverCfg, snowyNode, [], 'spring', 12, 842);
  assert.ok((melted.snowDepth ?? 0) < 40, 'Spring must melt snowDepth');
  assert.ok((melted.soilMoisture ?? 0) > 65, 'Spring snowmelt must raise soilMoisture');
});

test('v0.7.1.3: Dry heat causes regional drought (<=18), food drop, +60..+120% grain prices, and flood/blizzard -40% travel slowdown', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();
  const wm = s.worldMap!;
  const targetCfg = SAXONY_NODE_BY_ID.braunschweig;

  const heatFront: readonly WeatherFront[] = [
    { id: 'wf-heat', type: 'dry_heat', x: targetCfg.x, y: targetCfg.y, radius: 420, vx: 0, vy: 0, intensity: 0.9 },
  ];
  let dryNode: WorldNodeRuntimeState = { ...wm.nodes.braunschweig, soilMoisture: 50, drought: false, wildfire: false };
  for (let d = 1; d <= 3; d += 1) {
    dryNode = stepNodeWeatherDaily(targetCfg, dryNode, heatFront, 'summer', 50 + d, 842);
  }
  assert.ok((dryNode.soilMoisture ?? 100) <= 18, `Expected soilMoisture <= 18, got ${dryNode.soilMoisture}`);
  assert.equal(dryNode.drought, true, 'Node with soilMoisture <= 18 must enter drought');
  const priceMult = getNodeFoodPriceMultiplier(dryNode);
  assert.ok(priceMult >= 1.6 && priceMult <= 2.2, `Expected grain price mult in 1.6..2.2, got ${priceMult}`);
  assert.ok(formatNodeWeatherSummary(dryNode, 'summer').text.includes('Засуха'));

  // Foreign node food drops during drought
  const foodBefore = dryNode.foodKg;
  const droughtWorld = {
    ...wm,
    weatherFronts: heatFront,
    nodes: { ...wm.nodes, braunschweig: dryNode },
  };
  const afterDay = stepWorldMapDaily({ ...s, worldMap: droughtWorld }, 'summer', 55, 842);
  assert.ok(afterDay.worldMap!.nodes.braunschweig.foodKg < foodBefore, 'Drought node food stock must decline');

  // Selling grain to drought node yields +60..120% higher revenue than normal node
  const richSettlement = {
    ...s,
    seedReserveLocked: false,
    resources: { ...s.resources, grain: 300 },
    worldMap: droughtWorld,
  };
  const normalSettlement = {
    ...richSettlement,
    worldMap: {
      ...droughtWorld,
      weatherFronts: [],
      nodes: { ...wm.nodes, braunschweig: { ...wm.nodes.braunschweig, drought: false, flooded: false, soilMoisture: 50 } },
    },
  };
  const dryDispatch = dispatchTradeAgent(richSettlement, 'braunschweig', false, 'sell_grain', 'summer', 56);
  const normDispatch = dispatchTradeAgent(normalSettlement, 'braunschweig', false, 'sell_grain', 'summer', 56);
  assert.equal(dryDispatch.ok, true);
  assert.equal(normDispatch.ok, true);
  let sDry = dryDispatch.settlement;
  let sNorm = normDispatch.settlement;
  for (let i = 0; i < 15; i += 1) {
    sDry = stepWorldAgentsDaily(sDry, 'summer', 57 + i, 1);
    sNorm = stepWorldAgentsDaily(sNorm, 'summer', 57 + i, 1);
  }
  const dryEarned = sDry.resources.pfennigs - richSettlement.resources.pfennigs;
  const normEarned = sNorm.resources.pfennigs - normalSettlement.resources.pfennigs;
  assert.ok(dryEarned >= normEarned * 1.55, `Expected drought grain sale (${dryEarned}) >= 1.55x normal (${normEarned})`);

  // Flooded route reduces agent speed by -40% (0.6x) & increases travel days
  const floodedWorld = {
    ...wm,
    weatherFronts: [],
    nodes: { ...wm.nodes, minden: { ...wm.nodes.minden, flooded: true, soilMoisture: 90 } },
  };
  const clearWorld = {
    ...wm,
    weatherFronts: [],
    nodes: { ...wm.nodes, minden: { ...wm.nodes.minden, flooded: false, soilMoisture: 50 } },
  };
  const impact = getRouteWeatherImpact(floodedWorld, 'minden', 0.8);
  assert.equal(impact.speedMult, 0.6, 'Flooded route must apply -40% speed multiplier');
  assert.ok(impact.foodSpoilageRate > 0, 'Flooded route must increase food spoilage');
  const floodDays = computeOneWayDays('minden', false, 'spring', floodedWorld);
  const clearDays = computeOneWayDays('minden', false, 'spring', clearWorld);
  assert.ok(floodDays > clearDays, `Flooded travel (${floodDays}d) must take longer than clear (${clearDays}d)`);
});

test('v0.7.1.3: Capital weather & local disasters sync from Saxony front + safe migration of v0.7.1.2 saves', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  const s0 = engine.getSettlement();

  // DEV shift moves storm front onto player capital -> raises moisture >= 82 -> local rain + flood synced!
  const shifted = shiftWeatherFrontToCapitalState(s0, 'spring', 15, map.seed);
  const capNode = shifted.worldMap!.nodes.player_capital;
  const capCoords = getCapitalNodeCoords(shifted.worldMap);
  assert.equal(shifted.worldMap!.weatherFronts![0].x, capCoords.x);
  assert.equal(capNode.activeFront, 'storm');
  assert.equal(capNode.flooded, true);

  const synced = stepEnvironmentDaily(map, shifted, 'spring', 15);
  assert.equal(synced.environment?.weather, 'rain', 'Storm front over capital must set local weather to rain');
  assert.equal(synced.environment?.activeDisaster?.id, 'flood', 'Regional capital flood must trigger local flood');

  // Legacy v0.7.1.2 save without weatherFronts / soilMoisture migrates cleanly
  const payload = engine.exportSaveState('2026-12-15T00:00:00.000Z');
  const legacyObj = JSON.parse(serializeSavePayload(payload)) as {
    settlement: { worldMap: Record<string, unknown> };
  };
  delete legacyObj.settlement.worldMap.weatherFronts;
  const restored = deserializeSavePayload(JSON.stringify(legacyObj));
  assert.ok(restored, 'v0.7.1.2 save must migrate cleanly');
  assert.ok((restored!.settlement.worldMap?.weatherFronts?.length ?? 0) >= 2);
  assert.equal(restored!.settlement.worldMap?.nodes.player_capital.soilMoisture, 50);
});
