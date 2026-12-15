export type DogTypeId = 'hunting' | 'war';

export interface DogTypeConfig {
  readonly id: DogTypeId;
  readonly name: string;
  readonly historicalName: string;
  readonly pricePfennigs: number;
  readonly meatPerDayKg: number;
  readonly shortEffect: string;
}

export const DOG_TYPE_ORDER: readonly DogTypeId[] = ['hunting', 'war'];

export const DOGS_CONFIG: Record<DogTypeId, DogTypeConfig> = {
  hunting: {
    id: 'hunting',
    name: 'Охотничья гончая',
    historicalName: 'Jagdhund',
    pricePfennigs: 25,
    meatPerDayKg: 0.5,
    shortEffect: '+25% скорость охоты, −50% риск травмы от кабана',
  },
  war: {
    id: 'war',
    name: 'Боевой волкодав',
    historicalName: 'Kampfhund',
    pricePfennigs: 45,
    meatPerDayKg: 0.8,
    shortEffect: '+6 мощи отряду, бонус в натиске и против волков, пугает врага',
  },
};

export const KENNEL_RULES = {
  capacityPerKennel: 6,
  huntingSpeedBonusPct: 25,
  huntingMaxSpeedBonusPct: 75,
  boarInjuryRiskReductionPct: 50,
  warDogBaseCombatPower: 6,
  warDogChargeBonusPower: 2,
  warDogWolfBonusPct: 30,
  warDogEnemyMoralePenaltyPct: 5,
  foodOrder: ['offal', 'meatFresh', 'meatSalted'] as const,
} as const;

export const WATCHTOWER_RULES = {
  maxGarrisonPerTower: 2,
  securityMoodBonus: 8,
  garrisonRangeBonusPct: 35,
  garrisonDamageReductionPct: 50,
} as const;

export const DOG_NAMES: Record<DogTypeId, readonly string[]> = {
  hunting: ['Бергер', 'Винд', 'Шпур', 'Грайф', 'Ягер', 'Фукс'],
  war: ['Вольф', 'Бранд', 'Крам', 'Трор', 'Хард', 'Грим'],
};
