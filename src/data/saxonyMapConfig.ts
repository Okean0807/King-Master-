import type { BiomeId } from './biomesConfig';

export const SAXONY_WORLD_SIZE = 1600;
export type SaxonyRegionId = 'westphalia' | 'engern' | 'ostphalia' | 'nordalbingia' | 'borderlands';
export type WorldNodeTier = 1 | 2 | 3 | 4 | 5;
export type SaxonyFactionId =
  | 'player'
  | 'saxony_duke'
  | 'saxon_counts'
  | 'bishoprics'
  | 'danes'
  | 'slavs'
  | 'franks'
  | 'bandits';

export type WorldNodeKind =
  | 'player_capital'
  | 'duchy_seat'
  | 'count_burg'
  | 'bishopric'
  | 'village'
  | 'manor'
  | 'salt_mines'
  | 'harz_mines'
  | 'dane_port'
  | 'slav_fort'
  | 'frank_march'
  | 'bandit_camp';

export type RiverId = 'elbe' | 'weser' | 'aller' | 'leine';

export interface SaxonyRegionMeta {
  readonly id: SaxonyRegionId;
  readonly label: string;
  readonly labelX: number;
  readonly labelY: number;
  readonly tint: string;
}

export interface SaxonyFactionMeta {
  readonly id: SaxonyFactionId;
  readonly label: string;
  readonly color: string;
  readonly tint: string;
  readonly initialRelations: number;
  readonly canDiplomacy: boolean;
}

export interface SaxonyNodeConfig {
  readonly id: string;
  readonly name: string;
  readonly historicalName: string;
  readonly region: SaxonyRegionId;
  readonly faction: SaxonyFactionId;
  readonly kind: WorldNodeKind;
  readonly tier: WorldNodeTier;
  readonly biomeId: BiomeId;
  readonly x: number;
  readonly y: number;
  readonly hasRiver: boolean;
  readonly riverId?: RiverId;
  readonly basePop: number;
  readonly baseProsperity: number;
  readonly baseFoodKg: number;
  readonly baseTreasuryPf: number;
  readonly baseGarrison: number;
  readonly saltBuyPricePf: number;
  readonly ironBuyPricePf: number;
  readonly furSellMult: number;
  readonly summary: string;
}

export interface SaxonyRiverPolyline {
  readonly id: RiverId;
  readonly label: string;
  readonly width: number;
  readonly points: readonly (readonly [number, number])[];
}

export const SAXONY_REGIONS: Readonly<Record<SaxonyRegionId, SaxonyRegionMeta>> = {
  westphalia: { id: 'westphalia', label: 'Вестфалия', labelX: 300, labelY: 960, tint: 'rgba(138, 114, 78, 0.14)' },
  engern: { id: 'engern', label: 'Энгерн', labelX: 660, labelY: 790, tint: 'rgba(116, 134, 88, 0.14)' },
  ostphalia: { id: 'ostphalia', label: 'Остфалия', labelX: 1055, labelY: 855, tint: 'rgba(146, 120, 74, 0.15)' },
  nordalbingia: { id: 'nordalbingia', label: 'Нордальбингия', labelX: 830, labelY: 255, tint: 'rgba(98, 124, 132, 0.15)' },
  borderlands: { id: 'borderlands', label: 'Пограничье', labelX: 1365, labelY: 575, tint: 'rgba(138, 86, 74, 0.13)' },
};

