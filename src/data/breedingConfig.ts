import type { LivestockSpeciesId } from './livestockConfig';

export type AnimalSpeciesId =
  | 'chickens'
  | 'sheep'
  | 'pig'
  | 'cow'
  | 'ox'
  | 'work_horse'
  | 'warhorse'
  | 'dog';

export type AnimalSex = 'male' | 'female';
export type AnimalStage = 'young' | 'adult' | 'old';
export type AnimalFacility = 'barn' | 'stable' | 'kennel';

export type AnimalTraitId =
  | 'high_milk'
  | 'heavy_draft'
  | 'fine_wool'
  | 'fertile'
  | 'swift'
  | 'mighty'
  | 'hardy'
  | 'tracker'
  | 'wolfhound'
  | 'fierce';

export interface AnimalTraitConfig {
  readonly id: AnimalTraitId;
  readonly label: string;
  readonly category: 'livestock' | 'horse' | 'dog';
  readonly shortEffect: string;
}

export interface BreedingSpeciesConfig {
  readonly id: AnimalSpeciesId;
  readonly name: string;
  readonly youngName: string;
  readonly facility: AnimalFacility;
  readonly legacyLivestockKey: LivestockSpeciesId | null;
  readonly slots: number;
  readonly buyPfennigs: number;
  readonly dailyHayKg: number;
  readonly dailyGrainKg: number;
  readonly winterHayKg: number;
  readonly winterGrainKg: number;
  readonly growDays: number;
  readonly oldAgeDays: number;
  readonly breedCooldownDays: number;
  readonly traitPool: readonly AnimalTraitId[];
}

export const ANIMAL_TRAITS_CONFIG: Record<AnimalTraitId, AnimalTraitConfig> = {
  high_milk: {
    id: 'high_milk',
    label: 'Удойная',
    category: 'livestock',
    shortEffect: '+30% к надою молока',
  },
  heavy_draft: {
    id: 'heavy_draft',
    label: 'Тяжеловоз',
    category: 'livestock',
    shortEffect: 'Усиление тягловой силы (до ×2.3)',
  },
  fine_wool: {
    id: 'fine_wool',
    label: 'Тонкорунная',
    category: 'livestock',
    shortEffect: '+40% настрига шерсти',
  },
  fertile: {
    id: 'fertile',
    label: 'Плодовитая',
    category: 'livestock',
    shortEffect: '+50% к шансу приплода',
  },
  swift: {
    id: 'swift',
    label: 'Резвый',
    category: 'horse',
    shortEffect: '+25% к скорости обозов/конницы',
  },
  mighty: {
    id: 'mighty',
    label: 'Могучий',
    category: 'horse',
    shortEffect: '+20% к урону натиска боевого коня',
  },
  hardy: {
    id: 'hardy',
    label: 'Выносливый',
    category: 'horse',
    shortEffect: '−20% к расходу корма зимой',
  },
  tracker: {
    id: 'tracker',
    label: 'Ищейка',
    category: 'dog',
    shortEffect: '+25% к скорости и добыче охоты',
  },
  wolfhound: {
    id: 'wolfhound',
    label: 'Волкодав',
    category: 'dog',
    shortEffect: '×2 урон по волкам и зверям',
  },
  fierce: {
    id: 'fierce',
    label: 'Свирепый',
    category: 'dog',
    shortEffect: '−15 к боевой морали врага',
  },
};

export const ANIMAL_SPECIES_ORDER: readonly AnimalSpeciesId[] = [
  'chickens',
  'sheep',
  'pig',
  'cow',
  'ox',
  'work_horse',
  'warhorse',
  'dog',
];

