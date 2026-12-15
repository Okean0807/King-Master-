import type { EquipmentItemId } from './equipmentConfig';
import type { SeasonId } from './worldConfig';

export type RaidTypeId = 'wolves' | 'bandits' | 'danes' | 'deserters';

export type RaidEnemyArchetypeId =
  | 'wolf'
  | 'bandit_spear'
  | 'bandit_archer'
  | 'deserter_veteran'
  | 'deserter_archer'
  | 'dane_raider'
  | 'dane_jarl';

export interface RaidEnemyArchetype {
  readonly id: RaidEnemyArchetypeId;
  readonly label: string;
  readonly maxHp: number;
  readonly attack: number;
  readonly defense: number;
  readonly speed: number;
  readonly range: number;
  readonly attackIntervalSec: number;
  readonly isRanged: boolean;
  readonly isWolf: boolean;
  readonly isLeader: boolean;
  readonly cloakColor: string;
  readonly shieldColor: string | null;
}

export interface RaidTypeConfig {
  readonly id: RaidTypeId;
  readonly title: string;
  readonly origin: 'forest' | 'road' | 'river';
  readonly originLabel: string;
  readonly minTier: 1 | 2 | 3;
  readonly winterAllowed: boolean;
  readonly seasonWeights: Readonly<Record<SeasonId, number>>;
  readonly minCount: number;
  readonly maxCount: number;
  readonly pfennigsPerEnemy: number;
  readonly hidesPerEnemy: number;
  readonly canCapturePrisoners: boolean;
  readonly prisonerRansomPf: number;
  readonly lootEquipmentPool: readonly EquipmentItemId[];
  readonly summary: string;
}

export const RAID_ENEMY_ARCHETYPES: Readonly<Record<RaidEnemyArchetypeId, RaidEnemyArchetype>> = {
  wolf: {
    id: 'wolf',
    label: 'Серый волк',
    maxHp: 46,
    attack: 9,
    defense: 2,
    speed: 3.7,
    range: 1.05,
    attackIntervalSec: 1.05,
    isRanged: false,
    isWolf: true,
    isLeader: false,
    cloakColor: '#5c5852',
    shieldColor: null,
  },
  bandit_spear: {
    id: 'bandit_spear',
    label: 'Разбойник с копьём',
    maxHp: 68,
    attack: 11,
    defense: 6,
    speed: 2.55,
    range: 1.25,
    attackIntervalSec: 1.35,
    isRanged: false,
    isWolf: false,
    isLeader: false,
    cloakColor: '#8d2a22',
    shieldColor: '#7a251f',
  },
  bandit_archer: {
    id: 'bandit_archer',
    label: 'Разбойник-лучник',
    maxHp: 56,
    attack: 9,
    defense: 4,
    speed: 2.45,
    range: 6.2,
    attackIntervalSec: 1.75,
    isRanged: true,
    isWolf: false,
    isLeader: false,
    cloakColor: '#78251e',
    shieldColor: null,
  },
  deserter_veteran: {
    id: 'deserter_veteran',
    label: 'Дезертир-латник',
    maxHp: 82,
    attack: 14,
    defense: 9,
    speed: 2.6,
    range: 1.3,
    attackIntervalSec: 1.3,
    isRanged: false,
    isWolf: false,
    isLeader: false,
    cloakColor: '#663128',
    shieldColor: '#7b5334',
  },
  deserter_archer: {
    id: 'deserter_archer',
    label: 'Дезертир-стрелок',
    maxHp: 64,
    attack: 11,
    defense: 6,
    speed: 2.5,
    range: 6.4,
    attackIntervalSec: 1.7,
    isRanged: true,
    isWolf: false,
    isLeader: false,
    cloakColor: '#572c26',
    shieldColor: null,
  },
  dane_raider: {
    id: 'dane_raider',
    label: 'Датский викинг',
    maxHp: 94,
    attack: 15,
    defense: 11,
    speed: 2.65,
    range: 1.3,
    attackIntervalSec: 1.25,
    isRanged: false,
    isWolf: false,
    isLeader: false,
    cloakColor: '#9e1f1c',
    shieldColor: '#b32d25',
  },
  dane_jarl: {
    id: 'dane_jarl',
    label: 'Хёвдинг данов',
    maxHp: 128,
    attack: 18,
    defense: 14,
    speed: 2.55,
    range: 1.35,
    attackIntervalSec: 1.2,
    isRanged: false,
    isWolf: false,
    isLeader: true,
    cloakColor: '#b82520',
    shieldColor: '#d19b38',
  },
};

