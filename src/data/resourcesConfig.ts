import type { SeasonId } from './worldConfig';

export type ResourceUnit = 'кг' | 'шт.' | 'пф.';
export type ResourceCategory = 'food' | 'materials' | 'goods' | 'currency';

export type ResourceId =
  | 'grain'
  | 'meatFresh'
  | 'offal'
  | 'meatSalted'
  | 'salt'
  | 'bones'
  | 'firewood'
  | 'stone'
  | 'clay'
  | 'bogOre'
  | 'iron'
  | 'logs'
  | 'hides'
  | 'furs'
  | 'tools'
  | 'warmClothes'
  | 'pfennigs';

export type ResourceInventory = Record<ResourceId, number>;

export interface ResourceMeta {
  readonly id: ResourceId;
  readonly label: string;
  readonly unit: ResourceUnit;
  readonly category: ResourceCategory;
  readonly note?: string;
  readonly dailySpoilageRate?: number;
}

export const RESOURCE_ORDER: readonly ResourceId[] = [
  'grain',
  'meatFresh',
  'offal',
  'meatSalted',
  'salt',
  'firewood',
  'logs',
  'stone',
  'clay',
  'bones',
  'bogOre',
  'iron',
  'hides',
  'furs',
  'tools',
  'warmClothes',
  'pfennigs',
];

export const RESOURCE_META: Record<ResourceId, ResourceMeta> = {
  grain: {
    id: 'grain',
    label: 'Зерно',
    unit: 'кг',
    category: 'food',
    note: 'Хранится в амбаре без порчи (0%)',
    dailySpoilageRate: 0,
  },
  meatFresh: {
    id: 'meatFresh',
    label: 'Мясо и рыба (свежие)',
    unit: 'кг',
    category: 'food',
    note: 'Порча 15%/день',
    dailySpoilageRate: 0.15,
  },
  offal: {
    id: 'offal',
    label: 'Субпродукты и жир',
    unit: 'кг',
    category: 'food',
    note: 'Порча 40%/день',
    dailySpoilageRate: 0.4,
  },
  meatSalted: {
    id: 'meatSalted',
    label: 'Солёное мясо и рыба',
    unit: 'кг',
    category: 'food',
    note: 'Порча 0.3%/день',
    dailySpoilageRate: 0.003,
  },
  salt: {
    id: 'salt',
    label: 'Соль',
    unit: 'кг',
    category: 'food',
  },
  bones: {
    id: 'bones',
    label: 'Кости и рога',
    unit: 'кг',
    category: 'materials',
  },
  firewood: {
    id: 'firewood',
    label: 'Дрова',
    unit: 'кг',
    category: 'materials',
  },
  stone: {
    id: 'stone',
    label: 'Камень',
    unit: 'кг',
    category: 'materials',
  },
  clay: {
    id: 'clay',
    label: 'Глина',
    unit: 'кг',
    category: 'materials',
  },
  bogOre: {
    id: 'bogOre',
    label: 'Болотная руда',
    unit: 'кг',
    category: 'materials',
  },
  iron: {
    id: 'iron',
    label: 'Железо',
    unit: 'кг',
    category: 'materials',
  },
  logs: {
    id: 'logs',
    label: 'Брёвна',
    unit: 'шт.',
    category: 'materials',
    note: '1 шт. ≈ 120 кг',
  },
  hides: {
    id: 'hides',
    label: 'Шкуры крупные',
    unit: 'шт.',
    category: 'goods',
  },
  furs: {
    id: 'furs',
    label: 'Пушнина',
    unit: 'шт.',
    category: 'goods',
  },
  tools: {
    id: 'tools',
    label: 'Инструменты',
    unit: 'шт.',
    category: 'goods',
  },
  warmClothes: {
    id: 'warmClothes',
    label: 'Тёплая одежда',
    unit: 'шт.',
    category: 'goods',
  },
  pfennigs: {
    id: 'pfennigs',
    label: 'Пфенниги',
    unit: 'пф.',
    category: 'currency',
  },
};

export const STARTING_RESOURCES: Readonly<ResourceInventory> = {
  grain: 180,
  meatFresh: 120,
  offal: 0,
  meatSalted: 0,
  salt: 0,
  bones: 15,
  logs: 30,
  firewood: 900,
  stone: 600,
  clay: 400,
  bogOre: 0,
  iron: 0,
  hides: 3,
  furs: 2,
  tools: 3,
  warmClothes: 6,
  pfennigs: 80,
};

export const ECONOMY_RULES = {
  startingPopulation: 12,
  foodPerVillagerKgPerDay: 1,
  foodConsumptionOrder: ['offal', 'meatFresh', 'meatSalted', 'grain'] as const,
  seedReserveKg: 180,
  seedReserveFieldsCount: 3,
  firewoodPerHouseKgPerDay: {
    spring: 16,
    summer: 8,
    autumn: 16,
    winter: 45,
  } as Record<SeasonId, number>,
  dailySpoilageRates: {
    offal: 0.4,
    meatFresh: 0.15,
    meatSalted: 0.003,
    grain: 0,
  },
  cellarSpoilageRates: {
    offal: 0.2,
    meatFresh: 0.06,
    meatSalted: 0.003,
    grain: 0,
  },
} as const;

export function getNonGrainFoodKg(resources: Readonly<ResourceInventory>): number {
  return resources.offal + resources.meatFresh + resources.meatSalted;
}
