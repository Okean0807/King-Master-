import type { VillagerGenes } from '../data/geneticsConfig';
import { VILLAGER_ROLES } from '../data/villagersConfig';
import type { DynastyMember, DynastyState } from './dynastyTypes';
import {
  generateVillagerGenes,
  hashGeneticsSeed,
  isValidVillagerGenes,
  resolvePhenotypeFromGenes,
} from './genetics';
import {
  buildAncestorLineage,
  createClanForSeed,
  type AncestorRecord,
  type ClanId,
  type ClanRecord,
  type PersonId,
} from './geneticsLineage';
import type { SettlementState } from './settlement';
import { initializeStartingRelationships } from './relationships';
import type { Villager } from './villagers';

export type { AncestorRecord, ClanId, ClanRecord, PersonId };

export function applyGeneticsToVillager(
  v: Villager,
  clanId: ClanId,
  fatherId: PersonId | null,
  motherId: PersonId | null,
  genes: VillagerGenes,
): Villager {
  const phenotype = resolvePhenotypeFromGenes(genes);
  return {
    ...v,
    clanId,
    fatherId,
    motherId,
    genes,
    appearance: {
      ...v.appearance,
      hairColor: phenotype.hairColor,
      eyeColor: phenotype.eyeColor,
      build: phenotype.build,
    },
  };
}

export function attachVillagersGenetics(
  existingClans: Readonly<Record<ClanId, ClanRecord>>,
  existingGenealogy: Readonly<Record<PersonId, AncestorRecord>>,
  villagers: readonly Villager[],
  seed: number,
  dayNumber = 1,
): {
  readonly villagers: readonly Villager[];
  readonly clans: Record<ClanId, ClanRecord>;
  readonly genealogy: Record<PersonId, AncestorRecord>;
} {
  const clans: Record<ClanId, ClanRecord> = { ...existingClans };
  const genealogy: Record<PersonId, AncestorRecord> = { ...existingGenealogy };
  const clanPool: ClanRecord[] = Object.values(clans);

  const updated = villagers.map((v, idx) => {
    if (v.clanId && clans[v.clanId] && isValidVillagerGenes(v.genes) && genealogy[v.id]) {
      return v;
    }
    const seedKey = `${seed}:${v.id}:${v.name}`;
    let clan: ClanRecord;
    if (v.clanId && clans[v.clanId]) {
      clan = clans[v.clanId];
    } else if (clanPool.length >= 4 && !v.isMercenary && !(v.perks?.includes('deserter')) && idx % 3 === 0) {
      clan = clanPool[(hashGeneticsSeed(seedKey) + idx) % clanPool.length];
    } else {
      const originLabel = v.isMercenary ? 'Служба по найму' : v.perks?.includes('deserter') ? 'Порубежье Саксонии' : undefined;
      clan = createClanForSeed(seedKey, idx, undefined, originLabel);
      if (clans[clan.id]) {
        clan = { ...clan, id: `${clan.id}-${idx}` };
      }
      clans[clan.id] = clan;
      clanPool.push(clan);
    }

    const baseGenes = isValidVillagerGenes(v.genes)
      ? v.genes
      : generateVillagerGenes(seedKey, {
          build: v.appearance.build,
          hairColor: v.appearance.hairColor,
          eyeColor: v.appearance.eyeColor,
          dominantSkill: VILLAGER_ROLES[v.role].primarySkill,
        });
    const lineage = buildAncestorLineage(
      v.id,
      v.name,
      v.gender,
      v.age,
      clan.id,
      clan.name,
      seedKey,
      baseGenes,
    );
    Object.assign(genealogy, lineage.records);
    genealogy[v.id] = {
      ...lineage.records[v.id],
      nickname: v.nickname ?? null,
    };
    if (dayNumber > 1 && !clan.chronicle.some((line) => line.includes(v.name))) {
      clans[clan.id] = {
        ...clan,
        chronicle: [
          ...clan.chronicle,
          `День ${dayNumber}: ${v.name} пришёл в поселение.`,
        ].slice(-12),
      };
    }
    return applyGeneticsToVillager(v, clan.id, lineage.fatherId, lineage.motherId, lineage.genes);
  });

  return { villagers: updated, clans, genealogy };
}

function attachDynastyGenetics(
  clans: Record<ClanId, ClanRecord>,
  genealogy: Record<PersonId, AncestorRecord>,
  dynasty: DynastyState | undefined,
  seed: number,
): DynastyState | undefined {
  if (!dynasty) return dynasty;
  const houseClan =
    Object.values(clans).find((c) => c.name === dynasty.houseName) ??
    createClanForSeed(`${seed}:dynasty:${dynasty.houseName}`, 0, dynasty.houseName, 'Саксонская вотчина');
  clans[houseClan.id] = houseClan;

  const ensureMember = (m: DynastyMember, clanId: ClanId, parentIds: readonly PersonId[]): DynastyMember => {
    const genes = isValidVillagerGenes(m.genes)
      ? m.genes
      : generateVillagerGenes(`dyn:${seed}:${m.id}`, { hairColor: m.hairColor });
    const lineage = !genealogy[m.id]
      ? buildAncestorLineage(m.id, m.name, m.gender, m.age, clanId, houseClan.name, `${seed}:${m.id}`, genes)
      : null;
    if (lineage) {
      Object.assign(genealogy, lineage.records);
      genealogy[m.id] = {
        ...lineage.records[m.id],
        parentIds: parentIds.length > 0 ? parentIds : lineage.records[m.id].parentIds,
      };
    }
    return {
      ...m,
      clanId,
      fatherId: parentIds[0] ?? m.fatherId ?? lineage?.fatherId ?? null,
      motherId: parentIds[1] ?? m.motherId ?? lineage?.motherId ?? null,
      genes,
      hairColor: resolvePhenotypeFromGenes(genes).hairColor,
    };
  };

  const ruler = ensureMember(dynasty.ruler, houseClan.id, []);
  const spouse = dynasty.spouse ? ensureMember(dynasty.spouse, dynasty.spouse.clanId ?? houseClan.id, []) : null;
  const children = dynasty.children.map((ch) =>
    ensureMember(ch, houseClan.id, spouse ? [ruler.id, spouse.id] : [ruler.id]),
  );
  return { ...dynasty, ruler, spouse, children };
}

