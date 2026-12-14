import type { BuildingConfig } from './buildingsConfig';

export type Tier3BuildingTypeId = 'armory' | 'garrison_house' | 'mead_hall';

export const TIER3_BUILDING_ORDER: readonly Tier3BuildingTypeId[] = [
  'armory',
  'garrison_house',
  'mead_hall',
];

export const TIER3_BUILDINGS_CONFIG: Record<Tier3BuildingTypeId, BuildingConfig> = {
  armory: {
    id: 'armory',
    name: 'Оружейная и Бронник',
    historicalName: 'Waffenschmiede',
    category: 'defense',
    tier: 3,
    width: 4,
    height: 3,
    cost: { logs: 22, stone: 1000, clay: 600 },
    laborDays: 10,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 2,
    hasHearth: false,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: 'Ковка саксонского оружия, щитов, стёганок, кольчуг и шлемов',
    description:
      'Укреплённая бронная кузница со стойками для копий, наковальней и горном. Кузнецы изготавливают снаряжение для дружины и ополчения.',
  },
  garrison_house: {
    id: 'garrison_house',
    name: 'Дом дружины',
    historicalName: 'Gefolgschaftshaus',
    category: 'housing',
    tier: 3,
    width: 5,
    height: 4,
    cost: { logs: 28, stone: 500, clay: 400 },
    laborDays: 9,
    housingCapacity: 8,
    grainCapacityKg: 0,
    workerSlots: 0,
    hasHearth: true,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: '+8 мест жилья дружины, очаг и +10 к настрою (безопасность)',
    description:
      'Просторный рубленый сруб с воинскими койками, очагом и оружейными пирамидами. Укрепляет чувство безопасности всей общины.',
  },
  mead_hall: {
    id: 'mead_hall',
    name: 'Медовый зал',
    historicalName: 'Halle',
    category: 'defense',
    tier: 3,
    width: 6,
    height: 4,
    cost: { logs: 36, stone: 800, clay: 500 },
    laborDays: 12,
    housingCapacity: 0,
    grainCapacityKg: 0,
    workerSlots: 0,
    hasHearth: true,
    hasRoof: true,
    allowedTerrains: ['meadow'],
    shortEffect: '+15 к настрою всего поселения; Великие пиры (+35 Настроя)',
    description:
      'Величественный дружинный зал с центральным очагом и длинными дубовыми столами. Поддерживает высокий дух общины и позволяет устраивать Великие пиры.',
  },
};
