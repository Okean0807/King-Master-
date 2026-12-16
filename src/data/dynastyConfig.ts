import type { SocialEstateId } from './villagersConfig';

export type AgeStageId = 'infant' | 'youth' | 'prime' | 'mature' | 'elder';

export type FeudalTitleId = 'bauermeister' | 'vogt' | 'graf' | 'markgraf' | 'herzog';

export type MentorPathId = 'voevoda' | 'master' | 'cleric';

export type DynastyTraitId =
  | 'brave'
  | 'stern'
  | 'thrifty'
  | 'wise'
  | 'noble_blood'
  | 'charismatic'
  | 'sickly';

export interface AgeStageMeta {
  readonly id: AgeStageId;
  readonly label: string;
  readonly minAge: number;
  readonly maxAge: number;
  readonly stewardshipBonus: number;
  readonly combatStaminaMult: number;
  readonly hasGrayHair: boolean;
}

export const AGE_STAGES: readonly AgeStageMeta[] = [
  { id: 'infant', label: 'Младенец', minAge: 0, maxAge: 5, stewardshipBonus: 0, combatStaminaMult: 0, hasGrayHair: false },
  { id: 'youth', label: 'Отрок', minAge: 6, maxAge: 15, stewardshipBonus: 0, combatStaminaMult: 0.4, hasGrayHair: false },
  { id: 'prime', label: 'Расцвет', minAge: 16, maxAge: 45, stewardshipBonus: 0, combatStaminaMult: 1, hasGrayHair: false },
  { id: 'mature', label: 'Зрелость', minAge: 46, maxAge: 60, stewardshipBonus: 0.15, combatStaminaMult: 0.85, hasGrayHair: true },
  { id: 'elder', label: 'Старость', minAge: 61, maxAge: 120, stewardshipBonus: 0.1, combatStaminaMult: 0.65, hasGrayHair: true },
];

export interface FeudalTitleMeta {
  readonly id: FeudalTitleId;
  readonly label: string;
  readonly minTier: 1 | 2 | 3 | 4;
  readonly minPrestige: number;
}

export const FEUDAL_TITLES: readonly FeudalTitleMeta[] = [
  { id: 'bauermeister', label: 'Староста / Bauermeister', minTier: 1, minPrestige: 0 },
  { id: 'vogt', label: 'Фогт / Burggraf', minTier: 2, minPrestige: 35 },
  { id: 'graf', label: 'Граф / Graf', minTier: 3, minPrestige: 70 },
  { id: 'markgraf', label: 'Маркграф / Markgraf', minTier: 4, minPrestige: 120 },
  { id: 'herzog', label: 'Герцог / Herzog', minTier: 4, minPrestige: 180 },
];

export interface MentorPathMeta {
  readonly id: MentorPathId;
  readonly label: string;
  readonly mentorTitle: string;
  readonly summary: string;
  readonly costPfennigsIfLowTier: number;
  readonly freeFromTier: number;
  readonly primaryTraits: readonly DynastyTraitId[];
}

export const MENTOR_PATHS: Record<MentorPathId, MentorPathMeta> = {
  voevoda: {
    id: 'voevoda',
    label: 'Воевода / Дружинник',
    mentorTitle: 'Ратное дело',
    summary: 'Растёт Бой (+3), шанс черты Храбрый или Суровый.',
    costPfennigsIfLowTier: 0,
    freeFromTier: 1,
    primaryTraits: ['brave', 'stern'],
  },
  master: {
    id: 'master',
    label: 'Хозяин / Кузнец',
    mentorTitle: 'Хозяйство и ремесло',
    summary: 'Растут Ремесло (+2) и Земледелие (+2), черта Бережливый.',
    costPfennigsIfLowTier: 0,
    freeFromTier: 1,
    primaryTraits: ['thrifty'],
  },
  cleric: {
    id: 'cleric',
    label: 'Священник / Грамота',
    mentorTitle: 'Грамота и право',
    summary: 'Дипломатия и Управление (+3), черта Мудрый, опция «Постриг».',
    costPfennigsIfLowTier: 80,
    freeFromTier: 3,
    primaryTraits: ['wise'],
  },
};

export const DYNASTY_TRAITS: Record<
  DynastyTraitId,
  { readonly label: string; readonly tone: 'good' | 'neutral' | 'warn'; readonly detail: string }
> = {
  brave: { label: 'Храбрый', tone: 'good', detail: '+10% морали отряда и престиж в бою' },
  stern: { label: 'Суровый', tone: 'neutral', detail: '+10% дисциплины, строгий нрав' },
  thrifty: { label: 'Бережливый', tone: 'good', detail: '+10% к управлению хозяйством' },
  wise: { label: 'Мудрый', tone: 'good', detail: '+15% дипломатии и управления' },
  noble_blood: { label: 'Знатная кровь', tone: 'good', detail: '+5 Престижа при наследовании' },
  charismatic: { label: 'Красноречивый', tone: 'good', detail: '+10 к отношениям со знатью' },
  sickly: { label: 'Хворый', tone: 'warn', detail: 'Повышенный риск болезней в старости' },
};

export const DYNASTY_RULES = {
  initialPrestige: 20,
  initialNobilityRelations: 55,
  founderMinAge: 24,
  founderMaxAge: 28,
  equalMarriagePrestigeGain: 15,
  equalMarriageNobilityGain: 10,
  equalDowryMinPf: 60,
  equalDowryMaxPf: 95,
  equalMarriageCostPf: 45,
  equalMarriageCostFoodKg: 30,
  mesalliancePrestigeLoss: 30,
  mesallianceNobilityLoss: 25,
  illegitimateInheritancePrestigePenalty: 15,
  maxChildrenPerRuler: 5,
  fertileMinAge: 16,
  fertileMaxAge: 40,
  annualBirthChance: 0.48,
  clericEducationCostPf: 80,
  realteilungShareFraction: 0.15,
  retinueCommanderRelationThreshold: 70,
  infantWinterFamineDeathChance: 0.35,
  elderBaseSeasonalDeathChance: 0.08,
  elderPerYearOver60DeathStep: 0.025,
  marriageCandidatesCount: 3,
} as const;

export const SAXON_CLAN_NAMES: readonly string[] = [
  'фон Билунг',
  'фон Иммед',
  'фон Вальбек',
  'фон Штаде',
  'фон Хальденслебен',
  'фон Нортгейм',
];

export const SAXON_NOBLE_MALE_NAMES: readonly string[] = [
  'Видукинд',
  'Герман',
  'Бернхард',
  'Лиудольф',
  'Экберт',
  'Бруно',
  'Дитрих',
  'Лотарь',
  'Оттон',
  'Танкмар',
];

export const SAXON_NOBLE_FEMALE_NAMES: readonly string[] = [
  'Матильда',
  'Хильдегарда',
  'Адельгейда',
  'Герберга',
  'Ида',
  'Фридеруна',
  'Ода',
  'Эдита',
  'Гизела',
  'Рихенца',
];

export const CANDIDATE_ESTATE_LABEL: Record<Extract<SocialEstateId, 'edeling' | 'friling' | 'lat'>, string> = {
  edeling: 'Эделинг (равный брак)',
  friling: 'Фрилинг (мезальянс)',
  lat: 'Лат (мезальянс)',
};
