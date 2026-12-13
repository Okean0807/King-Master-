import {
  SAXON_FEMALE_NAMES,
  SAXON_MALE_NAMES,
  type HeadgearId,
  type SkillId,
  type SocialEstateId,
  type TraitId,
  type VillagerGender,
  type VillagerRoleId,
} from './villagersConfig';

export interface StartingVillagerTemplate {
  readonly name: string;
  readonly gender: VillagerGender;
  readonly age: number;
  readonly estate: SocialEstateId;
  readonly role: VillagerRoleId;
  readonly hasWarmClothes: boolean;
  readonly traits: readonly TraitId[];
  readonly skills: Record<SkillId, number>;
  readonly headgear: HeadgearId;
  readonly hasBeard: boolean;
}

export const STARTING_VILLAGER_ROSTER: readonly StartingVillagerTemplate[] = [
  {
    name: SAXON_MALE_NAMES[0], // Видукинд
    gender: 'male',
    age: 34,
    estate: 'edeling',
    role: 'builder',
    hasWarmClothes: true,
    traits: ['hardworking', 'hardy'],
    skills: { farming: 4, craft: 7, hunting: 5, smithing: 4, combat: 8 },
    headgear: 'fur_cap',
    hasBeard: true,
  },
  {
    name: SAXON_FEMALE_NAMES[0], // Адельгейда
    gender: 'female',
    age: 29,
    estate: 'friling',
    role: 'farmer',
    hasWarmClothes: true,
    traits: ['thrifty'],
    skills: { farming: 7, craft: 5, hunting: 2, smithing: 1, combat: 2 },
    headgear: 'kerchief',
    hasBeard: false,
  },
  {
    name: SAXON_MALE_NAMES[1], // Бруно
    gender: 'male',
    age: 27,
    estate: 'friling',
    role: 'woodcutter',
    hasWarmClothes: true,
    traits: ['hardy'],
    skills: { farming: 3, craft: 6, hunting: 4, smithing: 3, combat: 5 },
    headgear: 'cap',
    hasBeard: true,
  },
  {
    name: SAXON_MALE_NAMES[2], // Дитрих
    gender: 'male',
    age: 31,
    estate: 'friling',
    role: 'smith',
    hasWarmClothes: true,
    traits: ['hardworking', 'grumpy'],
    skills: { farming: 2, craft: 7, hunting: 2, smithing: 8, combat: 6 },
    headgear: 'none',
    hasBeard: true,
  },
  {
    name: SAXON_MALE_NAMES[3], // Герман
    gender: 'male',
    age: 25,
    estate: 'friling',
    role: 'hunter',
    hasWarmClothes: true,
    traits: ['hardy'],
    skills: { farming: 2, craft: 4, hunting: 8, smithing: 1, combat: 6 },
    headgear: 'hood',
    hasBeard: true,
  },
  {
    name: SAXON_FEMALE_NAMES[1], // Матильда
    gender: 'female',
    age: 24,
    estate: 'friling',
    role: 'farmer',
    hasWarmClothes: true,
    traits: ['hardworking'],
    skills: { farming: 6, craft: 4, hunting: 2, smithing: 1, combat: 1 },
    headgear: 'kerchief',
    hasBeard: false,
  },
  {
    name: SAXON_MALE_NAMES[4], // Бернхард
    gender: 'male',
    age: 22,
    estate: 'friling',
    role: 'builder',
    hasWarmClothes: false,
    traits: ['glutton'],
    skills: { farming: 3, craft: 6, hunting: 3, smithing: 3, combat: 4 },
    headgear: 'cap',
    hasBeard: false,
  },
  {
    name: SAXON_FEMALE_NAMES[2], // Гербург
    gender: 'female',
    age: 33,
    estate: 'friling',
    role: 'fisher',
    hasWarmClothes: false,
    traits: ['thrifty'],
    skills: { farming: 4, craft: 5, hunting: 6, smithing: 1, combat: 2 },
    headgear: 'kerchief',
    hasBeard: false,
  },
  {
    name: SAXON_MALE_NAMES[5], // Оттон
    gender: 'male',
    age: 28,
    estate: 'liti',
    role: 'woodcutter',
    hasWarmClothes: false,
    traits: ['hardworking'],
    skills: { farming: 4, craft: 5, hunting: 3, smithing: 2, combat: 4 },
    headgear: 'hood',
    hasBeard: true,
  },
  {
    name: SAXON_FEMALE_NAMES[3], // Лютгард
    gender: 'female',
    age: 21,
    estate: 'liti',
    role: 'laborer',
    hasWarmClothes: false,
    traits: ['thrifty'],
    skills: { farming: 4, craft: 5, hunting: 2, smithing: 1, combat: 1 },
    headgear: 'none',
    hasBeard: false,
  },
  {
    name: SAXON_MALE_NAMES[6], // Генрих
    gender: 'male',
    age: 37,
    estate: 'liti',
    role: 'hunter',
    hasWarmClothes: false,
    traits: ['grumpy', 'hardy'],
    skills: { farming: 2, craft: 3, hunting: 7, smithing: 2, combat: 5 },
    headgear: 'cap',
    hasBeard: true,
  },
  {
    name: SAXON_FEMALE_NAMES[4], // Ида
    gender: 'female',
    age: 26,
    estate: 'liti',
    role: 'laborer',
    hasWarmClothes: false,
    traits: ['glutton'],
    skills: { farming: 5, craft: 4, hunting: 2, smithing: 1, combat: 2 },
    headgear: 'kerchief',
    hasBeard: false,
  },
];
