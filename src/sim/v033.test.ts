import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { DOGS_CONFIG, WATCHTOWER_RULES } from '../data/dogsConfig';
import { canRotateBuilding, getEffectiveFootprint, getFieldScaleMetrics } from './buildingPlacement';
import { placeBuildingConstruction, validateBuildingPlacement } from './buildingSystem';
import { processDailyProduction } from './economy';
import { SimulationEngine } from './engine';
import { stepDailyFarming } from './farming';
import {
  addDevKennelDogsState,
  assignWarDogToSquad,
  buyDog,
  getHuntingDogModifiers,
  getKennelCapacity,
  stepKennelDaily,
} from './kennel';
import { generateWorldMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { createInitialSettlement, getBuildingAtTile, type BuildingInstance } from './settlement';
import { computeSquadMetrics } from './squadMetrics';
import { assignWatchtowerArcher, getWatchtowerCandidates, getWatchtowerEffects, removeWatchtowerArcher } from './watchtower';

function findValidSpot(
  map: ReturnType<typeof generateWorldMap>,
  buildings: readonly BuildingInstance[],
  typeId: BuildingInstance['typeId'],
  options?: Parameters<typeof validateBuildingPlacement>[5],
): { x: number; y: number } {
  const c = map.landmarks.clearingCenter;
  for (let r = 0; r <= 24; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const x = c.x + dx;
        const y = c.y + dy;
        if (validateBuildingPlacement(map, buildings, typeId, x, y, options).valid) return { x, y };
      }
    }
  }
  throw new Error(`No valid spot for ${typeId}`);
}

test('Building rotation swaps non-square dimensions, validation, placement, and hitbox', () => {
  assert.equal(canRotateBuilding('langhaus'), true);
  assert.equal(canRotateBuilding('kennel'), true);
  assert.equal(canRotateBuilding('watchtower'), false);

  const h = getEffectiveFootprint('langhaus', 'horizontal');
  const v = getEffectiveFootprint('langhaus', 'vertical');
  assert.deepEqual({ w: h.width, h: h.height }, { w: 10, h: 6 });
  assert.deepEqual({ w: v.width, h: v.height }, { w: 6, h: 10 });

  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const rich = { ...base, resources: { ...base.resources, logs: 100, stone: 1000, clay: 1000 } };
  const spot = findValidSpot(map, rich.buildings, 'langhaus', { orientation: 'vertical' });
  const placed = placeBuildingConstruction(map, rich, 'langhaus', spot.x, spot.y, { orientation: 'vertical' });

  assert.equal(placed.ok, true);
  if (!placed.ok) return;
  assert.equal(placed.building.orientation, 'vertical');
  assert.equal(placed.building.width, 6);
  assert.equal(placed.building.height, 10);
  assert.equal(getBuildingAtTile(placed.settlement.buildings, spot.x + 5, spot.y + 9)?.id, placed.building.id);
  assert.equal(getBuildingAtTile(placed.settlement.buildings, spot.x + 6, spot.y), null);
});

