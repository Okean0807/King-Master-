import type { BiomeId } from './biomesConfig';
import type { SaxonyRegionId } from './saxonyMapConfig';

export interface SaxonyStartSiteConfig {
  readonly id: string;
  readonly name: string;
  readonly region: SaxonyRegionId;
  readonly biomeId: BiomeId;
  readonly x: number;
  readonly y: number;
  readonly hasRiver: boolean;
  readonly hasCoast?: boolean;
  readonly defaultSeed: number;
  readonly summary: string;
}

export const DEFAULT_START_SITE_ID = 'aller_valley';

export const SAXONY_START_SITES: readonly SaxonyStartSiteConfig[] = [
  {
    id: 'aller_valley', name: 'Долина Аллера', region: 'engern', biomeId: 'river_valley',
    x: 712, y: 724, hasRiver: true, defaultSeed: 842,
    summary: 'Родовой удел у слияния Аллера и Лайне. Плодородные луга, речной путь и близкие соседи.',
  },
  {
    id: 'weser_bend', name: 'Излучина Везера', region: 'engern', biomeId: 'river_valley',
    x: 565, y: 675, hasRiver: true, defaultSeed: 1205,
    summary: 'Широкий торговый брод между Вестфалией и Энгерном, удобный выход к Бремену.',
  },
  {
    id: 'teutoburg_ridge', name: 'Тевтобургский кряж', region: 'westphalia', biomeId: 'rocky_foothills',
    x: 375, y: 1030, hasRiver: false, defaultSeed: 1640,
    summary: 'Каменистые отроги Вестфалии с богатыми выходами известняка и хорошей обороной.',
  },
  {
    id: 'ems_fen', name: 'Топи Эмса', region: 'westphalia', biomeId: 'border_marsh',
    x: 245, y: 740, hasRiver: true, defaultSeed: 2048,
    summary: 'Западное пограничье с изобилием болотной руды, но редкими лугами под пашню.',
  },
  {
    id: 'harz_foothills', name: 'Предгорья Гарца', region: 'ostphalia', biomeId: 'rocky_foothills',
    x: 940, y: 1020, hasRiver: true, defaultSeed: 1420,
    summary: 'Близость к рудникам Раммельсберга и Брауншвейгу: короткие обозы за железом и серебром.',
  },
  {
    id: 'solling_woods', name: 'Дебри Золлинга', region: 'engern', biomeId: 'deep_forest',
    x: 695, y: 1055, hasRiver: true, defaultSeed: 1775,
    summary: 'Могучие буковые и дубовые леса над Корвеем: максимум брёвен и дичи.',
  },
  {
    id: 'luneburg_heath', name: 'Люнебургская пустошь', region: 'ostphalia', biomeId: 'dry_heath',
    x: 845, y: 575, hasRiver: false, defaultSeed: 1930,
    summary: 'Безречная вересковая пустошь у Люнебурга: овцеводство, дешёвые колодцы и частые обозы.',
  },
  {
    id: 'elbe_marshes', name: 'Марши Нижней Эльбы', region: 'nordalbingia', biomeId: 'border_marsh',
    x: 785, y: 355, hasRiver: true, defaultSeed: 2310,
    summary: 'Суровые северные болота на пути к Гамбургу и набегам данов.',
  },
  {
    id: 'harz_gorge', name: 'Горное ущелье Гарца', region: 'ostphalia', biomeId: 'mountain_gorge',
    x: 965, y: 1110, hasRiver: false, defaultSeed: 2680,
    summary: 'Безречные скалы Гарца: богатейшие залежи камня и руды, но частые оползни.',
  },
  {
    id: 'borde_plain', name: 'Равнина Бёрде', region: 'ostphalia', biomeId: 'fertile_plain',
    x: 1125, y: 945, hasRiver: false, defaultSeed: 2890,
    summary: 'Безречные чернозёмы между Хальберштадтом и Магдебургом: +25% к урожаю полей.',
  },
  {
    id: 'jutland_fjord', name: 'Фьорд Ютландии', region: 'nordalbingia', biomeId: 'sea_coast',
    x: 740, y: 150, hasRiver: false, hasCoast: true, defaultSeed: 3140,
    summary: 'Морское побережье у Хедебю: выход в морские пути, рыба, соль и набеги викингов.',
  },
  {
    id: 'wagria_bay', name: 'Вагрская бухта', region: 'borderlands', biomeId: 'sea_coast',
    x: 1085, y: 330, hasRiver: false, hasCoast: true, defaultSeed: 3420,
    summary: 'Балтийский берег ободритов: удобная бухта для ладей и меховой торговли.',
  },
];

const SITE_BY_ID: Readonly<Record<string, SaxonyStartSiteConfig>> = Object.fromEntries(
  SAXONY_START_SITES.map((s) => [s.id, s]),
);

export function getStartSiteById(siteId?: string | null): SaxonyStartSiteConfig {
  if (siteId && SITE_BY_ID[siteId]) return SITE_BY_ID[siteId];
  return SAXONY_START_SITES[0];
}

export function getCapitalNodeCoords(
  worldMap?: { readonly capitalCoords?: { readonly x: number; readonly y: number } } | null,
): { readonly x: number; readonly y: number } {
  if (worldMap?.capitalCoords) return worldMap.capitalCoords;
  const def = SAXONY_START_SITES[0];
  return { x: def.x, y: def.y };
}
