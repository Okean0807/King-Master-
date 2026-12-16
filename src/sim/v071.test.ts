import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getVillagerEnvironmentStatus,
  getVillagerWeatherStatus,
  getWeatherHudTooltip,
} from '../data/disastersConfig';
import { APP_VERSION } from '../data/worldConfig';
import { getDayNightState } from './dayNight';
import {
  getActiveLandslideArea,
  getCropYieldMultiplier,
  getDisasterFocusTile,
  getFloodWestEdgeX,
  getRiverBankProfile,
  getWeatherWalkSpeedMult,
  isRiverPortFlooded,
  isStoneMiningBlocked,
  isTileFlooded,
  setWeatherForDev,
  stepEnvironmentDaily,
  stepWildfireContinuous,
  triggerDisasterState,
} from './disasters';
import { processDailyProduction } from './economy';
import { SimulationEngine } from './engine';
import { generateMap, generateWorldMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { calculateDailyDemand, type BuildingInstance, type SettlementState } from './settlement';
import { chooseWorkDestination, isPointPassable } from './villagerMovement';
import { stepSingleVillagerNeeds } from './villagerNeeds';
import { stepVillagersAndConstruction } from './villagers';

function makeBuilding(id: string, typeId: BuildingInstance['typeId'], x: number, y: number, w = 2, h = 2): BuildingInstance {
  return { id, typeId, x, y, width: w, height: h, label: typeId, occupants: 0, status: 'completed', progress: 1, hp: 120, maxHp: 120 };
}

test('v0.7.1.2: APP_VERSION is v0.7.1.2 and seasonal daylight is longer in summer than winter', () => {
  assert.equal(APP_VERSION, 'v2.2.0');

  const summerMid = getDayNightState('summer', 0.65);
  const winterMid = getDayNightState('winter', 0.65);
  assert.equal(summerMid.phase, 'afternoon_shift');
  assert.equal(winterMid.isNight, true);
  assert.ok(summerMid.daylightFraction > winterMid.daylightFraction, 'Summer daylight must exceed winter daylight');
  assert.ok(summerMid.nightFraction <= 0.25 && winterMid.nightFraction >= 0.35, 'Summer night ~19%, winter night ~38%');
  assert.equal(winterMid.winterNightFirewoodMultiplier, 1.25);
  assert.equal(summerMid.winterNightFirewoodMultiplier, 1);

  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const baseWinter = calculateDailyDemand(engine.getSettlement(), 'winter', false).firewoodKgPerDay;
  const nightWinter = calculateDailyDemand(engine.getSettlement(), 'winter', true).firewoodKgPerDay;
  assert.equal(nightWinter, Math.round(baseWinter * 1.25 * 100) / 100, 'Winter night must raise firewood demand by +25%');
});

test('v0.7.1: Night sends civilians to sleep while watchtower guards and retainers stay on post', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const s0 = engine.getSettlement();
  const c = map.landmarks.clearingCenter;

  const tower = makeBuilding('wt-1', 'watchtower', c.x + 6, c.y + 4, 2, 2);
  const guard = s0.villagers[0];
  const retainer = { ...s0.villagers[1], role: 'retainer' as const, squadId: 'squad-1' };
  const civilian = s0.villagers[2];

  const custom = {
    ...s0,
    buildings: [...s0.buildings, tower],
    villagers: [guard, retainer, civilian],
    watchtowerGarrisons: { 'wt-1': [guard.id] },
  };

  const stepped = stepVillagersAndConstruction(map, custom, 'winter', 0.72, 1.5, 140);
  const nextGuard = stepped.villagers.find((v) => v.id === guard.id)!;
  const nextRetainer = stepped.villagers.find((v) => v.id === retainer.id)!;
  const nextCivilian = stepped.villagers.find((v) => v.id === civilian.id)!;

  assert.notEqual(nextGuard.activity, 'sleeping', 'Watchtower guard must stay on post at night');
  assert.notEqual(nextRetainer.activity, 'sleeping', 'Retainer on military duty must stay on post at night');
  assert.equal(nextCivilian.activity, 'sleeping', 'Civilian must return home to sleep at night');
});

