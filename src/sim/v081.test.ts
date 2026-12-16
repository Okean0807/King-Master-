import assert from 'node:assert/strict';
import test from 'node:test';
import { ANIMAL_SPECIES_CONFIG, BREEDING_RULES } from '../data/breedingConfig';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { ANIMAL_SPRITE_KEYS, BUILDING_SPRITE_KEYS } from '../data/spritesConfig';
import { VILLAGER_ROLES } from '../data/villagersConfig';
import { APP_VERSION, DEFAULT_MAP_SEED } from '../data/worldConfig';
import {
  createAnimalRecord,
  getAnimalTraitBonuses,
  getAnimalWinterFodderNeed,
  getCaravanHorseSpeedMult,
  getStableHorseCapacity,
  stepAnimalBreedingDaily,
} from './animalBreeding';
import {
  buyStableHorse,
  getAnimalSellValue,
  sellBreedingAnimal,
  setPuppyTrainingTarget,
  startWarhorseTraining,
} from './breedingActions';
import { resolveRaidAutoBattle } from './combatAuto';
import { computeWinterGrainRequired, computeWinterHayRequired } from './haymaking';
import { generateWorldMap } from './mapGen';
import { deserializeSavePayload, SAVE_SCHEMA_VERSION, serializeSavePayload } from './persistence';
import { spawnRaidState } from './raids';
import { createInitialSettlement, type BuildingInstance, type SettlementState } from './settlement';
import { dispatchTradeAgent } from './worldAgents';

function withStableAndHerder(seed = DEFAULT_MAP_SEED): SettlementState {
  const map = generateWorldMap(seed);
  const base = createInitialSettlement(map);
  const stable: BuildingInstance = {
    ...base.buildings[0],
    id: 'bld-stable-test',
    typeId: 'stable',
    label: BUILDINGS_CONFIG.stable.name,
    x: 42,
    y: 42,
    width: BUILDINGS_CONFIG.stable.width,
    height: BUILDINGS_CONFIG.stable.height,
    status: 'completed',
    progress: 100,
    hp: 300,
    maxHp: 300,
    occupants: 0,
  };
  const kennel: BuildingInstance = {
    ...stable,
    id: 'bld-kennel-test',
    typeId: 'kennel',
    label: BUILDINGS_CONFIG.kennel.name,
    x: 50,
    y: 42,
    width: BUILDINGS_CONFIG.kennel.width,
    height: BUILDINGS_CONFIG.kennel.height,
  };
  const barn: BuildingInstance = {
    ...stable,
    id: 'bld-barn-test',
    typeId: 'barn',
    label: BUILDINGS_CONFIG.barn.name,
    x: 56,
    y: 42,
    width: BUILDINGS_CONFIG.barn.width,
    height: BUILDINGS_CONFIG.barn.height,
  };
  const villagers = base.villagers.map((v, i) => (i === 0 ? { ...v, role: 'herder' as const } : v));
  return {
    ...base,
    settlementTier: 3,
    villagers,
    buildings: [...base.buildings, stable, kennel, barn],
    resources: { ...base.resources, pfennigs: 2000, leather: 10, hides: 10, hay: 2000, grain: 800 },
  };
}

test('v0.8.1: version, stable config, herder role, sprites, buyStableHorse & capacity', () => {
  assert.equal(APP_VERSION, 'v2.2.0');
  const stableCfg = BUILDINGS_CONFIG.stable;
  assert.equal(stableCfg.tier, 3);
  assert.equal(stableCfg.width, 7);
  assert.equal(stableCfg.height, 6);
  assert.equal(VILLAGER_ROLES.herder.label, 'Животновод / Конюх');
  assert.ok(ANIMAL_SPRITE_KEYS.includes('animal:warhorse'));
  assert.ok(BUILDING_SPRITE_KEYS.includes('building:stable'));

  let state = withStableAndHerder();
  assert.equal(getStableHorseCapacity(state.buildings), BREEDING_RULES.stableHorseCapacity);

  for (let i = 0; i < 6; i += 1) {
    const res = buyStableHorse(state, 'work_horse', 5 + i);
    assert.equal(res.ok, true);
    state = res.settlement;
  }
  assert.equal(state.animals?.length, 6);
  assert.equal(state.livestock.horse, 6);

  const overflow = buyStableHorse(state, 'work_horse', 12);
  assert.equal(overflow.ok, false);
});

