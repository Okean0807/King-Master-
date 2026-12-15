import { SAXON_CLAN_ORIGIN_PRESETS, type VillagerGenes } from '../data/geneticsConfig';
import { SAXON_FEMALE_NAMES, SAXON_MALE_NAMES } from '../data/villagersConfig';
import {
  createDeterministicRng,
  generateVillagerGenes,
  hashGeneticsSeed,
  inheritGenes,
} from './genetics';

export type ClanId = string;
export type PersonId = string;

export interface ClanRecord {
  readonly id: ClanId;
  readonly name: string;
  readonly originRegion: string;
  readonly originStory: string;
  readonly foundedYear: number;
  readonly chronicle: readonly string[];
}

export interface AncestorRecord {
  readonly id: PersonId;
  readonly name: string;
  readonly gender: 'male' | 'female';
  readonly clanId: ClanId;
  readonly birthYear: number;
  readonly deathYear: number | null;
  readonly deathCause: string | null;
  readonly parentIds: readonly PersonId[];
  readonly genes: VillagerGenes;
  readonly nickname?: string | null;
  readonly achievements?: readonly string[];
  readonly spouseId?: PersonId | null;
  readonly biologicalFatherId?: PersonId;
  readonly isBastard?: boolean;
  readonly isSecretBastard?: boolean;
  readonly inbreedingCoeff?: number;
}

export function createClanForSeed(
  seedKey: string,
  presetOffset: number,
  forcedClanName?: string,
  forcedRegion?: string,
): ClanRecord {
  const preset =
    SAXON_CLAN_ORIGIN_PRESETS[(hashGeneticsSeed(seedKey) + presetOffset) % SAXON_CLAN_ORIGIN_PRESETS.length];
  const name = forcedClanName ?? preset.clanName;
  const originRegion = forcedRegion ?? preset.originRegion;
  return {
    id: `clan-${(hashGeneticsSeed(`${seedKey}:${name}`) % 900000) + 100000}`,
    name,
    originRegion,
    originStory: preset.originStory,
    foundedYear: 1,
    chronicle: [`Род ${name} из земли «${originRegion}»: ${preset.originStory}`],
  };
}

export function buildAncestorLineage(
  personId: string,
  personName: string,
  personGender: 'male' | 'female',
  personAge: number,
  clanId: ClanId,
  clanName: string,
  seedKey: string,
  personGenesHint?: VillagerGenes,
): {
  readonly genes: VillagerGenes;
  readonly fatherId: PersonId;
  readonly motherId: PersonId;
  readonly records: Record<PersonId, AncestorRecord>;
} {
  const birthYear = Math.max(-95, 1 - Math.round(personAge));
  const h = hashGeneticsSeed(seedKey);
  const grandFatherId = `anc-gf-${personId}`;
  const grandMotherId = `anc-gm-${personId}`;
  const fatherId = `anc-f-${personId}`;
  const motherId = `anc-m-${personId}`;

  const gfGenes = generateVillagerGenes(`${grandFatherId}:${seedKey}`);
  const gmGenes = generateVillagerGenes(`${grandMotherId}:${seedKey}`);
  const fGenes = inheritGenes(gfGenes, gmGenes, createDeterministicRng(`f:${seedKey}`));
  const mGenes = generateVillagerGenes(`${motherId}:${seedKey}`);
  const childGenes =
    personGenesHint ?? inheritGenes(fGenes, mGenes, createDeterministicRng(`c:${seedKey}`));

  const gfName = SAXON_MALE_NAMES[(h + 1) % SAXON_MALE_NAMES.length];
  const gmName = SAXON_FEMALE_NAMES[(h + 2) % SAXON_FEMALE_NAMES.length];
  const fName = SAXON_MALE_NAMES[(h + 3) % SAXON_MALE_NAMES.length];
  const mName = SAXON_FEMALE_NAMES[(h + 4) % SAXON_FEMALE_NAMES.length];
  const fBirth = birthYear - (24 + (h % 7));
  const mBirth = birthYear - (21 + (h % 6));
  const gfBirth = fBirth - 25;
  const gmBirth = fBirth - 22;

  const records: Record<PersonId, AncestorRecord> = {
    [grandFatherId]: {
      id: grandFatherId, name: `${gfName} ${clanName}`, gender: 'male', clanId,
      birthYear: gfBirth, deathYear: gfBirth + 54 + (h % 12), deathCause: 'Скончался в преклонных летах',
      parentIds: [], genes: gfGenes,
    },
    [grandMotherId]: {
      id: grandMotherId, name: gmName, gender: 'female', clanId,
      birthYear: gmBirth, deathYear: gmBirth + 52 + (h % 14), deathCause: 'Скончалась от зимней хвори',
      parentIds: [], genes: gmGenes,
    },
    [fatherId]: {
      id: fatherId, name: `${fName} ${clanName}`, gender: 'male', clanId,
      birthYear: fBirth, deathYear: fBirth + 48 + (h % 16),
      deathCause: h % 3 === 0 ? 'Пал в пограничной стычке' : 'Ушёл в старости',
      parentIds: [grandFatherId, grandMotherId], genes: fGenes,
    },
    [motherId]: {
      id: motherId, name: mName, gender: 'female', clanId,
      birthYear: mBirth, deathYear: birthYear + 18 < 1 ? birthYear + 18 : null,
      deathCause: birthYear + 18 < 1 ? 'Скончалась в трудный год' : null,
      parentIds: [], genes: mGenes,
    },
    [personId]: {
      id: personId, name: personName, gender: personGender, clanId,
      birthYear, deathYear: null, deathCause: null,
      parentIds: [fatherId, motherId], genes: childGenes,
    },
  };
  return { genes: childGenes, fatherId, motherId, records };
}