export function initializeSettlementGenetics(
  settlement: SettlementState,
  mapSeed: number,
): SettlementState {
  const res = attachVillagersGenetics(
    settlement.clans ?? {},
    settlement.genealogy ?? {},
    settlement.villagers,
    mapSeed,
    1,
  );
  const dynasty = attachDynastyGenetics(res.clans, res.genealogy, settlement.dynasty, mapSeed);
  return {
    ...settlement,
    villagers: res.villagers,
    dynasty,
    clans: res.clans,
    genealogy: res.genealogy,
  };
}

export function appendClanChronicleAndDeath(
  settlement: SettlementState,
  villager: Villager,
  chronicleLine: string,
  deathInfo?: { readonly dayNumber: number; readonly cause: string },
): SettlementState {
  const clans = settlement.clans ? { ...settlement.clans } : {};
  const genealogy = settlement.genealogy ? { ...settlement.genealogy } : {};

  if (villager.clanId && clans[villager.clanId]) {
    const c = clans[villager.clanId];
    clans[villager.clanId] = {
      ...c,
      chronicle: [...c.chronicle, chronicleLine].slice(-12),
    };
  }
  if (deathInfo && genealogy[villager.id]) {
    const rec = genealogy[villager.id];
    const deathYear = Math.max(1, Math.floor((deathInfo.dayNumber - 1) / 180) + 1);
    genealogy[villager.id] = {
      ...rec,
      deathYear,
      deathCause: deathInfo.cause,
      nickname: villager.nickname ?? rec.nickname ?? null,
      spouseId: villager.spouseId ?? rec.spouseId ?? null,
      ...(villager.biologicalFatherId ? { biologicalFatherId: villager.biologicalFatherId } : {}),
      ...(villager.isBastard !== undefined ? { isBastard: villager.isBastard } : {}),
      ...(villager.isSecretBastard !== undefined ? { isSecretBastard: villager.isSecretBastard } : {}),
      ...(villager.inbreedingCoeff !== undefined ? { inbreedingCoeff: villager.inbreedingCoeff } : {}),
    };
  }
  return { ...settlement, clans, genealogy };
}

export function normalizeSettlementGenetics(
  settlement: SettlementState,
  rawClans: unknown,
  rawGenealogy: unknown,
  mapSeed: number,
): SettlementState {
  const clans: Record<ClanId, ClanRecord> = {};
  if (rawClans && typeof rawClans === 'object' && !Array.isArray(rawClans)) {
    for (const [k, v] of Object.entries(rawClans as Record<string, unknown>)) {
      if (v && typeof v === 'object' && typeof (v as ClanRecord).name === 'string') {
        clans[k] = v as ClanRecord;
      }
    }
  }
  const genealogy: Record<PersonId, AncestorRecord> = {};
  if (rawGenealogy && typeof rawGenealogy === 'object' && !Array.isArray(rawGenealogy)) {
    for (const [k, v] of Object.entries(rawGenealogy as Record<string, unknown>)) {
      if (
        v &&
        typeof v === 'object' &&
        typeof (v as AncestorRecord).name === 'string' &&
        isValidVillagerGenes((v as AncestorRecord).genes)
      ) {
        genealogy[k] = v as AncestorRecord;
      }
    }
  }
  const withGen = initializeSettlementGenetics({ ...settlement, clans, genealogy }, mapSeed);
  return withGen.relationships
    ? withGen
    : { ...withGen, relationships: initializeStartingRelationships(withGen.villagers, mapSeed) };
}

export function syncSettlementNewcomerGenetics(
  settlement: SettlementState,
  mapSeed: number,
  dayNumber: number,
): SettlementState {
  const res = attachVillagersGenetics(
    settlement.clans ?? {},
    settlement.genealogy ?? {},
    settlement.villagers,
    mapSeed,
    dayNumber,
  );
  return { ...settlement, villagers: res.villagers, clans: res.clans, genealogy: res.genealogy };
}

export function recordClanBatchEvents(
  settlement: SettlementState,
  entries: ReadonlyArray<{
    readonly villager: Villager;
    readonly line: string;
    readonly deathInfo?: { readonly dayNumber: number; readonly cause: string };
  }>,
): SettlementState {
  let cur = settlement;
  for (const item of entries) {
    cur = appendClanChronicleAndDeath(cur, item.villager, item.line, item.deathInfo);
  }
  return cur;
}
