import { PRODUCTION_RULES } from '../data/recipesConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import { DAYS_PER_SEASON, type SeasonId } from '../data/worldConfig';
import { getFieldScaleMetrics } from './buildingPlacement';
import type { BuildingInstance, SettlementEventLogEntry } from './settlement';

export type FieldStage = 'fallow' | 'sowing' | 'growing' | 'ready' | 'harvested';

export interface FieldPlotState {
  readonly buildingId: string;
  readonly stage: FieldStage;
  readonly sowProgress: number;
  readonly growthProgress: number;
  readonly harvestProgress: number;
  readonly seedSpent: boolean;
  readonly frostDamaged: boolean;
  readonly fertility: number;
  readonly harvestsCount: number;
  readonly isFallow: boolean;
  readonly fertilizedByManure: boolean;
  readonly wasSownThisYear: boolean;
  readonly restedFullCycle: boolean;
}

export interface FarmingStepResult {
  readonly fieldPlots: Readonly<Record<string, FieldPlotState>>;
  readonly grainDeltaKg: number;
  readonly harvestedGrainKg: number;
  readonly logs: readonly SettlementEventLogEntry[];
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function createEmptyFieldPlot(buildingId: string): FieldPlotState {
  return {
    buildingId,
    stage: 'fallow',
    sowProgress: 0,
    growthProgress: 0,
    harvestProgress: 0,
    seedSpent: false,
    frostDamaged: false,
    fertility: 100,
    harvestsCount: 0,
    isFallow: false,
    fertilizedByManure: false,
    wasSownThisYear: false,
    restedFullCycle: false,
  };
}

export function normalizeFieldPlot(buildingId: string, raw?: Partial<FieldPlotState>): FieldPlotState {
  const base = createEmptyFieldPlot(buildingId);
  if (!raw) return base;
  const stage = raw.stage ?? base.stage;
  return {
    ...base,
    ...raw,
    buildingId,
    fertility:
      typeof raw.fertility === 'number' && Number.isFinite(raw.fertility)
        ? Math.max(0, Math.min(100, raw.fertility))
        : 100,
    harvestsCount:
      typeof raw.harvestsCount === 'number' && Number.isFinite(raw.harvestsCount)
        ? Math.max(0, Math.floor(raw.harvestsCount))
        : 0,
    isFallow: Boolean(raw.isFallow),
    fertilizedByManure: Boolean(raw.fertilizedByManure),
    wasSownThisYear:
      typeof raw.wasSownThisYear === 'boolean' ? raw.wasSownThisYear : stage !== 'fallow',
    restedFullCycle: Boolean(raw.restedFullCycle),
  };
}

export function fertilityForCompletedHarvests(harvestsCount: number): number {
  const rules = PRODUCTION_RULES.farming;
  if (harvestsCount < rules.fullFertilityHarvests) return 100;
  if (harvestsCount === rules.fullFertilityHarvests) return rules.fourthHarvestFertility;
  return rules.exhaustedFertility;
}

export function syncFieldPlots(
  buildings: readonly BuildingInstance[],
  existing: Readonly<Record<string, FieldPlotState>>,
): Record<string, FieldPlotState> {
  const next: Record<string, FieldPlotState> = {};
  for (const b of buildings) {
    if (b.typeId === 'field' && b.status === 'completed') {
      next[b.id] = existing[b.id]
        ? normalizeFieldPlot(b.id, existing[b.id])
        : createEmptyFieldPlot(b.id);
    }
  }
  return next;
}

export function toggleFieldFallowMode(
  buildings: readonly BuildingInstance[],
  existing: Readonly<Record<string, FieldPlotState>>,
  buildingId: string,
): Record<string, FieldPlotState> {
  const plots = syncFieldPlots(buildings, existing);
  const current = plots[buildingId];
  if (!current) return plots;
  plots[buildingId] = {
    ...current,
    isFallow: !current.isFallow,
  };
  return plots;
}

function resetPlotForWinter(
  plot: FieldPlotState,
  dayNumber: number,
  logs: SettlementEventLogEntry[],
): FieldPlotState {
  const rules = PRODUCTION_RULES.farming;
  const restedFullYear = plot.restedFullCycle && !plot.wasSownThisYear;
  let nextFertility = plot.fertility;
  let nextHarvests = plot.harvestsCount;
  let nextIsFallow = plot.isFallow;

  if (restedFullYear) {
    if (plot.fertility < rules.fallowRestoredFertility || plot.harvestsCount > 0) {
      nextFertility = Math.max(plot.fertility, rules.fallowRestoredFertility);
      nextHarvests = 0;
      nextIsFallow = false;
      logs.push({
        id: `fallow-restore-${dayNumber}-${plot.buildingId}`,
        day: dayNumber,
        kind: 'farm',
        text: `Поле отдохнуло под паром — плодородие восстановлено до ${nextFertility}%`,
      });
    } else {
      nextIsFallow = false;
    }
  }

  return {
    ...plot,
    stage: 'fallow',
    sowProgress: 0,
    growthProgress: 0,
    harvestProgress: 0,
    seedSpent: false,
    frostDamaged: false,
    fertility: nextFertility,
    harvestsCount: nextHarvests,
    isFallow: nextIsFallow,
    fertilizedByManure: false,
    wasSownThisYear: false,
    restedFullCycle: false,
  };
}

export function stepDailyFarming(
  buildings: readonly BuildingInstance[],
  existingPlots: Readonly<Record<string, FieldPlotState>>,
  resources: ResourceInventory,
  season: SeasonId,
  dayOfYear: number,
  dayNumber: number,
  farmerLaborDays: number,
  hasToolOrHighSkill: boolean,
  manureYieldMultiplier = 1.08,
  environmentYieldMult = 1,
): FarmingStepResult {
  const plots = syncFieldPlots(buildings, existingPlots);
  const fieldById = new Map(buildings.filter((b) => b.typeId === 'field').map((b) => [b.id, b]));
  const rules = PRODUCTION_RULES.farming;
  let grainDeltaKg = 0;
  let harvestedGrainKg = 0;
  let remainingLabor = Math.max(0, farmerLaborDays);
  const logs: SettlementEventLogEntry[] = [];

  for (const fieldId of Object.keys(plots)) {
    let plot = plots[fieldId];
    const fb = fieldById.get(fieldId);
    const scale = getFieldScaleMetrics(fb?.width ?? 4, fb?.height ?? 4);

    // Winter resets seasonal crop state & restores rested fallow fields to 95% fertility
    if (season === 'winter') {
      if (plot.stage !== 'fallow' || plot.wasSownThisYear || plot.restedFullCycle) {
        plots[fieldId] = resetPlotForWinter(plot, dayNumber, logs);
      }
      continue;
    }

    // Spring: sow non-fallow fields (60 kg grain seed, 10 worker-days)
    if (season === 'spring') {
      if (plot.stage === 'harvested') {
        plot = resetPlotForWinter(plot, dayNumber, logs);
      }
      if (plot.isFallow && plot.stage === 'fallow') {
        plots[fieldId] = plot;
        continue;
      }
      if (plot.stage === 'fallow' && remainingLabor > 0) {
        if (resources.grain >= scale.seedCostGrainKg) {
          resources.grain = round2(resources.grain - scale.seedCostGrainKg);
          grainDeltaKg = round2(grainDeltaKg - scale.seedCostGrainKg);
          plot = {
            ...plot, stage: 'sowing', seedSpent: true, wasSownThisYear: true, sowProgress: 0, growthProgress: 0.05,
          };
          logs.push({
            id: `sow-start-${dayNumber}-${fieldId}`, day: dayNumber, kind: 'farm',
            text: `Сев на поле ${scale.width}×${scale.height}: высеяно ${scale.seedCostGrainKg} кг зерна`,
          });
        }
      }
      if (plot.stage === 'sowing' && remainingLabor > 0) {
        const needed = (1 - plot.sowProgress) * scale.sowLaborDays;
        const used = Math.min(remainingLabor, needed);
        remainingLabor = Math.max(0, remainingLabor - used);
        const nextSow = Math.min(1, plot.sowProgress + used / scale.sowLaborDays);
        if (nextSow >= 0.999) {
          plot = { ...plot, stage: 'growing', sowProgress: 1, growthProgress: Math.max(plot.growthProgress, 0.2) };
          logs.push({
            id: `sow-done-${dayNumber}-${fieldId}`, day: dayNumber, kind: 'farm',
            text: `Поле ${scale.width}×${scale.height} полностью засеяно — всходы пошли в рост`,
          });
        } else {
          plot = { ...plot, sowProgress: round2(nextSow) };
        }
      } else if (plot.stage === 'growing') {
        plot = {
          ...plot,
          growthProgress: Math.min(0.45, round2(plot.growthProgress + 0.012)),
        };
      }
      plots[fieldId] = plot;
      continue;
    }

    // Summer: sown fields grow green -> golden
    if (season === 'summer') {
      if (plot.stage === 'sowing' && plot.sowProgress >= 0.5) {
        plot = { ...plot, stage: 'growing', sowProgress: 1 };
      }
      if (plot.stage === 'growing') {
        const summerDay = Math.max(1, dayOfYear - DAYS_PER_SEASON);
        const growthRate = environmentYieldMult < 1 ? environmentYieldMult : 1;
        const targetGrowth = Math.min(1, 0.25 + (summerDay / DAYS_PER_SEASON) * 0.75 * growthRate);
        plot = {
          ...plot,
          growthProgress: round2(Math.max(plot.growthProgress, targetGrowth)),
        };
      }
      plots[fieldId] = plot;
      continue;
    }

    // Autumn: ripe fields become ready for harvest; rested fallow fields qualify for winter restore
    if (season === 'autumn') {
      if (plot.isFallow && !plot.wasSownThisYear && !plot.restedFullCycle) {
        plot = { ...plot, restedFullCycle: true };
      }
      if (plot.stage === 'growing') {
        plot = { ...plot, stage: 'ready', growthProgress: 1, harvestProgress: 0 };
      }
      if (plot.stage === 'ready') {
        if (dayOfYear > rules.frostDayOfYear && !plot.frostDamaged) {
          plot = { ...plot, frostDamaged: true };
          logs.push({
            id: `frost-${dayNumber}-${fieldId}`,
            day: dayNumber,
            kind: 'warning',
            text: 'Осенние заморозки повредили неубранное поле (−25% урожая)',
          });
        }
        if (remainingLabor > 0) {
          const needed = (1 - plot.harvestProgress) * scale.harvestLaborDays;
          const used = Math.min(remainingLabor, needed);
          remainingLabor = Math.max(0, remainingLabor - used);
          const nextHarv = Math.min(1, plot.harvestProgress + used / scale.harvestLaborDays);
          if (nextHarv >= 0.999) {
            const baseYield = hasToolOrHighSkill ? scale.skilledHarvestGrainKg : scale.baseHarvestGrainKg;
            const fertilityScale = plot.fertilizedByManure
              ? manureYieldMultiplier
              : Math.max(0.25, plot.fertility / 100);
            const rawYield = baseYield * fertilityScale * Math.max(0.25, environmentYieldMult);
            const finalYield = Math.round(
              plot.frostDamaged ? rawYield * rules.frostPenaltyMultiplier : rawYield,
            );
            resources.grain = round2(resources.grain + finalYield);
            grainDeltaKg = round2(grainDeltaKg + finalYield);
            harvestedGrainKg = round2(harvestedGrainKg + finalYield);

            const nextHarvests = plot.fertilizedByManure ? plot.harvestsCount : plot.harvestsCount + 1;
            const nextFertility = plot.fertilizedByManure
              ? plot.fertility
              : fertilityForCompletedHarvests(nextHarvests);
            plot = {
              ...plot,
              stage: 'harvested',
              harvestProgress: 1,
              harvestsCount: nextHarvests,
              fertility: nextFertility,
            };
            const manureTag = plot.fertilizedByManure ? ', навоз' : '';
            logs.push({
              id: `harvest-${dayNumber}-${fieldId}`,
              day: dayNumber,
              kind: 'farm',
              text: `Жатва: убрано +${finalYield} кг зерна (плодородие ${nextFertility}%${manureTag}${plot.frostDamaged ? ', после заморозков' : ''})`,
            });
          } else {
            plot = { ...plot, harvestProgress: round2(nextHarv) };
          }
        }
      }
      plots[fieldId] = plot;
    }
  }

  return { fieldPlots: plots, grainDeltaKg, harvestedGrainKg, logs };
}

export function countUnharvestedReadyFields(
  plots: Readonly<Record<string, FieldPlotState>>,
): number {
  let count = 0;
  for (const p of Object.values(plots)) {
    if (p.stage === 'ready') count += 1;
  }
  return count;
}