export const RAIDS_CONFIG: Readonly<Record<RaidTypeId, RaidTypeConfig>> = {
  wolves: {
    id: 'wolves',
    title: 'Стая волков',
    origin: 'forest',
    originLabel: 'Край леса',
    minTier: 1,
    winterAllowed: true,
    seasonWeights: { spring: 1, summer: 0.7, autumn: 2.1, winter: 2.6 },
    minCount: 4,
    maxCount: 8,
    pfennigsPerEnemy: 0,
    hidesPerEnemy: 1,
    canCapturePrisoners: false,
    prisonerRansomPf: 0,
    lootEquipmentPool: [],
    summary: 'Быстрые хищники без брони. Уязвимы к боевым волкодавам и строю копейщиков.',
  },
  bandits: {
    id: 'bandits',
    title: 'Набег разбойников',
    origin: 'road',
    originLabel: 'Торговый тракт',
    minTier: 1,
    winterAllowed: true,
    seasonWeights: { spring: 1.5, summer: 1.8, autumn: 1.4, winter: 0.7 },
    minCount: 4,
    maxCount: 10,
    pfennigsPerEnemy: 12,
    hidesPerEnemy: 0,
    canCapturePrisoners: true,
    prisonerRansomPf: 28,
    lootEquipmentPool: ['spear', 'sax', 'bow', 'roundShield'],
    summary: 'Копья, топоры и луки. При прорыве грабят амбар и казну; пленных можно выкупить или обратить в кнехтов.',
  },
  danes: {
    id: 'danes',
    title: 'Речной рейд данов',
    origin: 'river',
    originLabel: 'Речной берег / Пристань',
    minTier: 2,
    winterAllowed: false,
    seasonWeights: { spring: 1.6, summer: 2.2, autumn: 1.4, winter: 0 },
    minCount: 6,
    maxCount: 14,
    pfennigsPerEnemy: 22,
    hidesPerEnemy: 0,
    canCapturePrisoners: true,
    prisonerRansomPf: 44,
    lootEquipmentPool: ['sax', 'sword', 'roundShield', 'chainmail', 'helmet'],
    summary: 'Закалённые морские воины в кольчугах со щитами. Не ходят в походы зимой из-за льда на реке.',
  },
  deserters: {
    id: 'deserters',
    title: 'Мародёры-дезертиры',
    origin: 'road',
    originLabel: 'Граница воюющего удела',
    minTier: 1,
    winterAllowed: true,
    seasonWeights: { spring: 0, summer: 0, autumn: 0, winter: 0 },
    minCount: 2,
    maxCount: 4,
    pfennigsPerEnemy: 18,
    hidesPerEnemy: 0,
    canCapturePrisoners: true,
    prisonerRansomPf: 34,
    lootEquipmentPool: ['spear', 'sax', 'roundShield', 'gambeson', 'helmet'],
    summary: 'Хорошо вооружённые беглые солдаты из воюющего удела. Низкий боевой дух — быстро бегут при потерях или атаке псов.',
  },
};

export const RAID_TYPE_ORDER: readonly RaidTypeId[] = ['wolves', 'bandits', 'danes'];

export const COMBAT_RULES = {
  weaponAttack: {
    none: 4,
    spear: 10,
    sax: 11,
    sword: 15,
    ulfberht_blade: 20,
    bow: 9,
  },
  armorDefense: {
    none: 1,
    gambeson: 6,
    chainmail: 13,
  },
  helmetCritReduction: 0.6,
  shieldBlockChance: 0.35,
  spearVsWolfMultiplier: 1.35,
  warDogWolfMultiplier: 1.55,
  warDogChargeMultiplier: 1.35,
  warDogBaseAttack: 11,
  warDogMoraleDrainPerSec: 2.6,
  watchtowerRangeBase: 7.2,
  watchtowerRangeBonus: 0.35,
  watchtowerIncomingDamageReduction: 0.5,
  fortificationMaxHp: {
    palisade: 180,
    gate: 260,
    stone_wall: 720,
    bergfried: 1080,
  },
  injuredDaysOnWound: 5,
  injuredWorkSpeedPenalty: 0.35,
  bannerFallMoralePenalty: 20,
  bannerPickupSeconds: 2.0,
  casualtyMoraleThreshold: 0.4,
  routMoraleThreshold: 15,
  raidBaseIntervalDays: { 1: 30, 2: 24, 3: 20, 4: 18, 5: 16 } as Readonly<Record<1 | 2 | 3 | 4 | 5, number>>,
} as const;

export function computeScaledRaidCount(
  type: RaidTypeId,
  tier: 1 | 2 | 3 | 4 | 5,
  population: number,
  seed = 1,
): number {
  const cfg = RAIDS_CONFIG[type];
  const tierFactor = Math.min(3, tier - 1) * 0.35 + Math.min(0.45, Math.max(0, (population - 10) / 36));
  const jitter = ((Math.abs(seed * 2654435761) >>> 0) % 100) / 100;
  const raw = cfg.minCount + (cfg.maxCount - cfg.minCount) * Math.min(1, tierFactor * 0.72 + jitter * 0.28);
  return Math.max(cfg.minCount, Math.min(cfg.maxCount, Math.round(raw)));
}
