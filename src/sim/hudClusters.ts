import { getNonGrainFoodKg } from '../data/resourcesConfig';
import type { SeasonId } from '../data/worldConfig';
import { getFoodDaysRemaining } from './foodEmergency';
import type { SettlementState } from './settlement';

export type HudClusterId = 'provisions' | 'materials' | 'treasury' | 'folk';

export interface HudResourceDetail {
  readonly label: string;
  readonly value: string;
}

export interface HudResourceCluster {
  readonly id: HudClusterId;
  readonly label: string;
  readonly headline: string;
  readonly subline: string;
  readonly alert: boolean;
  readonly details: readonly HudResourceDetail[];
}

function safeInt(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
}

function safeFloor(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
}

export function computeHudResourceClusters(
  settlement: SettlementState,
  season: SeasonId,
): readonly HudResourceCluster[] {
  const r = settlement.resources;
  const nonGrainKg = safeInt(getNonGrainFoodKg(r));
  const grainKg = safeInt(r.grain);
  const foodDays = Math.max(0, Number.isFinite(getFoodDaysRemaining(settlement, season)) ? getFoodDaysRemaining(settlement, season) : 0);

  const logsCount = safeFloor(r.logs);
  const firewoodKg = safeInt(r.firewood);
  const stoneKg = safeInt(r.stone);
  const clayKg = safeInt(r.clay);
  const ironKg = safeInt(r.iron);

  const pf = safeInt(r.pfennigs);
  const silverKg = Number.isFinite(r.silver) ? Math.max(0, Math.round(r.silver * 10) / 10) : 0;
  const saltKg = safeInt(r.salt);
  const hides = safeInt(r.hides);

  const pop = settlement.villagers.length;
  const avgMood =
    pop > 0
      ? Math.round(settlement.villagers.reduce((sum, v) => sum + (Number.isFinite(v.needs.mood) ? v.needs.mood : 50), 0) / pop)
      : 0;
  const fighters = settlement.villagers.filter((v) => v.role === 'retainer' || v.isMercenary).length;

  return [
    {
      id: 'provisions',
      label: 'Провизия',
      headline: `${nonGrainKg + grainKg} кг`,
      subline: `${foodDays} дн.`,
      alert: foodDays < 5,
      details: [
        { label: 'Еда (мясо/мука/мол.)', value: `${nonGrainKg} кг` },
        { label: 'Зерно', value: `${grainKg} кг` },
        { label: 'Соль', value: `${saltKg} кг` },
        { label: 'Запас на дней', value: `${foodDays} дн.` },
      ],
    },
    {
      id: 'materials',
      label: 'Материалы',
      headline: `${logsCount} брёв.`,
      subline: `${firewoodKg} кг др.`,
      alert: firewoodKg < 150,
      details: [
        { label: 'Брёвна', value: `${logsCount} шт.` },
        { label: 'Дрова', value: `${firewoodKg} кг` },
        { label: 'Камень', value: `${stoneKg} кг` },
        { label: 'Глина', value: `${clayKg} кг` },
        { label: 'Железо', value: `${ironKg} кг` },
      ],
    },
    {
      id: 'treasury',
      label: 'Казна',
      headline: `${pf} пф.`,
      subline: `${hides} шк.`,
      alert: false,
      details: [
        { label: 'Пфенниги', value: `${pf} пф.` },
        { label: 'Серебро', value: `${silverKg} кг` },
        { label: 'Шкуры / Меха', value: `${hides} / ${safeInt(r.furs)} шт.` },
        { label: 'Влияние (Hoftag)', value: `${settlement.ducalInfluence?.influence ?? 10}/100` },
      ],
    },
    {
      id: 'folk',
      label: 'Народ',
      headline: `${pop} жит.`,
      subline: `${avgMood}%`,
      alert: avgMood < 35,
      details: [
        { label: 'Жителей', value: `${pop} чел.` },
        { label: 'Средний настрой', value: `${avgMood}%` },
        { label: 'Дружина / Наёмн.', value: `${fighters} бойц.` },
        { label: 'Благочестие', value: `${settlement.dynasty?.piety ?? 0}` },
      ],
    },
  ];
}
