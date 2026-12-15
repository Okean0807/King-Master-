import { BIOMES_CONFIG, DEFAULT_BIOME_ID, type BiomeId } from '../data/biomesConfig';
import { BUILDINGS_CONFIG, type BuildingCost, type BuildingTypeId } from '../data/buildingsConfig';
import { DEFAULT_CULTURE_ID, type CultureId } from '../data/culturesConfig';
import { getCultureBuildingDiscountedCost } from './cultureModifiers';

export const WATER_REQUIRED_BUILDINGS: ReadonlySet<BuildingTypeId> = new Set([
  'river_pier',
  'river_shipyard',
  'guild_port',
  'mill',
]);

export const BIOME_WATER_BLOCK_REASON = 'Требуется река или море';

export function biomeHasNavigableWater(biomeId: BiomeId): boolean {
  const cfg = BIOMES_CONFIG[biomeId];
  return cfg.hasRiver || cfg.hasCoast;
}

export function isBuildingAllowedInBiome(
  typeId: BuildingTypeId,
  biomeId: BiomeId = DEFAULT_BIOME_ID,
): { readonly ok: true } | { readonly ok: false; readonly reason: string } {
  if (WATER_REQUIRED_BUILDINGS.has(typeId) && !biomeHasNavigableWater(biomeId)) {
    return { ok: false, reason: BIOME_WATER_BLOCK_REASON };
  }
  return { ok: true };
}

export function getEffectiveBuildingCost(
  typeId: BuildingTypeId,
  biomeId: BiomeId = DEFAULT_BIOME_ID,
  culture: CultureId = DEFAULT_CULTURE_ID,
): BuildingCost {
  const base = BUILDINGS_CONFIG[typeId].cost;
  const afterCulture = getCultureBuildingDiscountedCost(base, typeId, culture);
  const wellDiscount = BIOMES_CONFIG[biomeId].wellStoneDiscount;
  if (typeId === 'well' && wellDiscount > 0 && afterCulture.stone > 0) {
    return {
      ...afterCulture,
      stone: Math.max(1, Math.round(afterCulture.stone * (1 - wellDiscount))),
    };
  }
  return afterCulture;
}
