import type { BuildingConfig } from './buildingsConfig';

export type Tier5BuildingTypeId = 'pfalz' | 'cathedral' | 'mint' | 'guild_port';

export const TIER5_BUILDING_ORDER: readonly Tier5BuildingTypeId[] = [
  'pfalz',
  'cathedral',
  'mint',
  'guild_port',
];

export const TIER5_RULES = {
  upgradePopulationRequired: 36,
  upgradePrestigeRequired: 80,
  upgradeTreasuryRequired: 1200,
  upgradeCostPfennigs: 600,
  pfalz: {
    moodBonus: 25,
    annualPrestigeBonus: 20,
  },
  cathedral: {
    moodBonus: 25,
    annualPrestigeBonus: 25,
    diseaseRiskMultiplier: 0.5,
  },
  mint: {
    silverInputKg: 1,
    charcoalInputKg: 20,
    pfennigsOutput: 180,
    seigniorageBonusRate: 0.15,
    annualPrestigeBonus: 10,
  },
  guildPort: {
    riverTradeBonus: 0.5,
    extraRiverBoatsCap: 4,
  },
} as const;

export const TIER5_BUILDINGS_CONFIG: Record<Tier5BuildingTypeId, BuildingConfig> = {
  pfalz: {
    id: 'pfalz',
    name: 'Каменный Пфальц',
    historicalName: 'Pfalz',
    category: 'defense',
    tier: 5,
    width: 6,
    height: 5,
    cost: { logs: 40, stone: 3200, clay: 1200 },
    laborDays: 20,
    housingCapacity: 4,
    grainCapacityKg: 0,
    workerSlots: 2,
    hasHearth: true,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: '+25 Настроя · +20 Прест./год · Титул Герцога',
    description:
      'Каменная герцогская резиденция с тронным залом. Открывает титул Герцога (Herzog), даёт +25 Настроя и +20 Престижа в год.',
  },
  cathedral: {
    id: 'cathedral',
    name: 'Собор',
    historicalName: 'Dom',
    category: 'defense',
    tier: 5,
    width: 5,
    height: 5,
    cost: { logs: 30, stone: 2800, clay: 1000 },
    laborDays: 18,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 1,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: '+25 Настроя · +25 Прест./год · −50% риск болезней',
    description:
      'Монументальный каменный собор с двумя колокольнями. Даёт +25 Настроя, +25 Престижа в год и снижает риск болезней и мора вдвое (−50%).',
  },
  mint: {
    id: 'mint',
    name: 'Монетный двор',
    historicalName: 'Münzrecht',
    category: 'craft',
    tier: 5,
    width: 4,
    height: 3,
    cost: { logs: 16, stone: 1400, clay: 600 },
    laborDays: 12,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 2,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: '1 кг серебра + 20 кг угля → 180 пф. · +15% сеньораж',
    description:
      'Герцогская монетная регалия: чеканит 1 кг серебра + 20 кг угля → 180 пф., даёт +15% сеньоража с пошлин и дани вассалов, +10 Престижа в год.',
  },
  guild_port: {
    id: 'guild_port',
    name: 'Гильдейский порт',
    historicalName: 'Gildehafen',
    category: 'craft',
    tier: 5,
    width: 5,
    height: 3,
    cost: { logs: 35, stone: 1200, clay: 0 },
    laborDays: 14,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 2,
    hasHearth: false,
    hasRoof: true,
    requiresAdjacentRiver: true,
    allowedTerrains: ['shore', 'meadow', 'river'],
    shortEffect: '+50% речная торговля · +4 лимит речных ладей',
    description:
      'Каменная гавань купеческой гильдии с портовым краном. Увеличивает лимиты речной торговли на +50% и повышает предел флота речных ладей на +4.',
  },
};
