import type { TerrainType } from './worldConfig';
import { TIER2_BUILDINGS_CONFIG, TIER2_BUILDING_ORDER, type Tier2BuildingTypeId } from './tier2BuildingsConfig';
import { TIER3_BUILDINGS_CONFIG, TIER3_BUILDING_ORDER, type Tier3BuildingTypeId } from './tier3BuildingsConfig';
import { TIER4_BUILDINGS_CONFIG, TIER4_BUILDING_ORDER, type Tier4BuildingTypeId } from './tier4BuildingsConfig';
import { TIER5_BUILDINGS_CONFIG, TIER5_BUILDING_ORDER, type Tier5BuildingTypeId } from './tier5BuildingsConfig';

export { TIER2_BUILDING_ORDER, TIER3_BUILDING_ORDER, TIER4_BUILDING_ORDER, TIER5_BUILDING_ORDER };

export type BuildingCategory = 'housing' | 'food' | 'craft' | 'defense';

export type BuildingTypeId =
  | 'langhaus' | 'cottage' | 'speicher' | 'cellar_smokehouse' | 'woodshed' | 'field' | 'river_pier'
  | 'hunter_camp' | 'woodchopper' | 'well' | 'smithy' | 'palisade' | 'gate' | 'hearth_shrine'
  | 'chapel' | 'sacred_grove'
  | Tier2BuildingTypeId | Tier3BuildingTypeId | Tier4BuildingTypeId | Tier5BuildingTypeId;

export interface BuildingCost { readonly logs: number; readonly stone: number; readonly clay: number; }

export interface BuildingConfig {
  readonly id: BuildingTypeId;
  readonly name: string;
  readonly historicalName: string;
  readonly category: BuildingCategory;
  readonly tier: 1 | 2 | 3 | 4 | 5;
  readonly width: number;
  readonly height: number;
  readonly cost: BuildingCost;
  readonly laborDays: number;
  readonly housingCapacity: number;
  readonly grainCapacityKg: number;
  readonly workerSlots: number;
  readonly hasHearth: boolean;
  readonly hasRoof: boolean;
  readonly requiresAdjacentRiver?: boolean;
  readonly requiresNearRoadOrRiver?: boolean;
  readonly allowedTerrains: readonly TerrainType[];
  readonly shortEffect: string;
  readonly description: string;
}

export const BUILDING_CATEGORIES: ReadonlyArray<{ readonly id: BuildingCategory; readonly label: string }> = [
  { id: 'housing', label: 'Жильё и быт' }, { id: 'food', label: 'Еда и вода' },
  { id: 'craft', label: 'Промыслы' }, { id: 'defense', label: 'Защита и сход' },
];

export const TIER1_BUILDING_ORDER: readonly BuildingTypeId[] = [
  'langhaus', 'cottage', 'speicher', 'cellar_smokehouse', 'woodshed', 'field', 'river_pier',
  'hunter_camp', 'woodchopper', 'well', 'smithy', 'palisade', 'gate',
  'hearth_shrine', 'chapel', 'sacred_grove',
];

export const ALL_BUILDING_ORDER: readonly BuildingTypeId[] = [
  ...TIER1_BUILDING_ORDER, ...TIER2_BUILDING_ORDER, ...TIER3_BUILDING_ORDER, ...TIER4_BUILDING_ORDER, ...TIER5_BUILDING_ORDER,
];

