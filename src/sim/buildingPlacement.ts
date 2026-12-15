import { BUILDINGS_CONFIG, type BuildingTypeId } from '../data/buildingsConfig';
import { PRODUCTION_RULES } from '../data/recipesConfig';

export type BuildingOrientation = 'horizontal' | 'vertical';

export interface FieldDimensions {
  readonly width: number;
  readonly height: number;
}

export interface BuildingPlacementOptions {
  readonly orientation?: BuildingOrientation;
  readonly fieldSize?: FieldDimensions;
}

export interface FieldScaleMetrics {
  readonly width: number;
  readonly height: number;
  readonly area: number;
  readonly ratio: number;
  readonly seedCostGrainKg: number;
  readonly sowLaborDays: number;
  readonly harvestLaborDays: number;
  readonly baseHarvestGrainKg: number;
  readonly skilledHarvestGrainKg: number;
}

export const FIELD_SIZE_BOUNDS = {
  min: 2,
  max: 6,
  defaultWidth: 4,
  defaultHeight: 4,
} as const;

export function clampFieldDimension(value: number): number {
  if (!Number.isFinite(value)) return FIELD_SIZE_BOUNDS.defaultWidth;
  return Math.max(FIELD_SIZE_BOUNDS.min, Math.min(FIELD_SIZE_BOUNDS.max, Math.round(value)));
}

export function canRotateBuilding(typeId: BuildingTypeId, fieldSize?: FieldDimensions): boolean {
  if (typeId === 'river_pier' || typeId === 'river_shipyard' || typeId === 'guild_port') return false;
  if (typeId === 'field') {
    const w = clampFieldDimension(fieldSize?.width ?? FIELD_SIZE_BOUNDS.defaultWidth);
    const h = clampFieldDimension(fieldSize?.height ?? FIELD_SIZE_BOUNDS.defaultHeight);
    return w !== h;
  }
  const cfg = BUILDINGS_CONFIG[typeId];
  return cfg.width !== cfg.height;
}

export function getEffectiveFootprint(
  typeId: BuildingTypeId,
  orientation: BuildingOrientation = 'horizontal',
  fieldSize?: FieldDimensions,
): { readonly width: number; readonly height: number; readonly orientation: BuildingOrientation } {
  if (typeId === 'field') {
    const width = clampFieldDimension(fieldSize?.width ?? FIELD_SIZE_BOUNDS.defaultWidth);
    const height = clampFieldDimension(fieldSize?.height ?? FIELD_SIZE_BOUNDS.defaultHeight);
    return { width, height, orientation: 'horizontal' };
  }
  const cfg = BUILDINGS_CONFIG[typeId];
  if (typeId !== 'river_pier' && typeId !== 'river_shipyard' && typeId !== 'guild_port' && orientation === 'vertical' && cfg.width !== cfg.height) {
    return { width: cfg.height, height: cfg.width, orientation: 'vertical' };
  }
  return { width: cfg.width, height: cfg.height, orientation: 'horizontal' };
}

export function getFieldScaleMetrics(width: number, height: number): FieldScaleMetrics {
  const w = clampFieldDimension(width);
  const h = clampFieldDimension(height);
  const area = w * h;
  const ratio = area / 16;
  const r = PRODUCTION_RULES.farming;
  return {
    width: w,
    height: h,
    area,
    ratio,
    seedCostGrainKg: Math.round(r.seedCostGrainKg * ratio),
    sowLaborDays: Math.max(1, Math.round(r.sowLaborDays * ratio)),
    harvestLaborDays: Math.max(1, Math.round(r.harvestLaborDays * ratio)),
    baseHarvestGrainKg: Math.round(r.baseHarvestGrainKg * ratio),
    skilledHarvestGrainKg: Math.round(r.skilledOrToolHarvestGrainKg * ratio),
  };
}
