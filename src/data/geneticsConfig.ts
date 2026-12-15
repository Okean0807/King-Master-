import type { BodyBuildId } from './traitsPerksConfig';
import type { SkillId } from './villagersConfig';

export type FaceShapeAllele = 'square' | 'oval' | 'sharp';
export type NoseTypeAllele = 'aquiline' | 'broad' | 'straight';
export type EyeShapeAllele = 'stern' | 'almond' | 'wide';
export type EyeColorAllele = '#3c2a1d' | '#6c5334' | '#5a6d49' | '#5d646b' | '#46637a';
export type HairColorAllele = '#2f241c' | '#4c3523' | '#7a5430' | '#8b4d2b' | '#a98548';
export type BuildAllele = BodyBuildId;

export interface AllelePair<T extends string> {
  readonly a: T;
  readonly b: T;
}

export type RareGeneticTraitId = 'bogatyr' | 'sharp_eye' | 'longevous';

export interface RareGeneticTraitConfig {
  readonly id: RareGeneticTraitId;
  readonly label: string;
  readonly shortEffect: string;
}

export interface VillagerGenes {
  readonly faceShape: AllelePair<FaceShapeAllele>;
  readonly noseType: AllelePair<NoseTypeAllele>;
  readonly eyeShape: AllelePair<EyeShapeAllele>;
  readonly eyeColor: AllelePair<EyeColorAllele>;
  readonly hairColor: AllelePair<HairColorAllele>;
  readonly build: AllelePair<BuildAllele>;
  readonly skillAptitudes: Readonly<Record<SkillId, number>>;
  readonly rareTraits: readonly RareGeneticTraitId[];
}

export interface VillagerPhenotype {
  readonly faceShape: FaceShapeAllele;
  readonly noseType: NoseTypeAllele;
  readonly eyeShape: EyeShapeAllele;
  readonly eyeColor: EyeColorAllele;
  readonly hairColor: HairColorAllele;
  readonly build: BuildAllele;
}

// Dominance order: index 0 is most dominant, later indices are recessive.
export const FACE_SHAPE_DOMINANCE: readonly FaceShapeAllele[] = ['square', 'oval', 'sharp'];
export const NOSE_TYPE_DOMINANCE: readonly NoseTypeAllele[] = ['aquiline', 'broad', 'straight'];
export const EYE_SHAPE_DOMINANCE: readonly EyeShapeAllele[] = ['stern', 'almond', 'wide'];
export const EYE_COLOR_DOMINANCE: readonly EyeColorAllele[] = [
  '#3c2a1d',
  '#6c5334',
  '#5a6d49',
  '#5d646b',
  '#46637a',
];
export const HAIR_COLOR_DOMINANCE: readonly HairColorAllele[] = [
  '#2f241c',
  '#4c3523',
  '#7a5430',
  '#8b4d2b',
  '#a98548',
];
export const BUILD_DOMINANCE: readonly BuildAllele[] = ['stocky', 'average', 'lean'];

export function resolveDominantAllele<T extends string>(
  pair: AllelePair<T>,
  dominanceOrder: readonly T[],
): T {
  const idxA = dominanceOrder.indexOf(pair.a);
  const idxB = dominanceOrder.indexOf(pair.b);
  if (idxA === -1) return pair.b;
  if (idxB === -1) return pair.a;
  return idxA <= idxB ? pair.a : pair.b;
}

export const RARE_GENETIC_TRAITS_CONFIG: Readonly<Record<RareGeneticTraitId, RareGeneticTraitConfig>> = {
  bogatyr: {
    id: 'bogatyr',
    label: 'Богатырь',
    shortEffect: '+15% урон в ближнем бою и крепкий стан',
  },
  sharp_eye: {
    id: 'sharp_eye',
    label: 'Острый глаз',
    shortEffect: '+15% меткость лука и успех охоты',
  },
  longevous: {
    id: 'longevous',
    label: 'Долгожитель',
    shortEffect: '−15% урон от стужи и крепкое здоровье в старости',
  },
};

export const RARE_GENETIC_TRAIT_ORDER: readonly RareGeneticTraitId[] = [
  'bogatyr',
  'sharp_eye',
  'longevous',
];

export const FACE_SHAPE_LABELS: Readonly<Record<FaceShapeAllele, string>> = {
  square: 'Скуластое',
  oval: 'Овальное',
  sharp: 'Узкое',
};

export const NOSE_TYPE_LABELS: Readonly<Record<NoseTypeAllele, string>> = {
  aquiline: 'С горбинкой',
  broad: 'Широкий',
  straight: 'Прямой',
};

export const EYE_SHAPE_LABELS: Readonly<Record<EyeShapeAllele, string>> = {
  stern: 'Суровый взгляд',
  almond: 'Миндалевидные',
  wide: 'Открытые',
};

export interface SaxonClanPreset {
  readonly clanName: string;
  readonly originRegion: string;
  readonly originStory: string;
}

export const SAXON_CLAN_ORIGIN_PRESETS: readonly SaxonClanPreset[] = [
  {
    clanName: 'фон Биллунг',
    originRegion: 'Эльбская марка',
    originStory: 'Потомки пограничных стражей с восточного берега Эльбы.',
  },
  {
    clanName: 'им Валд',
    originRegion: 'Предгорья Гарца',
    originStory: 'Лесной род дровосеков и охотников из глухих чащоб Гарца.',
  },
  {
    clanName: 'ам Занд',
    originRegion: 'Люнебургская пустошь',
    originStory: 'Стойкие земледельцы, освоившие песчаные пустоши севера.',
  },
  {
    clanName: 'цу Липпе',
    originRegion: 'Вестфалия',
    originStory: 'Родовитые переселенцы с речных бродов западной Саксонии.',
  },
  {
    clanName: 'дер Эльбе',
    originRegion: 'Берег Везера',
    originStory: 'Речники и корабелы, державшие переправу у Везерских порогов.',
  },
  {
    clanName: 'вильде Ягер',
    originRegion: 'Энгерн',
    originStory: 'Старый вольный род звероловов и стрелков Энгерна.',
  },
  {
    clanName: 'фон Падерборн',
    originRegion: 'Остфалия',
    originStory: 'Каменщики и кузнецы, бежавшие от распри остфальских графов.',
  },
  {
    clanName: 'фон Хамбург',
    originRegion: 'Нордальбингия',
    originStory: 'Северные люди с окраин Эльбского устья, закалённые морским ветром.',
  },
  {
    clanName: 'ауф дер Хайде',
    originRegion: 'Магдебургская земля',
    originStory: 'Свободные фрилинги, переселившиеся после неурожайных лет.',
  },
  {
    clanName: 'им Эйхен',
    originRegion: 'Бременский посад',
    originStory: 'Плотники и бондари из дубовых рощ Нижнего Везера.',
  },
];
