export const APP_VERSION = 'v2.1.0';

export const MAP_WIDTH = 160;
export const MAP_HEIGHT = 160;
export type MapSizePresetId = 'small' | 'normal' | 'large';
export const MAP_SIZE_PRESETS: Record<MapSizePresetId, { readonly label: string; readonly size: number }> = {
  small: { label: 'Малая (128×128)', size: 128 },
  normal: { label: 'Обычная (160×160)', size: 160 },
  large: { label: 'Большая (200×200)', size: 200 },
};
export const TILE_SIZE = 32;
export const DEFAULT_MAP_SEED = 842;

export const DAYS_PER_SEASON = 45;
export const SEASONS_PER_YEAR = 4;
export const DAYS_PER_YEAR = DAYS_PER_SEASON * SEASONS_PER_YEAR;
export const DAY_DURATION_SECONDS_1X = 180;
export const FIXED_DT = 1 / 60;

export const SPEED_OPTIONS = [0, 1, 2, 4, 8, 16] as const;
export type SimSpeed = (typeof SPEED_OPTIONS)[number];

export const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'] as const;
export type SeasonId = (typeof SEASON_ORDER)[number];

export const TERRAIN_LIST = [
  'meadow',
  'forest',
  'river',
  'shore',
  'swamp',
  'stone',
  'clay',
  'road',
] as const;
export type TerrainType = (typeof TERRAIN_LIST)[number];

export const TERRAIN_TO_ID: Record<TerrainType, number> = {
  meadow: 0,
  forest: 1,
  river: 2,
  shore: 3,
  swamp: 4,
  stone: 5,
  clay: 6,
  road: 7,
};

export interface TerrainMeta {
  readonly id: TerrainType;
  readonly label: string;
  readonly description: string;
  readonly buildable: boolean;
  readonly passable: boolean;
}

export const TERRAIN_META: Record<TerrainType, TerrainMeta> = {
  meadow: {
    id: 'meadow',
    label: 'Луг',
    description: 'Плодородная саксонская поляна для домов и пашни.',
    buildable: true,
    passable: true,
  },
  forest: {
    id: 'forest',
    label: 'Лес',
    description: 'Дубово-буковый бор: источник брёвен, дров и дичи.',
    buildable: false,
    passable: true,
  },
  river: {
    id: 'river',
    label: 'Река',
    description: 'Судоходная река; зимой сковывается крепким льдом.',
    buildable: false,
    passable: false,
  },
  shore: {
    id: 'shore',
    label: 'Пологий берег',
    description: 'Удобная береговая полоса для малого речного порта.',
    buildable: true,
    passable: true,
  },
  swamp: {
    id: 'swamp',
    label: 'Болото',
    description: 'Торфяная топь с залежами болотной железной руды.',
    buildable: false,
    passable: true,
  },
  stone: {
    id: 'stone',
    label: 'Камень',
    description: 'Выходы известняка и гранита для фундаментов.',
    buildable: false,
    passable: true,
  },
  clay: {
    id: 'clay',
    label: 'Глина',
    description: 'Плотная береговая глина для обмазки стен и печей.',
    buildable: true,
    passable: true,
  },
  road: {
    id: 'road',
    label: 'Торговая дорога',
    description: 'Грунтовый тракт сухопутных обозов через край земли.',
    buildable: false,
    passable: true,
  },
};

export interface SeasonPalette {
  readonly label: string;
  readonly accent: string;
  readonly meadow: readonly [string, string, string];
  readonly forestGround: string;
  readonly treeCanopy: readonly [string, string, string];
  readonly treeTrunk: string;
  readonly river: readonly [string, string];
  readonly riverHighlight: string;
  readonly isRiverFrozen: boolean;
  readonly shore: readonly [string, string];
  readonly swamp: readonly [string, string];
  readonly swampWater: string;
  readonly stone: readonly [string, string, string];
  readonly clay: readonly [string, string];
  readonly road: readonly [string, string];
  readonly flowerColors: readonly string[];
  readonly snowDust: number;
}

