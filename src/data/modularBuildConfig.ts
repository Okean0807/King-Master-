export type ModularWallId = 'wattle' | 'log' | 'stone' | 'door_wood' | 'door_iron' | 'gate';
export type ModularFloorId = 'packed_earth' | 'timber' | 'stone_slab' | 'rug';
export type ModularRoofId = 'thatch' | 'shingle' | 'tile';
export type ModularFurnitureId =
  | 'hearth'
  | 'straw_bed'
  | 'carved_bed'
  | 'table_bench'
  | 'chest'
  | 'anvil_forge'
  | 'loom'
  | 'barrel_rack'
  | 'altar'
  | 'throne_hochsitz';

export type RoomTypeId =
  | 'living_house'
  | 'noble_chambers'
  | 'mead_hall'
  | 'smithy_workshop'
  | 'cellar'
  | 'chapel'
  | 'unassigned';

export type RoomQualityId = 'raw_shack' | 'sturdy_home' | 'stone_manor' | 'noble_chambers';

export interface ModularCost {
  readonly logs?: number;
  readonly stone?: number;
  readonly clay?: number;
  readonly iron?: number;
  readonly hides?: number;
  readonly pfennigs?: number;
}

export interface ModularItemConfig<TId extends string> {
  readonly id: TId;
  readonly name: string;
  readonly minTier: 1 | 2 | 3 | 4 | 5;
  readonly cost: ModularCost;
  readonly laborDays: number;
  readonly shortEffect: string;
}

export const MODULAR_WALLS: Record<ModularWallId, ModularItemConfig<ModularWallId>> = {
  wattle: {
    id: 'wattle',
    name: 'Плетень с глиной',
    minTier: 1,
    cost: { logs: 2, clay: 4 },
    laborDays: 0.15,
    shortEffect: 'Лёгкая стена ранних изб и хозпостроек',
  },
  log: {
    id: 'log',
    name: 'Сруб',
    minTier: 1,
    cost: { logs: 4 },
    laborDays: 0.22,
    shortEffect: 'Крепкая бревенчатая стена, держит тепло',
  },
  stone: {
    id: 'stone',
    name: 'Каменная кладка',
    minTier: 3,
    cost: { stone: 6, clay: 2 },
    laborDays: 0.35,
    shortEffect: 'Не горит, -30% расхода дров, защита от набегов',
  },
  door_wood: {
    id: 'door_wood',
    name: 'Деревянная дверь',
    minTier: 1,
    cost: { logs: 3 },
    laborDays: 0.18,
    shortEffect: 'Проход в стене для жителей и телег',
  },
  door_iron: {
    id: 'door_iron',
    name: 'Кованая дверь',
    minTier: 3,
    cost: { logs: 3, iron: 2 },
    laborDays: 0.28,
    shortEffect: 'Укреплённый проход для каменных покоев',
  },
  gate: {
    id: 'gate',
    name: 'Двойные ворота',
    minTier: 1,
    cost: { logs: 6, iron: 2 },
    laborDays: 0.35,
    shortEffect: 'Широкий въезд во двор или медовый зал',
  },
};

export const MODULAR_FLOORS: Record<ModularFloorId, ModularItemConfig<ModularFloorId>> = {
  packed_earth: {
    id: 'packed_earth',
    name: 'Утрамбованная земля',
    minTier: 1,
    cost: { clay: 2 },
    laborDays: 0.08,
    shortEffect: 'Дешёвый сухой пол для погребов и изб',
  },
  timber: {
    id: 'timber',
    name: 'Дощатый настил',
    minTier: 1,
    cost: { logs: 2 },
    laborDays: 0.12,
    shortEffect: 'Тёплый деревянный пол (-10% дров)',
  },
  stone_slab: {
    id: 'stone_slab',
    name: 'Каменные плиты',
    minTier: 2,
    cost: { stone: 4 },
    laborDays: 0.2,
    shortEffect: 'Долговечный каменный пол, чистота и престиж',
  },
  rug: {
    id: 'rug',
    name: 'Шкуры и ковры',
    minTier: 1,
    cost: { hides: 1, pfennigs: 10 },
    laborDays: 0.08,
    shortEffect: 'Уют и тепло поверх пола (+Настрой)',
  },
};

