import type { ResourceId } from './resourcesConfig';
import type { SeasonId } from './worldConfig';

export type MerchantChannelId = 'overland' | 'river';

export type TradeGoodId =
  | 'furs'
  | 'hides'
  | 'leather'
  | 'cloth'
  | 'hay'
  | 'bones'
  | 'salt'
  | 'grain'
  | 'iron'
  | 'tools'
  | 'logs';

export interface TradeGoodConfig {
  readonly id: TradeGoodId;
  readonly resourceId: ResourceId;
  readonly label: string;
  readonly lotSize: number;
  readonly lotLabel: string;
  readonly unitWeightKg: number;
  readonly baseSellPfennigs: number;
  readonly baseBuyPfennigs: number;
  readonly overlandBaseLots: number;
  readonly riverBaseLots: number;
}

export const TRADE_GOOD_ORDER: readonly TradeGoodId[] = [
  'furs',
  'hides',
  'leather',
  'cloth',
  'hay',
  'bones',
  'salt',
  'grain',
  'iron',
  'tools',
  'logs',
];

export const TRADE_GOODS: Record<TradeGoodId, TradeGoodConfig> = {
  furs: {
    id: 'furs',
    resourceId: 'furs',
    label: 'Пушнина',
    lotSize: 1,
    lotLabel: '1 шт.',
    unitWeightKg: 1,
    baseSellPfennigs: 12,
    baseBuyPfennigs: 20,
    overlandBaseLots: 2,
    riverBaseLots: 6,
  },
  hides: {
    id: 'hides',
    resourceId: 'hides',
    label: 'Крупная шкура',
    lotSize: 1,
    lotLabel: '1 шт.',
    unitWeightKg: 6,
    baseSellPfennigs: 8,
    baseBuyPfennigs: 15,
    overlandBaseLots: 3,
    riverBaseLots: 8,
  },
  leather: {
    id: 'leather',
    resourceId: 'leather',
    label: 'Выделанная кожа',
    lotSize: 1,
    lotLabel: '1 шт.',
    unitWeightKg: 3,
    baseSellPfennigs: 10,
    baseBuyPfennigs: 18,
    overlandBaseLots: 3,
    riverBaseLots: 9,
  },
  cloth: {
    id: 'cloth',
    resourceId: 'cloth',
    label: 'Сукно',
    lotSize: 1,
    lotLabel: '1 м',
    unitWeightKg: 1,
    baseSellPfennigs: 4,
    baseBuyPfennigs: 8,
    overlandBaseLots: 6,
    riverBaseLots: 16,
  },
  hay: {
    id: 'hay',
    resourceId: 'hay',
    label: 'Сено',
    lotSize: 50,
    lotLabel: '50 кг',
    unitWeightKg: 50,
    baseSellPfennigs: 2,
    baseBuyPfennigs: 4,
    overlandBaseLots: 6,
    riverBaseLots: 20,
  },
  bones: {
    id: 'bones',
    resourceId: 'bones',
    label: 'Кости и поделки',
    lotSize: 10,
    lotLabel: '10 кг',
    unitWeightKg: 10,
    baseSellPfennigs: 5,
    baseBuyPfennigs: 10,
    overlandBaseLots: 2,
    riverBaseLots: 6,
  },
  salt: {
    id: 'salt',
    resourceId: 'salt',
    label: 'Соль',
    lotSize: 1,
    lotLabel: '1 кг',
    unitWeightKg: 1,
    baseSellPfennigs: 3,
    baseBuyPfennigs: 5,
    overlandBaseLots: 14,
    riverBaseLots: 45,
  },
  grain: {
    id: 'grain',
    resourceId: 'grain',
    label: 'Зерно',
    lotSize: 50,
    lotLabel: '50 кг',
    unitWeightKg: 50,
    baseSellPfennigs: 12,
    baseBuyPfennigs: 22,
    overlandBaseLots: 3,
    riverBaseLots: 10,
  },
  iron: {
    id: 'iron',
    resourceId: 'iron',
    label: 'Железо',
    lotSize: 1,
    lotLabel: '1 кг',
    unitWeightKg: 1,
    baseSellPfennigs: 8,
    baseBuyPfennigs: 14,
    overlandBaseLots: 6,
    riverBaseLots: 18,
  },
  tools: {
    id: 'tools',
    resourceId: 'tools',
    label: 'Инструмент',
    lotSize: 1,
    lotLabel: '1 шт.',
    unitWeightKg: 2,
    baseSellPfennigs: 16,
    baseBuyPfennigs: 26,
    overlandBaseLots: 3,
    riverBaseLots: 7,
  },
  logs: {
    id: 'logs',
    resourceId: 'logs',
    label: 'Брёвна',
    lotSize: 1,
    lotLabel: '1 шт.',
    unitWeightKg: 120,
    baseSellPfennigs: 2,
    baseBuyPfennigs: 4,
    overlandBaseLots: 2,
    riverBaseLots: 8,
  },
};

export interface MerchantChannelConfig {
  readonly id: MerchantChannelId;
  readonly label: string;
  readonly winterLabel: string;
  readonly scheduleDaysOfYear: readonly number[];
  readonly stayDays: number;
  readonly cargoCapacityKg: number;
  readonly initialPursePfennigs: number;
  readonly requiresPier: boolean;
}

export const MERCHANT_CHANNELS: Record<MerchantChannelId, MerchantChannelConfig> = {
  overland: {
    id: 'overland',
    label: 'Сухопутный обоз',
    winterLabel: 'Зимние сани купца',
    scheduleDaysOfYear: [20, 65, 110, 155],
    stayDays: 4,
    cargoCapacityKg: 350,
    initialPursePfennigs: 260,
    requiresPier: false,
  },
  river: {
    id: 'river',
    label: 'Речная ладья',
    winterLabel: 'Река подо льдом',
    scheduleDaysOfYear: [38, 60, 82, 102],
    stayDays: 5,
    cargoCapacityKg: 1500,
    initialPursePfennigs: 720,
    requiresPier: true,
  },
};

export function getChannelMarkup(channel: MerchantChannelId, season: SeasonId): number {
  if (channel === 'river') {
    return 0;
  }
  return season === 'winter' ? 0.25 : 0.15;
}

export function getMerchantLotPrices(
  goodId: TradeGoodId,
  channel: MerchantChannelId,
  season: SeasonId,
): { readonly sellPfennigs: number; readonly buyPfennigs: number } {
  const cfg = TRADE_GOODS[goodId];
  const markup = getChannelMarkup(channel, season);
  if (markup <= 0) {
    return {
      sellPfennigs: cfg.baseSellPfennigs,
      buyPfennigs: cfg.baseBuyPfennigs,
    };
  }
  return {
    sellPfennigs: Math.max(1, Math.round(cfg.baseSellPfennigs * (1 - markup * 0.45))),
    buyPfennigs: Math.round(cfg.baseBuyPfennigs * (1 + markup)),
  };
}
