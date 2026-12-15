import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { createEmptyVillagerEquipment } from '../data/equipmentConfig';
import { PRODUCTION_RULES } from '../data/recipesConfig';
import { SOCIAL_RULES } from '../data/socialConfig';
import {
  APPEARANCE_PALETTES,
  SAXON_FEMALE_NAMES,
  SAXON_MALE_NAMES,
  SKILL_ORDER,
  VILLAGER_ROLES,
  type SkillId,
  type TraitId,
} from '../data/villagersConfig';
import { DAYS_PER_SEASON, DAYS_PER_YEAR, type SeasonId } from '../data/worldConfig';
import { createVillagerIdentityBundle } from './characterProgression';
import { appendEventLogs } from './economyHelpers';
import { stepRomanceAndInfidelityDaily } from './familyRomance';
import { createDeterministicRng, hashGeneticsSeed, inheritGenes, resolvePhenotypeFromGenes } from './genetics';
import type { AncestorRecord, ClanRecord } from './geneticsLineage';
import { getRelationshipScore, setRelationshipEdge, stepSocialRelationshipsDaily } from './relationships';
import { inflictExcommunication } from './bishops';
import { getSettlementReligion } from './religion';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { nextVillagerOrdinal } from './progression';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';

export type LifeStageId = 'infant' | 'youth' | 'adult';

export function getLifeStage(age: number): LifeStageId {
  if (age <= SOCIAL_RULES.infantMaxAge) return 'infant';
  if (age <= SOCIAL_RULES.youthMaxAge) return 'youth';
  return 'adult';
}

export function getLifeStageLabel(age: number): string {
  const s = getLifeStage(age);
  return s === 'infant' ? 'Младенец' : s === 'youth' ? 'Отрок' : 'Взрослый';
}

export function computeInbreedingCoeff(
  fatherId: string | null | undefined,
  motherId: string | null | undefined,
  genealogy: Readonly<Record<string, AncestorRecord>> | undefined,
): number {
  if (!fatherId || !motherId) return 0;
  if (fatherId === motherId) return 0.5;
  const f = genealogy?.[fatherId];
  const m = genealogy?.[motherId];
  if (!f || !m) return 0;
  if (f.parentIds.includes(motherId) || m.parentIds.includes(fatherId)) return 0.25;
  const fParents = new Set(f.parentIds);
  const sharedParents = m.parentIds.filter((p) => fParents.has(p)).length;
  if (sharedParents >= 2) return 0.25;
  if (sharedParents === 1) return 0.125;
  const collectGrand = (rec: AncestorRecord) => {
    const out = new Set<string>();
    for (const p of rec.parentIds) {
      for (const gp of genealogy?.[p]?.parentIds ?? []) out.add(gp);
    }
    return out;
  };
  const fGp = collectGrand(f);
  for (const gp of collectGrand(m)) {
    if (fGp.has(gp)) return 0.0625;
  }
  return 0;
}

export function isCommonerMarriageCandidate(v: Villager): boolean {
  return (
    !v.spouseId &&
    !v.isMercenary &&
    v.age >= SOCIAL_RULES.commonerMarriageMinAge &&
    v.age <= SOCIAL_RULES.commonerMarriageMaxAge &&
    (v.estate === 'friling' || v.estate === 'lat' || v.estate === 'ministerial')
  );
}