export const SAXONY_FACTIONS: Readonly<Record<SaxonyFactionId, SaxonyFactionMeta>> = {
  player: { id: 'player', label: 'Ваш род', color: '#e6b84c', tint: 'rgba(218, 174, 72, 0.22)', initialRelations: 100, canDiplomacy: false },
  saxony_duke: { id: 'saxony_duke', label: 'Герцог Саксонии', color: '#c44b3c', tint: 'rgba(186, 76, 62, 0.15)', initialRelations: 20, canDiplomacy: true },
  saxon_counts: { id: 'saxon_counts', label: 'Саксонские графы', color: '#4d7ea8', tint: 'rgba(84, 126, 166, 0.14)', initialRelations: 10, canDiplomacy: true },
  bishoprics: { id: 'bishoprics', label: 'Епископства и аббатства', color: '#8f69b8', tint: 'rgba(140, 104, 176, 0.14)', initialRelations: 15, canDiplomacy: true },
  danes: { id: 'danes', label: 'Даны / Викинги', color: '#d16b2a', tint: 'rgba(202, 108, 48, 0.16)', initialRelations: -45, canDiplomacy: true },
  slavs: { id: 'slavs', label: 'Полабские славяне', color: '#4a9966', tint: 'rgba(78, 148, 98, 0.15)', initialRelations: -25, canDiplomacy: true },
  franks: { id: 'franks', label: 'Франкская марка', color: '#3e62a8', tint: 'rgba(68, 98, 166, 0.15)', initialRelations: -5, canDiplomacy: true },
  bandits: { id: 'bandits', label: 'Лесные разбойники', color: '#7a2c24', tint: 'rgba(116, 48, 38, 0.12)', initialRelations: -90, canDiplomacy: false },
};

export const SAXONY_NORTH_SEA_COAST: readonly (readonly [number, number])[] = [
  [0, 0], [690, 0], [670, 95], [630, 175], [595, 245], [530, 295], [450, 320], [335, 345], [210, 385], [95, 420], [0, 445],
];

export const SAXONY_RIVERS: readonly SaxonyRiverPolyline[] = [
  {
    id: 'elbe', label: 'Эльба', width: 10,
    points: [[615, 255], [745, 345], [895, 415], [1030, 540], [1160, 695], [1255, 860], [1340, 1040], [1425, 1260]],
  },
  {
    id: 'weser', label: 'Везер', width: 8.5,
    points: [[475, 290], [545, 445], [608, 610], [598, 780], [630, 955], [675, 1125], [650, 1310], [615, 1475]],
  },
  {
    id: 'aller', label: 'Аллер', width: 6,
    points: [[606, 632], [705, 712], [820, 752], [945, 790], [1065, 845]],
  },
  {
    id: 'leine', label: 'Лайне', width: 5,
    points: [[722, 725], [768, 845], [825, 975], [860, 1135], [840, 1305]],
  },
];

type NodeSeed = Omit<SaxonyNodeConfig, 'saltBuyPricePf' | 'ironBuyPricePf' | 'furSellMult'> & {
  readonly salt?: number; readonly iron?: number; readonly fur?: number;
};

