import { PRODUCTION_RULES } from '../data/recipesConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import { DAYS_PER_SEASON, type SeasonId } from '../data/worldConfig';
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
  };
}

export function syncFieldPlots(
  buildings: readonly BuildingInstance[],
  existing: Readonly<Record<string, FieldPlotState>>,
): Record<string, FieldPlotState> {
  const next: Record<string, FieldPlotState> = {};
  for (const b of buildings) {
    if (b.typeId === 'field' && b.status === 'completed') {
      next[b.id] = existing[b.id] ?? createEmptyFieldPlot(b.id);
    }
  }
  return next;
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
): FarmingStepResult {
  const plots = syncFieldPlots(buildings, existingPlots);
  const rules = PRODUCTION_RULES.farming;
  let grainDeltaKg = 0;
  let harvestedGrainKg = 0;
  let remainingLabor = Math.max(0, farmerLaborDays);
  const logs: SettlementEventLogEntry[] = [];

  const fieldIds = Object.keys(plots);

  for (const fieldId of fieldIds) {
    let plot = plots[fieldId];

    // Winter resets all plots to fallow ready for next spring
    if (season === 'winter') {
      if (plot.stage !== 'fallow') {
        plots[fieldId] = createEmptyFieldPlot(fieldId);
      }
      continue;
    }

    // Spring: sow fallow/sowing fields (60 kg grain seed, 10 worker-days)
    if (season === 'spring') {
      if (plot.stage === 'harvested') {
        plot = createEmptyFieldPlot(fieldId);
      }
      if (plot.stage === 'fallow' && remainingLabor > 0) {
        // Sowing uses grain including seed reserve (that is the purpose of the seed reserve)
        if (resources.grain >= rules.seedCostGrainKg) {
          resources.grain = round2(resources.grain - rules.seedCostGrainKg);
          grainDeltaKg = round2(grainDeltaKg - rules.seedCostGrainKg);
          plot = {
            ...plot,
            stage: 'sowing',
            seedSpent: true,
            sowProgress: 0,
            growthProgress: 0.05,
          };
          logs.push({
            id: `sow-start-${dayNumber}-${fieldId}`,
            day: dayNumber,
            kind: 'farm',
            text: `Сев на поле: высеяно ${rules.seedCostGrainKg} кг зерна`,
          });
        }
      }
      if (plot.stage === 'sowing' && remainingLabor > 0) {
        const needed = (1 - plot.sowProgress) * rules.sowLaborDays;
        const used = Math.min(remainingLabor, needed);
        remainingLabor = Math.max(0, remainingLabor - used);
        const nextSow = Math.min(1, plot.sowProgress + used / rules.sowLaborDays);
        if (nextSow >= 0.999) {
          plot = {
            ...plot,
            stage: 'growing',
            sowProgress: 1,
            growthProgress: Math.max(plot.growthProgress, 0.2),
          };
          logs.push({
            id: `sow-done-${dayNumber}-${fieldId}`,
            day: dayNumber,
            kind: 'farm',
            text: 'Поле полностью засеяно — всходы пошли в рост',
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
        const targetGrowth = Math.min(1, 0.25 + (summerDay / DAYS_PER_SEASON) * 0.75);
        plot = {
          ...plot,
          growthProgress: round2(Math.max(plot.growthProgress, targetGrowth)),
        };
      }
      plots[fieldId] = plot;
      continue;
    }

    // Autumn: ripe fields become ready for harvest; frost after day 125 cuts yield by 25%
    if (season === 'autumn') {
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
          const needed = (1 - plot.harvestProgress) * rules.harvestLaborDays;
          const used = Math.min(remainingLabor, needed);
          remainingLabor = Math.max(0, remainingLabor - used);
          const nextHarv = Math.min(1, plot.harvestProgress + used / rules.harvestLaborDays);
          if (nextHarv >= 0.999) {
            const baseYield = hasToolOrHighSkill
              ? rules.skilledOrToolHarvestGrainKg
              : rules.baseHarvestGrainKg;
            const finalYield = Math.round(
              plot.frostDamaged ? baseYield * rules.frostPenaltyMultiplier : baseYield,
            );
            resources.grain = round2(resources.grain + finalYield);
            grainDeltaKg = round2(grainDeltaKg + finalYield);
            harvestedGrainKg = round2(harvestedGrainKg + finalYield);
            plot = { ...plot, stage: 'harvested', harvestProgress: 1 };
            logs.push({
              id: `harvest-${dayNumber}-${fieldId}`,
              day: dayNumber,
              kind: 'farm',
              text: `Жатва: убрано +${finalYield} кг зерна${plot.frostDamaged ? ' (после заморозков)' : ''}`,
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
