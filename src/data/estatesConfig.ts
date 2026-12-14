import type { VillagerRoleId } from './villagersConfig';

export type SocialEstateId = 'edeling' | 'friling' | 'lat' | 'knecht' | 'ministerial';

export interface EstateConfig {
  readonly id: SocialEstateId;
  readonly label: string;
  readonly historicalName: string;
  readonly shortBonus: string;
  readonly restrictionNote: string;
  readonly canLabor: boolean;
  readonly canEquipWeaponsArmor: boolean;
  readonly canJoinRetinue: boolean;
  readonly canJoinMilitia: boolean;
  readonly moodModifier: number;
  readonly foodMultiplier: number;
  readonly leavesOnLowMood: boolean;
  readonly lowMoodThreshold: number;
  readonly lowMoodMaxDays: number;
  readonly bonusRoles: readonly VillagerRoleId[];
  readonly roleWorkSpeedBonus: number;
}

export const SOCIAL_ESTATE_ORDER: readonly SocialEstateId[] = [
  'edeling',
  'friling',
  'lat',
  'knecht',
  'ministerial',
];

export const SOCIAL_ESTATE_LABELS: Record<SocialEstateId, string> = {
  edeling: 'Эделинг',
  friling: 'Фрилинг',
  lat: 'Лат',
  knecht: 'Кнехт',
  ministerial: 'Министериал',
};

export const ESTATES_CONFIG: Record<SocialEstateId, EstateConfig> = {
  edeling: {
    id: 'edeling',
    label: 'Эделинг',
    historicalName: 'Edeling',
    shortBonus: 'Знать: высокий бой; повышенные ожидания (−8 к настрою)',
    restrictionNote: 'Не выполняет чёрную работу (разнорабочий запрещён)',
    canLabor: false,
    canEquipWeaponsArmor: true,
    canJoinRetinue: true,
    canJoinMilitia: true,
    moodModifier: -8,
    foodMultiplier: 1,
    leavesOnLowMood: false,
    lowMoodThreshold: 0,
    lowMoodMaxDays: 999,
    bonusRoles: [],
    roleWorkSpeedBonus: 0,
  },
  friling: {
    id: 'friling',
    label: 'Фрилинг',
    historicalName: 'Friling',
    shortBonus: '+10% скорости в ремёслах и пашне; ополчение (Heerbann)',
    restrictionNote: 'Может покинуть поселение при настрое <20% дольше 5 дн.',
    canLabor: true,
    canEquipWeaponsArmor: true,
    canJoinRetinue: true,
    canJoinMilitia: true,
    moodModifier: 0,
    foodMultiplier: 1,
    leavesOnLowMood: true,
    lowMoodThreshold: 20,
    lowMoodMaxDays: 5,
    bonusRoles: ['farmer', 'herder', 'builder', 'smith'],
    roleWorkSpeedBonus: 0.1,
  },
  lat: {
    id: 'lat',
    label: 'Лат',
    historicalName: 'Laze / Lat',
    shortBonus: 'Устойчив к низкому настрою (не уходит); лёгкое ополчение',
    restrictionNote: 'Полусвободный пахарь; в дружину не входит',
    canLabor: true,
    canEquipWeaponsArmor: true,
    canJoinRetinue: false,
    canJoinMilitia: true,
    moodModifier: 0,
    foodMultiplier: 1,
    leavesOnLowMood: false,
    lowMoodThreshold: 0,
    lowMoodMaxDays: 999,
    bonusRoles: [],
    roleWorkSpeedBonus: 0,
  },
  knecht: {
    id: 'knecht',
    label: 'Кнехт',
    historicalName: 'Knecht',
    shortBonus: '+15% на чёрных работах, лесозаготовке и стройке; −15% еды',
    restrictionNote: 'Не допускается к оружию, броне и дружине',
    canLabor: true,
    canEquipWeaponsArmor: false,
    canJoinRetinue: false,
    canJoinMilitia: false,
    moodModifier: 0,
    foodMultiplier: 0.85,
    leavesOnLowMood: false,
    lowMoodThreshold: 0,
    lowMoodMaxDays: 999,
    bonusRoles: ['laborer', 'woodcutter', 'builder'],
    roleWorkSpeedBonus: 0.15,
  },
  ministerial: {
    id: 'ministerial',
    label: 'Министериал',
    historicalName: 'Ministerialis',
    shortBonus: '+10 к настрою (верность), +2 к бою, доступ к оружию и дружине',
    restrictionNote: 'Возвышен из кнехтов на службу дому',
    canLabor: true,
    canEquipWeaponsArmor: true,
    canJoinRetinue: true,
    canJoinMilitia: true,
    moodModifier: 10,
    foodMultiplier: 1,
    leavesOnLowMood: false,
    lowMoodThreshold: 0,
    lowMoodMaxDays: 999,
    bonusRoles: [],
    roleWorkSpeedBonus: 0,
  },
};

export const ESTATE_PROMOTION_RULES = {
  minTier: 2,
  costPfennigs: 30,
  combatBonus: 2,
  moodBoost: 20,
  edelingMoodPenalty: -10,
} as const;
