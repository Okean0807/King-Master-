export type IntelLevel = 'unknown' | 'rumors' | 'scouted';

export type SpyMissionId =
  | 'recon'
  | 'infiltrate'
  | 'sabotage_food'
  | 'open_gates'
  | 'sow_dissent';

export interface SpyMissionConfig {
  readonly id: SpyMissionId;
  readonly label: string;
  readonly shortDesc: string;
  readonly costPf: number;
  readonly requiresInfiltration: boolean;
  readonly baseSuccessChance: number;
  readonly captureRiskOnFail: number;
  readonly baseDaysMin: number;
  readonly baseDaysMax: number;
}

export const SPY_MISSIONS: Readonly<Record<SpyMissionId, SpyMissionConfig>> = {
  recon: {
    id: 'recon',
    label: 'Разведка узла',
    shortDesc: 'Раскрывает точные данные узла на 30 дн. и открывает соседние лагеря.',
    costPf: 15,
    requiresInfiltration: false,
    baseSuccessChance: 0.84,
    captureRiskOnFail: 0.35,
    baseDaysMin: 3,
    baseDaysMax: 6,
  },
  infiltrate: {
    id: 'infiltrate',
    label: 'Внедрение в гарнизон',
    shortDesc: 'Постоянная разведка на 60 дн. и доступ к диверсиям.',
    costPf: 40,
    requiresInfiltration: false,
    baseSuccessChance: 0.68,
    captureRiskOnFail: 0.55,
    baseDaysMin: 4,
    baseDaysMax: 7,
  },
  sabotage_food: {
    id: 'sabotage_food',
    label: 'Поджог припасов',
    shortDesc: 'Уничтожает 30–45% запаса еды узла (риск разоблачения 35%).',
    costPf: 25,
    requiresInfiltration: true,
    baseSuccessChance: 0.65,
    captureRiskOnFail: 0.65,
    baseDaysMin: 2,
    baseDaysMax: 4,
  },
  open_gates: {
    id: 'open_gates',
    label: 'Подкуп стражи',
    shortDesc: '+25% атаки и ослабление стен при штурме в ближайшие 15 дн.',
    costPf: 75,
    requiresInfiltration: true,
    baseSuccessChance: 0.62,
    captureRiskOnFail: 0.60,
    baseDaysMin: 2,
    baseDaysMax: 4,
  },
  sow_dissent: {
    id: 'sow_dissent',
    label: 'Подстрекательство',
    shortDesc: 'Снижает лояльность вассала/гарнизона на 18.',
    costPf: 50,
    requiresInfiltration: false,
    baseSuccessChance: 0.64,
    captureRiskOnFail: 0.50,
    baseDaysMin: 3,
    baseDaysMax: 5,
  },
};

export const SPY_MISSION_ORDER: readonly SpyMissionId[] = [
  'recon',
  'infiltrate',
  'sabotage_food',
  'open_gates',
  'sow_dissent',
];

export const ESPIONAGE_RULES = {
  scoutedDurationDays: 30,
  infiltratedDurationDays: 60,
  openGatesDurationDays: 15,
  openGatesAttackBonus: 0.25,
  sabotageFoodMinRatio: 0.30,
  sabotageFoodMaxRatio: 0.45,
  sowDissentLoyaltyPenalty: 18,
  ransomSpyMinPf: 40,
  ransomSpyMaxPf: 80,
  captureRelationsPenalty: -15,
  startRumorsDistance: 260,
  startScoutedDistance: 130,
  neighborRumorsDistance: 145,
  patrolBoostCostPf: 15,
  patrolBoostVigilance: 25,
  patrolBoostDurationDays: 45,
} as const;

export const COUNTER_INTEL_RULES = {
  defaultVigilance: 35,
  palisadeBonus: 14,
  stoneWallBonus: 24,
  watchtowerBonusPerBuilding: 10,
  watchtowerBonusCap: 25,
  guardDogBonusPerDog: 6,
  guardDogBonusCap: 18,
  retainerBonusPerFighter: 3,
  retainerBonusCap: 18,
  guardRoleBonusPerGuard: 6,
  guardRoleBonusCap: 18,
  fairPenalty: -18,
  enemyWaveMinDays: 18,
  enemyWaveMaxDays: 28,
  hostileRelationsThreshold: -25,
  sabotageStealMinPf: 20,
  sabotageStealMaxPf: 45,
  sabotageFoodSpoilRatio: 0.15,
  sabotageMoodPenalty: -10,
  executePrestigeGain: 10,
  executeRelationsPenalty: -15,
} as const;