export const SEASON_PALETTES: Record<SeasonId, SeasonPalette> = {
  spring: {
    label: 'Весна',
    accent: '#82b366',
    meadow: ['#6b8b4b', '#638344', '#759453'],
    forestGround: '#4a6235',
    treeCanopy: ['#35582d', '#436b36', '#2c4a26'],
    treeTrunk: '#4d3826',
    river: ['#2d5d73', '#275267'],
    riverHighlight: 'rgba(182, 224, 238, 0.28)',
    isRiverFrozen: false,
    shore: ['#b7a67d', '#a9976f'],
    swamp: ['#4e5d3f', '#425036'],
    swampWater: '#34473c',
    stone: ['#838683', '#6e7270', '#9a9d98'],
    clay: ['#9d7052', '#8e6246'],
    road: ['#8b7557', '#7d684b'],
    flowerColors: ['#ede08f', '#f4f0de', '#c59fd6'],
    snowDust: 0,
  },
  summer: {
    label: 'Лето',
    accent: '#d6a449',
    meadow: ['#798b44', '#70823e', '#84954c'],
    forestGround: '#46582c',
    treeCanopy: ['#2c4c24', '#395d2c', '#243f1e'],
    treeTrunk: '#4a3524',
    river: ['#275469', '#224a5e'],
    riverHighlight: 'rgba(202, 233, 245, 0.3)',
    isRiverFrozen: false,
    shore: ['#c2ae82', '#b39e72'],
    swamp: ['#535d3b', '#475031'],
    swampWater: '#324436',
    stone: ['#888a86', '#737572', '#a0a29d'],
    clay: ['#a67350', '#966444'],
    road: ['#987f5b', '#897150'],
    flowerColors: ['#e8c65c', '#d87a56', '#f2e8cc'],
    snowDust: 0,
  },
  autumn: {
    label: 'Осень',
    accent: '#cc7b3f',
    meadow: ['#867c46', '#7b713f', '#92854d'],
    forestGround: '#5d4e31',
    treeCanopy: ['#8d4c27', '#b37432', '#644425'],
    treeTrunk: '#453122',
    river: ['#315163', '#2a4657'],
    riverHighlight: 'rgba(186, 205, 219, 0.22)',
    isRiverFrozen: false,
    shore: ['#a89674', '#988666'],
    swamp: ['#5b543a', '#4d4732'],
    swampWater: '#39433d',
    stone: ['#7c7e7c', '#686b69', '#929490'],
    clay: ['#926449', '#83573f'],
    road: ['#7d664a', '#6f593f'],
    flowerColors: ['#b56c37', '#c99344', '#8e5129'],
    snowDust: 0,
  },
  winter: {
    label: 'Зима',
    accent: '#8cb4cf',
    meadow: ['#cfd8df', '#c4cfd8', '#d9e1e7'],
    forestGround: '#9aa8b3',
    treeCanopy: ['#455a56', '#5c726d', '#c5d3dc'],
    treeTrunk: '#3e3026',
    river: ['#8fb3c9', '#83a8bf'],
    riverHighlight: 'rgba(235, 246, 252, 0.55)',
    isRiverFrozen: true,
    shore: ['#bcc6ce', '#aeb9c2'],
    swamp: ['#7b8a87', '#6d7c7a'],
    swampWater: '#6f8794',
    stone: ['#7c8389', '#676f75', '#b9c4cc'],
    clay: ['#96857b', '#87766c'],
    road: ['#9ea3a7', '#8f9498'],
    flowerColors: [],
    snowDust: 1,
  },
};

export interface ResourcePlaceholderItem {
  readonly id: 'grain' | 'food' | 'firewood' | 'logs' | 'hides' | 'salt' | 'iron' | 'treasury';
  readonly label: string;
  readonly amount: number;
  readonly unit: 'кг' | 'шт.' | 'пф.';
}

export const HUD_RESOURCE_PLACEHOLDERS: readonly ResourcePlaceholderItem[] = [
  { id: 'grain', label: 'Зерно', amount: 0, unit: 'кг' },
  { id: 'food', label: 'Еда', amount: 0, unit: 'кг' },
  { id: 'firewood', label: 'Дрова', amount: 0, unit: 'кг' },
  { id: 'logs', label: 'Брёвна', amount: 0, unit: 'шт.' },
  { id: 'hides', label: 'Шкуры', amount: 0, unit: 'шт.' },
  { id: 'salt', label: 'Соль', amount: 0, unit: 'кг' },
  { id: 'iron', label: 'Железо', amount: 0, unit: 'кг' },
  { id: 'treasury', label: 'Казна', amount: 80, unit: 'пф.' },
];

export const CAMERA_CONFIG = {
  minZoom: 0.45,
  maxZoom: 3.5,
  defaultZoom: 1.15,
  portraitDefaultZoom: 0.64,
  zoomStep: 1.25,
} as const;

export type HudMenuId = 'build' | 'villagers' | 'trade' | 'world';

export interface HudMenuStub {
  readonly id: HudMenuId;
  readonly label: string;
  readonly plannedStep: string;
  readonly summary: string;
}

export const HUD_MENU_STUBS: readonly HudMenuStub[] = [
  {
    id: 'build',
    label: 'Стройка',
    plannedStep: 'Шаг 3',
    summary: '11 построек Тира 1 на сетке, полупрозрачные крыши и семенной запас.',
  },
  {
    id: 'villagers',
    label: 'Жители',
    plannedStep: 'Шаг 4',
    summary: '12 жителей с многослойной одеждой, 4 потребностями и приоритетами.',
  },
  {
    id: 'trade',
    label: 'Торговля',
    plannedStep: 'Шаг 5',
    summary: 'Сухопутный обоз по тракту и речная ладья у малого порта.',
  },
  {
    id: 'world',
    label: 'Армия',
    plannedStep: 'Тир 3 · Шаг 2',
    summary: 'Ополчение (Heerbann), Дружина (Gefolgschaft), наёмники и знамёна отрядов.',
  },
];
