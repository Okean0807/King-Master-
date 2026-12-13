export type LivestockSpeciesId = 'chickens' | 'sheep' | 'pig' | 'cow' | 'ox' | 'horse';

export interface LivestockSlaughterYield {
  readonly meatFreshKg: number;
  readonly offalKg: number;
  readonly bonesKg: number;
  readonly hides: number;
}

export interface LivestockSpeciesConfig {
  readonly id: LivestockSpeciesId;
  readonly name: string;
  readonly unitLabel: string;
  readonly buyPfennigs: number;
  readonly slots: 1 | 2;
  readonly dairyKgPerDay: number;
  readonly woolPerShearKg: number;
  readonly producesManure: boolean;
  readonly slaughter: LivestockSlaughterYield;
  readonly slaughterMoodPenalty: number;
  readonly winterHayKg: number;
  readonly winterGrainKg: number;
  readonly shortEffect: string;
}

export const LIVESTOCK_ORDER: readonly LivestockSpeciesId[] = [
  'chickens',
  'sheep',
  'pig',
  'cow',
  'ox',
  'horse',
];

export const LIVESTOCK_CONFIG: Record<LivestockSpeciesId, LivestockSpeciesConfig> = {
  chickens: {
    id: 'chickens',
    name: 'Куры / Гуси',
    unitLabel: 'стайка 5 шт.',
    buyPfennigs: 15,
    slots: 1,
    dairyKgPerDay: 0.4,
    woolPerShearKg: 0,
    producesManure: false,
    slaughter: { meatFreshKg: 6, offalKg: 1.5, bonesKg: 0, hides: 0 },
    slaughterMoodPenalty: 0,
    winterHayKg: 0,
    winterGrainKg: 0,
    shortEffect: '0.4 кг яиц/день; не требует сена зимой',
  },
  sheep: {
    id: 'sheep',
    name: 'Овца',
    unitLabel: '1 гол.',
    buyPfennigs: 25,
    slots: 1,
    dairyKgPerDay: 0.3,
    woolPerShearKg: 2,
    producesManure: false,
    slaughter: { meatFreshKg: 18, offalKg: 4, bonesKg: 4, hides: 1 },
    slaughterMoodPenalty: 0,
    winterHayKg: 68,
    winterGrainKg: 0,
    shortEffect: '0.3 кг молока/день + 2 кг шерсти (Д.25 и Д.105)',
  },
  pig: {
    id: 'pig',
    name: 'Свинья',
    unitLabel: '1 гол.',
    buyPfennigs: 30,
    slots: 1,
    dairyKgPerDay: 0,
    woolPerShearKg: 0,
    producesManure: false,
    slaughter: { meatFreshKg: 55, offalKg: 18, bonesKg: 10, hides: 1 },
    slaughterMoodPenalty: 0,
    winterHayKg: 45,
    winterGrainKg: 0,
    shortEffect: 'При ≥2 гол. даёт +1 поросёнка раз в ~50 дн.',
  },
  cow: {
    id: 'cow',
    name: 'Корова',
    unitLabel: '1 гол.',
    buyPfennigs: 70,
    slots: 2,
    dairyKgPerDay: 2.5,
    woolPerShearKg: 0,
    producesManure: true,
    slaughter: { meatFreshKg: 120, offalKg: 25, bonesKg: 22, hides: 1 },
    slaughterMoodPenalty: 0,
    winterHayKg: 270,
    winterGrainKg: 0,
    shortEffect: '2.5 кг молока/день + навоз на 1 поле',
  },
  ox: {
    id: 'ox',
    name: 'Вол тягловый',
    unitLabel: '1 гол.',
    buyPfennigs: 80,
    slots: 2,
    dairyKgPerDay: 0,
    woolPerShearKg: 0,
    producesManure: true,
    slaughter: { meatFreshKg: 150, offalKg: 25, bonesKg: 25, hides: 1 },
    slaughterMoodPenalty: 0,
    winterHayKg: 315,
    winterGrainKg: 0,
    shortEffect: 'Ускоряет пахоту/жатву и вывоз леса до ×2 + навоз',
  },
  horse: {
    id: 'horse',
    name: 'Рабочая лошадь',
    unitLabel: '1 гол.',
    buyPfennigs: 110,
    slots: 2,
    dairyKgPerDay: 0,
    woolPerShearKg: 0,
    producesManure: false,
    slaughter: { meatFreshKg: 110, offalKg: 0, bonesKg: 0, hides: 1 },
    slaughterMoodPenalty: 10,
    winterHayKg: 270,
    winterGrainKg: 68,
    shortEffect: '+50% скорость пахоты и ускорение переноса грузов',
  },
};

export const LIVESTOCK_RULES = {
  barnSlotCapacity: 12,
  sellPriceRatio: 0.6,
  shearingDaysOfYear: [25, 105] as const,
  pigBreedingIntervalDays: 50,
  pigMinCountForBreeding: 2,
  herderDairyBonus: 0.25,
  manureYieldMultiplierBase: 1.08,
  manureYieldMultiplierHerder: 1.15,
  oxMaxMultiplier: 2.0,
  horsePlowBonusMax: 0.5,
  horseWalkSpeedBonusPerHorse: 0.12,
  horseWalkSpeedBonusMax: 0.25,
  woolToClothRatio: 2,
  maxWoolProcessedPerDayKg: 3,
} as const;

export function getLivestockSellPrice(species: LivestockSpeciesId): number {
  return Math.max(1, Math.round(LIVESTOCK_CONFIG[species].buyPfennigs * LIVESTOCK_RULES.sellPriceRatio));
}
