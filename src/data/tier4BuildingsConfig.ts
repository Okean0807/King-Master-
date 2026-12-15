import type { BuildingConfig } from './buildingsConfig';

export type Tier4BuildingTypeId =
  | 'brewery_tavern'
  | 'church'
  | 'stone_wall'
  | 'bergfried'
  | 'customs_post'
  | 'river_shipyard';

export const TIER4_RULES = {
  upgrade: {
    minPopulation: 28,
    minPrestige: 40,
    minTreasuryPfennigs: 600,
    upgradeCostPfennigs: 300,
  },
  primogenitur: {
    costPfennigs: 250,
    minPrestige: 50,
  },
  brewery: {
    grainInKg: 20,
    aleOutLiters: 40,
    tavernVisitBonusMinPf: 12,
    tavernVisitBonusMaxPf: 25,
    moodBonus: 6,
  },
  church: {
    annualPrestigeBonus: 10,
    moodBonus: 10,
  },
  customsPost: {
    tollRate: 0.08,
  },
  riverShipyard: {
    boatCostLogs: 20,
    boatCostCloth: 4,
    boatCostIronKg: 4,
    tradeLimitBonusPerBoat: 0.25,
    maxBoats: 6,
  },
  bergfried: {
    maxGarrison: 4,
    securityMoodBonus: 15,
    rangeBonus: 0.45,
    incomingDamageReduction: 0.65,
  },
} as const;

export const TIER4_BUILDING_ORDER: readonly Tier4BuildingTypeId[] = [
  'brewery_tavern',
  'church',
  'stone_wall',
  'bergfried',
  'customs_post',
  'river_shipyard',
];

export const TIER4_BUILDINGS_CONFIG: Record<Tier4BuildingTypeId, BuildingConfig> = {
  brewery_tavern: {
    id: 'brewery_tavern',
    name: 'Пивоварня и Корчма',
    historicalName: 'Brauhaus & Schenke',
    category: 'food',
    tier: 3,
    width: 4,
    height: 3,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 1,
    hasHearth: true,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    cost: { logs: 20, stone: 600, clay: 400 },
    laborDays: 8,
    shortEffect: '20 кг зерна → 40 л эля/дн. · +12–25 пф. с визита купцов · +6 Настроя',
    description:
      'Саксонская пивоварня и гостевая корчма. Варит хмельной эль из зерна, снижает риск хворей и приносит доход с заезжих купцов.',
  },
  church: {
    id: 'church',
    name: 'Церковь',
    historicalName: 'Kirche',
    category: 'defense',
    tier: 3,
    width: 4,
    height: 4,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 0,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    cost: { logs: 24, stone: 1400, clay: 600 },
    laborDays: 12,
    shortEffect: 'Бесплатное обучение у священника · +10 Престижа/год · +10 Настроя',
    description:
      'Приходской храм бурга. Укрепляет духовный авторитет рода, даёт бесплатную грамоту детям династии и повышает настрой общины.',
  },
  stone_wall: {
    id: 'stone_wall',
    name: 'Каменная стена',
    historicalName: 'Steinmauer',
    category: 'defense',
    tier: 4,
    width: 1,
    height: 1,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 0,
    hasHearth: false,
    hasRoof: false,
    allowedTerrains: ['meadow'],
    cost: { logs: 0, stone: 350, clay: 150 },
    laborDays: 1.2,
    shortEffect: 'Прочность ×4 от частокола (720 HP). Надёжно держит осаду.',
    description:
      'Секция каменной городской стены на глиняном растворе. Вчетверо прочнее деревянного частокола при отражении набегов.',
  },
  bergfried: {
    id: 'bergfried',
    name: 'Башня-донжон',
    historicalName: 'Bergfried',
    category: 'defense',
    tier: 4,
    width: 3,
    height: 3,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 4,
    hasHearth: false,
    hasRoof: false,
    allowedTerrains: ['meadow'],
    cost: { logs: 20, stone: 2400, clay: 800 },
    laborDays: 16,
    shortEffect: '4 лучника (+45% дальность, −65% урон) · +15 к безопасности',
    description:
      'Мощная каменная цитадель-бергфрид. Вмещает гарнизон до 4 стрелков с лучшим обзором и защитой, внушая страх налётчикам.',
  },
  customs_post: {
    id: 'customs_post',
    name: 'Таможенная застава',
    historicalName: 'Zollstation',
    category: 'craft',
    tier: 4,
    width: 3,
    height: 2,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 1,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['meadow', 'shore'],
    requiresNearRoadOrRiver: true,
    cost: { logs: 14, stone: 800, clay: 0 },
    laborDays: 6,
    shortEffect: '+8% пф. пошлины с торгового оборота купцов и ладей (у тракта/реки)',
    description:
      'Укреплённый мытный двор у торгового тракта или речного берега. Автоматически взимает 8% пошлины со всех торговых сделок.',
  },
  river_shipyard: {
    id: 'river_shipyard',
    name: 'Речная верфь',
    historicalName: 'Flusswerft',
    category: 'craft',
    tier: 4,
    width: 5,
    height: 3,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 2,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['shore', 'meadow', 'river'],
    requiresAdjacentRiver: true,
    cost: { logs: 30, stone: 800, clay: 0 },
    laborDays: 12,
    shortEffect: 'Постройка Речной ладьи (+25% к лимитам речной торговли за ладью)',
    description:
      'Береговые стапели торгового града. Позволяют строить собственные речные ладьи, расширяя объём и казну речной торговли.',
  },
};