export function marryCommonersPair(
  settlement: SettlementState,
  partnerAId: string,
  partnerBId: string,
  dayNumber: number,
): SettlementState {
  const a = settlement.villagers.find((v) => v.id === partnerAId);
  const b = settlement.villagers.find((v) => v.id === partnerBId);
  if (!a || !b || a.id === b.id || a.gender === b.gender || a.spouseId || b.spouseId) return settlement;

  const sharedHome = a.homeId ?? b.homeId ?? null;
  const nextVillagers = settlement.villagers.map((v) => {
    if (v.id === a.id) return { ...v, spouseId: b.id, homeId: sharedHome ?? v.homeId };
    if (v.id === b.id) return { ...v, spouseId: a.id, homeId: sharedHome ?? v.homeId };
    return v;
  });
  const synced = reassignHomesAndSyncOccupants(nextVillagers, settlement.buildings);
  const score = Math.max(70, getRelationshipScore(settlement.relationships, a.id, b.id));
  const rels = setRelationshipEdge(settlement.relationships, a.id, b.id, score, dayNumber, 'spouse');

  const clans: Record<string, ClanRecord> = { ...(settlement.clans ?? {}) };
  for (const clanId of [a.clanId, b.clanId]) {
    if (clanId && clans[clanId]) {
      clans[clanId] = {
        ...clans[clanId],
        chronicle: [...clans[clanId].chronicle, `День ${dayNumber}: свадьба — ${a.name} и ${b.name} создали семью.`].slice(-12),
      };
    }
  }
  const genealogy = { ...(settlement.genealogy ?? {}) };
  if (genealogy[a.id]) genealogy[a.id] = { ...genealogy[a.id], spouseId: b.id };
  if (genealogy[b.id]) genealogy[b.id] = { ...genealogy[b.id], spouseId: a.id };

  const log: SettlementEventLogEntry = {
    id: `mar-com-${dayNumber}-${a.id}`,
    day: dayNumber,
    kind: 'feast',
    text: `Свадьба в общине: ${a.name} и ${b.name} сочетались браком.`,
  };
  return {
    ...settlement,
    villagers: synced.villagers,
    buildings: synced.buildings,
    relationships: rels,
    clans,
    genealogy,
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}

function getBestParentSkill(father: Villager, mother: Villager): SkillId {
  let best: SkillId = VILLAGER_ROLES[father.role].primarySkill;
  let maxVal = father.skills[best];
  for (const sk of SKILL_ORDER) {
    if (father.skills[sk] > maxVal) { best = sk; maxVal = father.skills[sk]; }
    if (mother.skills[sk] > maxVal) { best = sk; maxVal = mother.skills[sk]; }
  }
  return best;
}

export function spawnCommonerChild(
  settlement: SettlementState,
  mother: Villager,
  socialFather: Villager,
  biologicalFather: Villager,
  year: number,
  dayNumber: number,
  seed: number,
): { readonly settlement: SettlementState; readonly child: Villager } {
  const ord = nextVillagerOrdinal(settlement.villagers);
  const childId = `villager-${ord}`;
  const rng = createDeterministicRng(`birth:${seed}:${dayNumber}:${ord}`);
  const gender: 'male' | 'female' = rng() < 0.5 ? 'male' : 'female';
  const pool = gender === 'male' ? SAXON_MALE_NAMES : SAXON_FEMALE_NAMES;
  const name = pool[Math.floor(rng() * pool.length)] ?? (gender === 'male' ? 'Оттон' : 'Ида');

  const fGenes = biologicalFather.genes!;
  const mGenes = mother.genes!;
  const childGenes = inheritGenes(fGenes, mGenes, rng);
  const phenotype = resolvePhenotypeFromGenes(childGenes);
  const inbreedingCoeff = computeInbreedingCoeff(biologicalFather.id, mother.id, settlement.genealogy);

  const inheritedTraits: TraitId[] = [];
  const parentTraits = [...socialFather.traits, ...mother.traits].filter((t) => t !== 'inbred');
  if (parentTraits.length > 0) {
    const picked = parentTraits[Math.floor(rng() * parentTraits.length)];
    if (picked) inheritedTraits.push(picked);
  }
  if (inbreedingCoeff >= SOCIAL_RULES.inbreedingMinCoeffForTrait && rng() < SOCIAL_RULES.inbreedingTraitChance) {
    inheritedTraits.push('inbred');
  }

  const isBastard = biologicalFather.id !== socialFather.id;
  const baseApp = {
    skinTone: mother.appearance.skinTone,
    hairColor: phenotype.hairColor,
    tunicColor: APPEARANCE_PALETTES.tunicColors[ord % APPEARANCE_PALETTES.tunicColors.length],
    cloakColor: APPEARANCE_PALETTES.cloakColors[ord % APPEARANCE_PALETTES.cloakColors.length],
    headgear: 'none' as const,
    headgearColor: '#5c4b3b',
    hasBeard: false,
    beardStyle: (ord % 3) as 0 | 1 | 2,
    eyeColor: phenotype.eyeColor,
    build: phenotype.build,
  };
  const identity = createVillagerIdentityBundle(childId, gender, mother.estate, 'laborer', {
    farming: 0, craft: 0, hunting: 0, smithing: 0, combat: 0,
  }, baseApp, false);

  const child: Villager = {
    id: childId, name, gender, age: 0, estate: mother.estate, role: 'laborer',
    religion: socialFather.religion ?? mother.religion ?? getSettlementReligion(settlement),
    hasWarmClothes: true, homeId: mother.homeId, homeSlot: mother.homeSlot, traits: inheritedTraits,
    needs: { hunger: 90, warmth: 92, energy: 95, mood: 85 },
    ...identity,
    appearance: { ...identity.appearance, hairColor: phenotype.hairColor, eyeColor: phenotype.eyeColor, build: phenotype.build },
    x: mother.x, y: mother.y, targetX: mother.x, targetY: mother.y, facing: 1, walkPhase: 0,
    activity: 'idle', activityLabel: 'Младенец в семье', targetBuildingId: mother.homeId, isIndoors: mother.isIndoors,
    health: 100, equipment: createEmptyVillagerEquipment(), lowMoodDays: 0,
    squadId: null, isMercenary: false, mercenaryOrigin: null, mercenaryWagePerSeason: 0,
    clanId: socialFather.clanId ?? mother.clanId,
    fatherId: socialFather.id,
    motherId: mother.id,
    genes: childGenes,
    ...(isBastard ? { biologicalFatherId: biologicalFather.id, isBastard: true, isSecretBastard: true } : {}),
    ...(inbreedingCoeff > 0 ? { inbreedingCoeff } : {}),
    biography: [`Год ${year}: родился в семье ${socialFather.name} и ${mother.name}.`],
  };

  const synced = reassignHomesAndSyncOccupants([...settlement.villagers, child], settlement.buildings);
  const clans: Record<string, ClanRecord> = { ...(settlement.clans ?? {}) };
  if (child.clanId && clans[child.clanId]) {
    clans[child.clanId] = {
      ...clans[child.clanId],
      chronicle: [...clans[child.clanId].chronicle, `Год ${year}: родился ребёнок ${child.name} (родители: ${socialFather.name} и ${mother.name}).`].slice(-12),
    };
  }
  const genealogy = { ...(settlement.genealogy ?? {}) };
  genealogy[child.id] = {
    id: child.id, name: child.name, gender: child.gender, clanId: child.clanId ?? 'clan-1',
    birthYear: year, deathYear: null, deathCause: null,
    parentIds: [socialFather.id, mother.id], genes: childGenes,
    ...(isBastard ? { biologicalFatherId: biologicalFather.id, isBastard: true, isSecretBastard: true } : {}),
    ...(inbreedingCoeff > 0 ? { inbreedingCoeff } : {}),
  };

  const log: SettlementEventLogEntry = {
    id: `birth-${dayNumber}-${child.id}`, day: dayNumber, kind: 'feast',
    text: `В семье ${socialFather.name} и ${mother.name} родился ${gender === 'male' ? 'сын' : 'дочь'} ${child.name}!`,
  };
  let nextSettlement: SettlementState = {
    ...settlement, population: synced.villagers.length, villagers: synced.villagers, buildings: synced.buildings,
    clans, genealogy, eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
  if (inbreedingCoeff >= 0.125 && isBastard && getSettlementReligion(nextSettlement) === 'christian') {
    nextSettlement = inflictExcommunication(nextSettlement, dayNumber, year, `Греховный скандал в общине (${child.name})`);
  }
  return { child, settlement: nextSettlement };
}

export function ageVillagersByOneYear(
  settlement: SettlementState,
  year: number,
  dayNumber: number,
): SettlementState {
  const byId = new Map(settlement.villagers.map((v) => [v.id, v]));
  const logs: SettlementEventLogEntry[] = [];
  const nextVillagers = settlement.villagers.map((v) => {
    const nextAge = v.age + 1;
    let skills = v.skills;
    let bio = v.biography ?? [];
    let app = v.appearance;
    if (nextAge === 6) {
      const f = v.fatherId ? byId.get(v.fatherId) : undefined;
      const m = v.motherId ? byId.get(v.motherId) : undefined;
      const bestSk = f && m ? getBestParentSkill(f, m) : f ? VILLAGER_ROLES[f.role].primarySkill : 'farming';
      skills = { ...skills, [bestSk]: Math.min(10, skills[bestSk] + SOCIAL_RULES.youthSkillInheritBonus) };
      bio = [...bio.slice(-6), `Год ${year}: стал отроком (+${SOCIAL_RULES.youthSkillInheritBonus} к навыку от родителей).`];
    } else if (nextAge === 15) {
      app = { ...app, hasBeard: v.gender === 'male' && nextAge >= 18 };
      bio = [...bio.slice(-6), `Год ${year}: вступил во взрослую жизнь (15 лет).`];
      logs.push({ id: `adult-${dayNumber}-${v.id}`, day: dayNumber, kind: 'feast', text: `${v.name} достиг 15 лет и стал полноправным жителем.` });
    }
    return { ...v, age: nextAge, skills, appearance: app, biography: bio };
  });
  return {
    ...settlement,
    villagers: nextVillagers,
    eventLog: logs.length > 0 ? appendEventLogs(settlement.eventLog, logs) : settlement.eventLog,
  };
}

export function stepSocialAndFamiliesDaily(
  _map: unknown,
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  year: number,
  seed: number,
): SettlementState {
  let cur = stepSocialRelationshipsDaily(settlement, dayNumber, season);
  cur = stepRomanceAndInfidelityDaily(cur, dayNumber, seed);

  if (dayNumber > 0 && dayNumber % DAYS_PER_YEAR === 0) {
    cur = ageVillagersByOneYear(cur, year, dayNumber);
  }

  if (dayNumber > 0 && dayNumber % DAYS_PER_SEASON === 0) {
    const bachelors = cur.villagers.filter((v) => v.gender === 'male' && isCommonerMarriageCandidate(v));
    for (const m of bachelors) {
      const bride = cur.villagers.find(
        (w) =>
          w.gender === 'female' &&
          isCommonerMarriageCandidate(w) &&
          getRelationshipScore(cur.relationships, m.id, w.id) >= 60 &&
          computeInbreedingCoeff(m.fatherId, w.motherId, cur.genealogy) < 0.125,
      );
      if (bride) {
        cur = marryCommonersPair(cur, m.id, bride.id, dayNumber);
        break;
      }
    }

    const totalBeds = cur.buildings.reduce(
      (s, b) => s + (b.status === 'completed' ? BUILDINGS_CONFIG[b.typeId].housingCapacity : 0),
      0,
    );
    const freeBeds = totalBeds - cur.villagers.length;
    const avgHunger = cur.villagers.reduce((s, v) => s + v.needs.hunger, 0) / Math.max(1, cur.villagers.length);
    if (freeBeds > 0 && avgHunger >= 45 && cur.villagers.length < PRODUCTION_RULES.immigration.maxPopulationCap) {
      for (const wife of cur.villagers) {
        if (wife.gender !== 'female' || !wife.spouseId || wife.age < 18 || wife.age > 40) continue;
        const husband = cur.villagers.find((v) => v.id === wife.spouseId);
        if (!husband || !husband.genes || !wife.genes) continue;
        const childrenCount = cur.villagers.filter((c) => c.motherId === wife.id).length;
        if (childrenCount >= 4) continue;
        if ((hashGeneticsSeed(`fert:${seed}:${dayNumber}:${wife.id}`) % 5) !== 0) continue;
        const lover = wife.loverId ? cur.villagers.find((v) => v.id === wife.loverId) : undefined;
        const bioFather = lover && lover.genes && hashGeneticsSeed(`bio:${dayNumber}:${wife.id}`) % 2 === 0 ? lover : husband;
        cur = spawnCommonerChild(cur, wife, husband, bioFather, year, dayNumber, seed).settlement;
        break;
      }
    }
  }
  return cur;
}
