import { SOCIAL_ESTATE_LABELS, type SocialEstateId } from './estatesConfig';

export { SOCIAL_ESTATE_LABELS, type SocialEstateId };
export type VillagerGender = 'male' | 'female';

export type VillagerRoleId =
  | 'laborer'
  | 'farmer'
  | 'herder'
  | 'woodcutter'
  | 'hunter'
  | 'fisher'
  | 'builder'
  | 'smith'
  | 'priest'
  | 'retainer';

export type SkillId = 'farming' | 'craft' | 'hunting' | 'smithing' | 'combat';

export type TraitId =
  | 'hardworking'
  | 'hardy'
  | 'glutton'
  | 'thrifty'
  | 'grumpy'
  | 'loyal'
  | 'lustful'
  | 'deceitful'
  | 'inbred';

export type GlobalPriorityId = 'normal' | 'build_and_fields' | 'firewood_survival';

export type ToolVisualId = 'stave' | 'sickle' | 'crook' | 'axe' | 'spear' | 'rod' | 'hammer' | 'tongs';

export type HeadgearId = 'none' | 'cap' | 'hood' | 'kerchief' | 'fur_cap';

export interface RoleConfig {
  readonly id: VillagerRoleId;
  readonly label: string;
  readonly shortLabel: string;
  readonly primarySkill: SkillId;
  readonly tool: ToolVisualId;
}

export interface TraitConfig {
  readonly id: TraitId;
  readonly label: string;
  readonly shortEffect: string;
  readonly workSpeedMod: number;
  readonly warmthLossMod: number;
  readonly foodUseMod: number;
  readonly moodBias: number;
}

export interface GlobalPriorityConfig {
  readonly id: GlobalPriorityId;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
}

export const SAXON_MALE_NAMES: readonly string[] = [
  'Видукинд',
  'Бруно',
  'Дитрих',
  'Герман',
  'Бернхард',
  'Оттон',
  'Генрих',
];

export const SAXON_FEMALE_NAMES: readonly string[] = [
  'Адельгейда',
  'Матильда',
  'Гербург',
  'Лютгард',
  'Ида',
  'Рихенца',
];

export const VILLAGER_ROLE_ORDER: readonly VillagerRoleId[] = [
  'laborer',
  'builder',
  'farmer',
  'herder',
  'woodcutter',
  'hunter',
  'fisher',
  'smith',
  'priest',
  'retainer',
];

export const VILLAGER_ROLES: Record<VillagerRoleId, RoleConfig> = {
  laborer: {
    id: 'laborer',
    label: 'Разнорабочий',
    shortLabel: 'Разнораб.',
    primarySkill: 'craft',
    tool: 'stave',
  },
  farmer: {
    id: 'farmer',
    label: 'Земледелец',
    shortLabel: 'Землед.',
    primarySkill: 'farming',
    tool: 'sickle',
  },
  herder: {
    id: 'herder',
    label: 'Животновод / Конюх',
    shortLabel: 'Конюх',
    primarySkill: 'farming',
    tool: 'crook',
  },
  woodcutter: {
    id: 'woodcutter',
    label: 'Лесоруб',
    shortLabel: 'Лесоруб',
    primarySkill: 'craft',
    tool: 'axe',
  },
  hunter: {
    id: 'hunter',
    label: 'Охотник',
    shortLabel: 'Охотник',
    primarySkill: 'hunting',
    tool: 'spear',
  },
  fisher: {
    id: 'fisher',
    label: 'Рыбак',
    shortLabel: 'Рыбак',
    primarySkill: 'hunting',
    tool: 'rod',
  },
  builder: {
    id: 'builder',
    label: 'Строитель',
    shortLabel: 'Строит.',
    primarySkill: 'craft',
    tool: 'hammer',
  },
  smith: {
    id: 'smith',
    label: 'Кузнец',
    shortLabel: 'Кузнец',
    primarySkill: 'smithing',
    tool: 'tongs',
  },
  priest: {
    id: 'priest',
    label: 'Священник / Волхв',
    shortLabel: 'Священ.',
    primarySkill: 'craft',
    tool: 'stave',
  },
  retainer: {
    id: 'retainer',
    label: 'Дружинник',
    shortLabel: 'Дружинн.',
    primarySkill: 'combat',
    tool: 'spear',
  },
};

export const SKILL_ORDER: readonly SkillId[] = [
  'farming',
  'craft',
  'hunting',
  'smithing',
  'combat',
];

export const SKILL_LABELS: Record<SkillId, string> = {
  farming: 'Земледелие',
  craft: 'Ремесло',
  hunting: 'Охота',
  smithing: 'Кузнечное дело',
  combat: 'Бой',
};