test('v0.8.1: seasonal breeding, pedigree traits, maturation, warhorse & puppy training, noble sale', () => {
  let state = withStableAndHerder();
  const sire = createAnimalRecord('an-1', 'work_horse', 'male', 'adult', 11, {
    traits: ['swift', 'hardy'],
    pedigreeQuality: 2,
  });
  const dam = createAnimalRecord('an-2', 'work_horse', 'female', 'adult', 22, {
    traits: ['fertile', 'heavy_draft'],
    pedigreeQuality: 2,
  });
  const pup = createAnimalRecord('dog-1', 'dog', 'male', 'young', 33, {
    traits: ['wolfhound', 'fierce'],
    pedigreeQuality: 2,
    dogRole: 'hunting',
  });
  state = { ...state, animals: [sire, dam, pup] };

  // Seasonal breeding with advanceDaysCount should produce young offspring inheriting parent traits
  let born = false;
  for (let d = 1; d <= 25 && !born; d += 1) {
    const step = stepAnimalBreedingDaily(state, 'spring', d, 777 + d, true, 10);
    if (step.animals.length > state.animals!.length) {
      born = true;
      const foal = step.animals[step.animals.length - 1];
      assert.equal(foal.stage, 'young');
      assert.ok(foal.parentIds?.includes('an-1') && foal.parentIds?.includes('an-2'));
      assert.ok(foal.pedigreeQuality >= 2);
      assert.ok(foal.traits.length >= 1);
      state = { ...state, animals: step.animals };
    }
  }
  assert.equal(born, true);

  // Puppy training target & maturation
  const pupTarget = setPuppyTrainingTarget(state, 'dog-1', 'war');
  assert.equal(pupTarget.ok, true);
  state = pupTarget.settlement;

  // Start warhorse training (consumes 1 leather)
  const leatherBefore = state.resources.leather;
  const started = startWarhorseTraining(state, 'an-1', 15);
  assert.equal(started.ok, true);
  state = started.settlement;
  assert.equal(state.resources.leather, leatherBefore - 1);

  // Advance 45 days with active herder -> warhorse Panzerreiter ready & puppy grown to adult war dog
  const trained = stepAnimalBreedingDaily(state, 'summer', 60, 42, true, 45);
  const warhorse = trained.animals.find((a) => a.id === 'an-1')!;
  const grownDog = trained.animals.find((a) => a.id === 'dog-1')!;
  assert.equal(warhorse.species, 'warhorse');
  assert.equal(grownDog.stage, 'adult');
  assert.equal(grownDog.dogRole, 'war');

  // Noble warhorse sale (no merchant needed, 180/300/420 by 1-3★)
  const wh3 = { ...warhorse, pedigreeQuality: 3 as const };
  assert.equal(getAnimalSellValue(wh3), 420);
  const pfBefore = state.resources.pfennigs;
  const sold = sellBreedingAnimal({ ...state, animals: [wh3] }, wh3.id, null, 61);
  assert.equal(sold.ok, true);
  assert.equal(sold.settlement.resources.pfennigs, pfBefore + 420);
});

