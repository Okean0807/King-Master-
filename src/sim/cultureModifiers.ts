import type { SquadStanceId } from '../data/armyConfig';
import type { BuildingCost, BuildingTypeId } from '../data/buildingsConfig';
import { CULTURES_CONFIG, DEFAULT_CULTURE_ID, isValidCultureId, type CultureId } from '../data/culturesConfig';
import type { EquipmentItemId } from '../data/equipmentConfig';
import type { SaxonyFactionId } from '../data/saxonyMapConfig';
import type { TerrainType } from '../data/worldConfig';
import { getFeudalTitleId } from './dynastyTypes';

const SLAV_WOOD_BUILDINGS: ReadonlySet<BuildingTypeId> = new Set([
  'langhaus', 'woodchopper', 'hunter_camp', 'barn', 'palisade', 'gate',
  'watchtower', 'kennel', 'mead_hall', 'charcoal_pit', 'stable',
]);

const DANE_BOAT_BUILDINGS: ReadonlySet<BuildingTypeId> = new Set([
  'river_pier', 'river_shipyard', 'guild_port',
]);

const FRANK_STONE_BUILDINGS: ReadonlySet<BuildingTypeId> = new Set([
  'stable', 'stone_wall', 'bergfried', 'church', 'cathedral', 'mint', 'customs_post', 'mill', 'well',
]);

export function getSettlementCulture(s?: { readonly culture?: CultureId } | null): CultureId {
  return s && isValidCultureId(s.culture) ? s.culture : DEFAULT_CULTURE_ID;
}

export function getCultureBuildingDiscountedCost(
  base: BuildingCost,
  typeId: BuildingTypeId,
  culture: CultureId,
): BuildingCost {
  const cfg = CULTURES_CONFIG[culture];
  if (culture === 'slav' && SLAV_WOOD_BUILDINGS.has(typeId) && base.logs > 0) {
    return { ...base, logs: Math.max(1, Math.round(base.logs * cfg.woodCostMult)) };
  }
  if (culture === 'dane' && DANE_BOAT_BUILDINGS.has(typeId)) {
    return {
      logs: base.logs > 0 ? Math.max(1, Math.round(base.logs * cfg.boatCostMult)) : 0,
      stone: base.stone > 0 ? Math.max(1, Math.round(base.stone * cfg.boatCostMult)) : 0,
      clay: base.clay > 0 ? Math.max(1, Math.round(base.clay * cfg.boatCostMult)) : 0,
    };
  }
  if (culture === 'frank' && (FRANK_STONE_BUILDINGS.has(typeId) || base.stone >= 80)) {
    return {
      logs: base.logs > 0 ? Math.max(1, Math.round(base.logs * cfg.stoneBuildingCostMult)) : 0,
      stone: base.stone > 0 ? Math.max(1, Math.round(base.stone * cfg.stoneBuildingCostMult)) : 0,
      clay: base.clay > 0 ? Math.max(1, Math.round(base.clay * cfg.stoneBuildingCostMult)) : 0,
    };
  }
  return base;
}

export function getCultureFactionRelationOffset(culture: CultureId, faction: SaxonyFactionId): number {
  return CULTURES_CONFIG[culture].factionRelationOffsets[faction] ?? 0;
}

export function getCultureFeudalTitleLabel(
  culture: CultureId,
  tier: 1 | 2 | 3 | 4 | 5,
  prestige: number,
  hasPfalz = false,
): string {
  const titleId = getFeudalTitleId(tier, prestige, hasPfalz);
  return CULTURES_CONFIG[culture].titles[titleId];
}

export function pickCultureVillagerName(
  culture: CultureId,
  gender: 'male' | 'female',
  idx: number,
  usedNames?: ReadonlySet<string>,
): string {
  const cfg = CULTURES_CONFIG[culture];
  const pool = gender === 'male' ? cfg.maleNames : cfg.femaleNames;
  const start = Math.abs(idx) % pool.length;
  if (!usedNames) return pool[start];
  for (let i = 0; i < pool.length; i += 1) {
    const cand = pool[(start + i) % pool.length];
    if (!usedNames.has(cand)) return cand;
  }
  return pool[start];
}

export function getCultureBoatCostMult(culture?: CultureId): number {
  return CULTURES_CONFIG[culture ?? DEFAULT_CULTURE_ID].boatCostMult;
}

export function getCultureBoatSpeedMult(culture?: CultureId): number {
  return CULTURES_CONFIG[culture ?? DEFAULT_CULTURE_ID].boatSpeedMult;
}

export function getCultureRaidLootMult(culture?: CultureId): number {
  return CULTURES_CONFIG[culture ?? DEFAULT_CULTURE_ID].raidLootMult;
}

export function getCultureFurMult(culture?: CultureId): number {
  return CULTURES_CONFIG[culture ?? DEFAULT_CULTURE_ID].furHuntMult;
}

export function getCultureWarhorseMult(culture?: CultureId): number {
  return CULTURES_CONFIG[culture ?? DEFAULT_CULTURE_ID].warhorsePowerMult;
}

export function getCultureTradeDiplomacyMult(culture?: CultureId): number {
  return CULTURES_CONFIG[culture ?? DEFAULT_CULTURE_ID].tradeDiplomacyGainMult;
}

export function getCultureShieldwallBlockBonus(culture?: CultureId, stance?: SquadStanceId): number {
  if (stance !== 'shieldwall') return 0;
  return CULTURES_CONFIG[culture ?? DEFAULT_CULTURE_ID].shieldwallBlockBonus;
}

export function getCultureWeaponAttackMult(culture?: CultureId, weapon?: EquipmentItemId | null): number {
  const cfg = CULTURES_CONFIG[culture ?? DEFAULT_CULTURE_ID];
  if (weapon === 'sax') return cfg.saxAttackMult;
  if (weapon === 'bow') return cfg.bowAttackMult;
  return 1;
}

export function getCultureTerrainSpeedMult(culture: CultureId, terrain: TerrainType): number {
  if (terrain !== 'forest' && terrain !== 'swamp') return 1;
  return CULTURES_CONFIG[culture].ignoreForestSwampSlowdown ? 1 : 0.88;
}
