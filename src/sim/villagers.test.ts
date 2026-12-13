import test from 'node:test';
import assert from 'node:assert/strict';
import { SimulationEngine } from './engine';
import { generateWorldMap } from './mapGen';
import {
  buildVillagerAlerts,
  computeWorkSpeedMultiplier,
  getFoodMultiplier,
  stepVillagersAndConstruction,
} from './villagers';

test('Starting village creates 12 Saxon villagers (1 Edeling, 11 Friling/Liti, 6 warm clothes) housed 6+6', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const s = engine.getSettlement();

  assert.equal(s.villagers.length, 12);
  assert.equal(s.villagers.filter((v) => v.estate === 'edeling').length, 1);
  assert.equal(
    s.villagers.filter((v) => v.estate === 'friling' || v.estate === 'liti').length,
    11,
  );
  assert.equal(s.villagers.filter((v) => v.hasWarmClothes).length, 6);
  assert.equal(s.villagers.filter((v) => !v.hasWarmClothes).length, 6);

  assert.equal(s.villagers.filter((v) => v.homeId === 'langhaus-1').length, 6);
  assert.equal(s.villagers.filter((v) => v.homeId === 'langhaus-2').length, 6);
  assert.equal(buildVillagerAlerts(s.villagers).length, 0);
});

test('Traits & low hunger (<25%) modify work speed, food consumption, and winter warmth loss', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const s = engine.getSettlement();

  const widukind = s.villagers.find((v) => v.name === 'Видукинд');
  const bernhard = s.villagers.find((v) => v.name === 'Бернхард');
  assert.ok(widukind && bernhard);

  // Low hunger (<25%) applies -40% work speed penalty
  const normalSpeed = computeWorkSpeedMultiplier({
    ...widukind,
    needs: { hunger: 80, warmth: 80, energy: 80, mood: 80 },
  });
  const hungrySpeed = computeWorkSpeedMultiplier({
    ...widukind,
    needs: { hunger: 20, warmth: 80, energy: 80, mood: 80 },
  });
  assert.ok(
    Math.abs(hungrySpeed / normalSpeed - 0.6) < 0.03,
    `Expected ~0.6 ratio when hungry, got ${hungrySpeed / normalSpeed}`,
  );

  // Glutton consumes +25% food
  assert.equal(getFoodMultiplier(bernhard), 1.25);

  // Winter warmth drops 2.5x faster without warm clothes (comparing two equal-trait villagers outdoors)
  const dressed = {
    ...bernhard,
    id: 'v-dressed',
    hasWarmClothes: true,
    traits: [] as const,
    needs: { hunger: 80, warmth: 90, energy: 80, mood: 80 },
  };
  const undressed = {
    ...bernhard,
    id: 'v-undressed',
    hasWarmClothes: false,
    traits: [] as const,
    needs: { hunger: 80, warmth: 90, energy: 80, mood: 80 },
  };
  const customSettlement = { ...s, villagers: [dressed, undressed] };
  const afterCold = stepVillagersAndConstruction(map, customSettlement, 'winter', 0.4, 3);
  const lossDressed = 90 - afterCold.villagers[0].needs.warmth;
  const lossUndressed = 90 - afterCold.villagers[1].needs.warmth;
  assert.ok(
    Math.abs(lossUndressed / lossDressed - 2.5) < 0.15,
    `Expected ~2.5x winter warmth drain without warm clothes, got ${lossUndressed / lossDressed}`,
  );
});

test('Construction advances only when builders/laborers work on-site (no blind auto-build)', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const center = map.landmarks.clearingCenter;

  // Set all villagers to farmer in normal priority -> nobody assigned to build
  for (const v of engine.getSettlement().villagers) {
    engine.setVillagerRole(v.id, 'farmer');
  }
  const placed = engine.placeConstruction('well', center.x - 8, center.y + 6);
  assert.equal(placed.ok, true);
  if (!placed.ok) return;

  engine.advanceDays(1.0);
  const stillZero = engine
    .getSettlement()
    .buildings.find((b) => b.id === placed.building.id);
  assert.equal(stillZero?.status, 'under_construction');
  assert.equal(stillZero?.progress, 0, 'Without builders or build priority, site must not auto-build');

  // Switch global priority to build_and_fields -> villagers walk over and finish the well!
  engine.setGlobalPriority('build_and_fields');
  engine.advanceDays(1.5);
  const finished = engine
    .getSettlement()
    .buildings.find((b) => b.id === placed.building.id);
  assert.equal(finished?.status, 'completed');
});

test('Twice-daily meals consume food and restore hunger; alerts trigger below 25% or homeless', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const startMeat = engine.getSettlement().resources.meatFresh;

  // Advance 1 full day -> 2 meals served + evening spoilage
  engine.advanceDays(1);
  const afterDay = engine.getSettlement();
  assert.ok(afterDay.resources.meatFresh < startMeat, 'Food stock must decrease from twice-daily meals');
  assert.equal(afterDay.resources.grain, 180, 'Seed reserve must stay protected');

  // Critical alerts check
  const sample = afterDay.villagers.map((v, i) => {
    if (i === 0) return { ...v, needs: { ...v.needs, hunger: 18 } };
    if (i === 1) return { ...v, needs: { ...v.needs, warmth: 15 } };
    if (i === 2) return { ...v, homeId: null };
    return v;
  });
  const alerts = buildVillagerAlerts(sample);
  assert.equal(alerts.length, 3);
  assert.ok(alerts.some((a) => a.kind === 'hungry' && a.villagerId === sample[0].id));
  assert.ok(alerts.some((a) => a.kind === 'cold' && a.villagerId === sample[1].id));
  assert.ok(alerts.some((a) => a.kind === 'homeless' && a.villagerId === sample[2].id));
});