test('v0.8.1: trait bonuses, winter fodder, caravan speed, warhorse combat power, v0.7.3 save migration', () => {
  const base = withStableAndHerder();
  const cow = createAnimalRecord('an-c', 'cow', 'female', 'adult', 1, { traits: ['high_milk'] });
  const sheep = createAnimalRecord('an-s', 'sheep', 'female', 'adult', 2, { traits: ['fine_wool'] });
  const ox = createAnimalRecord('an-o', 'ox', 'male', 'adult', 3, { traits: ['heavy_draft'] });
  const horse = createAnimalRecord('an-h', 'work_horse', 'male', 'adult', 4, { traits: ['swift', 'hardy'] });
  const warhorse = createAnimalRecord('an-w', 'warhorse', 'male', 'adult', 5, { traits: ['mighty'] });
  const dog = createAnimalRecord('dog-1', 'dog', 'male', 'adult', 6, {
    traits: ['tracker', 'wolfhound', 'fierce'],
    dogRole: 'war',
  });

  const bonuses = getAnimalTraitBonuses([cow, sheep, ox, horse, warhorse, dog]);
  assert.equal(bonuses.dairyBonusMult, 1.3);
  assert.equal(bonuses.woolBonusMult, 1.4);
  assert.ok(bonuses.draftTraitMult > 1);
  assert.equal(bonuses.caravanSpeedMult, 1.5);
  assert.ok(bonuses.winterFodderMult < 1);
  assert.equal(bonuses.trackerCount, 1);
  assert.equal(bonuses.wolfhoundCount, 1);
  assert.equal(bonuses.fierceCount, 1);
  assert.ok(bonuses.warhorsePower > BREEDING_RULES.warhorseBasePower);

  // Winter fodder forecast includes warhorse + hardy (-20%)
  const need = getAnimalWinterFodderNeed([horse, warhorse], base.livestock);
  assert.ok(need.hayKg > ANIMAL_SPECIES_CONFIG.warhorse.winterHayKg);
  assert.ok(need.grainKg > ANIMAL_SPECIES_CONFIG.warhorse.winterGrainKg);
  assert.equal(computeWinterHayRequired(base.livestock, [horse, warhorse]), need.hayKg);
  assert.equal(computeWinterGrainRequired(base.livestock, [horse, warhorse]), need.grainKg);

  // Caravan speed multiplier (+50% with swift horse vs no horse)
  assert.equal(getCaravanHorseSpeedMult({ animals: [horse], livestock: { ...base.livestock, horse: 1 } }), 1.5);
  const slowAgent = dispatchTradeAgent(base, 'braunschweig', false, 'salt', 'spring', 5);
  const fastAgent = dispatchTradeAgent(
    { ...base, animals: [horse], livestock: { ...base.livestock, horse: 1 } },
    'braunschweig',
    false,
    'salt',
    'spring',
    5,
  );
  assert.equal(slowAgent.ok && fastAgent.ok, true);
  assert.ok(fastAgent.settlement.worldMap!.agents[0].oneWayDays <= slowAgent.settlement.worldMap!.agents[0].oneWayDays);

  // Combat warhorse power & dog bonuses apply in resolveRaidAutoBattle
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  const spawned = spawnRaidState(
    map,
    {
      ...base,
      animals: [warhorse, dog],
      dogs: [{ id: 'dog-1', type: 'war' as const, name: 'Волк', squadId: 'squad-1', hungryDays: 0 }],
    },
    'wolves',
    10,
  );
  assert.equal(spawned.ok, true);
  const battle = resolveRaidAutoBattle(spawned.settlement, 10);
  assert.equal(battle.ok, true);

  // v0.7.3 legacy save without animals[] safely migrates into AnimalRecord[]
  const legacyPayload = JSON.parse(
    serializeSavePayload({
      version: SAVE_SCHEMA_VERSION,
      savedAtIso: new Date().toISOString(),
      mapSeed: DEFAULT_MAP_SEED,
      biomeId: 'river_valley',
      totalTicks: 120,
      speed: 1,
      lastProcessedDay: 5,
      lastMealSlot: 10,
      settlement: {
        ...base,
        livestock: { chickens: 2, sheep: 1, pig: 1, cow: 1, ox: 0, horse: 1 },
        dogs: [{ id: 'legacy-dog', type: 'hunting', name: 'Буран', squadId: null, hungryDays: 0 }],
        animals: undefined,
      },
    }),
  ) as Record<string, unknown>;
  (legacyPayload.settlement as Record<string, unknown>).animals = undefined;
  const loaded = deserializeSavePayload(JSON.stringify(legacyPayload));
  assert.ok(loaded && loaded.settlement.animals && loaded.settlement.animals.length === 7);
});