const RAW_NODES: readonly NodeSeed[] = [
  // Player capital + 4 nearby Tier 1-2 Engern neighbors
  { id: 'player_capital', name: 'Ваш удел', historicalName: 'Stammsitz', region: 'engern', faction: 'player', kind: 'player_capital', tier: 1, biomeId: 'river_valley', x: 712, y: 724, hasRiver: true, riverId: 'aller', basePop: 12, baseProsperity: 50, baseFoodKg: 400, baseTreasuryPf: 80, baseGarrison: 4, summary: 'Ваше родовое владение при слиянии Аллера и Лайне.' },
  { id: 'rethen', name: 'Ретен', historicalName: 'Rethem', region: 'engern', faction: 'saxon_counts', kind: 'village', tier: 1, biomeId: 'river_valley', x: 662, y: 690, hasRiver: true, riverId: 'aller', basePop: 52, baseProsperity: 44, baseFoodKg: 760, baseTreasuryPf: 85, baseGarrison: 6, salt: 18, iron: 24, fur: 1.04, summary: 'Соседний выселок рыбаков и пахарей вниз по Аллеру.' },
  { id: 'walsrode', name: 'Вальсроде', historicalName: 'Walsrode', region: 'engern', faction: 'saxon_counts', kind: 'manor', tier: 2, biomeId: 'deep_forest', x: 742, y: 625, hasRiver: false, basePop: 98, baseProsperity: 52, baseFoodKg: 1220, baseTreasuryPf: 165, baseGarrison: 10, salt: 15, iron: 24, fur: 1.08, summary: 'Укреплённый саксонский двор у кромки пустоши.' },
  { id: 'schwarmstedt', name: 'Швармштедт', historicalName: 'Swarmstede', region: 'engern', faction: 'saxon_counts', kind: 'village', tier: 1, biomeId: 'river_valley', x: 752, y: 785, hasRiver: true, riverId: 'leine', basePop: 48, baseProsperity: 42, baseFoodKg: 720, baseTreasuryPf: 75, baseGarrison: 5, salt: 19, iron: 23, fur: 1.02, summary: 'Ближняя деревня на берегу Лайне с мельницей и лугами.' },
  { id: 'winsen_aller', name: 'Винзен-на-Аллере', historicalName: 'Winthusen', region: 'engern', faction: 'saxon_counts', kind: 'village', tier: 1, biomeId: 'river_valley', x: 790, y: 745, hasRiver: true, riverId: 'aller', basePop: 58, baseProsperity: 46, baseFoodKg: 820, baseTreasuryPf: 92, baseGarrison: 6, salt: 16, iron: 23, fur: 1.05, summary: 'Переправа и деревня пастухов по пути в Целле.' },

  // Engern core (Weser valley)
  { id: 'bremen', name: 'Бремен', historicalName: 'Bremen', region: 'engern', faction: 'bishoprics', kind: 'bishopric', tier: 4, biomeId: 'border_marsh', x: 545, y: 432, hasRiver: true, riverId: 'weser', basePop: 440, baseProsperity: 76, baseFoodKg: 4400, baseTreasuryPf: 720, baseGarrison: 26, salt: 17, iron: 25, fur: 1.26, summary: 'Архиепископский речной порт у устья Везера.' },
  { id: 'verden', name: 'Ферден', historicalName: 'Verden', region: 'engern', faction: 'bishoprics', kind: 'bishopric', tier: 3, biomeId: 'river_valley', x: 605, y: 615, hasRiver: true, riverId: 'weser', basePop: 215, baseProsperity: 62, baseFoodKg: 2400, baseTreasuryPf: 345, baseGarrison: 14, salt: 18, iron: 25, fur: 1.1, summary: 'Епископский брод и бург у слияния Везера и Аллера.' },
  { id: 'nienburg', name: 'Нинбург', historicalName: 'Nienburg', region: 'engern', faction: 'saxon_counts', kind: 'manor', tier: 2, biomeId: 'river_valley', x: 598, y: 785, hasRiver: true, riverId: 'weser', basePop: 155, baseProsperity: 56, baseFoodKg: 1850, baseTreasuryPf: 245, baseGarrison: 14, salt: 19, iron: 24, fur: 1.06, summary: 'Речная застава саксонского графа на Везере.' },
  { id: 'minden', name: 'Минден', historicalName: 'Minden', region: 'engern', faction: 'bishoprics', kind: 'bishopric', tier: 3, biomeId: 'river_valley', x: 626, y: 942, hasRiver: true, riverId: 'weser', basePop: 255, baseProsperity: 66, baseFoodKg: 2650, baseTreasuryPf: 400, baseGarrison: 18, salt: 19, iron: 23, fur: 1.12, summary: 'Крупный брод и епископская кафедра Энгерна.' },
  { id: 'herford', name: 'Херфорд', historicalName: 'Herivord', region: 'engern', faction: 'bishoprics', kind: 'manor', tier: 2, biomeId: 'river_valley', x: 525, y: 1005, hasRiver: false, basePop: 120, baseProsperity: 58, baseFoodKg: 1450, baseTreasuryPf: 220, baseGarrison: 11, salt: 19, iron: 23, fur: 1.1, summary: 'Укреплённое аббатство на пути из Вестфалии к Везеру.' },
  { id: 'corvey', name: 'Корвей', historicalName: 'Corvey', region: 'engern', faction: 'bishoprics', kind: 'bishopric', tier: 4, biomeId: 'deep_forest', x: 672, y: 1120, hasRiver: true, riverId: 'weser', basePop: 310, baseProsperity: 78, baseFoodKg: 3200, baseTreasuryPf: 610, baseGarrison: 21, salt: 18, iron: 22, fur: 1.2, summary: 'Богатое имперское аббатство с библиотекой и казной.' },

  // Westphalia
  { id: 'quakenbruck', name: 'Квакунбрюк', historicalName: 'Quakenbrück', region: 'westphalia', faction: 'saxon_counts', kind: 'village', tier: 1, biomeId: 'border_marsh', x: 425, y: 745, hasRiver: false, basePop: 64, baseProsperity: 46, baseFoodKg: 900, baseTreasuryPf: 105, baseGarrison: 7, salt: 20, iron: 25, fur: 1.05, summary: 'Пограничная вестфальская деревня у торфяников.' },
  { id: 'osnabruck', name: 'Оснабрюк', historicalName: 'Osnabrück', region: 'westphalia', faction: 'bishoprics', kind: 'bishopric', tier: 4, biomeId: 'deep_forest', x: 405, y: 868, hasRiver: false, basePop: 245, baseProsperity: 66, baseFoodKg: 2600, baseTreasuryPf: 410, baseGarrison: 18, salt: 20, iron: 24, fur: 1.16, summary: 'Торговый узел западного тракта и епископство.' },
  { id: 'munster', name: 'Мюнстер', historicalName: 'Mimigernaford', region: 'westphalia', faction: 'bishoprics', kind: 'bishopric', tier: 4, biomeId: 'river_valley', x: 258, y: 970, hasRiver: false, basePop: 295, baseProsperity: 70, baseFoodKg: 3000, baseTreasuryPf: 470, baseGarrison: 21, salt: 21, iron: 25, fur: 1.18, summary: 'Духовный центр Вестфалии и ярмарка сукна.' },
  { id: 'lippstadt', name: 'Липпедорф', historicalName: 'Lippia', region: 'westphalia', faction: 'saxon_counts', kind: 'village', tier: 1, biomeId: 'river_valley', x: 435, y: 1088, hasRiver: false, basePop: 72, baseProsperity: 48, baseFoodKg: 960, baseTreasuryPf: 115, baseGarrison: 7, salt: 18, iron: 23, fur: 1.07, summary: 'Земледельческая деревня на Хелльвеге между Зостом и Падерборном.' },
  { id: 'soest', name: 'Зост', historicalName: 'Soest', region: 'westphalia', faction: 'saxon_counts', kind: 'count_burg', tier: 4, biomeId: 'river_valley', x: 375, y: 1135, hasRiver: false, basePop: 280, baseProsperity: 72, baseFoodKg: 2850, baseTreasuryPf: 465, baseGarrison: 22, salt: 16, iron: 23, fur: 1.16, summary: 'Богатый вестфальский град на Хелльвеге с соляными источниками.' },
  { id: 'paderborn', name: 'Падерборн', historicalName: 'Paderborn', region: 'westphalia', faction: 'bishoprics', kind: 'bishopric', tier: 4, biomeId: 'rocky_foothills', x: 525, y: 1105, hasRiver: false, basePop: 295, baseProsperity: 71, baseFoodKg: 2900, baseTreasuryPf: 495, baseGarrison: 22, salt: 19, iron: 22, fur: 1.15, summary: 'Королевский пфальц и крепость на пути к Везеру.' },
  { id: 'dortmund', name: 'Дортмунд', historicalName: 'Throtmanni', region: 'westphalia', faction: 'saxon_counts', kind: 'count_burg', tier: 3, biomeId: 'rocky_foothills', x: 225, y: 1210, hasRiver: false, basePop: 225, baseProsperity: 65, baseFoodKg: 2200, baseTreasuryPf: 380, baseGarrison: 19, salt: 20, iron: 21, fur: 1.15, summary: 'Западный торговый бург графов Вестфалии.' },

  // Ostphalia (Duke, Salt, Harz, Bishoprics & local villages)
  { id: 'luneburg', name: 'Люнебург', historicalName: 'Lüneburg (Saline)', region: 'ostphalia', faction: 'saxony_duke', kind: 'salt_mines', tier: 4, biomeId: 'border_marsh', x: 895, y: 495, hasRiver: true, riverId: 'elbe', basePop: 355, baseProsperity: 84, baseFoodKg: 3100, baseTreasuryPf: 860, baseGarrison: 28, salt: 8, iron: 26, fur: 1.25, summary: 'Соляные копи «Белое золото» — самая дешёвая соль в Саксонии.' },
  { id: 'bardowick', name: 'Бардовик', historicalName: 'Bardowick', region: 'ostphalia', faction: 'saxon_counts', kind: 'count_burg', tier: 3, biomeId: 'river_valley', x: 978, y: 478, hasRiver: true, riverId: 'elbe', basePop: 315, baseProsperity: 76, baseFoodKg: 2900, baseTreasuryPf: 650, baseGarrison: 22, salt: 11, iron: 25, fur: 1.32, summary: 'Приграничная таможня и рынок мехов на Эльбе.' },
  { id: 'celle', name: 'Целле', historicalName: 'Kellu', region: 'ostphalia', faction: 'saxon_counts', kind: 'count_burg', tier: 3, biomeId: 'river_valley', x: 855, y: 762, hasRiver: true, riverId: 'aller', basePop: 175, baseProsperity: 60, baseFoodKg: 1950, baseTreasuryPf: 270, baseGarrison: 15, salt: 14, iron: 23, fur: 1.09, summary: 'Соседний саксонский графский бург вверх по Аллеру.' },
  { id: 'peine', name: 'Пайне', historicalName: 'Pagin', region: 'ostphalia', faction: 'saxon_counts', kind: 'manor', tier: 2, biomeId: 'river_valley', x: 912, y: 862, hasRiver: false, basePop: 115, baseProsperity: 56, baseFoodKg: 1420, baseTreasuryPf: 205, baseGarrison: 12, salt: 16, iron: 20, fur: 1.08, summary: 'Укреплённый двор между Хильдесхаймом и Брауншвейгом.' },
  { id: 'braunschweig', name: 'Брауншвейг', historicalName: 'Brunswik (Pfalz)', region: 'ostphalia', faction: 'saxony_duke', kind: 'duchy_seat', tier: 5, biomeId: 'river_valley', x: 1018, y: 878, hasRiver: true, riverId: 'aller', basePop: 560, baseProsperity: 88, baseFoodKg: 5800, baseTreasuryPf: 1250, baseGarrison: 44, salt: 15, iron: 18, fur: 1.3, summary: 'Герцогская столица Саксонии, каменный пфальц и могучая дружина.' },
  { id: 'helmstedt', name: 'Хельмштедт', historicalName: 'Helmonstedi', region: 'ostphalia', faction: 'bishoprics', kind: 'manor', tier: 2, biomeId: 'deep_forest', x: 1142, y: 862, hasRiver: false, basePop: 135, baseProsperity: 60, baseFoodKg: 1600, baseTreasuryPf: 260, baseGarrison: 13, salt: 16, iron: 19, fur: 1.12, summary: 'Монастырский двор на тракте к Магдебургу.' },
  { id: 'hildesheim', name: 'Хильдесхайм', historicalName: 'Hildesheim', region: 'ostphalia', faction: 'bishoprics', kind: 'bishopric', tier: 4, biomeId: 'river_valley', x: 838, y: 952, hasRiver: true, riverId: 'leine', basePop: 320, baseProsperity: 74, baseFoodKg: 3300, baseTreasuryPf: 545, baseGarrison: 23, salt: 17, iron: 20, fur: 1.18, summary: 'Влиятельное епископство Остфалии и ремесленный град на Лайне.' },
  { id: 'goslar_dorf', name: 'Гослар', historicalName: 'Goslaria', region: 'ostphalia', faction: 'saxony_duke', kind: 'village', tier: 1, biomeId: 'rocky_foothills', x: 920, y: 1042, hasRiver: false, basePop: 82, baseProsperity: 58, baseFoodKg: 980, baseTreasuryPf: 195, baseGarrison: 10, salt: 20, iron: 13, fur: 1.14, summary: 'Посёлок рудокопов и кузнецов у подножия Гарца.' },
  { id: 'rammelsberg', name: 'Гарц · Раммельсберг', historicalName: 'Rammelsberg', region: 'ostphalia', faction: 'saxony_duke', kind: 'harz_mines', tier: 4, biomeId: 'rocky_foothills', x: 978, y: 1092, hasRiver: false, basePop: 300, baseProsperity: 82, baseFoodKg: 2300, baseTreasuryPf: 980, baseGarrison: 30, salt: 21, iron: 11, fur: 1.22, summary: 'Рудники Гарца: самое дешёвое железо, медь и серебро.' },
  { id: 'magdeburg', name: 'Магдебург', historicalName: 'Magdeburg (Pfalz)', region: 'ostphalia', faction: 'bishoprics', kind: 'bishopric', tier: 5, biomeId: 'river_valley', x: 1255, y: 865, hasRiver: true, riverId: 'elbe', basePop: 520, baseProsperity: 84, baseFoodKg: 5100, baseTreasuryPf: 960, baseGarrison: 36, salt: 16, iron: 19, fur: 1.28, summary: 'Имперский восточный пфальц на Эльбе и торг со славянами.' },
  { id: 'tangermunde', name: 'Тангермюнде', historicalName: 'Tangermünde', region: 'ostphalia', faction: 'saxon_counts', kind: 'manor', tier: 2, biomeId: 'river_valley', x: 1192, y: 725, hasRiver: true, riverId: 'elbe', basePop: 130, baseProsperity: 58, baseFoodKg: 1550, baseTreasuryPf: 235, baseGarrison: 14, salt: 15, iron: 21, fur: 1.16, summary: 'Речной форпост на Эльбе севернее Магдебурга.' },

  // Nordalbingia & Danes
  { id: 'stade', name: 'Штаде', historicalName: 'Stade', region: 'nordalbingia', faction: 'saxon_counts', kind: 'count_burg', tier: 3, biomeId: 'border_marsh', x: 695, y: 340, hasRiver: true, riverId: 'elbe', basePop: 225, baseProsperity: 65, baseFoodKg: 2350, baseTreasuryPf: 400, baseGarrison: 20, salt: 15, iron: 25, fur: 1.2, summary: 'Портовый бург графов у устья Эльбы.' },
  { id: 'buxtehude', name: 'Букстехуде', historicalName: 'Buochstadon', region: 'nordalbingia', faction: 'saxon_counts', kind: 'manor', tier: 2, biomeId: 'border_marsh', x: 760, y: 405, hasRiver: false, basePop: 105, baseProsperity: 54, baseFoodKg: 1300, baseTreasuryPf: 190, baseGarrison: 11, salt: 13, iron: 25, fur: 1.14, summary: 'Укреплённый двор на дороге от Штаде к Люнебургу.' },
  { id: 'hamburg', name: 'Гамбург', historicalName: 'Hammaburg', region: 'nordalbingia', faction: 'saxon_counts', kind: 'count_burg', tier: 4, biomeId: 'border_marsh', x: 830, y: 365, hasRiver: true, riverId: 'elbe', basePop: 285, baseProsperity: 69, baseFoodKg: 2700, baseTreasuryPf: 485, baseGarrison: 25, salt: 14, iron: 24, fur: 1.28, summary: 'Северная твердыня Нордальбингии и торговый порт на Эльбе.' },
  { id: 'hedeby', name: 'Хедебю', historicalName: 'Haithabu', region: 'nordalbingia', faction: 'danes', kind: 'dane_port', tier: 4, biomeId: 'border_marsh', x: 770, y: 125, hasRiver: false, basePop: 410, baseProsperity: 80, baseFoodKg: 3200, baseTreasuryPf: 820, baseGarrison: 36, salt: 18, iron: 22, fur: 1.4, summary: 'Крупный торговый и военный порт данов и викингов.' },

  // Borderlands (Slavs & Franks)
  { id: 'starigard', name: 'Старигард (Ободриты)', historicalName: 'Starigard', region: 'borderlands', faction: 'slavs', kind: 'slav_fort', tier: 3, biomeId: 'deep_forest', x: 1125, y: 350, hasRiver: false, basePop: 265, baseProsperity: 63, baseFoodKg: 2750, baseTreasuryPf: 420, baseGarrison: 28, salt: 20, iron: 24, fur: 1.1, summary: 'Княжеский бург полабских ободритов за Эльбой.' },
  { id: 'brennaburg', name: 'Бреннабург (Лютичи)', historicalName: 'Brennaburg', region: 'borderlands', faction: 'slavs', kind: 'slav_fort', tier: 3, biomeId: 'border_marsh', x: 1410, y: 745, hasRiver: false, basePop: 245, baseProsperity: 58, baseFoodKg: 2550, baseTreasuryPf: 360, baseGarrison: 30, salt: 22, iron: 25, fur: 1.08, summary: 'Болотная твердыня союза лютичей на востоке.' },
  { id: 'fulda_march', name: 'Фульда (Франки)', historicalName: 'Fulda', region: 'borderlands', faction: 'franks', kind: 'frank_march', tier: 4, biomeId: 'deep_forest', x: 615, y: 1385, hasRiver: true, riverId: 'weser', basePop: 340, baseProsperity: 76, baseFoodKg: 3600, baseTreasuryPf: 630, baseGarrison: 28, salt: 19, iron: 21, fur: 1.24, summary: 'Юго-западная франкская марка и богатый монастырь.' },

  // 3 Bandit camps
  { id: 'lippe_bandits', name: 'Лагерь в Тевтобурге', historicalName: 'Räuberlager', region: 'westphalia', faction: 'bandits', kind: 'bandit_camp', tier: 1, biomeId: 'deep_forest', x: 488, y: 955, hasRiver: false, basePop: 22, baseProsperity: 20, baseFoodKg: 320, baseTreasuryPf: 150, baseGarrison: 7, salt: 25, iron: 30, fur: 0.8, summary: 'Разбойничья стоянка в лесах у вестфальского тракта.' },
  { id: 'harz_bandits', name: 'Волчий стан (Гарц)', historicalName: 'Räuberlager', region: 'ostphalia', faction: 'bandits', kind: 'bandit_camp', tier: 1, biomeId: 'deep_forest', x: 1125, y: 1055, hasRiver: false, basePop: 28, baseProsperity: 22, baseFoodKg: 380, baseTreasuryPf: 210, baseGarrison: 9, salt: 25, iron: 30, fur: 0.8, summary: 'Шайка грабителей, перехватывающая обозы с рудников Гарца.' },
  { id: 'heide_bandits', name: 'Пустошь разбойников', historicalName: 'Räuberlager', region: 'engern', faction: 'bandits', kind: 'bandit_camp', tier: 1, biomeId: 'deep_forest', x: 805, y: 565, hasRiver: false, basePop: 20, baseProsperity: 18, baseFoodKg: 290, baseTreasuryPf: 135, baseGarrison: 6, salt: 25, iron: 30, fur: 0.8, summary: 'Лесной лагерь разбойников на пути к Люнебургу.' },
];