test('v0.7.1: Wildfire is extinguished by rain and by villagers (2x faster with completed Well)', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const base = triggerDisasterState(map, engine.getSettlement(), 'wildfire', 55, 1);
  assert.equal(base.environment?.activeDisaster?.id, 'wildfire');
  const fireTile = base.environment!.activeDisaster!.burningTiles[0];

  const rainingState = {
    ...base,
    environment: { ...base.environment!, weather: 'rain' as const },
  };
  let afterRain: SettlementState = rainingState;
  for (let i = 0; i < 6; i += 1) {
    afterRain = stepWildfireContinuous(map, afterRain, 1, 55);
  }
  assert.equal(afterRain.environment?.activeDisaster, null, 'Rain must extinguish wildfire');

  const helper = { ...base.villagers[3], x: fireTile.x + 0.5, y: fireTile.y + 0.5, isIndoors: false };
  const singleTileFire = {
    ...base,
    villagers: [helper],
    environment: {
      ...base.environment!,
      activeDisaster: { ...base.environment!.activeDisaster!, burningTiles: [{ ...fireTile, intensity: 1 }] },
    },
  };
  const noWellStep = stepWildfireContinuous(map, singleTileFire, 1, 55);
  const withWellState = {
    ...singleTileFire,
    buildings: [...singleTileFire.buildings, makeBuilding('well-1', 'well', map.landmarks.clearingCenter.x, map.landmarks.clearingCenter.y, 1, 1)],
  };
  const withWellStep = stepWildfireContinuous(map, withWellState, 1, 55);

  const dropNoWell = 1 - (noWellStep.environment?.activeDisaster?.burningTiles[0]?.intensity ?? 0);
  const dropWithWell = 1 - (withWellStep.environment?.activeDisaster?.burningTiles[0]?.intensity ?? 0);
  assert.ok(dropNoWell > 0.1, 'Nearby villager must reduce fire intensity');
  assert.ok(Math.abs(dropWithWell / dropNoWell - 2) < 0.08, `Well must double extinguishing rate, got ratio ${dropWithWell / dropNoWell}`);
});

test('v0.7.1.1: Rain & snowstorm drain outdoor warmth/mood/energy & speed, with zero penalties indoors', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const s0 = engine.getSettlement();
  const vCold = { ...s0.villagers[0], hasWarmClothes: false, traits: [] as const, needs: { hunger: 85, warmth: 80, energy: 85, mood: 80 } };
  const vWarm = { ...vCold, id: 'v-warm', hasWarmClothes: true };
  const deltaDays = 1 / 6; // 4 game hours

  const clearOut = stepSingleVillagerNeeds(vCold, 'autumn', 'working', false, true, false, false, deltaDays, 0, 1, 1, 'clear');
  const rainOut = stepSingleVillagerNeeds(vCold, 'autumn', 'working', false, true, false, false, deltaDays, 0, 1.15, 1, 'rain');
  const rainIn = stepSingleVillagerNeeds(vCold, 'autumn', 'warming', true, true, false, false, deltaDays, 0, 1.15, 1, 'rain');
  const clearIn = stepSingleVillagerNeeds(vCold, 'autumn', 'warming', true, true, false, false, deltaDays, 0, 1, 1, 'clear');

  assert.ok(rainOut.warmth < clearOut.warmth - 4, 'Rain outdoors must drain extra warmth (-1.5/h)');
  assert.ok(rainOut.mood < clearOut.mood - 4, 'Rain outdoors must drain mood (-1.2/h)');
  assert.equal(rainIn.warmth, clearIn.warmth, 'Indoors under roof must have zero rain warmth penalty');
  assert.equal(rainIn.mood, clearIn.mood, 'Indoors under roof must have zero rain mood penalty');

  const snowNoCoat = stepSingleVillagerNeeds(vCold, 'winter', 'working', false, true, false, false, deltaDays, 0, 1.55, 1, 'snowstorm');
  const snowWithCoat = stepSingleVillagerNeeds(vWarm, 'winter', 'working', false, true, false, false, deltaDays, 0, 1.55, 1, 'snowstorm');
  const snowIn = stepSingleVillagerNeeds(vCold, 'winter', 'warming', true, true, false, false, deltaDays, 0, 1.55, 1, 'snowstorm');
  assert.ok(snowNoCoat.warmth < snowWithCoat.warmth, 'Snowstorm drains warmth much faster without warm clothes');
  assert.ok(snowNoCoat.energy < clearOut.energy - 4, 'Snowstorm outdoors must drain extra energy (-1.5/h)');
  assert.ok(snowNoCoat.mood < rainOut.mood, 'Snowstorm outdoors must drain mood faster than rain');
  assert.equal(snowIn.energy, clearIn.energy, 'Indoors must have zero snowstorm energy penalty');

  assert.equal(getWeatherWalkSpeedMult(setWeatherForDev(s0, 'rain')), 0.9);
  assert.equal(getWeatherWalkSpeedMult(setWeatherForDev(s0, 'snowstorm')), 0.75);
  assert.equal(getVillagerWeatherStatus('rain', false)?.label, 'Промок под дождём');
  assert.equal(getVillagerWeatherStatus('snowstorm', false)?.label, 'Стынет в метель');
  assert.equal(getVillagerWeatherStatus('snowstorm', true)?.label, 'Укрылся в тепле');
  assert.ok(getWeatherHudTooltip('День', 'rain').includes('−1.5/ч'));

  // Rain below 30% warmth outdoors triggers cold risk; Snowstorm at 0% warmth outdoors causes frostbite health loss
  const chilledState = setWeatherForDev({
    ...s0,
    villagers: [{ ...vCold, x: 35, y: 35, isIndoors: false, injuredDays: 0, needs: { hunger: 80, warmth: 24, energy: 80, mood: 70 } }],
  }, 'rain');
  const afterRainChill = stepVillagersAndConstruction(map, chilledState, 'autumn', 0.4, 2, 10);
  assert.ok((afterRainChill.villagers[0].injuredDays ?? 0) >= 2, 'Rain below 30% warmth outdoors must trigger cold illness');

  const frozenState = setWeatherForDev({
    ...s0,
    villagers: [{ ...vCold, x: 35, y: 35, isIndoors: false, health: 100, needs: { hunger: 80, warmth: 0, energy: 80, mood: 60 } }],
  }, 'snowstorm');
  const afterSnowFrost = stepVillagersAndConstruction(map, frozenState, 'winter', 0.4, 2, 140);
  assert.ok(afterSnowFrost.villagers[0].health < 100, 'Snowstorm at 0% warmth outdoors must drain health (frostbite)');
});

