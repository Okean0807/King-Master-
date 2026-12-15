import { PRODUCTION_RULES } from '../data/recipesConfig';
import {
  APPEARANCE_PALETTES,
  SAXON_FEMALE_NAMES,
  SAXON_MALE_NAMES,
  type HeadgearId,
  type SocialEstateId,
  type TraitId,
  type VillagerGender,
} from '../data/villagersConfig';
import { CULTURES_CONFIG, type CultureId } from '../data/culturesConfig';
import { createEmptyVillagerEquipment } from '../data/equipmentConfig';
import { getSettlementStats } from './buildingSystem';
import { createVillagerIdentityBundle } from './characterProgression';
import { pickCultureVillagerName } from './cultureModifiers';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import { syncSettlementNewcomerGenetics } from './geneticsRegistry';
import type { WorldMap } from './mapGen';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import {
  getTier3UpgradeStatus,
  upgradeSettlementToTier3,
  type Tier3UpgradeStatus,
} from './tier3Progression';
import {
  getTier4UpgradeStatus,
  upgradeSettlementToTier4,
  type Tier4UpgradeStatus,
} from './tier4';
import {
  getTier5UpgradeStatus,
  upgradeSettlementToTier5,
  type Tier5UpgradeStatus,
} from './tier5';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';

export {
  getTier3UpgradeStatus,
  upgradeSettlementToTier3,
  type Tier3UpgradeStatus,
  getTier4UpgradeStatus,
  upgradeSettlementToTier4,
  type Tier4UpgradeStatus,
  getTier5UpgradeStatus,
  upgradeSettlementToTier5,
  type Tier5UpgradeStatus,
};

export type SettlementTier = 1 | 2 | 3 | 4 | 5;

export const SETTLEMENT_TIER_META: Record<
  SettlementTier,
  { readonly title: string; readonly historicalName: string; readonly shortLabel: string }
> = {
  1: { title: 'Выселок', historicalName: 'Dorf', shortLabel: 'Тир 1 · Выселок' },
  2: { title: 'Укреплённый двор', historicalName: 'Herrenhof', shortLabel: 'Тир 2 · Двор' },
  3: { title: 'Деревянный бург', historicalName: 'Wallburg', shortLabel: 'Тир 3 · Бург' },
  4: { title: 'Торговый град', historicalName: 'Burgstadt / Wik', shortLabel: 'Тир 4 · Град' },
  5: { title: 'Герцогская столица', historicalName: 'Pfalz', shortLabel: 'Тир 5 · Пфальц' },
};

export interface Tier2UpgradeStatus {
  readonly isTier2: boolean;
  readonly populationCount: number;
  readonly populationRequired: number;
  readonly populationOk: boolean;
  readonly hasSmithy: boolean;
  readonly hasCellarOrPier: boolean;
  readonly buildingsOk: boolean;
  readonly treasuryPfennigs: number;
  readonly treasuryRequired: number;
  readonly treasuryOk: boolean;
  readonly upgradeCostPfennigs: number;
  readonly canUpgrade: boolean;
}

export interface TierUpgradeResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

const IMMIGRANT_TRAIT_POOL: readonly TraitId[] = [
  'hardworking',
  'hardy',
  'thrifty',
  'glutton',
  'grumpy',
];

const MALE_HEADGEAR: readonly HeadgearId[] = ['none', 'cap', 'hood', 'fur_cap'];
const FEMALE_HEADGEAR: readonly HeadgearId[] = ['kerchief', 'hood', 'none'];

export function getTier2UpgradeStatus(settlement: SettlementState): Tier2UpgradeStatus {
  const rules = PRODUCTION_RULES.tier2Upgrade;
  const populationCount = settlement.villagers.length;
  const hasSmithy = hasCompletedBuilding(settlement.buildings, 'smithy');
  const hasCellarOrPier =
    hasCompletedBuilding(settlement.buildings, 'cellar_smokehouse') ||
    hasCompletedBuilding(settlement.buildings, 'river_pier');
  const treasuryPfennigs = settlement.resources.pfennigs;

  const isTier2 = settlement.settlementTier >= 2;
  const populationOk = populationCount >= rules.minPopulation;
  const buildingsOk = hasSmithy && hasCellarOrPier;
  const treasuryOk = treasuryPfennigs >= rules.minTreasuryPfennigs;

  return {
    isTier2,
    populationCount,
    populationRequired: rules.minPopulation,
    populationOk,
    hasSmithy,
    hasCellarOrPier,
    buildingsOk,
    treasuryPfennigs,
    treasuryRequired: rules.minTreasuryPfennigs,
    treasuryOk,
    upgradeCostPfennigs: rules.upgradeCostPfennigs,
    canUpgrade: !isTier2 && populationOk && buildingsOk && treasuryOk,
  };
}

