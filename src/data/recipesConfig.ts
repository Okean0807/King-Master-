export type PreySpeciesId = 'small_game' | 'beaver' | 'roe_deer' | 'boar' | 'stag';

export interface PreyCarcassConfig {
  readonly id: PreySpeciesId;
  readonly label: string;
  readonly weight: number;
  readonly hides: number;
  readonly furs: number;
  readonly meatFreshKg: number;
  readonly offalKg: number;
  readonly bonesKg: number;
}

export const PREY_SPECIES: readonly PreyCarcassConfig[] = [
  {
    id: 'small_game',
    label: 'Заяц/лиса',
    weight: 35,
    hides: 0,
    furs: 1,
    meatFreshKg: 2.5,
    offalKg: 0.5,
    bonesKg: 0.4,
  },
  {
    id: 'beaver',
    label: 'Бобр',
    weight: 22,
    hides: 0,
    furs: 1,
    meatFreshKg: 8,
    offalKg: 2,
    bonesKg: 1.5,
  },
  {
    id: 'roe_deer',
    label: 'Косуля',
    weight: 20,
    hides: 1,
    furs: 0,
    meatFreshKg: 12,
    offalKg: 3,
    bonesKg: 3,
  },
  {
    id: 'boar',
    label: 'Кабан',
    weight: 14,
    hides: 1,
    furs: 0,
    meatFreshKg: 35,
    offalKg: 10,
    bonesKg: 8,
  },
  {
    id: 'stag',
    label: 'Олень',
    weight: 9,
    hides: 1,
    furs: 0,
    meatFreshKg: 60,
    offalKg: 15,
    bonesKg: 14,
  },
];

export const PRODUCTION_RULES = {
  toolEfficiencyMultiplier: 1.45,
  toolWearWorkerDaysPerTool: 40,

  farming: {
    seedCostGrainKg: 60,
    sowLaborDays: 10,
    harvestLaborDays: 4,
    baseHarvestGrainKg: 240,
    skilledOrToolHarvestGrainKg: 270,
    skillBonusThreshold: 5,
    frostDayOfYear: 125,
    frostWarningStartDayOfYear: 118,
    frostPenaltyMultiplier: 0.75,
    fullFertilityHarvests: 3,
    fourthHarvestFertility: 75,
    exhaustedFertility: 55,
    fallowRestoredFertility: 95,
  },

  hunting: {
    baseDaysPerCatch: 2.0,
    winterEfficiencyMultiplier: 0.85,
  },

  tailoring: {
    hidesPerWarmClothes: 1,
    bonesKgPerWarmClothes: 0.5,
  },

  salting: {
    meatFreshInKg: 10,
    saltInKg: 1,
    meatSaltedOutKg: 9,
    maxBatchesPerDay: 2,
  },

  woodcutting: {
    logsPerDayNoTool: 3,
    logsPerDayWithTool: 4,
    winterMultiplier: 0.75,
    chopFirewoodNoToolKg: 200,
    chopLogsNoTool: 2,
    chopFirewoodWithToolKg: 300,
    chopLogsWithTool: 3,
    manualFirewoodKg: 100,
    manualLogs: 1,
  },

  fishing: {
    fishKgNoTool: 7,
    fishKgWithTool: 10,
    winterIceFishKg: 1.5,
  },

  gathering: {
    stoneKgNoTool: 150,
    stoneKgWithTool: 220,
    clayKgNoTool: 150,
    clayKgWithTool: 220,
    bogOreKgNoTool: 30,
    bogOreKgWithTool: 45,
    winterMultiplier: 0.65,
    stoneStockTargetKg: 400,
    clayStockTargetKg: 400,
    bogOreStockTargetKg: 120,
  },

  smithy: {
    smeltBogOreInKg: 10,
    smeltFirewoodInKg: 40,
    smeltCharcoalInKg: 8,
    smeltIronOutKg: 2,
    forgeIronInKg: 1.5,
    forgeFirewoodInKg: 10,
    forgeCharcoalInKg: 2,
    forgeBonesInKg: 0.5,
    forgeToolsOut: 1,
    targetIronReserveKg: 6,
  },

  mill: {
    maxGrainMilledPerDayKg: 40,
    flourPerGrainRatio: 1,
  },

  charcoalPit: {
    firewoodInKg: 400,
    charcoalOutKg: 120,
    cycleDays: 3,
    minFirewoodReserveKg: 180,
  },

  tanneryWeaver: {
    hidesInPerDay: 1,
    leatherOutPerHide: 2,
    clothWeavePerDayM: 4,
    tailorLeatherIn: 1,
    tailorClothInM: 2,
    maxFastTailorPerDay: 2,
  },

  tier2Upgrade: {
    minPopulation: 12,
    minTreasuryPfennigs: 100,
    upgradeCostPfennigs: 60,
  },

  tier3Upgrade: {
    minPopulation: 20,
    minTreasuryPfennigs: 300,
    upgradeCostPfennigs: 150,
  },

  immigration: {
    minAvgMood: 60,
    minDaysInterval: 15,
    maxDaysInterval: 20,
    maxPopulationCap: 35,
  },

  feast: {
    foodCostKg: 30,
    moodBonus: 25,
    cooldownDays: 15,
  },

  greatFeast: {
    foodCostKg: 50,
    moodBonus: 35,
    cooldownDays: 15,
  },
} as const;
