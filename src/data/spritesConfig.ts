import { ALL_BUILDING_ORDER, type BuildingTypeId } from './buildingsConfig';
import { LIVESTOCK_ORDER, type LivestockSpeciesId } from './livestockConfig';
import type { ToolVisualId } from './villagersConfig';

export type SpriteCategory = 'tiles' | 'buildings' | 'units' | 'animals';

export const TILE_SPRITE_IDS = [
  'meadow',
  'forest',
  'river',
  'road',
  'stone',
  'clay',
  'swamp',
] as const;
export type TileSpriteId = (typeof TILE_SPRITE_IDS)[number];
export type TileSpriteKey = `tile:${TileSpriteId}`;

export type BuildingSpriteKey = `building:${BuildingTypeId}`;

export const UNIT_BODY_SPRITE_KEYS = [
  'unit:body:male',
  'unit:body:female',
] as const;

export const UNIT_CLOTHES_SPRITE_KEYS = [
  'unit:clothes:tunic',
  'unit:clothes:cloak',
  'unit:armor:gambeson',
  'unit:armor:chainmail',
] as const;

export const UNIT_HELMET_SPRITE_KEYS = [
  'unit:helmet:iron',
  'unit:helmet:cap',
  'unit:helmet:hood',
  'unit:helmet:kerchief',
  'unit:helmet:fur_cap',
] as const;

export const UNIT_WEAPON_SPRITE_KEYS = [
  'unit:weapon:spear',
  'unit:weapon:sword',
  'unit:weapon:sax',
  'unit:weapon:bow',
] as const;

export const UNIT_SHIELD_SPRITE_KEYS = ['unit:shield:round'] as const;

export const UNIT_TOOL_SPRITE_IDS: readonly ToolVisualId[] = [
  'stave',
  'sickle',
  'crook',
  'axe',
  'spear',
  'rod',
  'hammer',
  'tongs',
];
export type UnitToolSpriteKey = `unit:tool:${ToolVisualId}`;

export type UnitSpriteKey =
  | (typeof UNIT_BODY_SPRITE_KEYS)[number]
  | (typeof UNIT_CLOTHES_SPRITE_KEYS)[number]
  | (typeof UNIT_HELMET_SPRITE_KEYS)[number]
  | (typeof UNIT_WEAPON_SPRITE_KEYS)[number]
  | (typeof UNIT_SHIELD_SPRITE_KEYS)[number]
  | UnitToolSpriteKey;

export type AnimalSpriteKey =
  | `animal:${LivestockSpeciesId}`
  | 'animal:warhorse'
  | 'animal:dog_hunting'
  | 'animal:dog_war';

export type SpriteKey =
  | TileSpriteKey
  | BuildingSpriteKey
  | UnitSpriteKey
  | AnimalSpriteKey;

export const TILE_SPRITE_KEYS: readonly TileSpriteKey[] = TILE_SPRITE_IDS.map(
  (id) => `tile:${id}` as TileSpriteKey,
);

export const BUILDING_SPRITE_KEYS: readonly BuildingSpriteKey[] = ALL_BUILDING_ORDER.map(
  (id) => `building:${id}` as BuildingSpriteKey,
);

export const UNIT_TOOL_SPRITE_KEYS: readonly UnitToolSpriteKey[] = UNIT_TOOL_SPRITE_IDS.map(
  (id) => `unit:tool:${id}` as UnitToolSpriteKey,
);

export const UNIT_SPRITE_KEYS: readonly UnitSpriteKey[] = [
  ...UNIT_BODY_SPRITE_KEYS,
  ...UNIT_CLOTHES_SPRITE_KEYS,
  ...UNIT_HELMET_SPRITE_KEYS,
  ...UNIT_WEAPON_SPRITE_KEYS,
  ...UNIT_SHIELD_SPRITE_KEYS,
  ...UNIT_TOOL_SPRITE_KEYS,
];

export const ANIMAL_SPRITE_KEYS: readonly AnimalSpriteKey[] = [
  ...LIVESTOCK_ORDER.map((id) => `animal:${id}` as AnimalSpriteKey),
  'animal:warhorse',
  'animal:dog_hunting',
  'animal:dog_war',
];

export const ALL_SPRITE_KEYS: readonly SpriteKey[] = [
  ...TILE_SPRITE_KEYS,
  ...BUILDING_SPRITE_KEYS,
  ...UNIT_SPRITE_KEYS,
  ...ANIMAL_SPRITE_KEYS,
];

const VALID_SPRITE_KEY_SET: ReadonlySet<string> = new Set<string>(ALL_SPRITE_KEYS);

export function isValidSpriteKey(key: string): key is SpriteKey {
  return VALID_SPRITE_KEY_SET.has(key);
}

export function getSpriteCategory(key: SpriteKey): SpriteCategory {
  if (key.startsWith('tile:')) return 'tiles';
  if (key.startsWith('building:')) return 'buildings';
  if (key.startsWith('unit:')) return 'units';
  return 'animals';
}

export interface SpriteManifest {
  readonly version: number;
  readonly sprites: Partial<Record<SpriteKey, string>>;
}

export interface ParsedSpriteManifest {
  readonly version: number;
  readonly entries: ReadonlyArray<readonly [SpriteKey, string]>;
  readonly ignoredCount: number;
}

export function parseSpriteManifest(raw: unknown): ParsedSpriteManifest {
  if (!raw || typeof raw !== 'object') {
    return { version: 1, entries: [], ignoredCount: 0 };
  }
  const record = raw as Record<string, unknown>;
  const version =
    typeof record.version === 'number' && Number.isFinite(record.version) && record.version >= 1
      ? Math.floor(record.version)
      : 1;
  const spritesRaw = record.sprites;
  if (!spritesRaw || typeof spritesRaw !== 'object') {
    return { version, entries: [], ignoredCount: 0 };
  }
  const entries: Array<readonly [SpriteKey, string]> = [];
  let ignoredCount = 0;
  for (const [key, value] of Object.entries(spritesRaw as Record<string, unknown>)) {
    if (!isValidSpriteKey(key) || typeof value !== 'string') {
      ignoredCount += 1;
      continue;
    }
    const trimmed = value.trim();
    if (!trimmed) {
      ignoredCount += 1;
      continue;
    }
    entries.push([key, trimmed] as const);
  }
  return { version, entries, ignoredCount };
}
