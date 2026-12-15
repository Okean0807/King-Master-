import { BIOMES_CONFIG, type BiomeId } from './biomesConfig';
import { BISHOPRIC_NODE_IDS } from './religionConfig';
import {
  RAW_SAXONY_NODES,
  SAXONY_HIGHWAYS_LIST,
  SAXONY_LOCAL_PATHS_LIST,
  SAXONY_RIVER_ROUTES_LIST,
  SAXONY_SEA_ROUTES_LIST,
} from './saxonyNodesData';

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
  readonly isBishopric?: boolean;
  readonly tier: WorldNodeTier;
  readonly biomeId: BiomeId;
  readonly x: number;
  readonly y: number;
  readonly hasRiver: boolean;
  readonly hasCoast: boolean;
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
  { id: 'elbe', label: 'Эльба', width: 10, points: [[615, 255], [745, 345], [895, 415], [1030, 540], [1160, 695], [1255, 860], [1340, 1040], [1425, 1260]] },
  { id: 'weser', label: 'Везер', width: 8.5, points: [[475, 290], [545, 445], [608, 610], [598, 780], [630, 955], [675, 1125], [650, 1310], [615, 1475]] },
  { id: 'aller', label: 'Аллер', width: 6, points: [[606, 632], [705, 712], [820, 752], [945, 790], [1065, 845]] },
  { id: 'leine', label: 'Лайне', width: 5, points: [[722, 725], [768, 845], [825, 975], [860, 1135], [840, 1305]] },
];

export const SAXONY_NODES: readonly SaxonyNodeConfig[] = RAW_SAXONY_NODES.map((n) => ({
  ...n,
  isBishopric: Boolean(n.isBishopric || n.kind === 'bishopric' || BISHOPRIC_NODE_IDS.has(n.id)),
  hasCoast: BIOMES_CONFIG[n.biomeId].hasCoast,
  saltBuyPricePf: n.salt ?? 20,
  ironBuyPricePf: n.iron ?? 26,
  furSellMult: n.fur ?? 1.0,
}));

export const SAXONY_NODE_BY_ID: Readonly<Record<string, SaxonyNodeConfig>> = Object.fromEntries(
  SAXONY_NODES.map((n) => [n.id, n]),
);

export const SAXONY_HIGHWAYS: readonly (readonly [string, string])[] = SAXONY_HIGHWAYS_LIST;
export const SAXONY_LOCAL_PATHS: readonly (readonly [string, string])[] = SAXONY_LOCAL_PATHS_LIST;
export const SAXONY_ROADS: readonly (readonly [string, string])[] = [...SAXONY_HIGHWAYS, ...SAXONY_LOCAL_PATHS];
export const SAXONY_RIVER_ROUTES: readonly (readonly [string, string])[] = SAXONY_RIVER_ROUTES_LIST;
export const SAXONY_SEA_ROUTES: readonly (readonly [string, string])[] = SAXONY_SEA_ROUTES_LIST;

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