test('v0.7.1.1: Expanded flood (12-18 tiles), -45% water walk slowdown, lowland crop damage & post-recede bonus', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  const s0 = engine.getSettlement();

  let floodState = triggerDisasterState(map, s0, 'flood', 20, 2);
  assert.equal(isRiverPortFlooded(floodState), true);
  const depth = floodState.environment!.activeDisaster!.floodDepthTiles ?? 0;
  assert.ok(depth >= 12 && depth <= 18, `Flood depth must be 12..18 tiles, got ${depth}`);

  const py = map.landmarks.portSite.y;
  const westEdge = getFloodWestEdgeX(map, py, depth);
  const bankX = getRiverBankProfile(map).westBank[py];
  assert.ok(bankX - westEdge >= 10, 'Floodplain must extend widely inland toward settlement outskirts');
  assert.equal(isTileFlooded(map, floodState, Math.ceil(westEdge + 1), py), true);
  assert.equal(isTileFlooded(map, floodState, map.landmarks.clearingCenter.x, map.landmarks.clearingCenter.y), false);

  // Villager walking through flooded lowland moves ~45% slower than on dry land
  const dryV = { ...s0.villagers[0], id: 'v-dry', role: 'retainer' as const, squadId: null, x: 46, y: 46, needs: { hunger: 90, warmth: 90, energy: 90, mood: 90 } };
  const wetV = { ...dryV, id: 'v-wet', x: Math.ceil(westEdge + 2), y: py };
  const dryStep = stepVillagersAndConstruction(map, { ...floodState, villagers: [dryV] }, 'spring', 0.4, 0.5, 20);
  const wetStep = stepVillagersAndConstruction(map, { ...floodState, villagers: [wetV] }, 'spring', 0.4, 0.5, 20);
  const dryMoved = Math.hypot(dryStep.villagers[0].x - dryV.x, dryStep.villagers[0].y - dryV.y);
  const wetMoved = Math.hypot(wetStep.villagers[0].x - wetV.x, wetStep.villagers[0].y - wetV.y);
  assert.ok(dryMoved > 0.2 && wetMoved / dryMoved < 0.65, `Flood water must slow walk speed by -45%, got ratio ${wetMoved / dryMoved}`);

  // Flooded lowland field loses crop growth daily
  const fieldX = Math.ceil(westEdge + 1);
  const withFloodField: SettlementState = {
    ...floodState,
    buildings: [...floodState.buildings, makeBuilding('field-low', 'field', fieldX, py, 3, 3)],
    fieldPlots: {
      'field-low': {
        buildingId: 'field-low', stage: 'growing', sowProgress: 1, growthProgress: 0.8, harvestProgress: 0,
        seedSpent: true, frostDamaged: false, fertility: 100, harvestsCount: 0, isFallow: false,
        fertilizedByManure: false, wasSownThisYear: true, restedFullCycle: false,
      },
    },
  };
  const afterDay1 = stepEnvironmentDaily(map, withFloodField, 'spring', 21);
  assert.ok(afterDay1.fieldPlots['field-low'].growthProgress < 0.7, 'Flooded lowland field must suffer crop damage');

  // After receding, grants +20% yield bonus
  const days = floodState.environment!.activeDisaster!.daysRemaining;
  for (let d = 0; d < days; d += 1) {
    floodState = stepEnvironmentDaily(map, floodState, 'spring', 21 + d);
  }
  assert.equal(isRiverPortFlooded(floodState), false);
  assert.equal(getCropYieldMultiplier(floodState, 21 + days), 1.2);
});