export const SAXONY_NODES: readonly SaxonyNodeConfig[] = RAW_NODES.map((n) => ({
  ...n,
  saltBuyPricePf: n.salt ?? 20,
  ironBuyPricePf: n.iron ?? 26,
  furSellMult: n.fur ?? 1.0,
}));

export const SAXONY_NODE_BY_ID: Readonly<Record<string, SaxonyNodeConfig>> = Object.fromEntries(
  SAXONY_NODES.map((n) => [n.id, n]),
);

/** Major trade highways (Salt Road, Hellweg, Weser & Elbe arteries) */
export const SAXONY_HIGHWAYS: readonly (readonly [string, string])[] = [
  ['dortmund', 'soest'], ['soest', 'lippstadt'], ['lippstadt', 'paderborn'], ['paderborn', 'corvey'],
  ['corvey', 'fulda_march'], ['corvey', 'minden'], ['minden', 'nienburg'], ['nienburg', 'verden'],
  ['verden', 'bremen'], ['bremen', 'stade'], ['stade', 'hamburg'], ['hamburg', 'hedeby'],
  ['hamburg', 'luneburg'], ['luneburg', 'bardowick'], ['luneburg', 'celle'], ['celle', 'braunschweig'],
  ['braunschweig', 'helmstedt'], ['helmstedt', 'magdeburg'], ['magdeburg', 'brennaburg'],
  ['braunschweig', 'peine'], ['peine', 'hildesheim'], ['hildesheim', 'minden'],
  ['braunschweig', 'rammelsberg'], ['hildesheim', 'goslar_dorf'], ['goslar_dorf', 'rammelsberg'],
  ['munster', 'osnabruck'], ['osnabruck', 'minden'], ['munster', 'soest'],
  ['bardowick', 'starigard'], ['bardowick', 'tangermunde'], ['tangermunde', 'magdeburg'],
  ['hamburg', 'starigard'], ['dortmund', 'fulda_march'],
];

