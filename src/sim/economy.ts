import { BIOMES_CONFIG } from '../data/biomesConfig';
import { LIVESTOCK_RULES } from '../data/livestockConfig';
import { PRODUCTION_RULES } from '../data/recipesConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import type { SeasonId } from '../data/worldConfig';
import { stepArmoryProduction } from './armory';
import { getSettlementStats } from './buildingSystem';
import { getCultureFurMult, getSettlementCulture } from './cultureModifiers';
import { getCropYieldMultiplier, getWeather, isRiverPortFlooded, isStoneMiningBlocked } from './disasterTypes';
import {
  appendEventLogs, butcherCarcass, hasCompletedBuilding, holdHearthFeast,
  holdMeadHallGreatFeast, round2, selectDeterministicPrey, type FeastResult,
} from './economyHelpers';
import { getAnimalTraitBonuses, stepAnimalBreedingDaily, syncHerdAndDogsFromAnimals } from './animalBreeding';
import { stepDailyFarming } from './farming';
import { getHuntingDogModifiers, stepKennelDaily } from './kennel';
import { computeDraftBonuses, hasActiveHerder, stepDailyLivestock } from './livestock';
import { processHaymakingTick, processWinterFeedingTick } from './haymaking';
import { calculateDailyDemand, type DailyResourceFlows, type SettlementEventLogEntry, type SettlementState } from './settlement';
import { stepTier2CraftBuildings } from './tier2Economy';
import { stepTier4DailyBuildings } from './tier4';
import { hasPerk } from './characterProgression';
import { isOnMilitaryDuty } from './squads';
import { computeWorkSpeedMultiplier, type Villager } from './villagers';
import { isVillagerOnWatchtowerDuty } from './watchtower';

export { appendEventLogs, butcherCarcass, holdHearthFeast, holdMeadHallGreatFeast, selectDeterministicPrey, type FeastResult };