export const MODULAR_ROOFS: Record<ModularRoofId, ModularItemConfig<ModularRoofId>> = {
  thatch: {
    id: 'thatch',
    name: 'Соломенная кровля',
    minTier: 1,
    cost: { logs: 1 },
    laborDays: 0.06,
    shortEffect: 'Базовая защита от дождя и снега',
  },
  shingle: {
    id: 'shingle',
    name: 'Дранка',
    minTier: 1,
    cost: { logs: 2 },
    laborDays: 0.1,
    shortEffect: 'Плотная деревянная кровля (-10% дров)',
  },
  tile: {
    id: 'tile',
    name: 'Черепица',
    minTier: 3,
    cost: { clay: 3, stone: 2 },
    laborDays: 0.16,
    shortEffect: 'Огнестойкая имперская кровля (-15% дров)',
  },
};

export const MODULAR_FURNITURE: Record<ModularFurnitureId, ModularItemConfig<ModularFurnitureId>> = {
  hearth: {
    id: 'hearth',
    name: 'Каменный очаг с котлом',
    minTier: 1,
    cost: { stone: 6, clay: 4 },
    laborDays: 0.35,
    shortEffect: 'Обогревает комнату и делает её жилой',
  },
  straw_bed: {
    id: 'straw_bed',
    name: 'Соломенная лежанка',
    minTier: 1,
    cost: { logs: 2, hides: 1 },
    laborDays: 0.15,
    shortEffect: '+1 спальное место в доме',
  },
  carved_bed: {
    id: 'carved_bed',
    name: 'Резная кровать со шкурами',
    minTier: 2,
    cost: { logs: 4, hides: 2, pfennigs: 15 },
    laborDays: 0.3,
    shortEffect: '+1 элитное спальное место и +Настрой знати',
  },
  table_bench: {
    id: 'table_bench',
    name: 'Дубовый стол и лавки',
    minTier: 1,
    cost: { logs: 3 },
    laborDays: 0.18,
    shortEffect: 'Трапезная зона для семьи или дружины',
  },
  chest: {
    id: 'chest',
    name: 'Окованный сундук',
    minTier: 1,
    cost: { logs: 2, iron: 1 },
    laborDays: 0.18,
    shortEffect: 'Хранение ценностей и вещей знати',
  },
  anvil_forge: {
    id: 'anvil_forge',
    name: 'Горн и наковальня',
    minTier: 1,
    cost: { stone: 8, iron: 4 },
    laborDays: 0.45,
    shortEffect: 'Превращает комнату в Кузницу (+ковки)',
  },
  loom: {
    id: 'loom',
    name: 'Ткацкий станок (Webstuhl)',
    minTier: 2,
    cost: { logs: 4, iron: 1 },
    laborDays: 0.3,
    shortEffect: 'Ремесло ткачества и сукна',
  },
  barrel_rack: {
    id: 'barrel_rack',
    name: 'Бочки и полки погреба',
    minTier: 1,
    cost: { logs: 4 },
    laborDays: 0.2,
    shortEffect: 'Превращает комнату в Погреб (-порча еды)',
  },
  altar: {
    id: 'altar',
    name: 'Домовой алтарь',
    minTier: 1,
    cost: { stone: 5, logs: 2 },
    laborDays: 0.3,
    shortEffect: 'Делает комнату Капеллой (+Благочестие)',
  },
  throne_hochsitz: {
    id: 'throne_hochsitz',
    name: 'Высокое кресло (Hochsitz)',
    minTier: 2,
    cost: { logs: 6, hides: 2, pfennigs: 35 },
    laborDays: 0.5,
    shortEffect: 'Престол правителя для Медового зала',
  },
};

export const ROOM_TYPE_META: Record<RoomTypeId, { readonly label: string; readonly color: string }> = {
  living_house: { label: 'Жилой дом', color: '#8ac062' },
  noble_chambers: { label: 'Личные покои знати', color: '#e6b85c' },
  mead_hall: { label: 'Медовый зал (Halle)', color: '#d98c45' },
  smithy_workshop: { label: 'Кузница', color: '#b48a78' },
  cellar: { label: 'Погреб', color: '#7ea2c4' },
  chapel: { label: 'Капелла', color: '#d9c48a' },
  unassigned: { label: 'Помещение', color: '#b5a892' },
};

export const ROOM_QUALITY_META: Record<RoomQualityId, { readonly label: string; readonly firewoodSavePct: number; readonly moodBonus: number }> = {
  raw_shack: { label: 'Плетнёвая изба', firewoodSavePct: 0, moodBonus: 0 },
  sturdy_home: { label: 'Крепкий сруб', firewoodSavePct: 20, moodBonus: 4 },
  stone_manor: { label: 'Каменная усадьба', firewoodSavePct: 30, moodBonus: 8 },
  noble_chambers: { label: 'Княжеские покои', firewoodSavePct: 35, moodBonus: 14 },
};