test('v0.7.1.1: Landslide spawns 4x4-5x5 rubble on ANY biome, blocks path, and builders clear it for +220 stone / +50 iron', () => {
  for (const biome of ['river_valley', 'deep_forest', 'rocky_foothills', 'border_marsh'] as const) {
    const map = generateMap(biome, 901);
    const engine = new SimulationEngine(1, map);
    const s0 = engine.getSettlement();
    const slide = triggerDisasterState(map, s0, 'landslide', 100, 2);
    const area = getActiveLandslideArea(slide);
    assert.ok(area && area.width >= 4 && area.width <= 5 && area.height >= 4 && area.height <= 5, `Landslide must spawn 4x4-5x5 on ${biome}`);
    assert.equal(isPointPassable(map, slide.buildings, area.x + 1.5, area.y + 1.5, area), false, 'Landslide tiles must block passage');
    assert.ok(getDisasterFocusTile(map, slide) !== null, 'Landslide must provide camera focus tile');
  }

  const rockyMap = generateMap('rocky_foothills', 901);
  const engine = new SimulationEngine(1, rockyMap);
  const s0 = engine.getSettlement();
  let slideState = triggerDisasterState(rockyMap, s0, 'landslide', 100, 2);
  assert.equal(isStoneMiningBlocked(slideState), true);
  assert.equal(processDailyProduction(slideState, 'autumn', 100, 100).resources.stone, slideState.resources.stone);

  // Place 3 builders/laborers right next to the landslide edge and advance ~1.2 game days (~3+ worker-days)
  const area = getActiveLandslideArea(slideState)!;
  const crew = slideState.villagers.slice(0, 3).map((v, i) => ({
    ...v,
    role: i === 0 ? ('builder' as const) : ('laborer' as const),
    squadId: null,
    x: area.x - 0.5,
    y: area.y + 0.5 + i,
    needs: { hunger: 95, warmth: 95, energy: 95, mood: 90 },
  }));
  slideState = { ...slideState, villagers: crew };
  for (let i = 0; i < 12; i += 1) {
    slideState = stepVillagersAndConstruction(rockyMap, slideState, 'autumn', 0.35, 40, 100);
  }
  assert.equal(isStoneMiningBlocked(slideState), false, 'Builders/laborers must clear the landslide');
  assert.equal(slideState.resources.stone, s0.resources.stone + 220);
  assert.equal(slideState.resources.iron, s0.resources.iron + 50);
});

test('v0.7.1: Drought (with/without Well), Locusts & safe migration of legacy v0.6.2 saves', () => {
  const rockyMap = generateMap('rocky_foothills', 901);
  const engine = new SimulationEngine(1, rockyMap);
  const s0 = engine.getSettlement();

  const droughtNoWell = triggerDisasterState(rockyMap, s0, 'drought', 50, 2);
  assert.equal(getCropYieldMultiplier(droughtNoWell, 50), 0.6);
  const droughtWithWell = {
    ...droughtNoWell,
    buildings: [...droughtNoWell.buildings, makeBuilding('w-1', 'well', 44, 44, 1, 1)],
  };
  assert.equal(getCropYieldMultiplier(droughtWithWell, 50), 0.8);

  const withField = {
    ...s0,
    buildings: [...s0.buildings, makeBuilding('field-1', 'field', 40, 40, 4, 4)],
    fieldPlots: {
      'field-1': {
        buildingId: 'field-1', stage: 'growing' as const, sowProgress: 1, growthProgress: 0.9, harvestProgress: 0,
        seedSpent: true, frostDamaged: false, fertility: 100, harvestsCount: 0, isFallow: false,
        fertilizedByManure: false, wasSownThisYear: true, restedFullCycle: false,
      },
    },
  };
  const afterLocusts = triggerDisasterState(rockyMap, withField, 'locusts', 65, 4);
  const remainingGrowth = afterLocusts.fieldPlots['field-1'].growthProgress;
  assert.ok(remainingGrowth >= 0.25 && remainingGrowth <= 0.42, `Locusts must cut 55-70% crop growth, got ${remainingGrowth}`);

  const payload = engine.exportSaveState('2026-12-15T00:00:00.000Z');
  const legacyObj = JSON.parse(serializeSavePayload(payload)) as { settlement: Record<string, unknown> };
  delete legacyObj.settlement.environment;
  const restored = deserializeSavePayload(JSON.stringify(legacyObj));
  assert.ok(restored, 'Legacy v0.6.2 save without environment must load cleanly');
  assert.equal(restored!.settlement.environment?.weather, 'clear');
  assert.equal(restored!.settlement.environment?.activeDisaster, null);
});

