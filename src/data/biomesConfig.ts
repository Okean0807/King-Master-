import type { TerrainType } from './worldConfig';

export type BiomeId =
  | 'river_valley'
  | 'deep_forest'
  | 'rocky_foothills'
  | 'border_marsh'
  | 'dry_heath'
  | 'mountain_gorge'
  | 'fertile_plain'
  | 'sea_coast';

export const DEFAULT_BIOME_ID: BiomeId = 'river_valley';

export const BIOME_ORDER: readonly BiomeId[] = [
  'river_valley',
  'deep_forest',
  'rocky_foothills',
  'border_marsh',
  'dry_heath',
  'mountain_gorge',
  'fertile_plain',
  'sea_coast',
];

export interface BiomeWeights {
  readonly forest: number;
  readonly stone: number;
  readonly clay: number;
  readonly swamp: number;
  readonly river: number;
  readonly meadow: number;
}

export interface BiomeConfig {
  readonly id: BiomeId;
  readonly name: string;
  readonly shortName: string;
  readonly summary: string;
  readonly pros: string;
  readonly cons: string;
  readonly hasRiver: boolean;
  readonly hasCoast: boolean;
  readonly cropYieldMult: number;
  readonly wellStoneDiscount: number;
  readonly landslideRiskMult: number;
  readonly caravanCargoMult: number;
  readonly sheepBonusMult: number;
  readonly miningBonusMult: number;
  readonly weights: BiomeWeights;
  readonly clearingBaseRadius: number;
  readonly riverHalfWidthBase: number;
  readonly riverMeander: number;
  readonly forestThresholdOuter: number;
  readonly forestThresholdNear: number;
  readonly stoneClusters: number;
  readonly stoneRadius: number;
  readonly clayClusters: number;
  readonly clayRadius: number;
  readonly swampClusters: number;
  readonly swampRadius: number;
  readonly hasMarshChannel: boolean;
}