export const BUILDINGS_CONFIG: Record<BuildingTypeId, BuildingConfig> = {
  langhaus: {
    id: 'langhaus', name: 'Длинный дом', historicalName: 'Langhaus', category: 'housing', tier: 1,
    width: 10, height: 6, cost: { logs: 10, stone: 140, clay: 120 }, laborDays: 2.0,
    housingCapacity: 6, grainCapacityKg: 0, workerSlots: 0, hasHearth: true, hasRoof: true, allowedTerrains: ['meadow'],
    shortEffect: '+6 мест жилья, очаг (расход дров по сезону)',
    description: 'Саксонский каркасно-бревенчатый дом 10×6 на 6 жителей с очагом, кроватями и хозяйственным отсеком.',
  },
  cottage: {
    id: 'cottage', name: 'Крестьянская изба', historicalName: 'Kotten', category: 'housing', tier: 1,
    width: 7, height: 5, cost: { logs: 6, stone: 80, clay: 70 }, laborDays: 1.3,
    housingCapacity: 3, grainCapacityKg: 0, workerSlots: 0, hasHearth: true, hasRoof: true, allowedTerrains: ['meadow'],
    shortEffect: '+3 места жилья, очаг (малый дом 7×5)',
    description: 'Небольшая срубная изба 7×5 с каменным очагом и тремя спальными лавками для малой семьи.',
  },
  speicher: {
    id: 'speicher', name: 'Амбар', historicalName: 'Speicher', category: 'housing', tier: 1,
    width: 7, height: 5, cost: { logs: 9, stone: 100, clay: 80 }, laborDays: 1.8,
    housingCapacity: 0, grainCapacityKg: 2000, workerSlots: 0, hasHearth: false, hasRoof: true, allowedTerrains: ['meadow'],
    shortEffect: 'До 2000 кг зерна (0% порчи), семенной резерв',
    description: 'Сухой свайный амбар 7×5 до 2000 кг зерна (0% порчи) с охраной семенного фонда.',
  },
  cellar_smokehouse: {
    id: 'cellar_smokehouse',
    name: 'Погреб / Коптильня',
    historicalName: 'Keller & Rauchkammer',
    category: 'food',
    tier: 1,
    width: 3,
    height: 3,
    cost: { logs: 5, stone: 120, clay: 100 },
    laborDays: 1.4,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 1,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: 'Порча мяса 15%→6%, субпродуктов 40%→20%',
    description: 'Каменный ледник и коптильня: резко снижают суточную порчу свежего мяса и субпродуктов.',
  },
  woodshed: {
    id: 'woodshed', name: 'Склад / Дровяник', historicalName: 'Holzschuppen', category: 'housing', tier: 1,
    width: 7, height: 5, cost: { logs: 6, stone: 40, clay: 0 }, laborDays: 1.0,
    housingCapacity: 0, grainCapacityKg: 0, workerSlots: 0, hasHearth: false, hasRoof: true, allowedTerrains: ['meadow'],
    shortEffect: 'Сухое хранение штабелей брёвен и дров',
    description: 'Крытый бревенчатый навес 7×5 для просушки строительных брёвен и зимних дров.',
  },
  field: {
    id: 'field',
    name: 'Поле (пашня)',
    historicalName: 'Acker',
    category: 'food',
    tier: 1,
    width: 4,
    height: 4,
    cost: { logs: 2, stone: 0, clay: 0 },
    laborDays: 1.0,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 3,
    hasHearth: false,
    hasRoof: false,
    allowedTerrains: ['meadow'],
    shortEffect: 'Пашня 4×4: 60 кг семян, 10 чел.-дн. сева → до 240 кг зерна',
    description: 'Вспаханный надел 4×4 тайла на лугу (сев — 10 чел.-дн.) для весеннего посева и осенней жатвы.',
  },
  river_pier: {
    id: 'river_pier',
    name: 'Речная пристань',
    historicalName: 'Anlegestelle',
    category: 'food',
    tier: 1,
    width: 4,
    height: 3,
    cost: { logs: 10, stone: 80, clay: 0 },
    laborDays: 1.8,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 2,
    hasHearth: false,
    hasRoof: false,
    requiresAdjacentRiver: true,
    allowedTerrains: ['shore', 'meadow', 'river'],
    shortEffect: 'Причал 4×3 внахлёст на берег и воду для ладей',
    description: 'Деревянный настил с навесом на берегу и мостки на сваях в реке для торговых ладей.',
  },
  hunter_camp: {
    id: 'hunter_camp',
    name: 'Охотничий стан',
    historicalName: 'Jägerlager',
    category: 'food',
    tier: 1,
    width: 3,
    height: 3,
    cost: { logs: 5, stone: 30, clay: 20 },
    laborDays: 1.2,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 2,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: 'Охота, разделка туш и сушка шкур',
    description: 'Стан охотников с навесом и рамами для сушки крупных шкур и пушнины.',
  },
  woodchopper: {
    id: 'woodchopper',
    name: 'Дровоколка',
    historicalName: 'Holzhof',
    category: 'craft',
    tier: 1,
    width: 3,
    height: 2,
    cost: { logs: 4, stone: 20, clay: 0 },
    laborDays: 0.8,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 2,
    hasHearth: false,
    hasRoof: false,
    allowedTerrains: ['meadow'],
    shortEffect: 'Колка дров на зиму и рубка леса',
    description: 'Рабочий двор с чурбаками, топорищами и поленницами для заготовки дров.',
  },
  well: {
    id: 'well',
    name: 'Колодец',
    historicalName: 'Brunnen',
    category: 'food',
    tier: 1,
    width: 2,
    height: 2,
    cost: { logs: 3, stone: 100, clay: 40 },
    laborDays: 1.0,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 0,
    hasHearth: false,
    hasRoof: false,
    allowedTerrains: ['meadow'],
    shortEffect: 'Чистая вода и защита деревни от огня',
    description: 'Каменный сруб с дубовым воротом, обеспечивающий общину питьевой водой.',
  },
  smithy: {
    id: 'smithy',
    name: 'Кузница',
    historicalName: 'Schmiede',
    category: 'craft',
    tier: 1,
    width: 6,
    height: 5,
    cost: { logs: 6, stone: 140, clay: 120 },
    laborDays: 1.6,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 2,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: 'Сыродутный горн: выплавка железа и ковка',
    description: 'Крытая кузница с каменным сыродутным горном и наковальней для ковки орудий.',
  },
  palisade: {
    id: 'palisade',
    name: 'Частокол',
    historicalName: 'Palisade',
    category: 'defense',
    tier: 1,
    width: 1,
    height: 1,
    cost: { logs: 1, stone: 0, clay: 0 },
    laborDays: 0.35,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 0,
    hasHearth: false,
    hasRoof: false,
    allowedTerrains: ['meadow'],
    shortEffect: 'Оборонительный тын 1×1, стыкуется с соседями',
    description: 'Заострённые дубовые колья, автоматически смыкающиеся в сплошную стену.',
  },
  gate: {
    id: 'gate',
    name: 'Ворота',
    historicalName: 'Tor',
    category: 'defense',
    tier: 1,
    width: 3,
    height: 1,
    cost: { logs: 4, stone: 40, clay: 0 },
    laborDays: 0.9,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 0,
    hasHearth: false,
    hasRoof: false,
    allowedTerrains: ['meadow'],
    shortEffect: 'Укреплённый проезд 3×1 в линии частокола',
    description: 'Тяжёлые дубовые ворота на каменных опорах для проезда телег и обозов.',
  },
  hearth_shrine: {
    id: 'hearth_shrine',
    name: 'Общий очаг / Святилище',
    historicalName: 'Thingplatz',
    category: 'defense',
    tier: 1,
    width: 3,
    height: 3,
    cost: { logs: 5, stone: 100, clay: 40 },
    laborDays: 1.2,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 0,
    hasHearth: false,
    hasRoof: false,
    allowedTerrains: ['meadow'],
    shortEffect: 'Сход общины, костёр и стойкость духа',
    description: 'Каменный круг с общинным костром и резными саксонскими столбами.',
  },
  chapel: {
    id: 'chapel',
    name: 'Деревянная часовня',
    historicalName: 'Eigenkirche',
    category: 'defense',
    tier: 1,
    width: 3,
    height: 3,
    cost: { logs: 14, stone: 200, clay: 150 },
    laborDays: 5,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 1,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: 'Слот Священника: обращает жителей, +8 Настроя, Благочестие',
    description: 'Собственная деревянная часовня (Eigenkirche) приходского священника и грамоты.',
  },
  sacred_grove: {
    id: 'sacred_grove',
    name: 'Священная роща / Капище',
    historicalName: 'Heiliger Hain',
    category: 'defense',
    tier: 1,
    width: 3,
    height: 3,
    cost: { logs: 8, stone: 300, clay: 0 },
    laborDays: 4,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 1,
    hasHearth: false,
    hasRoof: false,
    allowedTerrains: ['meadow'],
    shortEffect: 'Слот Волхва: обряды старой веры, +8 Настроя, жертвы',
    description: 'Почитаемый священный дуб и каменный алтарь для жертвоприношений и волхвования.',
  },
  ...TIER2_BUILDINGS_CONFIG,
  ...TIER3_BUILDINGS_CONFIG,
  ...TIER4_BUILDINGS_CONFIG,
  ...TIER5_BUILDINGS_CONFIG,
};
