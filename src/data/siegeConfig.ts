import type { WorldNodeTier } from './saxonyMapConfig';

export type SiegeWeaponId = 'battering_ram' | 'siege_tower' | 'fire_carts';

export const SIEGE_WEAPON_ORDER: readonly SiegeWeaponId[] = [
  'battering_ram',
  'siege_tower',
  'fire_carts',
];

export interface SiegeWeaponConfig {
  readonly id: SiegeWeaponId;
  readonly name: string;
  readonly historicalName: string;
  readonly minTier: 1 | 2 | 3 | 4 | 5;
  readonly buildDays: number;
  readonly costLogs: number;
  readonly costIronKg: number;
  readonly costFatKg: number;
  readonly costPfennigs: number;
  readonly wallPenaltyReduction: number;
  readonly attackerLossReduction: number;
  readonly lootPenalty: number;
  readonly stoneWallEffective: boolean;
  readonly woodWallEffective: boolean;
  readonly shortEffect: string;
}

export const SIEGE_WEAPONS_CONFIG: Record<SiegeWeaponId, SiegeWeaponConfig> = {
  battering_ram: {
    id: 'battering_ram',
    name: 'Таран',
    historicalName: 'Sturmbock',
    minTier: 1,
    buildDays: 2,
    costLogs: 14,
    costIronKg: 6,
    costFatKg: 0,
    costPfennigs: 35,
    wallPenaltyReduction: 0.45,
    attackerLossReduction: 0.1,
    lootPenalty: 0,
    stoneWallEffective: true,
    woodWallEffective: true,
    shortEffect: 'Пробивает ворота и снижает бонус стен/частокола на 45%',
  },
  siege_tower: {
    id: 'siege_tower',
    name: 'Осадная башня',
    historicalName: 'Belagerungsturm',
    minTier: 4,
    buildDays: 4,
    costLogs: 22,
    costIronKg: 8,
    costFatKg: 0,
    costPfennigs: 70,
    wallPenaltyReduction: 0.65,
    attackerLossReduction: 0.3,
    lootPenalty: 0,
    stoneWallEffective: true,
    woodWallEffective: true,
    shortEffect: 'Штурм каменных стен без штрафа на подступе, −30% потерь атакующих',
  },
  fire_carts: {
    id: 'fire_carts',
    name: 'Огненные повозки',
    historicalName: 'Brandwagen',
    minTier: 1,
    buildDays: 2,
    costLogs: 8,
    costIronKg: 0,
    costFatKg: 25,
    costPfennigs: 25,
    wallPenaltyReduction: 0.4,
    attackerLossReduction: 0.12,
    lootPenalty: 0.1,
    stoneWallEffective: false,
    woodWallEffective: true,
    shortEffect: '−40% к защите частокола/Wallburg, риск пожара и −10% к трофеям',
  },
};

export interface FortificationTierRule {
  readonly label: string;
  readonly maxHp: number;
  readonly defenseBonusWithoutSiege: number;
  readonly isStone: boolean;
}

export const FORTIFICATION_BY_TIER: Record<WorldNodeTier, FortificationTierRule> = {
  1: { label: 'Открытая деревня', maxHp: 40, defenseBonusWithoutSiege: 0.05, isStone: false },
  2: { label: 'Частокол', maxHp: 90, defenseBonusWithoutSiege: 0.15, isStone: false },
  3: { label: 'Валбург (Wallburg)', maxHp: 160, defenseBonusWithoutSiege: 0.35, isStone: false },
  4: { label: 'Каменный бург (Burgstadt)', maxHp: 260, defenseBonusWithoutSiege: 0.55, isStone: true },
  5: { label: 'Королевский пфальц (Pfalz)', maxHp: 380, defenseBonusWithoutSiege: 0.75, isStone: true },
};

export const SIEGE_RULES = {
  starvationCostFoodKg: 15,
  starvationCostPf: 10,
  starvationNodeFoodLossRatio: 0.25,
  starvationMinFoodLossKg: 45,
  starvationGarrisonLoss: 2,
  enemySiegeMinTier: 4,
  sortieSuccessBase: 0.65,
  sortieWallDamageMitigation: 0.5,
} as const;
