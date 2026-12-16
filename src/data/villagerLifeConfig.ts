import type { SkillId } from './villagersConfig';

export type VillagerMemoryId =
  | 'feast'
  | 'stone_home'
  | 'marriage'
  | 'dream_fulfilled'
  | 'hunger'
  | 'cold'
  | 'grief'
  | 'humiliating_quarters'
  | 'spy_theft'
  | 'story_blessing';

export interface VillagerMemory {
  readonly id: VillagerMemoryId;
  readonly label: string;
  readonly moodDelta: number;
  readonly expiresOnDay: number;
}

export type VillagerDreamId =
  | 'warm_home'
  | 'family'
  | 'stone_temple'
  | 'good_blade'
  | 'court_seat'
  | 'prosperous_fair';

export interface VillagerDream {
  readonly id: VillagerDreamId;
  readonly label: string;
  readonly description: string;
  readonly skillReward: SkillId;
  readonly fulfilledDay?: number;
}

export const MEMORY_TEMPLATES: Record<
  VillagerMemoryId,
  { readonly label: string; readonly moodDelta: number; readonly durationDays: number }
> = {
  feast: { label: 'Сытный пир', moodDelta: 10, durationDays: 12 },
  stone_home: { label: 'Тёплый каменный дом', moodDelta: 6, durationDays: 20 },
  marriage: { label: 'Свадебная радость', moodDelta: 12, durationDays: 25 },
  dream_fulfilled: { label: 'Исполненная мечта', moodDelta: 15, durationDays: 30 },
  hunger: { label: 'Пережитый голод', moodDelta: -12, durationDays: 10 },
  cold: { label: 'Стужа в очаге', moodDelta: -8, durationDays: 10 },
  grief: { label: 'Потеря близкого', moodDelta: -15, durationDays: 22 },
  humiliating_quarters: { label: 'Унизительное жильё', moodDelta: -10, durationDays: 10 },
  spy_theft: { label: 'Кража лазутчика', moodDelta: -5, durationDays: 12 },
  story_blessing: { label: 'Милость правителя', moodDelta: 8, durationDays: 15 },
};

export const DREAMS_CONFIG: Record<VillagerDreamId, Omit<VillagerDream, 'fulfilledDay'>> = {
  warm_home: {
    id: 'warm_home',
    label: 'Построить тёплый дом',
    description: 'Жить под крепкой крышей с теплом ≥ 70% и дровами в амбаре.',
    skillReward: 'craft',
  },
  family: {
    id: 'family',
    label: 'Создать семью',
    description: 'Найти супруга или супругу и укрепить свой род.',
    skillReward: 'farming',
  },
  stone_temple: {
    id: 'stone_temple',
    label: 'Дожить до каменного храма',
    description: 'Увидеть возведение часовни или святилища в поселении.',
    skillReward: 'craft',
  },
  good_blade: {
    id: 'good_blade',
    label: 'Выковать добрый клинок',
    description: 'Взять в руки меч/скрамасакс или дождаться кузницы с железом.',
    skillReward: 'combat',
  },
  court_seat: {
    id: 'court_seat',
    label: 'Заслужить место при дворе',
    description: 'Стать советником правителя или эделингом.',
    skillReward: 'hunting',
  },
  prosperous_fair: {
    id: 'prosperous_fair',
    label: 'Увидеть процветающую ярмарку',
    description: 'Дождаться права рынка Marktrecht и сезонной ярмарки.',
    skillReward: 'craft',
  },
};

export const DREAM_ORDER: readonly VillagerDreamId[] = [
  'warm_home',
  'family',
  'stone_temple',
  'good_blade',
  'court_seat',
  'prosperous_fair',
];
