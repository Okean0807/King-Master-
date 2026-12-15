import type { CultureId, ReligionId } from './culturesConfig';
import type { SocialEstateId } from './estatesConfig';
import type { SaxonyFactionId } from './saxonyMapConfig';

export type { ReligionId };
export type TitheModeId = 'eigenkirche' | 'diocese';

export interface ReligionConfig {
  readonly id: ReligionId;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: string;
  readonly isPagan: boolean;
  readonly priestTitle: string;
  readonly templeBuildingId: 'chapel' | 'sacred_grove';
  readonly color: string;
  readonly summary: string;
}

export const RELIGION_ORDER: readonly ReligionId[] = ['christian', 'norse_pagan', 'slavic_pagan'];

export const RELIGIONS_CONFIG: Readonly<Record<ReligionId, ReligionConfig>> = {
  christian: {
    id: 'christian',
    label: 'Христианство',
    shortLabel: 'Христиан.',
    icon: '✝',
    isPagan: false,
    priestTitle: 'Священник',
    templeBuildingId: 'chapel',
    color: '#e6c16a',
    summary: 'Десятина (Eigenkirche или епархия), Благочестие и союзы с имперскими епископами.',
  },
  norse_pagan: {
    id: 'norse_pagan',
    label: 'Северное язычество',
    shortLabel: 'Языч. (Сев.)',
    icon: 'ᛉ',
    isPagan: true,
    priestTitle: 'Волхв / Годи',
    templeBuildingId: 'sacred_grove',
    color: '#88c474',
    summary: 'Жертвоприношения перед походом (+15 боевого духа) и +35% серебра при грабеже аббатств.',
  },
  slavic_pagan: {
    id: 'slavic_pagan',
    label: 'Славянское язычество',
    shortLabel: 'Языч. (Слав.)',
    icon: '☀',
    isPagan: true,
    priestTitle: 'Волхв',
    templeBuildingId: 'sacred_grove',
    color: '#d48d53',
    summary: 'Обряды в священной роще, жертвы духам перед боем и богатая добыча в походах на монастыри.',
  },
};

export const TITHE_MODES_CONFIG: Readonly<Record<TitheModeId, { readonly id: TitheModeId; readonly label: string; readonly summary: string }>> = {
  eigenkirche: {
    id: 'eigenkirche',
    label: 'Собственная церковь (Eigenkirche)',
    summary: '10% зерна → половина возвращается в казну пфеннигами, +4 Благочестия/сезон.',
  },
  diocese: {
    id: 'diocese',
    label: 'В епархию епископа',
    summary: '10% зерна уходит в диоцез → +12 Благочестия и +5 отношений с епископами/сезон.',
  },
};

export const RELIGION_RULES = {
  minPiety: 0,
  maxPiety: 200,
  initialPiety: 15,
  saxonCommonerPaganShare: 0.3,
  priestMoodBonus: 8,
  priestConvertIntervalDays: 6,
  priestPietyPerSeason: 5,
  titheFraction: 0.1,
  eigenkirchePfennigPerKg: 0.25,
  eigenkirchePietyPerSeason: 4,
  diocesePietyPerSeason: 12,
  dioceseBishopRelationPerSeason: 5,
  sacrificeMeatKg: 40,
  sacrificeMoraleBonus: 15,
  sacrificeDurationDays: 15,
  sacrificePietyGain: 8,
  paganBishopricSilverMult: 1.35,
  apostateCombatMoraleBonus: 10,
  baptismBishopRelationsBonus: 20,
  baptismUnrestDays: 12,
  baptismUnrestMoodDelta: -10,
  apostasyBishopRelationsPenalty: -45,
  bishopDonationCostPf: 60,
  bishopDonationPiety: 15,
  bishopDonationRelations: 12,
  bishopAidMinPiety: 40,
  bishopAidMinRelations: 30,
  bishopAidCooldownDays: 90,
  bishopAidGoldPf: 120,
  bishopAidLevyFighters: 3,
  abbotMinAge: 15,
  abbotPietyGain: 25,
  abbotRelationsGain: 20,
  penanceCostPf: 200,
  penancePrestigeCost: 20,
  excommVassalLoyaltyPenalty: -30,
  excommChristianRelationsPenalty: -25,
  bishopPunitiveRaidMinDayCooldown: 35,
} as const;

export const BISHOPRIC_NODE_IDS: ReadonlySet<string> = new Set([
  'bremen',
  'hildesheim',
  'magdeburg',
  'munster',
  'paderborn',
  'corvey',
  'fulda_march',
]);

export function isChristianNodeFaction(faction: SaxonyFactionId): boolean {
  return faction === 'bishoprics' || faction === 'franks' || faction === 'saxony_duke' || faction === 'saxon_counts';
}

export function getStartingVillagerReligion(
  culture: CultureId,
  estate: SocialEstateId,
  index: number,
): ReligionId {
  if (culture === 'frank') return 'christian';
  if (culture === 'dane') return 'norse_pagan';
  if (culture === 'slav') return 'slavic_pagan';
  // Saxons: ruler and noble/retainer elite christian; ~30% of commoners practice old pagan rites (двоеверие)
  if (estate === 'edeling' || estate === 'ministerial') return 'christian';
  return index % 10 < 3 ? 'norse_pagan' : 'christian';
}
