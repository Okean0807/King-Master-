import type { SaxonyRegionId } from './saxonyMapConfig';
import type { TradeGoodId } from './tradeConfig';

export type RareGoodId = 'wine' | 'frisian_cloth' | 'ulfberht_blade' | 'amber';
export type DynamicPriceCategory = 'salt' | 'grain' | 'iron';
export type TradeContractId = 'luneburg_salt' | 'harz_iron' | 'bremen_luxury';

export interface RareGoodConfig {
  readonly id: RareGoodId;
  readonly label: string;
  readonly unit: 'л' | 'шт.' | 'кг';
  readonly basePricePf: number;
  readonly fairStock: number;
  readonly effectSummary: string;
}

export const RARE_GOOD_ORDER: readonly RareGoodId[] = [
  'wine',
  'frisian_cloth',
  'ulfberht_blade',
  'amber',
];

export const RARE_GOODS_CONFIG: Readonly<Record<RareGoodId, RareGoodConfig>> = {
  wine: {
    id: 'wine',
    label: 'Рейнское вино',
    unit: 'л',
    basePricePf: 18,
    fairStock: 12,
    effectSummary: 'Усиливает пиры (+15 Настроя) и церковные обряды (+5 Благочестия)',
  },
  frisian_cloth: {
    id: 'frisian_cloth',
    label: 'Фризское сукно',
    unit: 'шт.',
    basePricePf: 45,
    fairStock: 4,
    effectSummary: 'Элитная ткань для подарков и ярмарок (+Престиж и элитная одежда)',
  },
  ulfberht_blade: {
    id: 'ulfberht_blade',
    label: 'Клинок Ulfberht',
    unit: 'шт.',
    basePricePf: 160,
    fairStock: 1,
    effectSummary: 'Редкий франкский меч (+30% урона в экипировке дружинника)',
  },
  amber: {
    id: 'amber',
    label: 'Балтийский янтарь',
    unit: 'кг',
    basePricePf: 32,
    fairStock: 6,
    effectSummary: 'Высокомаржинальный товар для спекуляций и бартера',
  },
};

export interface TradeContractConfig {
  readonly id: TradeContractId;
  readonly nodeId: string;
  readonly title: string;
  readonly resourceId: 'salt' | 'iron' | 'wine' | 'frisian_cloth';
  readonly amountPerSeason: number;
  readonly unit: 'кг' | 'л' | 'шт.';
  readonly costPfPerSeason: number;
  readonly minTier: 4 | 5;
  readonly summary: string;
}

export const TRADE_CONTRACT_ORDER: readonly TradeContractId[] = [
  'luneburg_salt',
  'harz_iron',
  'bremen_luxury',
];

export const TRADE_CONTRACTS_CONFIG: Readonly<Record<TradeContractId, TradeContractConfig>> = {
  luneburg_salt: {
    id: 'luneburg_salt',
    nodeId: 'luneburg',
    title: 'Соляной контракт Люнебурга',
    resourceId: 'salt',
    amountPerSeason: 35,
    unit: 'кг',
    costPfPerSeason: 48,
    minTier: 4,
    summary: 'Автопоставка 35 кг соли каждый сезон за 48 пф.',
  },
  harz_iron: {
    id: 'harz_iron',
    nodeId: 'rammelsberg',
    title: 'Рудный контракт Гарца',
    resourceId: 'iron',
    amountPerSeason: 18,
    unit: 'кг',
    costPfPerSeason: 68,
    minTier: 4,
    summary: 'Автопоставка 18 кг железа каждый сезон за 68 пф.',
  },
  bremen_luxury: {
    id: 'bremen_luxury',
    nodeId: 'bremen',
    title: 'Фризско-рейнский подряд (Бремен)',
    resourceId: 'wine',
    amountPerSeason: 6,
    unit: 'л',
    costPfPerSeason: 84,
    minTier: 4,
    summary: 'Автопоставка 6 л рейнского вина каждый сезон за 84 пф.',
  },
};

export const BARTER_GIVE_GOODS: readonly (TradeGoodId | 'amber')[] = [
  'furs',
  'hides',
  'grain',
  'iron',
  'amber',
  'leather',
  'cloth',
];

export const BARTER_TAKE_GOODS: readonly (TradeGoodId | 'wine')[] = [
  'salt',
  'iron',
  'grain',
  'wine',
  'tools',
  'furs',
];

export const DEEP_TRADE_RULES = {
  defaultReputation: 50,
  minReputation: 0,
  maxReputation: 100,
  marktrechtDukeMinTier: 2,
  marktrechtDukeMinPrestige: 35,
  marktrechtDukeCostPf: 180,
  marktrechtBishopMinTier: 2,
  marktrechtBishopMinPiety: 50,
  marktrechtBishopCostPf: 120,
  fairSummerStartDay: 67, // Mid-Summer (day 22 of Summer)
  fairAutumnStartDay: 112, // Mid-Autumn (day 22 of Autumn)
  fairDurationDays: 5,
  fairCargoMultiplier: 3,
  fairMoodBonus: 10,
  fairBaseTollPf: 25,
  fairMaxTollPf: 80,
  escortMinIntervalDays: 12,
  escortMaxIntervalDays: 18,
  escortMinFighters: 3,
  escortMaxFighters: 5,
  escortMinDays: 4,
  escortMaxDays: 7,
  escortRewardMinPf: 45,
  escortRewardMaxPf: 110,
  escortSuccessRepBonus: 8,
  escortFailRepPenalty: -10,
  escortClaimCostPf: 40,
  maxActiveContracts: 2,
  banditUnsafeMarkupBonus: 0.2,
  banditCaravanSkipMod: 0.4,
  priceMinMult: 0.65,
  priceMaxMult: 2.4,
  wineFeastMoodBonus: 15,
  wineRitePietyBonus: 5,
  frisianClothPrestigeGift: 8,
} as const;

export const REGION_PRICE_LABELS: Readonly<Record<SaxonyRegionId, string>> = {
  westphalia: 'Вестфалия',
  engern: 'Энгерн',
  ostphalia: 'Остфалия',
  nordalbingia: 'Нордальбингия',
  borderlands: 'Пограничье',
};