export const TRAITS_CONFIG: Record<TraitId, TraitConfig> = {
  hardworking: {
    id: 'hardworking',
    label: 'Трудолюбивый',
    shortEffect: '+15% к скорости работы',
    workSpeedMod: 0.15,
    warmthLossMod: 0,
    foodUseMod: 0,
    moodBias: 2,
  },
  hardy: {
    id: 'hardy',
    label: 'Выносливый',
    shortEffect: '−30% потеря тепла',
    workSpeedMod: 0,
    warmthLossMod: -0.3,
    foodUseMod: 0,
    moodBias: 1,
  },
  glutton: {
    id: 'glutton',
    label: 'Обжора',
    shortEffect: '+25% расход еды',
    workSpeedMod: 0,
    warmthLossMod: 0,
    foodUseMod: 0.25,
    moodBias: 0,
  },
  thrifty: {
    id: 'thrifty',
    label: 'Бережливый',
    shortEffect: '−10% расход еды',
    workSpeedMod: 0,
    warmthLossMod: 0,
    foodUseMod: -0.1,
    moodBias: 2,
  },
  grumpy: {
    id: 'grumpy',
    label: 'Сварливый',
    shortEffect: '−10 к базовому настрою',
    workSpeedMod: 0,
    warmthLossMod: 0,
    foodUseMod: 0,
    moodBias: -10,
  },
  loyal: {
    id: 'loyal',
    label: 'Верный',
    shortEffect: '+5 к настрою, крепок в слове',
    workSpeedMod: 0,
    warmthLossMod: 0,
    foodUseMod: 0,
    moodBias: 5,
  },
  lustful: {
    id: 'lustful',
    label: 'Похотливый',
    shortEffect: '+2 к настрою, тяга к романам',
    workSpeedMod: 0,
    warmthLossMod: 0,
    foodUseMod: 0,
    moodBias: 2,
  },
  deceitful: {
    id: 'deceitful',
    label: 'Лживый',
    shortEffect: '−3 к настрою, склонен к интригам',
    workSpeedMod: 0,
    warmthLossMod: 0,
    foodUseMod: 0,
    moodBias: -3,
  },
  inbred: {
    id: 'inbred',
    label: 'Кровная порча',
    shortEffect: '−10% скорость работы, −6 к настрою',
    workSpeedMod: -0.1,
    warmthLossMod: 0,
    foodUseMod: 0,
    moodBias: -6,
  },
};

export const GLOBAL_PRIORITY_ORDER: readonly GlobalPriorityId[] = [
  'normal',
  'build_and_fields',
  'firewood_survival',
];

export const GLOBAL_PRIORITIES: Record<GlobalPriorityId, GlobalPriorityConfig> = {
  normal: {
    id: 'normal',
    label: 'Обычный режим',
    shortLabel: 'Обычный',
    description: 'Жители работают по своим ролям; строители и разнорабочие ведут стройки.',
  },
  build_and_fields: {
    id: 'build_and_fields',
    label: 'Все на стройку и поля',
    shortLabel: 'Стройка и поля',
    description: 'Свободные поселенцы подключаются к стройплощадкам и пашне.',
  },
  firewood_survival: {
    id: 'firewood_survival',
    label: 'Заготовка дров и выживание',
    shortLabel: 'Дрова и выживание',
    description: 'Упор на лес, дровоколку и согрев у очагов при холоде.',
  },
};

export const APPEARANCE_PALETTES = {
  skinTones: ['#dfb795', '#d5a884', '#e5c4a6', '#c89a76'] as const,
  hairColors: ['#4c3523', '#7a5430', '#a98548', '#2f241c', '#8b4d2b', '#6d6257'] as const,
  tunicColors: ['#6d5a42', '#4c5f48', '#7d4a3a', '#4a5a6a', '#8c7a58', '#5c4e56', '#766746'] as const,
  cloakColors: ['#5b4736', '#46392e', '#6a5644', '#3f352d'] as const,
  headgearColors: ['#4a3c2e', '#6f5c43', '#c8bba1', '#3b4a56', '#724638'] as const,
} as const;

export const VILLAGER_NEEDS_RULES = {
  criticalThreshold: 25,
  lowHungerWorkPenalty: 0.4,
  mealsPerDay: 2,
  morningMealProgress: 0.15,
  eveningMealProgress: 0.68,
  foodPerMealKg: 0.5,
  hungerGainPerMeal: 42,
  hungerDrainPerDay: 72,
  energyDrainPerDayAwake: 88,
  energyGainPerDaySleep: 650,
  sleepTriggerEnergy: 20,
  sleepWakeEnergy: 88,
  warmthGainIndoorPerDay: 180,
  warmthDrainOutdoorPerDay: {
    spring: 22,
    summer: 6,
    autumn: 34,
    winter: 58,
  },
  winterNoWarmClothesMultiplier: 2.5,
  baseWalkSpeedTilesPerSec: 1.6,
  nightStartProgress: 0.74,
  nightEndProgress: 0.0,
} as const;