test('v0.7.1.2: Flood evacuation AI, icy floodwater needs/hypothermia drain & dry peacetime targets', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  const flood = triggerDisasterState(map, engine.getSettlement(), 'flood', 20, 2);
  const depth = flood.environment!.activeDisaster!.floodDepthTiles!;
  const py = map.landmarks.portSite.y;
  const westEdge = getFloodWestEdgeX(map, py, depth);
  const wetX = Math.ceil(westEdge + 3);
  assert.equal(isTileFlooded(map, flood, wetX, py), true);

  // Icy floodwater penalties (-6/h warmth or -3.5/h warm clothes, -3/h mood, -2.5/h energy) even in clear sky
  const vPlain = { ...flood.villagers[0], hasWarmClothes: false, traits: [] as const, needs: { hunger: 90, warmth: 80, energy: 90, mood: 85 } };
  const vCoat = { ...vPlain, id: 'v-coat', hasWarmClothes: true };
  const dt4h = 1 / 6;
  const dryNeeds = stepSingleVillagerNeeds(vPlain, 'spring', 'working', false, true, false, false, dt4h, 0, 1, 1, 'clear', false);
  const wetPlain = stepSingleVillagerNeeds(vPlain, 'spring', 'working', false, true, false, false, dt4h, 0, 1, 1, 'clear', true);
  const wetCoat = stepSingleVillagerNeeds(vCoat, 'spring', 'working', false, true, false, false, dt4h, 0, 1, 1, 'clear', true);
  assert.ok(dryNeeds.warmth - wetPlain.warmth >= 22, 'Floodwater without warm clothes must drain ~6/h warmth');
  assert.ok(wetCoat.warmth > wetPlain.warmth + 8, 'Warm clothes must reduce floodwater warmth drain to ~3.5/h');
  assert.ok(dryNeeds.mood - wetPlain.mood >= 10, 'Floodwater must drain ~3/h mood');
  assert.ok(dryNeeds.energy - wetPlain.energy >= 9, 'Floodwater must drain ~2.5/h energy');

  // Autonomous evacuation from flooded tile onto dry tile + hypothermia check below 15% warmth
  let evacState: SettlementState = {
    ...flood,
    villagers: [{ ...vPlain, role: 'fisher', x: wetX + 0.5, y: py + 0.5, isIndoors: false, health: 100, injuredDays: 0, needs: { hunger: 90, warmth: 12, energy: 90, mood: 80 } }],
  };
  evacState = stepVillagersAndConstruction(map, evacState, 'spring', 0.4, 0.5, 20);
  assert.equal(evacState.villagers[0].activityLabel, 'Спасается от паводка на сушу');
  assert.ok(evacState.villagers[0].health < 100, 'Warmth < 15% in floodwater must cause hypothermia HP loss');
  assert.ok((evacState.villagers[0].injuredDays ?? 0) >= 2, 'Warmth < 15% in floodwater must trigger cold illness');
  for (let i = 0; i < 20; i += 1) {
    evacState = stepVillagersAndConstruction(map, evacState, 'spring', 0.4, 0.5, 20);
  }
  const escaped = evacState.villagers[0];
  assert.equal(isTileFlooded(map, evacState, Math.floor(escaped.x), Math.floor(escaped.y)), false, 'Villager must evacuate to dry land');

  // Peacetime work/idle destination never targets flooded tiles & inspector labels match
  const fisherTarget = chooseWorkDestination(map, flood.buildings, 'fisher', flood.globalPriority, wetX, py, 0, false, (tx, ty) => isTileFlooded(map, flood, tx, ty));
  assert.equal(isTileFlooded(map, flood, Math.floor(fisherTarget.target.x), Math.floor(fisherTarget.target.y)), false, 'Fisher must not choose flooded tile during flood');
  assert.equal(getVillagerEnvironmentStatus('clear', false, true, 50)?.label, 'В ледяной воде (спасается на сушу)');
  assert.equal(getVillagerEnvironmentStatus('clear', false, true, 12)?.label, 'Переохлаждение в паводке');
});