export function processDailyProduction(
  state: SettlementState,
  season: SeasonId,
  dayOfYear: number,
  dayNumber: number,
): SettlementState {
  const res: ResourceInventory = { ...state.resources };
  const logs: SettlementEventLogEntry[] = [];
  let villagers: readonly Villager[] = state.villagers;

  const hasHunterCamp = hasCompletedBuilding(state.buildings, 'hunter_camp');
  const hasWoodchopper = hasCompletedBuilding(state.buildings, 'woodchopper');
  const hasRiverPier = hasCompletedBuilding(state.buildings, 'river_pier') && !isRiverPortFlooded(state);
  const stoneBlocked = isStoneMiningBlocked(state);
  const hasSmithy = hasCompletedBuilding(state.buildings, 'smithy');
  const hasArmory = hasCompletedBuilding(state.buildings, 'armory');
  const armoryBusy = hasArmory && Boolean(state.armoryActiveJob || state.armoryQueue.length > 0);
  const hasCellar = getSettlementStats(state).hasCellarSmokehouse;
  const hasActiveConstruction = state.buildings.some((b) => b.status === 'under_construction');

  const demand = calculateDailyDemand(state, season);
  const priority = state.globalPriority;
  const isWinter = season === 'winter';
  const rules = PRODUCTION_RULES;
  const completedFieldsCount = state.buildings.filter((b) => b.typeId === 'field' && b.status === 'completed').length;
  const woodcuttersCount = villagers.filter((v) => v.role === 'woodcutter' && !isOnMilitaryDuty(state, v)).length;
  const traitBonuses = getAnimalTraitBonuses(state.animals);
  const draft = computeDraftBonuses(state.livestock, completedFieldsCount, woodcuttersCount, traitBonuses.draftTraitMult);

  let toolWorkerDays = 0;
  const hasTools = () => res.tools >= 1;
  let farmerLaborDays = 0;
  let farmerHasSkillOrTool = hasTools();
  let hunterPowerDays = 0;
  let leadHunterName = 'Охотник';
  let firewoodSplittersUsed = 0;
  const firewoodTargetKg = Math.max(
    demand.firewoodKgPerDay * (isWinter ? 14 : 10),
    priority === 'firewood_survival' ? 1200 : 500,
  );

  const biomeCfg = BIOMES_CONFIG[state.biomeId ?? 'river_valley'];
  const culture = getSettlementCulture(state);
  if (biomeCfg.sheepBonusMult > 1 && state.livestock.sheep > 0) {
    res.cloth = round2(res.cloth + state.livestock.sheep * 0.15);
  }
  for (const v of villagers) {
    if (v.age <= 5 || isOnMilitaryDuty(state, v) || isVillagerOnWatchtowerDuty(state, v.id)) continue;
    if (
      hasActiveConstruction &&
      (v.role === 'builder' || v.role === 'laborer' || priority === 'build_and_fields')
    ) {
      continue;
    }

    const baseMult = computeWorkSpeedMultiplier(v, villagers, state.relationships, culture) * (state.eventWorkSpeedMult ?? 1);
    const usesTool = hasTools();
    const wearFactor = hasPerk(v, 'golden_hands') ? 0.6 : 1;
    const effMult = baseMult * (usesTool ? rules.toolEfficiencyMultiplier : 1);
    const divertedToFirewood =
      priority === 'firewood_survival' && v.role !== 'smith' && v.role !== 'fisher';
    const divertedToFields =
      priority === 'build_and_fields' &&
      !hasActiveConstruction &&
      (v.role === 'builder' || v.role === 'laborer');

    if (divertedToFirewood || v.role === 'woodcutter') {
      if (usesTool) toolWorkerDays += wearFactor;
      const shouldSplit =
        res.logs >= 1 &&
        (res.firewood < firewoodTargetKg || priority === 'firewood_survival') &&
        (firewoodSplittersUsed === 0 || res.firewood < demand.firewoodKgPerDay * 5);

      if (shouldSplit) {
        firewoodSplittersUsed += 1;
        if (hasWoodchopper) {
          const logsReq = usesTool ? rules.woodcutting.chopLogsWithTool : rules.woodcutting.chopLogsNoTool;
          const fwOut = usesTool ? rules.woodcutting.chopFirewoodWithToolKg : rules.woodcutting.chopFirewoodNoToolKg;
          const actualLogs = Math.min(Math.floor(res.logs), logsReq);
          if (actualLogs >= 1) {
            res.logs = round2(res.logs - actualLogs);
            res.firewood = round2(res.firewood + fwOut * (actualLogs / logsReq) * baseMult);
          }
        } else {
          res.logs = round2(res.logs - rules.woodcutting.manualLogs);
          res.firewood = round2(res.firewood + rules.woodcutting.manualFirewoodKg * baseMult);
        }
      } else {
        const baseLogs = usesTool ? rules.woodcutting.logsPerDayWithTool : rules.woodcutting.logsPerDayNoTool;
        res.logs = round2(
          res.logs +
            baseLogs * (isWinter ? rules.woodcutting.winterMultiplier : 1) * baseMult * draft.logHaulMultiplier,
        );
      }
      continue;
    }

    if (v.role === 'farmer' || divertedToFields) {
      if (usesTool) toolWorkerDays += wearFactor;
      farmerLaborDays += effMult;
      if (v.skills.farming >= rules.farming.skillBonusThreshold) farmerHasSkillOrTool = true;
      continue;
    }

    if (v.role === 'hunter') {
      if (hasHunterCamp) {
        if (usesTool) toolWorkerDays += wearFactor;
        hunterPowerDays += effMult * (isWinter ? rules.hunting.winterEfficiencyMultiplier : 1);
        leadHunterName = v.name;
      }
      continue;
    }

    if (v.role === 'fisher') {
      const hasShoreWater = biomeCfg.hasRiver || biomeCfg.hasCoast;
      if (hasRiverPier || hasShoreWater) {
        if (usesTool && !isWinter) toolWorkerDays += wearFactor;
        const pierMult = hasRiverPier ? 1 : 0.5;
        const fishKg =
          (isWinter
            ? rules.fishing.winterIceFishKg
            : (usesTool ? rules.fishing.fishKgWithTool : rules.fishing.fishKgNoTool) * baseMult) *
          (biomeCfg.hasCoast ? 1.25 : 1) *
          pierMult;
        res.meatFresh = round2(res.meatFresh + fishKg);
        if (hasRiverPier && biomeCfg.hasCoast) res.salt = round2(res.salt + 0.5);
      }
      continue;
    }

    if (v.role === 'smith') {
      if (hasSmithy && !armoryBusy) {
        if (usesTool) toolWorkerDays += 0.5 * wearFactor;
        const sm = rules.smithy;
        const canSmeltFuel = res.charcoal >= sm.smeltCharcoalInKg || res.firewood >= sm.smeltFirewoodInKg;
        const canForgeFuel = res.charcoal >= sm.forgeCharcoalInKg || res.firewood >= sm.forgeFirewoodInKg;
        if (res.iron < sm.targetIronReserveKg && res.bogOre >= sm.smeltBogOreInKg && canSmeltFuel) {
          res.bogOre = round2(res.bogOre - sm.smeltBogOreInKg);
          const usedCharcoal = res.charcoal >= sm.smeltCharcoalInKg;
          if (usedCharcoal) res.charcoal = round2(res.charcoal - sm.smeltCharcoalInKg);
          else res.firewood = round2(res.firewood - sm.smeltFirewoodInKg);
          const smithYield = round2(sm.smeltIronOutKg * (hasPerk(v, 'master_smith') ? 1.25 : 1));
          res.iron = round2(res.iron + smithYield);
          logs.push({ id: `smelt-${dayNumber}-${v.id}`, day: dayNumber, kind: 'craft', text: `Кузница: ${v.name} выплавил +${smithYield} кг железа (${usedCharcoal ? 'на угле' : 'на дровах'})` });
        } else if (res.iron >= sm.forgeIronInKg && res.bones >= sm.forgeBonesInKg && canForgeFuel) {
          res.iron = round2(res.iron - sm.forgeIronInKg);
          const usedCharcoal = res.charcoal >= sm.forgeCharcoalInKg;
          if (usedCharcoal) res.charcoal = round2(res.charcoal - sm.forgeCharcoalInKg);
          else res.firewood = round2(res.firewood - sm.forgeFirewoodInKg);
          res.bones = round2(res.bones - sm.forgeBonesInKg);
          res.tools = round2(res.tools + sm.forgeToolsOut);
          logs.push({ id: `forge-${dayNumber}-${v.id}`, day: dayNumber, kind: 'craft', text: `Кузница: ${v.name} выковал +1 инструмент (${usedCharcoal ? 'на угле' : 'на дровах'})` });
        }
      }
      continue;
    }

    if (v.role === 'laborer') {
      if (usesTool) toolWorkerDays += wearFactor;
      const g = rules.gathering;
      const winterMod = isWinter ? g.winterMultiplier : 1;
      if (res.firewood < 220 && res.logs >= 1) {
        res.logs = round2(res.logs - 1);
        res.firewood = round2(res.firewood + rules.woodcutting.manualFirewoodKg * baseMult);
      } else if (!stoneBlocked && res.stone < g.stoneStockTargetKg && res.stone <= res.clay) {
        res.stone = round2(res.stone + (usesTool ? g.stoneKgWithTool : g.stoneKgNoTool) * winterMod * baseMult * biomeCfg.miningBonusMult);
        if (biomeCfg.id === 'mountain_gorge' && dayNumber % 4 === 0) res.silver = round2(res.silver + 0.05);
      } else if (res.clay < g.clayStockTargetKg) {
        res.clay = round2(res.clay + (usesTool ? g.clayKgWithTool : g.clayKgNoTool) * winterMod * baseMult);
      } else if (!stoneBlocked && res.bogOre < g.bogOreStockTargetKg) {
        res.bogOre = round2(res.bogOre + (usesTool ? g.bogOreKgWithTool : g.bogOreKgNoTool) * winterMod * baseMult * biomeCfg.miningBonusMult);
      }
    }
  }

  const livestockStep = stepDailyLivestock(state, res, dayOfYear, dayNumber);
  logs.push(...livestockStep.logs);

  const hayStep = processHaymakingTick({ ...state, resources: res, livestock: livestockStep.herd }, dayOfYear, season, getWeather(state) === 'rain');
  const winterFed = processWinterFeedingTick(hayStep, season);
  for (const [k, v] of Object.entries(winterFed.resources)) {
    if (k in res) (res as Record<string, number>)[k] = v;
  }
  if (winterFed.livestockStarving && dayOfYear % 5 === 0) {
    logs.push({ id: `livestock-starving-${dayNumber}`, day: dayNumber, kind: 'warning', text: 'Внимание: Скот голодает из-за нехватки сена или зерна в амбаре!' });
  }

  const manureYieldMult = hasActiveHerder(state)
    ? LIVESTOCK_RULES.manureYieldMultiplierHerder
    : LIVESTOCK_RULES.manureYieldMultiplierBase;
  const hasThriftyFarmer = villagers.some((v) => v.role === 'farmer' && !isOnMilitaryDuty(state, v) && hasPerk(v, 'thrifty_farmer'));
  const farmRes = stepDailyFarming(
    state.buildings, livestockStep.fieldPlots, res, season, dayOfYear, dayNumber,
    farmerLaborDays * draft.farmLaborMultiplier, farmerHasSkillOrTool, manureYieldMult,
    getCropYieldMultiplier(state, dayNumber) * biomeCfg.cropYieldMult * (hasThriftyFarmer ? 1.2 : 1),
  );
  logs.push(...farmRes.logs);

  const hasPathfinderHunter = villagers.some((v) => v.role === 'hunter' && !isOnMilitaryDuty(state, v) && hasPerk(v, 'pathfinder'));
  const huntingDogMod = getHuntingDogModifiers(state.dogs, state.animals);
  let nextHuntingProgress = state.huntingProgress + hunterPowerDays * huntingDogMod.speedMultiplier;
  let nextCatchCount = state.huntingCatchCount;
  while (hasHunterCamp && nextHuntingProgress >= rules.hunting.baseDaysPerCatch) {
    nextHuntingProgress -= rules.hunting.baseDaysPerCatch;
    nextCatchCount += 1;
    const prey = selectDeterministicPrey(dayNumber * 31 + nextCatchCount * 17);
    butcherCarcass(res, prey);
    if (prey.furs > 0 && nextCatchCount % 4 === 0 && (hasPathfinderHunter || getCultureFurMult(culture) > 1)) res.furs = round2(res.furs + 1);
    const peltText = prey.furs > 0 ? '+1 пушнина' : '+1 шкура';
    logs.push({
      id: `hunt-${dayNumber}-${nextCatchCount}`,
      day: dayNumber,
      kind: 'hunt',
      text: `Охота (${leadHunterName}): ${prey.label} — +${prey.meatFreshKg} кг мяса, ${peltText}, +${prey.bonesKg} кг костей`,
    });
  }

  const kennelStep = stepKennelDaily(state.dogs, res, dayNumber);
  logs.push(...kennelStep.logs);
  const breedStep = stepAnimalBreedingDaily(
    { ...state, animals: state.animals && state.animals.length > 0 ? state.animals : undefined, livestock: livestockStep.herd, dogs: kennelStep.dogs },
    season, dayNumber, dayOfYear * 17 + dayNumber, hasActiveHerder(state),
  );
  logs.push(...breedStep.logs);
  const syncedAnimals = breedStep.animals.length > 0 ? syncHerdAndDogsFromAnimals(breedStep.animals, kennelStep.dogs) : null;

  const tier2Step = stepTier2CraftBuildings(state, res, villagers, season, dayNumber, demand.firewoodKgPerDay);
  villagers = tier2Step.villagers;
  logs.push(...tier2Step.logs);

  const tier4Step = stepTier4DailyBuildings(state, res, villagers, dayNumber, Math.floor((dayNumber - 1) / 180) + 1);
  villagers = tier4Step.villagers;
  logs.push(...tier4Step.logs);

  const armoryStep = stepArmoryProduction(state, villagers, dayNumber);
  logs.push(...armoryStep.logs);

  const unclothedIdx = villagers.findIndex((v) => !v.hasWarmClothes);
  if (
    unclothedIdx >= 0 &&
    res.hides >= rules.tailoring.hidesPerWarmClothes &&
    res.bones >= rules.tailoring.bonesKgPerWarmClothes
  ) {
    res.hides = round2(res.hides - rules.tailoring.hidesPerWarmClothes);
    res.bones = round2(res.bones - rules.tailoring.bonesKgPerWarmClothes);
    const recipient = villagers[unclothedIdx];
    villagers = villagers.map((v, i) => (i === unclothedIdx ? { ...v, hasWarmClothes: true } : v));
    res.warmClothes = villagers.filter((v) => v.hasWarmClothes).length;
    logs.push({
      id: `tailor-${dayNumber}-${recipient.id}`,
      day: dayNumber,
      kind: 'craft',
      text: `Пошив: ${recipient.name} получил тёплый тулуп (−1 шкура, −0.5 кг костей)`,
    });
  }

  if (hasCellar) {
    let saltedBatches = 0;
    while (
      saltedBatches < rules.salting.maxBatchesPerDay &&
      res.meatFresh >= rules.salting.meatFreshInKg &&
      res.salt >= rules.salting.saltInKg
    ) {
      res.meatFresh = round2(res.meatFresh - rules.salting.meatFreshInKg);
      res.salt = round2(res.salt - rules.salting.saltInKg);
      res.meatSalted = round2(res.meatSalted + rules.salting.meatSaltedOutKg);
      saltedBatches += 1;
    }
    if (saltedBatches > 0) {
      logs.push({
        id: `salt-${dayNumber}`,
        day: dayNumber,
        kind: 'craft',
        text: `Засолка: +${saltedBatches * rules.salting.meatSaltedOutKg} кг солёного мяса (−${saltedBatches} кг соли)`,
      });
    }
  }

  let nextToolWear = state.toolWearAccumulator + toolWorkerDays;
  while (nextToolWear >= rules.toolWearWorkerDaysPerTool && res.tools >= 1) {
    nextToolWear -= rules.toolWearWorkerDaysPerTool;
    res.tools = round2(res.tools - 1);
    logs.push({
      id: `tool-wear-${dayNumber}-${Math.round(nextToolWear)}`,
      day: dayNumber,
      kind: 'warning',
      text: 'Износ: 1 инструмент пришёл в негодность',
    });
  }

  const prevFood = state.resources.offal + state.resources.dairy + state.resources.meatFresh + state.resources.meatSalted + state.resources.flour;
  const nextFood = res.offal + res.dairy + res.meatFresh + res.meatSalted + res.flour;
  const dailyFlows: DailyResourceFlows = {
    grainDeltaKg: round2(res.grain - state.resources.grain),
    foodProducedKg: round2(nextFood - prevFood),
    firewoodProducedKg: round2(res.firewood - state.resources.firewood),
    logsDelta: round2(res.logs - state.resources.logs),
    ironDeltaKg: round2(res.iron - state.resources.iron),
    hidesAndFursDelta: round2(res.hides + res.furs - (state.resources.hides + state.resources.furs)),
  };

  return {
    ...state,
    resources: res,
    equipmentStock: armoryStep.equipmentStock,
    armoryActiveJob: armoryStep.armoryActiveJob,
    armoryQueue: armoryStep.armoryQueue,
    villagers,
    dynasty: tier4Step.dynasty,
    fieldPlots: farmRes.fieldPlots,
    livestock: syncedAnimals ? syncedAnimals.livestock : livestockStep.herd,
    animals: breedStep.animals,
    dogs: syncedAnimals ? syncedAnimals.dogs : kennelStep.dogs,
    pigBreedProgress: livestockStep.pigBreedProgress,
    toolWearAccumulator: round2(nextToolWear),
    huntingProgress: round2(nextHuntingProgress),
    huntingCatchCount: nextCatchCount,
    charcoalPitProgress: tier2Step.charcoalPitProgress,
    dailyFlows,
    eventLog: appendEventLogs(state.eventLog, logs),
    stats: {
      ...state.stats,
      totalGrainHarvestedKg: round2(state.stats.totalGrainHarvestedKg + farmRes.harvestedGrainKg),
      totalCarcassesHunted: nextCatchCount,
    },
  };
}