test('Configurable field size (2x2..6x6) scales seeds, sow/harvest labor, and grain yield', () => {
  const s2 = getFieldScaleMetrics(2, 2);
  assert.equal(s2.ratio, 0.25);
  assert.equal(s2.seedCostGrainKg, 15);
  assert.equal(s2.sowLaborDays, 3);
  assert.equal(s2.baseHarvestGrainKg, 60);

  const s4 = getFieldScaleMetrics(4, 4);
  assert.equal(s4.seedCostGrainKg, 60);
  assert.equal(s4.sowLaborDays, 10);
  assert.equal(s4.baseHarvestGrainKg, 240);
  assert.equal(s4.skilledHarvestGrainKg, 270);

  const s6 = getFieldScaleMetrics(6, 6);
  assert.equal(s6.ratio, 2.25);
  assert.equal(s6.seedCostGrainKg, 135);
  assert.equal(s6.sowLaborDays, 23);
  assert.equal(s6.baseHarvestGrainKg, 540);

  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const spot = findValidSpot(map, base.buildings, 'field', { fieldSize: { width: 2, height: 2 } });
  const placed = placeBuildingConstruction(map, base, 'field', spot.x, spot.y, { fieldSize: { width: 2, height: 2 } });
  assert.equal(placed.ok, true);
  if (!placed.ok) return;
  assert.equal(placed.building.width, 2);
  assert.equal(placed.building.height, 2);

  const completed: BuildingInstance[] = placed.settlement.buildings.map((b) =>
    b.id === placed.building.id ? { ...b, status: 'completed', progress: 1 } : b,
  );
  const res = { ...placed.settlement.resources, grain: 200 };
  const springStep = stepDailyFarming(completed, {}, res, 'spring', 5, 5, 5, false);
  assert.equal(res.grain, 185);
  assert.equal(springStep.fieldPlots[placed.building.id].stage, 'growing');

  const autumnStep = stepDailyFarming(completed, springStep.fieldPlots, res, 'autumn', 100, 100, 5, false);
  assert.equal(autumnStep.harvestedGrainKg, 60);
  assert.equal(res.grain, 245);
});

test('Tier 2 Watchtower supports up to 2 archers, bow priority, +8 security mood, and early raid warning', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  assert.equal(BUILDINGS_CONFIG.watchtower.tier, 2);
  assert.equal(BUILDINGS_CONFIG.watchtower.width, 2);
  assert.equal(BUILDINGS_CONFIG.watchtower.height, 2);

  const t2 = { ...base, settlementTier: 2 as const, resources: { ...base.resources, logs: 60, stone: 600 } };
  const spot = findValidSpot(map, t2.buildings, 'watchtower');
  const placed = placeBuildingConstruction(map, t2, 'watchtower', spot.x, spot.y);
  assert.equal(placed.ok, true);
  if (!placed.ok) return;

  const built = {
    ...placed.settlement,
    buildings: placed.settlement.buildings.map((b) =>
      b.id === placed.building.id ? { ...b, status: 'completed' as const, progress: 1 } : b,
    ),
    villagers: placed.settlement.villagers.map((v, i) =>
      i === 2 ? { ...v, equipment: { ...v.equipment, weapon: 'bow' as const } } : v,
    ),
  };

  const candidates = getWatchtowerCandidates(built, placed.building.id);
  assert.equal(candidates[0].equipment.weapon, 'bow');

  const a1 = assignWatchtowerArcher(built, placed.building.id, candidates[0].id, 1);
  assert.equal(a1.ok, true);
  const a2 = assignWatchtowerArcher(a1.settlement, placed.building.id, candidates[1].id, 1);
  assert.equal(a2.ok, true);
  const a3 = assignWatchtowerArcher(a2.settlement, placed.building.id, candidates[2].id, 1);
  assert.equal(a3.ok, false);

  const fx = getWatchtowerEffects(a2.settlement);
  assert.equal(fx.completedTowers, 1);
  assert.equal(fx.garrisonedArchers, 2);
  assert.equal(fx.securityMoodBonus, WATCHTOWER_RULES.securityMoodBonus);
  assert.equal(fx.hasEarlyRaidWarning, true);
  assert.equal(fx.garrisonRangeBonusPct, 35);
  assert.equal(fx.garrisonDamageReductionPct, 50);

  const rem = removeWatchtowerArcher(a2.settlement, placed.building.id, candidates[0].id);
  assert.equal(rem.ok, true);
  assert.equal(getWatchtowerEffects(rem.settlement).garrisonedArchers, 1);
});