export const ANIMAL_SPECIES_CONFIG: Record<AnimalSpeciesId, BreedingSpeciesConfig> = {
  chickens: {
    id: 'chickens',
    name: 'Куры / Гуси',
    youngName: 'Цыплята',
    facility: 'barn',
    legacyLivestockKey: 'chickens',
    slots: 1,
    buyPfennigs: 15,
    dailyHayKg: 0,
    dailyGrainKg: 0,
    winterHayKg: 0,
    winterGrainKg: 0,
    growDays: 30,
    oldAgeDays: 220,
    breedCooldownDays: 35,
    traitPool: ['fertile', 'hardy'],
  },
  sheep: {
    id: 'sheep',
    name: 'Овца',
    youngName: 'Ягнёнок',
    facility: 'barn',
    legacyLivestockKey: 'sheep',
    slots: 1,
    buyPfennigs: 25,
    dailyHayKg: 1.5,
    dailyGrainKg: 0,
    winterHayKg: 68,
    winterGrainKg: 0,
    growDays: 45,
    oldAgeDays: 320,
    breedCooldownDays: 45,
    traitPool: ['fine_wool', 'fertile', 'high_milk'],
  },
  pig: {
    id: 'pig',
    name: 'Свинья',
    youngName: 'Поросёнок',
    facility: 'barn',
    legacyLivestockKey: 'pig',
    slots: 1,
    buyPfennigs: 30,
    dailyHayKg: 1.0,
    dailyGrainKg: 0,
    winterHayKg: 45,
    winterGrainKg: 0,
    growDays: 45,
    oldAgeDays: 290,
    breedCooldownDays: 40,
    traitPool: ['fertile', 'hardy'],
  },
  cow: {
    id: 'cow',
    name: 'Корова',
    youngName: 'Телёнок',
    facility: 'barn',
    legacyLivestockKey: 'cow',
    slots: 2,
    buyPfennigs: 70,
    dailyHayKg: 6.0,
    dailyGrainKg: 0,
    winterHayKg: 270,
    winterGrainKg: 0,
    growDays: 55,
    oldAgeDays: 420,
    breedCooldownDays: 55,
    traitPool: ['high_milk', 'fertile', 'hardy'],
  },
  ox: {
    id: 'ox',
    name: 'Вол тягловый',
    youngName: 'Бычок',
    facility: 'barn',
    legacyLivestockKey: 'ox',
    slots: 2,
    buyPfennigs: 80,
    dailyHayKg: 7.0,
    dailyGrainKg: 0,
    winterHayKg: 315,
    winterGrainKg: 0,
    growDays: 55,
    oldAgeDays: 440,
    breedCooldownDays: 55,
    traitPool: ['heavy_draft', 'hardy'],
  },
  work_horse: {
    id: 'work_horse',
    name: 'Рабочая лошадь',
    youngName: 'Жеребёнок',
    facility: 'stable',
    legacyLivestockKey: 'horse',
    slots: 2,
    buyPfennigs: 110,
    dailyHayKg: 6.0,
    dailyGrainKg: 1.5,
    winterHayKg: 270,
    winterGrainKg: 67.5,
    growDays: 60,
    oldAgeDays: 480,
    breedCooldownDays: 60,
    traitPool: ['swift', 'heavy_draft', 'hardy', 'fertile'],
  },
  warhorse: {
    id: 'warhorse',
    name: 'Боевой конь',
    youngName: 'Жеребёнок (боев.)',
    facility: 'stable',
    legacyLivestockKey: null,
    slots: 2,
    buyPfennigs: 280,
    dailyHayKg: 7.0,
    dailyGrainKg: 2.5,
    winterHayKg: 315,
    winterGrainKg: 112.5,
    growDays: 60,
    oldAgeDays: 500,
    breedCooldownDays: 65,
    traitPool: ['mighty', 'swift', 'hardy'],
  },
  dog: {
    id: 'dog',
    name: 'Собака',
    youngName: 'Щенок',
    facility: 'kennel',
    legacyLivestockKey: null,
    slots: 1,
    buyPfennigs: 25,
    dailyHayKg: 0,
    dailyGrainKg: 0,
    winterHayKg: 0,
    winterGrainKg: 0,
    growDays: 45,
    oldAgeDays: 340,
    breedCooldownDays: 45,
    traitPool: ['tracker', 'wolfhound', 'fierce', 'fertile'],
  },
};

export const BREEDING_RULES = {
  stableHorseCapacity: 6,
  warhorseTrainDays: 45,
  puppyTrainDays: 45,
  warhorseSaddleHideOrLeather: 1,
  traitMutationChance: 0.12,
  warhorseSellByPedigree: { 1: 180, 2: 300, 3: 420 } as Record<1 | 2 | 3, number>,
  caravanHorseBonus: 0.25,
  caravanSwiftBonus: 0.5,
  warhorseBasePower: 14,
  warhorseMightyBonus: 0.2,
} as const;
