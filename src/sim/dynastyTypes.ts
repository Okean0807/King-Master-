import {
  AGE_STAGES,
  FEUDAL_TITLES,
  type AgeStageId,
  type AgeStageMeta,
  type DynastyTraitId,
  type FeudalTitleId,
  type FeudalTitleMeta,
  type MentorPathId,
} from '../data/dynastyConfig';
import type { VillagerGenes } from '../data/geneticsConfig';
import type { SocialEstateId } from '../data/villagersConfig';

export interface DynastyStats {
  readonly combat: number;
  readonly craft: number;
  readonly farming: number;
  readonly diplomacy: number;
  readonly stewardship: number;
}

export interface DynastyMember {
  readonly id: string;
  readonly name: string;
  readonly clanName: string;
  readonly gender: 'male' | 'female';
  readonly age: number;
  readonly estate: SocialEstateId;
  readonly alive: boolean;
  readonly relation: 'ruler' | 'spouse' | 'child' | 'brother' | 'nephew' | 'regent';
  readonly traits: readonly DynastyTraitId[];
  readonly stats: DynastyStats;
  readonly mentorPath: MentorPathId | null;
  readonly mentorCompleted: boolean;
  readonly illegitimate: boolean;
  readonly inClergy: boolean;
  readonly retinueCommander: boolean;
  readonly hairColor: string;
  readonly tunicColor: string;
  readonly cloakColor: string;
  readonly hasBeard: boolean;
  readonly clanId?: string;
  readonly fatherId?: string | null;
  readonly motherId?: string | null;
  readonly genes?: VillagerGenes;
  readonly biologicalFatherId?: string;
  readonly isBastard?: boolean;
  readonly isSecretBastard?: boolean;
  readonly inbreedingCoeff?: number;
}

export interface MarriageCandidate {
  readonly id: string;
  readonly name: string;
  readonly clanName: string;
  readonly age: number;
  readonly estate: Extract<SocialEstateId, 'edeling' | 'friling' | 'lat'>;
  readonly traits: readonly DynastyTraitId[];
  readonly dowryPfennigs: number;
  readonly dowryLivestock?: 'horse' | 'cow';
  readonly hairColor: string;
  readonly cloakColor: string;
}

export type SuccessionLawId = 'realteilung' | 'primogenitur';

export interface DynastyChronicleEntry {
  readonly id: string;
  readonly year: number;
  readonly day: number;
  readonly kind: 'founding' | 'marriage' | 'birth' | 'education' | 'succession' | 'death' | 'clergy' | 'title' | 'event';
  readonly text: string;
}

export interface DynastyState {
  readonly houseName: string;
  readonly ruler: DynastyMember;
  readonly spouse: DynastyMember | null;
  readonly regent: DynastyMember | null;
  readonly children: readonly DynastyMember[];
  readonly relatives: readonly DynastyMember[];
  readonly prestige: number;
  readonly nobilityRelations: number;
  readonly successionLaw: SuccessionLawId;
  readonly alliedClans: readonly string[];
  readonly candidates: readonly MarriageCandidate[];
  readonly candidatesGeneratedSeasonKey: number;
  readonly generation: number;
  readonly rulersCount: number;
  readonly peakPrestige: number;
  readonly yearsRuled: number;
  readonly rngCounter: number;
  readonly chronicle: readonly DynastyChronicleEntry[];
  readonly piety?: number;
  readonly excommunicated?: boolean;
  readonly extinct: boolean;
  readonly extinctCause: string | null;
}

export interface DynastyActionResult {
  readonly ok: boolean;
  readonly reason?: string;
}

export function getAgeStageMeta(age: number): AgeStageMeta {
  for (const stage of AGE_STAGES) {
    if (age >= stage.minAge && age <= stage.maxAge) return stage;
  }
  return AGE_STAGES[AGE_STAGES.length - 1];
}

export function getAgeStage(age: number): AgeStageId {
  return getAgeStageMeta(age).id;
}

export function getFeudalTitle(
  settlementTier: 1 | 2 | 3 | 4 | 5,
  prestige: number,
  hasPfalz = false,
): FeudalTitleMeta {
  if (hasPfalz) return FEUDAL_TITLES[FEUDAL_TITLES.length - 1];
  let best = FEUDAL_TITLES[0];
  for (const title of FEUDAL_TITLES) {
    if (settlementTier >= title.minTier && prestige >= title.minPrestige) {
      best = title;
    }
  }
  return best;
}

export function getFeudalTitleId(
  settlementTier: 1 | 2 | 3 | 4 | 5,
  prestige: number,
  hasPfalz = false,
): FeudalTitleId {
  return getFeudalTitle(settlementTier, prestige, hasPfalz).id;
}

export function getRulerModifiers(dynasty: DynastyState): {
  readonly stewardshipMult: number;
  readonly combatStaminaMult: number;
  readonly hasGrayHair: boolean;
} {
  const active = dynasty.regent ?? dynasty.ruler;
  const stage = getAgeStageMeta(active.age);
  const wiseBonus = active.traits.includes('wise') ? 0.15 : 0;
  const thriftyBonus = active.traits.includes('thrifty') ? 0.1 : 0;
  return {
    stewardshipMult: 1 + stage.stewardshipBonus + wiseBonus + thriftyBonus,
    combatStaminaMult: stage.combatStaminaMult,
    hasGrayHair: stage.hasGrayHair,
  };
}

export function getEligibleHeirs(dynasty: DynastyState): readonly DynastyMember[] {
  const sons = dynasty.children
    .filter((c) => c.alive && c.gender === 'male' && !c.inClergy)
    .sort((a, b) => {
      if (a.illegitimate !== b.illegitimate) return a.illegitimate ? 1 : -1;
      return b.age - a.age;
    });
  const kin = dynasty.relatives
    .filter((r) => r.alive && r.gender === 'male' && !r.inClergy)
    .sort((a, b) => b.age - a.age);
  return [...sons, ...kin];
}

export function getPrimaryHeir(dynasty: DynastyState): DynastyMember | null {
  return getEligibleHeirs(dynasty)[0] ?? null;
}

export function nextDynastyRand(seed: number, counter: number): { readonly value: number; readonly nextCounter: number } {
  const n = Math.imul((seed ^ (counter * 0x9e3779b1)) >>> 0, 0x85ebca6b) >>> 0;
  const mixed = ((n ^ (n >>> 13)) >>> 0) / 4294967296;
  return { value: mixed, nextCounter: counter + 1 };
}

export function clampStat(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function appendDynastyChronicle(
  chronicle: readonly DynastyChronicleEntry[],
  entry: DynastyChronicleEntry,
): readonly DynastyChronicleEntry[] {
  return [entry, ...chronicle].slice(0, 36);
}

export const appendChronicle = appendDynastyChronicle;