export function upgradeSettlementToTier2(
  settlement: SettlementState,
  dayNumber: number,
): TierUpgradeResult {
  const status = getTier2UpgradeStatus(settlement);
  if (status.isTier2) {
    return { ok: false, reason: 'Поселение уже имеет статус «Укреплённый двор»', settlement };
  }
  if (!status.populationOk) {
    return { ok: false, reason: `Нужно не менее ${status.populationRequired} жителей`, settlement };
  }
  if (!status.buildingsOk) {
    return {
      ok: false,
      reason: 'Нужны готовые Кузница и Погреб/Коптильня (или Речная пристань)',
      settlement,
    };
  }
  if (!status.treasuryOk) {
    return { ok: false, reason: `В казне должно быть ≥ ${status.treasuryRequired} пф.`, settlement };
  }

  const nextPfennigs = round2(settlement.resources.pfennigs - status.upgradeCostPfennigs);
  const log: SettlementEventLogEntry = {
    id: `tier2-upgrade-${dayNumber}`,
    day: dayNumber,
    kind: 'feast',
    text: `Статус повышен до «Укреплённый двор (Herrenhof)»! (−${status.upgradeCostPfennigs} пф. на пир и грамоту). Открыты постройки Тира 2.`,
  };

  return {
    ok: true,
    settlement: {
      ...settlement,
      settlementTier: 2,
      resources: { ...settlement.resources, pfennigs: nextPfennigs },
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function computeAverageVillageMood(villagers: readonly Villager[]): number {
  if (villagers.length === 0) return 0;
  let sum = 0;
  for (const v of villagers) sum += v.needs.mood;
  return sum / villagers.length;
}

export function nextDeterministicImmigrationInterval(seed: number): number {
  const rules = PRODUCTION_RULES.immigration;
  const span = rules.maxDaysInterval - rules.minDaysInterval + 1;
  return rules.minDaysInterval + (Math.abs(seed) % Math.max(1, span));
}

export function createImmigrantVillager(
  map: WorldMap,
  existing: readonly Villager[],
  ordinal: number,
  seed: number,
  offsetIdx: number,
  culture: CultureId = 'saxon',
): Villager {
  const gender: VillagerGender = seed % 2 === 0 ? 'male' : 'female';
  const usedNames = new Set(existing.map((v) => v.name));
  const chosenName =
    culture === 'saxon'
      ? (() => {
          const pool = gender === 'male' ? SAXON_MALE_NAMES : SAXON_FEMALE_NAMES;
          const baseIdx = Math.abs(seed + ordinal * 3) % pool.length;
          return pool.find((_, i) => !usedNames.has(pool[(baseIdx + i) % pool.length])) ?? pool[baseIdx];
        })()
      : pickCultureVillagerName(culture, gender, Math.abs(seed + ordinal * 3), usedNames);

  const estate: SocialEstateId =
    Math.abs(seed) % 4 === 0 ? 'knecht' : Math.abs(seed) % 3 === 0 ? 'friling' : 'lat';
  const trait = IMMIGRANT_TRAIT_POOL[Math.abs(seed * 5 + ordinal) % IMMIGRANT_TRAIT_POOL.length];
  const age = 19 + (Math.abs(seed * 7 + ordinal * 11) % 24);
  const road = map.landmarks.roadCenter;
  const spawnX = Math.max(2, Math.min(map.width - 3, road.x + 1.5 + offsetIdx * 0.9));
  const spawnY = Math.max(2, Math.min(map.height - 3, road.y + (offsetIdx === 0 ? -0.6 : 0.7)));
  const headgearPool = gender === 'male' ? MALE_HEADGEAR : FEMALE_HEADGEAR;
  const headgear = headgearPool[Math.abs(seed + ordinal) % headgearPool.length];

  const id = `villager-${ordinal}`;
  const baseSkills = {
    farming: 1 + (Math.abs(seed + 1) % 5),
    craft: 1 + (Math.abs(seed + 2) % 5),
    hunting: 1 + (Math.abs(seed + 3) % 4),
    smithing: Math.abs(seed + 4) % 3,
    combat: 1 + (Math.abs(seed + 5) % 4),
  };
  const baseAppearance = {
    skinTone: APPEARANCE_PALETTES.skinTones[ordinal % APPEARANCE_PALETTES.skinTones.length],
    hairColor: APPEARANCE_PALETTES.hairColors[(ordinal + seed) % APPEARANCE_PALETTES.hairColors.length],
    tunicColor: APPEARANCE_PALETTES.tunicColors[(ordinal + 2) % APPEARANCE_PALETTES.tunicColors.length],
    cloakColor: APPEARANCE_PALETTES.cloakColors[ordinal % APPEARANCE_PALETTES.cloakColors.length],
    headgear,
    headgearColor:
      APPEARANCE_PALETTES.headgearColors[(ordinal + 1) % APPEARANCE_PALETTES.headgearColors.length],
    hasBeard: gender === 'male' && age >= 24 && seed % 3 !== 0,
    beardStyle: (ordinal % 3) as 0 | 1 | 2,
  };
  const identity = createVillagerIdentityBundle(id, gender, estate, 'laborer', baseSkills, baseAppearance, false);

  return {
    id, name: chosenName, gender, age, estate, role: 'laborer',
    religion: CULTURES_CONFIG[culture].defaultReligion,
    hasWarmClothes: false, homeId: null, homeSlot: 0, traits: [trait],
    needs: { hunger: 76, warmth: 78, energy: 86, mood: trait === 'grumpy' ? 62 : 74 },
    ...identity,
    x: spawnX, y: spawnY, targetX: spawnX, targetY: spawnY, facing: 1, walkPhase: ordinal * 0.6,
    activity: 'idle', activityLabel: 'Прибыл по торговому тракту', targetBuildingId: null,
    isIndoors: false, health: 100, equipment: createEmptyVillagerEquipment(), lowMoodDays: 0,
    squadId: null, isMercenary: false, mercenaryOrigin: null, mercenaryWagePerSeason: 0,
  };
}

export function nextVillagerOrdinal(villagers: readonly Villager[]): number {
  let maxId = villagers.length;
  for (const v of villagers) {
    if (v.id.startsWith('villager-')) {
      const n = Number.parseInt(v.id.slice('villager-'.length), 10);
      if (Number.isFinite(n) && n > maxId) maxId = n;
    }
  }
  return maxId + 1;
}

export function stepSettlerImmigration(
  map: WorldMap,
  settlement: SettlementState,
  dayNumber: number,
): SettlementState {
  const rules = PRODUCTION_RULES.immigration;
  const stats = getSettlementStats(settlement);
  const freeBeds = stats.housingCapacity - settlement.villagers.length;
  const avgMood = computeAverageVillageMood(settlement.villagers);

  if (
    freeBeds <= 0 ||
    avgMood < rules.minAvgMood ||
    settlement.villagers.length >= rules.maxPopulationCap
  ) {
    return settlement;
  }

  const daysSince = settlement.daysSinceLastImmigration + 1;
  const targetInterval = Math.max(rules.minDaysInterval, settlement.nextImmigrationInterval);
  if (daysSince < targetInterval) {
    return { ...settlement, daysSinceLastImmigration: daysSince };
  }

  const maxRoom = Math.min(freeBeds, rules.maxPopulationCap - settlement.villagers.length);
  const arriveCount = Math.min(maxRoom, 1 + ((dayNumber + settlement.immigrationCount) % 2));
  const startOrdinal = nextVillagerOrdinal(settlement.villagers);
  const arrivals: Villager[] = [];
  const combined = [...settlement.villagers];

  for (let i = 0; i < arriveCount; i += 1) {
    const newcomer = createImmigrantVillager(
      map,
      combined,
      startOrdinal + i,
      dayNumber * 13 + settlement.immigrationCount * 7 + i * 5,
      i,
      settlement.culture ?? 'saxon',
    );
    arrivals.push(newcomer);
    combined.push(newcomer);
  }

  const synced = reassignHomesAndSyncOccupants(combined, settlement.buildings);
  const names = arrivals.map((a) => a.name).join(' и ');
  const log: SettlementEventLogEntry = {
    id: `settler-${dayNumber}-${startOrdinal}`,
    day: dayNumber,
    kind: 'feast',
    text:
      arrivals.length === 1
        ? `По торговому тракту прибыл новый поселенец: ${names}`
        : `По торговому тракту прибыли новые поселенцы (${arrivals.length}): ${names}`,
  };

  return syncSettlementNewcomerGenetics({
    ...settlement,
    population: synced.villagers.length,
    villagers: synced.villagers,
    buildings: synced.buildings,
    daysSinceLastImmigration: 0,
    nextImmigrationInterval: nextDeterministicImmigrationInterval(
      dayNumber * 7 + (settlement.immigrationCount + 1) * 11,
    ),
    immigrationCount: settlement.immigrationCount + 1,
    lastImmigrantDay: dayNumber,
    lastImmigrantVillagerId: arrivals[0]?.id ?? settlement.lastImmigrantVillagerId,
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  }, map.seed, dayNumber);
}
