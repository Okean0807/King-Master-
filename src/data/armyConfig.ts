import type { EquipmentItemId } from './equipmentConfig';

export type SquadStanceId = 'shieldwall' | 'charge' | 'volley' | 'retreat';

export type MercenaryOriginId = 'slav_spears' | 'free_archers' | 'dane_vikings';

export interface SquadStanceConfig {
  readonly id: SquadStanceId;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly speedMultiplier: number;
  readonly powerMultiplier: number;
  readonly shieldBlockBonusPct: number;
  readonly rangedPowerMultiplier: number;
}

export interface MercenaryOfferTemplate {
  readonly origin: MercenaryOriginId;
  readonly title: string;
  readonly squadSizeMin: number;
  readonly squadSizeMax: number;
  readonly advancePerFighterPf: number;
  readonly wagePerSeasonPerFighterPf: number;
  readonly requiresRiverPier: boolean;
  readonly baseCombatSkill: number;
  readonly weapon: EquipmentItemId;
  readonly shield: EquipmentItemId | null;
  readonly armor: EquipmentItemId | null;
  readonly helmet: EquipmentItemId | null;
  readonly summary: string;
}

export interface MercenaryOffer {
  readonly id: string;
  readonly origin: MercenaryOriginId;
  readonly title: string;
  readonly fighterCount: number;
  readonly advancePfennigs: number;
  readonly wagePerSeasonPfennigs: number;
  readonly summary: string;
  readonly hired: boolean;
}

export const ARMY_RULES = {
  maxSquads: 4,
  retinueBaseCapacity: 2,
  retinuePerGarrisonHouse: 8,
  retainerWagePerSeasonPf: 20,
  retainerFoodPerDayKg: 1.5,
  militiaFoodPerDayKg: 1.2,
  mercenaryWagePerSeasonPf: 35,
  mercenaryFoodPerDayKg: 1.5,
  paydayIntervalDays: 15,
  mercenaryDesertionDays: 3,
  mercenaryDesertionTreasuryPenaltyRatio: 0.1,
} as const;

export const SQUAD_STANCE_ORDER: readonly SquadStanceId[] = [
  'shieldwall',
  'charge',
  'volley',
  'retreat',
];

export const SQUAD_STANCES: Record<SquadStanceId, SquadStanceConfig> = {
  shieldwall: {
    id: 'shieldwall',
    label: 'Стена щитов',
    shortLabel: 'Щиты',
    description: 'Плотный строй у знамени, бонус блока при щитах, шаг 0.72×.',
    speedMultiplier: 0.72,
    powerMultiplier: 1.05,
    shieldBlockBonusPct: 35,
    rangedPowerMultiplier: 0.9,
  },
  charge: {
    id: 'charge',
    label: 'Натиск',
    shortLabel: 'Натиск',
    description: 'Быстрый рывок и клин в ближнем бою (+20% к мощи, шаг 1.3×).',
    speedMultiplier: 1.3,
    powerMultiplier: 1.2,
    shieldBlockBonusPct: 0,
    rangedPowerMultiplier: 0.85,
  },
  volley: {
    id: 'volley',
    label: 'Залп / Стрельба',
    shortLabel: 'Залп',
    description: 'Рассыпная шеренга для лучников и метателей дротиков (+25% дальний бой).',
    speedMultiplier: 0.95,
    powerMultiplier: 0.95,
    shieldBlockBonusPct: 10,
    rangedPowerMultiplier: 1.25,
  },
  retreat: {
    id: 'retreat',
    label: 'Отступление / Вольно',
    shortLabel: 'Вольно',
    description: 'Снимает знамя: дружина уходит в бург, ополчение — к мирным делам.',
    speedMultiplier: 1.15,
    powerMultiplier: 0.85,
    shieldBlockBonusPct: 0,
    rangedPowerMultiplier: 0.85,
  },
};

export const DEFAULT_SQUAD_TEMPLATES: ReadonlyArray<{
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly defaultStance: SquadStanceId;
}> = [
  { id: 'squad-1', name: 'Дружина', color: '#c84b3a', defaultStance: 'shieldwall' },
  { id: 'squad-2', name: 'Стена щитов', color: '#4b79b8', defaultStance: 'shieldwall' },
  { id: 'squad-3', name: 'Лучники', color: '#5f9e4c', defaultStance: 'volley' },
  { id: 'squad-4', name: 'Ополчение', color: '#d4a243', defaultStance: 'retreat' },
];

export const MERCENARY_TEMPLATES: Record<MercenaryOriginId, MercenaryOfferTemplate> = {
  slav_spears: {
    origin: 'slav_spears',
    title: 'Славянские копейщики',
    squadSizeMin: 2,
    squadSizeMax: 3,
    advancePerFighterPf: 80,
    wagePerSeasonPerFighterPf: 35,
    requiresRiverPier: false,
    baseCombatSkill: 5,
    weapon: 'spear',
    shield: 'roundShield',
    armor: 'gambeson',
    helmet: null,
    summary: 'Копья, круглые щиты и стёганки',
  },
  free_archers: {
    origin: 'free_archers',
    title: 'Вольные лучники',
    squadSizeMin: 2,
    squadSizeMax: 2,
    advancePerFighterPf: 95,
    wagePerSeasonPerFighterPf: 35,
    requiresRiverPier: false,
    baseCombatSkill: 5,
    weapon: 'bow',
    shield: null,
    armor: 'gambeson',
    helmet: null,
    summary: 'Луки и стёганая броня для залпа',
  },
  dane_vikings: {
    origin: 'dane_vikings',
    title: 'Дружина данов (викинги)',
    squadSizeMin: 2,
    squadSizeMax: 3,
    advancePerFighterPf: 135,
    wagePerSeasonPerFighterPf: 35,
    requiresRiverPier: true,
    baseCombatSkill: 7,
    weapon: 'sax',
    shield: 'roundShield',
    armor: 'chainmail',
    helmet: 'helmet',
    summary: 'Топоры, кольчуги, щиты и шпангенхельмы',
  },
};