/** Local dirt paths linking player capital, Tier 1-2 villages & camps */
export const SAXONY_LOCAL_PATHS: readonly (readonly [string, string])[] = [
  ['player_capital', 'rethen'], ['rethen', 'verden'], ['player_capital', 'walsrode'],
  ['walsrode', 'heide_bandits'], ['heide_bandits', 'luneburg'], ['player_capital', 'winsen_aller'],
  ['winsen_aller', 'celle'], ['player_capital', 'schwarmstedt'], ['schwarmstedt', 'hildesheim'],
  ['schwarmstedt', 'nienburg'], ['stade', 'buxtehude'], ['buxtehude', 'luneburg'],
  ['osnabruck', 'quakenbruck'], ['quakenbruck', 'bremen'], ['minden', 'herford'],
  ['herford', 'paderborn'], ['herford', 'lippe_bandits'], ['rammelsberg', 'harz_bandits'],
];

export const SAXONY_ROADS: readonly (readonly [string, string])[] = [...SAXONY_HIGHWAYS, ...SAXONY_LOCAL_PATHS];

export const SAXONY_RIVER_ROUTES: readonly (readonly [string, string])[] = [
  ['player_capital', 'rethen'], ['rethen', 'verden'], ['player_capital', 'winsen_aller'],
  ['winsen_aller', 'celle'], ['celle', 'braunschweig'], ['player_capital', 'schwarmstedt'],
  ['schwarmstedt', 'hildesheim'], ['verden', 'bremen'], ['verden', 'nienburg'],
  ['nienburg', 'minden'], ['minden', 'corvey'], ['corvey', 'fulda_march'],
  ['bremen', 'stade'], ['stade', 'hamburg'], ['hamburg', 'luneburg'],
  ['luneburg', 'bardowick'], ['bardowick', 'tangermunde'], ['tangermunde', 'magdeburg'],
];

export const WORLD_AGENT_RULES = {
  baseLandUnitsPerDay: 152,
  riverBoatSpeedMult: 2.5,
  riverBoatCargoMult: 3,
  winterLandSpeedMult: 0.6,
  envoyCostPfennigs: 30,
  spyCostPfennigs: 25,
  spyIntelDurationDays: 45,
  expeditionFoodKgPerFighterDay: 1.3,
  winterFoodMult: 1.35,
  winterFrostAttritionChance: 0.22,
  caravanBaseSellFurs: 6,
  caravanBaseBuyKg: 25,
  banditCampRespawnDays: 60,
} as const;