export const BIOMES_CONFIG: Record<BiomeId, BiomeConfig> = {
  river_valley: {
    id: 'river_valley', name: 'Речная долина', shortName: 'Долина',
    summary: 'Широкая судоходная река, плодородные луга и глина на берегах.',
    pros: '+ Широкая река, много лугов и глины, сбалансированный старт',
    cons: '− Умеренные запасы камня и строевого леса',
    hasRiver: true, hasCoast: false, cropYieldMult: 1, wellStoneDiscount: 0, landslideRiskMult: 1, caravanCargoMult: 1, sheepBonusMult: 1, miningBonusMult: 1,
    weights: { forest: 1.0, stone: 1.0, clay: 1.35, swamp: 0.9, river: 1.3, meadow: 1.35 },
    clearingBaseRadius: 19.0, riverHalfWidthBase: 4.1, riverMeander: 3.6, forestThresholdOuter: 0.42, forestThresholdNear: 0.56,
    stoneClusters: 3, stoneRadius: 4.1, clayClusters: 3, clayRadius: 4.5, swampClusters: 1, swampRadius: 7.5, hasMarshChannel: false,
  },
  deep_forest: {
    id: 'deep_forest', name: 'Дремучий лес', shortName: 'Лес',
    summary: 'Сплошные саксонские чащи, богатые дичью и строевым лесом.',
    pros: '+ Обилие леса, дров и охотничьих угодий',
    cons: '− Узкая река и меньше открытых лугов под пашню',
    hasRiver: true, hasCoast: false, cropYieldMult: 1, wellStoneDiscount: 0, landslideRiskMult: 1, caravanCargoMult: 1, sheepBonusMult: 1, miningBonusMult: 1,
    weights: { forest: 1.65, stone: 0.85, clay: 0.8, swamp: 0.7, river: 0.65, meadow: 0.65 },
    clearingBaseRadius: 13.5, riverHalfWidthBase: 2.3, riverMeander: 2.8, forestThresholdOuter: 0.24, forestThresholdNear: 0.34,
    stoneClusters: 3, stoneRadius: 3.6, clayClusters: 2, clayRadius: 3.4, swampClusters: 1, swampRadius: 6.2, hasMarshChannel: false,
  },
  rocky_foothills: {
    id: 'rocky_foothills', name: 'Каменистое предгорье', shortName: 'Предгорье',
    summary: 'Скалистые гряды с богатыми выходами камня и железной руды.',
    pros: '+ Богатые залежи камня и руды, почти нет болот',
    cons: '− Извилистая река и ограниченные луга под поля',
    hasRiver: true, hasCoast: false, cropYieldMult: 1, wellStoneDiscount: 0, landslideRiskMult: 1.25, caravanCargoMult: 1, sheepBonusMult: 1, miningBonusMult: 1.15,
    weights: { forest: 0.9, stone: 1.85, clay: 0.85, swamp: 0.3, river: 0.85, meadow: 0.75 },
    clearingBaseRadius: 14.5, riverHalfWidthBase: 2.9, riverMeander: 6.4, forestThresholdOuter: 0.44, forestThresholdNear: 0.54,
    stoneClusters: 7, stoneRadius: 5.4, clayClusters: 2, clayRadius: 3.5, swampClusters: 1, swampRadius: 3.6, hasMarshChannel: false,
  },
  border_marsh: {
    id: 'border_marsh', name: 'Приграничные болота', shortName: 'Болота',
    summary: 'Топкие низины с болотной рудой, широкой рекой и протоками.',
    pros: '+ Обилие болот (болотная руда), широкая река и протоки',
    cons: '− Мало камня и меньше сухих лугов под застройку',
    hasRiver: true, hasCoast: false, cropYieldMult: 1, wellStoneDiscount: 0, landslideRiskMult: 1, caravanCargoMult: 1, sheepBonusMult: 1, miningBonusMult: 1,
    weights: { forest: 0.85, stone: 0.4, clay: 1.2, swamp: 1.9, river: 1.45, meadow: 0.6 },
    clearingBaseRadius: 13.0, riverHalfWidthBase: 4.6, riverMeander: 4.8, forestThresholdOuter: 0.43, forestThresholdNear: 0.52,
    stoneClusters: 2, stoneRadius: 2.7, clayClusters: 3, clayRadius: 4.1, swampClusters: 5, swampRadius: 9.2, hasMarshChannel: true,
  },
  dry_heath: {
    id: 'dry_heath', name: 'Сухая пустошь', shortName: 'Пустошь',
    summary: 'Безречная Люнебургская пустошь: вереск, овцеводство и редкие рощи.',
    pros: '+ Колодец −40% камня, обозы +25% груза чаще, +25% выход от овец',
    cons: '− Нет реки (нельзя строить порт и водяную мельницу), бедный лес',
    hasRiver: false, hasCoast: false, cropYieldMult: 0.92, wellStoneDiscount: 0.4, landslideRiskMult: 0.6, caravanCargoMult: 1.25, sheepBonusMult: 1.25, miningBonusMult: 1,
    weights: { forest: 0.45, stone: 0.9, clay: 0.75, swamp: 0.15, river: 0, meadow: 1.7 },
    clearingBaseRadius: 21.0, riverHalfWidthBase: 0, riverMeander: 0, forestThresholdOuter: 0.58, forestThresholdNear: 0.68,
    stoneClusters: 4, stoneRadius: 3.4, clayClusters: 2, clayRadius: 3.2, swampClusters: 0, swampRadius: 0, hasMarshChannel: false,
  },
  mountain_gorge: {
    id: 'mountain_gorge', name: 'Горное ущелье', shortName: 'Ущелье',
    summary: 'Высокие кручи без реки: скалы Гарца, руда и серебро среди оползней.',
    pros: '+ Максимум камня, +35% добыча руды/серебра, Колодец −40% камня, обозы +25%',
    cons: '− Нет реки и порта, 2× риск оползней, тесная поляна (−15% урожая)',
    hasRiver: false, hasCoast: false, cropYieldMult: 0.85, wellStoneDiscount: 0.4, landslideRiskMult: 2.0, caravanCargoMult: 1.25, sheepBonusMult: 1, miningBonusMult: 1.35,
    weights: { forest: 0.85, stone: 2.3, clay: 0.55, swamp: 0.1, river: 0, meadow: 0.55 },
    clearingBaseRadius: 12.5, riverHalfWidthBase: 0, riverMeander: 0, forestThresholdOuter: 0.44, forestThresholdNear: 0.56,
    stoneClusters: 9, stoneRadius: 6.2, clayClusters: 1, clayRadius: 3.0, swampClusters: 0, swampRadius: 0, hasMarshChannel: false,
  },
  fertile_plain: {
    id: 'fertile_plain', name: 'Плодородная равнина', shortName: 'Равнина',
    summary: 'Безречная чернозёмная Бёрде: широкие пашни и частые сухопутные обозы.',
    pros: '+ +25% урожай полей, огромные луга, обозы +25%, Колодец −40% камня',
    cons: '− Нет реки и порта, мало камня и строевого леса',
    hasRiver: false, hasCoast: false, cropYieldMult: 1.25, wellStoneDiscount: 0.4, landslideRiskMult: 0.5, caravanCargoMult: 1.25, sheepBonusMult: 1.1, miningBonusMult: 0.9,
    weights: { forest: 0.5, stone: 0.5, clay: 0.9, swamp: 0.25, river: 0, meadow: 1.9 },
    clearingBaseRadius: 23.0, riverHalfWidthBase: 0, riverMeander: 0, forestThresholdOuter: 0.56, forestThresholdNear: 0.67,
    stoneClusters: 2, stoneRadius: 2.8, clayClusters: 2, clayRadius: 3.8, swampClusters: 1, swampRadius: 3.5, hasMarshChannel: false,
  },
  sea_coast: {
    id: 'sea_coast', name: 'Морское побережье', shortName: 'Фьорд',
    summary: 'Песчаная бухта Северного или Балтийского моря с выходом в морские пути.',
    pros: '+ Открытое море (пристань, верфь, порт гильдии), богатый улов рыбы и соли',
    cons: '− Прибрежные бури и риск морских набегов викингов',
    hasRiver: false, hasCoast: true, cropYieldMult: 0.95, wellStoneDiscount: 0, landslideRiskMult: 0.8, caravanCargoMult: 1, sheepBonusMult: 1, miningBonusMult: 0.9,
    weights: { forest: 0.75, stone: 0.75, clay: 1.0, swamp: 0.85, river: 1.25, meadow: 1.1 },
    clearingBaseRadius: 17.5, riverHalfWidthBase: 5.5, riverMeander: 2.2, forestThresholdOuter: 0.45, forestThresholdNear: 0.56,
    stoneClusters: 3, stoneRadius: 3.4, clayClusters: 2, clayRadius: 3.6, swampClusters: 2, swampRadius: 5.8, hasMarshChannel: false,
  },
};

export function isValidBiomeId(value: unknown): value is BiomeId {
  return typeof value === 'string' && value in BIOMES_CONFIG;
}

export const MINIMAP_TERRAIN_COLORS: Record<TerrainType, string> = {
  meadow: '#6d8c4a',
  forest: '#33522b',
  river: '#2c607c',
  shore: '#b89f6d',
  swamp: '#47573c',
  stone: '#7f7c76',
  clay: '#9d6b47',
  road: '#8a7250',
};
