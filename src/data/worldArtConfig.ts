export type WorldArtKey =
  | 'terrain-grass'
  | 'terrain-soil'
  | 'terrain-water'
  | 'terrain-crop'
  | 'floor-timber'
  | 'floor-stone'
  | 'roof-thatch'
  | 'roof-shingle'
  | 'roof-tile'
  | 'tree-oak'
  | 'tree-pine'
  | 'prop-boulders'
  | 'prop-hearth'
  | 'prop-bed'
  | 'prop-table'
  | 'prop-forge'
  | 'prop-throne'
  | 'prop-barrels'
  | 'prop-longboat'
  | 'prop-tent';

export type WorldArtAssetType = 'pattern' | 'sprite';

export interface WorldArtAssetConfig {
  readonly key: WorldArtKey;
  readonly path: string;
  readonly type: WorldArtAssetType;
  /** How many map tiles one full texture repeat spans cleanly at base scale. */
  readonly tileScale: number;
  readonly label: string;
}

export const WORLD_ART_ASSETS: readonly WorldArtAssetConfig[] = [
  { key: 'terrain-grass', path: '/world/terrain-grass.webp', type: 'pattern', tileScale: 4, label: 'Трава и луг' },
  { key: 'terrain-soil', path: '/world/terrain-soil.webp', type: 'pattern', tileScale: 3.5, label: 'Земля и тракт' },
  { key: 'terrain-water', path: '/world/terrain-water.webp', type: 'pattern', tileScale: 3.5, label: 'Речная вода' },
  { key: 'terrain-crop', path: '/world/terrain-crop.webp', type: 'pattern', tileScale: 2.6, label: 'Пашня и рожь' },
  { key: 'floor-timber', path: '/world/floor-timber.webp', type: 'pattern', tileScale: 2.2, label: 'Дубовые доски' },
  { key: 'floor-stone', path: '/world/floor-stone.webp', type: 'pattern', tileScale: 2.4, label: 'Каменные плиты' },
  { key: 'roof-thatch', path: '/world/roof-thatch.webp', type: 'pattern', tileScale: 2.0, label: 'Соломенная кровля' },
  { key: 'roof-shingle', path: '/world/roof-shingle.webp', type: 'pattern', tileScale: 2.0, label: 'Деревянная дранка' },
  { key: 'roof-tile', path: '/world/roof-tile.webp', type: 'pattern', tileScale: 2.2, label: 'Глиняная черепица' },
  { key: 'tree-oak', path: '/world/tree-oak.png', type: 'sprite', tileScale: 1.5, label: 'Раскидистый дуб' },
  { key: 'tree-pine', path: '/world/tree-pine.png', type: 'sprite', tileScale: 1.4, label: 'Северная ель' },
  { key: 'prop-boulders', path: '/world/prop-boulders.png', type: 'sprite', tileScale: 1.25, label: 'Гранитные валуны' },
  { key: 'prop-hearth', path: '/world/prop-hearth.png', type: 'sprite', tileScale: 1.0, label: 'Каменный очаг' },
  { key: 'prop-bed', path: '/world/prop-bed.png', type: 'sprite', tileScale: 1.0, label: 'Резная кровать' },
  { key: 'prop-table', path: '/world/prop-table.png', type: 'sprite', tileScale: 1.4, label: 'Дубовый стол' },
  { key: 'prop-forge', path: '/world/prop-forge.png', type: 'sprite', tileScale: 1.5, label: 'Кузнечный горн' },
  { key: 'prop-throne', path: '/world/prop-throne.png', type: 'sprite', tileScale: 1.2, label: 'Трон Hochsitz' },
  { key: 'prop-barrels', path: '/world/prop-barrels.png', type: 'sprite', tileScale: 1.2, label: 'Бочки и припасы' },
  { key: 'prop-longboat', path: '/world/prop-longboat.png', type: 'sprite', tileScale: 2.2, label: 'Речная ладья' },
  { key: 'prop-tent', path: '/world/prop-tent.png', type: 'sprite', tileScale: 1.8, label: 'Шатёр ярмарки' },
];

export const WORLD_ART_BY_KEY: Readonly<Record<WorldArtKey, WorldArtAssetConfig>> = Object.fromEntries(
  WORLD_ART_ASSETS.map((a) => [a.key, a]),
) as Readonly<Record<WorldArtKey, WorldArtAssetConfig>>;
