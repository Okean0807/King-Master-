import type { SeasonId } from './worldConfig';

export type ResourceUnit = 'кг' | 'шт.' | 'м' | 'л' | 'пф.';
export type ResourceCategory = 'food' | 'materials' | 'goods' | 'currency';

export type ResourceId =
  | 'grain'
  | 'flour'
  | 'dairy'
  | 'meatFresh'
  | 'offal'
  | 'meatSalted'
  | 'ale'
  | 'salt'
  | 'bones'
  | 'firewood'
  | 'charcoal'
  | 'hay'
  | 'stone'
  | 'clay'
  | 'bogOre'
  | 'iron'
  | 'silver'
  | 'logs' | 'wool' | 'hides' | 'furs' | 'leather' | 'cloth' | 'frisian_cloth'
  | 'wine' | 'amber' | 'tools' | 'warmClothes' | 'pfennigs';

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
  'grain', 'flour', 'dairy', 'meatFresh', 'offal', 'meatSalted', 'ale', 'wine',
  'salt', 'firewood', 'charcoal', 'hay', 'logs', 'stone', 'clay', 'bones',
  'wool', 'bogOre', 'iron', 'silver', 'amber', 'hides', 'furs', 'leather',
  'cloth', 'frisian_cloth', 'tools', 'warmClothes', 'pfennigs',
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
  flour: {
    id: 'flour',
    label: 'Мука',
    unit: 'кг',
    category: 'food',
    note: 'Порча 0%; +25% к сытности, едят до зерна',
    dailySpoilageRate: 0,
  },
  dairy: {
    id: 'dairy',
    label: 'Молоко, сыр и яйца',
    unit: 'кг',
    category: 'food',
    note: 'Порча 25%/день (в погребе 10%)',
    dailySpoilageRate: 0.25,
  },
  meatFresh: {
    id: 'meatFresh',
    label: 'Мясо и рыба (свежие)',
    unit: 'кг',
    category: 'food',
    note: 'Порча 8%/день (в погребе 3%)',
    dailySpoilageRate: 0.08,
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
  ale: {
    id: 'ale',
    label: 'Эль',
    unit: 'л',
    category: 'food',
    note: 'Варится в Пивоварне (20 кг зерна → 40 л); снижает болезни',
    dailySpoilageRate: 0,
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
  wool: {
    id: 'wool',
    label: 'Шерсть',
    unit: 'кг',
    category: 'materials',
    note: 'В ткацкой: 1 кг → 2 м сукна (круглый год)',
  },
  firewood: {
    id: 'firewood',
    label: 'Дрова',
    unit: 'кг',
    category: 'materials',
  },
  charcoal: {
    id: 'charcoal',
    label: 'Древесный уголь',
    unit: 'кг',
    category: 'materials',
    note: 'В кузнице заменяет дрова (8 кг / 2 кг)',
  },
  hay: {
    id: 'hay',
    label: 'Сено',
    unit: 'кг',
    category: 'materials',
    note: 'Зимний корм для скота (хранение в хлеву 0%, без хлева 5%/день)',
    dailySpoilageRate: 0.05,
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
  silver: {
    id: 'silver',
    label: 'Серебро',
    unit: 'кг',
    category: 'materials',
    note: 'Чеканится на Монетном дворе (1 кг + 20 кг угля → 180 пф.)',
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
  leather: {
    id: 'leather',
    label: 'Выделанная кожа',
    unit: 'шт.',
    category: 'goods',
    note: 'Пошив одежды и продажа купцам',
  },
  cloth: {
    id: 'cloth',
    label: 'Сукно',
    unit: 'м',
    category: 'goods',
    note: 'Ткётся в тёплые сезоны и из шерсти круглый год',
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
  wine: { id: 'wine', label: 'Рейнское вино', unit: 'л', category: 'goods', note: 'Усиливает пиры (+15 Настроя) и обряды (+5 Благочестия)' },
  frisian_cloth: { id: 'frisian_cloth', label: 'Фризское сукно', unit: 'шт.', category: 'goods', note: 'Элитная ткань для подарков и ярмарок (+Престиж)' },
  amber: { id: 'amber', label: 'Балтийский янтарь', unit: 'кг', category: 'goods', note: 'Ценный товар для спекуляций и бартера' },
};

export const STARTING_RESOURCES: Readonly<ResourceInventory> = {
  grain: 180, flour: 0, dairy: 0, meatFresh: 140, offal: 0, meatSalted: 80,
  ale: 0, wine: 0, salt: 0, bones: 15, logs: 30, firewood: 900, charcoal: 0, hay: 0,
  stone: 600, clay: 400, wool: 0, bogOre: 0, iron: 0, silver: 0, amber: 0,
  hides: 3, furs: 2, leather: 0, cloth: 0, frisian_cloth: 0, tools: 3, warmClothes: 6, pfennigs: 80,
};

export const ECONOMY_RULES = {
  startingPopulation: 12,
  foodPerVillagerKgPerDay: 1,
  foodConsumptionOrder: ['offal', 'dairy', 'meatFresh', 'meatSalted', 'flour', 'grain'] as const,
  flourNutritionMultiplier: 1.25,
  seedReserveKg: 180,
  seedReserveFieldsCount: 3,
  firewoodPerHouseKgPerDay: {
    spring: 14,
    summer: 12,
    autumn: 16,
    winter: 45,
  } as Record<SeasonId, number>,
  dailySpoilageRates: {
    offal: 0.4,
    dairy: 0.25,
    meatFresh: 0.08,
    meatSalted: 0.003,
    flour: 0,
    grain: 0,
  },
  cellarSpoilageRates: {
    offal: 0.2,
    dairy: 0.1,
    meatFresh: 0.03,
    meatSalted: 0.003,
    flour: 0,
    grain: 0,
  },
} as const;

export function getNonGrainFoodKg(resources: Readonly<ResourceInventory>): number {
  return (
    resources.offal +
    resources.dairy +
    resources.meatFresh +
    resources.meatSalted +
    resources.flour
  );
}