test('Tier 2 Kennel manages hunting/war dogs, meat upkeep, hunting speed, squad power, and DEV +4 dogs', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const t2 = { ...base, settlementTier: 2 as const, resources: { ...base.resources, logs: 60, stone: 600, pfennigs: 200, meatFresh: 10, offal: 1 } };
  const spot = findValidSpot(map, t2.buildings, 'kennel', { orientation: 'vertical' });
  const placed = placeBuildingConstruction(map, t2, 'kennel', spot.x, spot.y, { orientation: 'vertical' });
  assert.equal(placed.ok, true);
  if (!placed.ok) return;
  assert.equal(placed.building.width, 2);
  assert.equal(placed.building.height, 3);

  const built = {
    ...placed.settlement,
    buildings: placed.settlement.buildings.map((b) =>
      b.id === placed.building.id ? { ...b, status: 'completed' as const, progress: 1 } : b,
    ),
  };
  assert.equal(getKennelCapacity(built.buildings), 6);

  const b1 = buyDog(built, 'hunting', 1);
  assert.equal(b1.ok, true);
  assert.equal(b1.settlement.resources.pfennigs, 200 - DOGS_CONFIG.hunting.pricePfennigs);

  const b2 = buyDog(b1.settlement, 'war', 1);
  assert.equal(b2.ok, true);
  assert.equal(b2.settlement.dogs.length, 2);

  const huntMod = getHuntingDogModifiers(b2.settlement.dogs);
  assert.equal(huntMod.speedMultiplier, 1.25);
  assert.equal(huntMod.boarInjuryRiskMultiplier, 0.5);

  const warDog = b2.settlement.dogs.find((d) => d.type === 'war')!;
  const assigned = assignWarDogToSquad(b2.settlement, warDog.id, 'squad-1');
  assert.equal(assigned.ok, true);
  const sq = assigned.settlement.squads.find((s) => s.id === 'squad-1')!;
  const metrics = computeSquadMetrics(assigned.settlement, sq);
  assert.equal(metrics.warDogCount, 1);
  assert.equal(metrics.combatPower, 6);

  // Daily feeding consumes 0.5 + 0.8 = 1.3 kg (1.0 offal + 0.3 meatFresh)
  const feedRes = { ...assigned.settlement.resources };
  const fed = stepKennelDaily(assigned.settlement.dogs, feedRes, 2);
  assert.equal(fed.meatConsumedKg, 1.3);
  assert.equal(feedRes.offal, 0);
  assert.equal(feedRes.meatFresh, 9.7);

  // DEV +4 dogs fills remaining 4/6 slots (2 hunting + 2 war)
  const devRes = addDevKennelDogsState(assigned.settlement, 2);
  assert.equal(devRes.addedCount, 4);
  assert.equal(devRes.settlement.dogs.length, 6);

  // processDailyProduction runs cleanly with dogs and watchtower
  const nextDay = processDailyProduction(devRes.settlement, 'summer', 50, 50);
  assert.equal(nextDay.dogs.length, 6);
});

test('Legacy save without orientation, dogs, or watchtowerGarrisons migrates safely', () => {
  const engine = new SimulationEngine(1);
  const payload = engine.exportSaveState('2026-01-01T00:00:00.000Z');
  const legacyRaw = JSON.parse(serializeSavePayload(payload)) as Record<string, unknown>;
  const legacySettlement = legacyRaw.settlement as Record<string, unknown>;
  delete legacySettlement.dogs;
  delete legacySettlement.watchtowerGarrisons;
  const legacyBuildings = legacySettlement.buildings as Record<string, unknown>[];
  for (const b of legacyBuildings) delete b.orientation;
  legacyBuildings.push({
    id: 'field-legacy',
    typeId: 'field',
    x: 40,
    y: 40,
    width: 4,
    height: 4,
    label: 'Поле',
    occupants: 0,
    status: 'completed',
    progress: 1,
  });

  const restored = deserializeSavePayload(JSON.stringify(legacyRaw));
  assert.ok(restored !== null);
  assert.deepEqual(restored.settlement.dogs, []);
  assert.deepEqual(restored.settlement.watchtowerGarrisons, {});
  for (const b of restored.settlement.buildings) {
    assert.equal(b.orientation, 'horizontal');
  }
  const restoredField = restored.settlement.buildings.find((b) => b.id === 'field-legacy');
  assert.equal(restoredField?.width, 4);
  assert.equal(restoredField?.height, 4);
});
