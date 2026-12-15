import type { SaxonyFactionId } from './saxonyMapConfig';

export type BattlegroundKind =
  | 'forest_ambush'
  | 'village_assault'
  | 'river_ford'
  | 'steppe_road';

export type BattleTileType = 'grass' | 'forest' | 'water' | 'road' | 'palisade' | 'mud';

export interface BattlegroundPreset {
  readonly kind: BattlegroundKind;
  readonly label: string;
  readonly groundColor: string;
  readonly accentColor: string;
}

export const EXPEDITION_BATTLE_MAP = {
  width: 48,
  height: 36,
  tileSize: 22,
} as const;

export const BATTLEGROUND_PRESETS: Readonly<Record<BattlegroundKind, BattlegroundPreset>> = {
  forest_ambush: {
    kind: 'forest_ambush',
    label: 'Лесная просека / Лагерь разбойников',
    groundColor: '#3f5732',
    accentColor: '#2a3d20',
  },
  village_assault: {
    kind: 'village_assault',
    label: 'Подступы к частоколу и поселению',
    groundColor: '#566b3a',
    accentColor: '#756043',
  },
  river_ford: {
    kind: 'river_ford',
    label: 'Речной брод и переправа',
    groundColor: '#526d42',
    accentColor: '#2d5c73',
  },
  steppe_road: {
    kind: 'steppe_road',
    label: 'Степной торговый тракт',
    groundColor: '#6f7442',
    accentColor: '#8d7956',
  },
};

export const CAVALRY_COMBAT_RULES = {
  baseSpeedBonus: 0.6,
  swiftTraitSpeedBonus: 0.2,
  chargeDamageBonus: 0.45,
  mightyTraitDamageBonus: 0.2,
  chargeMoraleShock: 15,
  spearShieldwallCounterDamage: 12,
  chargeMinDistanceTiles: 3.0,
} as const;

export const PRISONER_RULES = {
  maxPrisoners: 24,
  commonRansomMinPf: 25,
  commonRansomMaxPf: 45,
  nobleRansomMinPf: 90,
  nobleRansomMaxPf: 180,
  ransomFactionRelBonus: 8,
  recruitCostCommonPf: 35,
  recruitCostNoblePf: 90,
  recruitPrestigeFreeThreshold: 60,
  recruitDaysFreeThreshold: 15,
  mercyPietyBonus: 8,
  mercyFactionRelBonus: 10,
  marketSaleCommonPf: 22,
  marketSaleNoblePf: 65,
  marketSaleChristianPietyPenalty: -10,
  knechtMoodBase: 32,
  knechtEscapeChanceNoGuard: 0.12,
  routCaptureChance: 0.55,
  koCaptureChance: 0.25,
} as const;

export const FACTION_LABELS_SHORT: Readonly<Record<SaxonyFactionId, string>> = {
  player: 'Ваш род',
  saxony_duke: 'Герцог Саксонии',
  saxon_counts: 'Саксонские графы',
  bishoprics: 'Епископства',
  danes: 'Даны',
  slavs: 'Полабские славяне',
  franks: 'Франкская марка',
  bandits: 'Разбойники',
};
