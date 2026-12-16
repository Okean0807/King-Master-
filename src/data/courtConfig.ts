export type CourtOfficeId = 'marshal' | 'steward' | 'spymaster' | 'chaplain';

export interface CourtOfficeConfig {
  readonly id: CourtOfficeId;
  readonly label: string;
  readonly altLabel: string;
  readonly minTier: number;
  readonly shortDesc: string;
  readonly bonusSummary: string;
}

export const COURT_OFFICES: Readonly<Record<CourtOfficeId, CourtOfficeConfig>> = {
  marshal: {
    id: 'marshal',
    label: 'Воевода',
    altLabel: 'Маршал',
    minTier: 1,
    shortDesc: 'Командует дружиной и отвечает за боевой дух.',
    bonusSummary: '+10..15% боевой морали, −10% содержания дружины',
  },
  steward: {
    id: 'steward',
    label: 'Казначей',
    altLabel: 'Управляющий',
    minTier: 2,
    shortDesc: 'Ведает амбарами, пошлинами и ярмарочной казной.',
    bonusSummary: '+12% к доходам ярмарок и пошлин, −15% порчи запасов',
  },
  spymaster: {
    id: 'spymaster',
    label: 'Тайный советник',
    altLabel: 'Главный лазутчик',
    minTier: 2,
    shortDesc: 'Возглавляет сеть соглядатаев и дозорную службу.',
    bonusSummary: '+15 бдительности контрразведки, +12% шанса миссий лазутчиков',
  },
  chaplain: {
    id: 'chaplain',
    label: 'Духовник',
    altLabel: 'Капеллан',
    minTier: 2,
    shortDesc: 'Наставляет род в вере и ведёт дела с епископами.',
    bonusSummary: '+4 Благочестия/сезон, +10 отношений с епископами и общиной',
  },
};

export const COURT_OFFICE_ORDER: readonly CourtOfficeId[] = [
  'marshal',
  'steward',
  'spymaster',
  'chaplain',
];

export const COURT_RULES = {
  initialLoyalty: 65,
  lowLoyaltyThreshold: 25,
  lowLoyaltyCounterIntelPenalty: -15,
  giftCostPf: 25,
  giftLoyaltyGain: 20,
  chaplainPietyPerSeason: 4,
  chaplainBishopRelationsBonus: 10,
  marshalUpkeepDiscount: 0.10,
  stewardFairIncomeBonus: 0.12,
  stewardSpoilageReduction: 0.15,
  spymasterVigilanceBonus: 15,
  spymasterMissionChanceBonus: 0.12,
} as const;

export const AI_WAR_RULES = {
  checkMinDays: 20,
  checkMaxDays: 35,
  maxActiveWars: 2,
  minWarDays: 15,
  maxWarDays: 45,
  hostileThreshold: -20,
  supportGiftPf: 40,
  supportRelationsGain: 18,
  supportPrestigeGain: 8,
  deserterChanceBoost: 0.22,
} as const;

export const NOBLE_VISIT_RULES = {
  minTier: 2,
  minIntervalDays: 30,
  maxIntervalDays: 45,
  winterIntervalMult: 0.5,
  feastFoodKg: 30,
  feastDrinkL: 10,
  feastGiftCloth: 1,
  feastGiftFurs: 3,
  feastRelGainBase: 20,
  feastRelGainWithGift: 28,
  feastPrestigeGain: 12,
  modestFoodKg: 15,
  modestRelGain: 6,
  modestPrestigeGain: 2,
  refuseRelPenalty: -15,
} as const;

export const PLAYER_VASSAL_RULES = {
  bendKneePrestigePenalty: -25,
  tributeRateRatio: 0.20,
  minSeasonalTributePf: 25,
  rebellionRelationsPenalty: -40,
  rebellionWinPrestigeGain: 30,
} as const;
