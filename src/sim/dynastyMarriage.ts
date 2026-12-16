import {
  DYNASTY_RULES,
  SAXON_CLAN_NAMES,
  SAXON_NOBLE_FEMALE_NAMES,
  type DynastyTraitId,
} from '../data/dynastyConfig';
import { APPEARANCE_PALETTES } from '../data/villagersConfig';
import { grantMarriageClaimChance } from './aiAlliances';
import { appendEventLogs } from './economyHelpers';
import {
  generateVillagerGenes,
  resolvePhenotypeFromGenes,
} from './genetics';
import type { SettlementState } from './settlement';
import {
  appendDynastyChronicle,
  nextDynastyRand,
  type DynastyActionResult,
  type DynastyMember,
  type DynastyState,
  type MarriageCandidate,
} from './dynastyTypes';

const POSITIVE_TRAITS: readonly DynastyTraitId[] = ['brave', 'thrifty', 'wise', 'noble_blood', 'charismatic'];
const COMMONER_TRAITS: readonly DynastyTraitId[] = ['thrifty', 'brave', 'stern'];

export function buildMarriageCandidates(
  dynasty: DynastyState,
  seed: number,
  seasonKey: number,
): { readonly candidates: readonly MarriageCandidate[]; readonly rngCounter: number } {
  let c = dynasty.rngCounter;
  const out: MarriageCandidate[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < DYNASTY_RULES.marriageCandidatesCount; i += 1) {
    const rName = nextDynastyRand(seed + seasonKey * 17, c); c = rName.nextCounter;
    let name = SAXON_NOBLE_FEMALE_NAMES[Math.floor(rName.value * SAXON_NOBLE_FEMALE_NAMES.length)] ?? 'Матильда';
    if (usedNames.has(name)) {
      name = SAXON_NOBLE_FEMALE_NAMES[(Math.floor(rName.value * 10) + i + 1) % SAXON_NOBLE_FEMALE_NAMES.length] ?? 'Ида';
    }
    usedNames.add(name);

    const rClan = nextDynastyRand(seed + i * 31, c); c = rClan.nextCounter;
    const isEqual = i < 2;
    const estate: MarriageCandidate['estate'] = isEqual ? 'edeling' : (rClan.value < 0.65 ? 'friling' : 'lat');
    const clanName = isEqual
      ? (SAXON_CLAN_NAMES[Math.floor(rClan.value * SAXON_CLAN_NAMES.length)] ?? 'фон Билунг')
      : 'из вольного двора';

    const rAge = nextDynastyRand(seed + i * 43, c); c = rAge.nextCounter;
    const age = 18 + Math.floor(rAge.value * 11);

    const rTrait1 = nextDynastyRand(seed + i * 59, c); c = rTrait1.nextCounter;
    const rTrait2 = nextDynastyRand(seed + i * 71, c); c = rTrait2.nextCounter;
    const pool = isEqual ? POSITIVE_TRAITS : COMMONER_TRAITS;
    const t1 = pool[Math.floor(rTrait1.value * pool.length)] ?? 'thrifty';
    const traits: DynastyTraitId[] = [t1];
    if (isEqual && rTrait2.value > 0.35) {
      const t2 = pool[(Math.floor(rTrait2.value * pool.length) + 1) % pool.length];
      if (t2 && t2 !== t1) traits.push(t2);
    }

    const rDowry = nextDynastyRand(seed + i * 97, c); c = rDowry.nextCounter;
    const dowryPfennigs = isEqual
      ? Math.round(
          DYNASTY_RULES.equalDowryMinPf +
            rDowry.value * (DYNASTY_RULES.equalDowryMaxPf - DYNASTY_RULES.equalDowryMinPf),
        )
      : 15 + Math.floor(rDowry.value * 25);
    const dowryLivestock: 'horse' | 'cow' | undefined =
      isEqual && rDowry.value > 0.68 ? 'horse' : isEqual && rDowry.value < 0.25 ? 'cow' : undefined;

    out.push({
      id: `cand-${seasonKey}-${i}-${c}`,
      name,
      clanName,
      age,
      estate,
      traits,
      dowryPfennigs,
      dowryLivestock,
      hairColor: APPEARANCE_PALETTES.hairColors[Math.floor(rTrait1.value * APPEARANCE_PALETTES.hairColors.length)] ?? '#7a5230',
      cloakColor: isEqual ? '#6b2c2a' : '#4a553c',
    });
  }
  return { candidates: out, rngCounter: c };
}

export function refreshDynastyCandidates(
  settlement: SettlementState,
  seed: number,
  seasonKey: number,
): SettlementState & { readonly dynasty: DynastyState } {
  const d = settlement.dynasty!;
  const built = buildMarriageCandidates(d, seed, seasonKey);
  return {
    ...settlement,
    dynasty: {
      ...d,
      candidates: built.candidates,
      candidatesGeneratedSeasonKey: seasonKey,
      rngCounter: built.rngCounter,
    },
  };
}

export function executeDynastyMarriage(
  settlement: SettlementState,
  candidateId: string,
  year: number,
  dayNumber: number,
): DynastyActionResult & { readonly settlement: SettlementState } {
  const d = settlement.dynasty;
  if (!d || d.extinct) return { ok: false, reason: 'Династия не активна', settlement };
  if (d.spouse?.alive) return { ok: false, reason: 'Правитель уже состоит в браке', settlement };
  if (d.ruler.age < DYNASTY_RULES.fertileMinAge) return { ok: false, reason: 'Правитель ещё не достиг 16 лет', settlement };

  const cand = d.candidates.find((item) => item.id === candidateId);
  if (!cand) return { ok: false, reason: 'Кандидатка не найдена', settlement };

  const isEqual = cand.estate === 'edeling';
  const weddingCostPf = isEqual ? DYNASTY_RULES.equalMarriageCostPf : 0;
  const weddingFoodKg = isEqual ? DYNASTY_RULES.equalMarriageCostFoodKg : 0;
  if (isEqual && settlement.resources.pfennigs < weddingCostPf) {
    return { ok: false, reason: `Для свадебного пира нужно ${weddingCostPf} пф.`, settlement };
  }
  const availFoodKg =
    settlement.resources.offal +
    settlement.resources.dairy +
    settlement.resources.meatFresh +
    settlement.resources.meatSalted +
    settlement.resources.flour +
    (settlement.seedReserveLocked
      ? Math.max(0, settlement.resources.grain - settlement.seedReserveKg)
      : settlement.resources.grain);
  if (isEqual && availFoodKg < weddingFoodKg) {
    return { ok: false, reason: `Для свадебного пира нужно ${weddingFoodKg} кг еды`, settlement };
  }

  const spouseId = `spouse-${dayNumber}-${d.rngCounter}`;
  const spouseGenes = generateVillagerGenes(`spouse:${spouseId}:${cand.name}`, { hairColor: cand.hairColor });
  const spouse: DynastyMember = {
    id: spouseId,
    name: cand.name,
    clanName: cand.clanName,
    gender: 'female',
    age: cand.age,
    estate: cand.estate,
    alive: true,
    relation: 'spouse',
    traits: cand.traits,
    stats: { combat: 1, craft: 2, farming: 2, diplomacy: isEqual ? 4 : 2, stewardship: isEqual ? 4 : 2 },
    mentorPath: null,
    mentorCompleted: true,
    illegitimate: false,
    inClergy: false,
    retinueCommander: false,
    hairColor: resolvePhenotypeFromGenes(spouseGenes).hairColor,
    tunicColor: isEqual ? '#7b302a' : '#5e503f',
    cloakColor: cand.cloakColor,
    hasBeard: false,
    clanId: d.ruler.clanId,
    genes: spouseGenes,
  };

  const extraNobility = cand.traits.includes('noble_blood') || cand.traits.includes('charismatic') ? 8 : 0;
  const nextPrestige = Math.max(
    0,
    d.prestige + (isEqual ? DYNASTY_RULES.equalMarriagePrestigeGain : -DYNASTY_RULES.mesalliancePrestigeLoss),
  );
  const nextNobility = Math.max(
    0,
    Math.min(
      100,
      d.nobilityRelations +
        (isEqual ? DYNASTY_RULES.equalMarriageNobilityGain + extraNobility : -DYNASTY_RULES.mesallianceNobilityLoss),
    ),
  );
  const alliedClans = isEqual && !d.alliedClans.includes(cand.clanName) ? [...d.alliedClans, cand.clanName] : d.alliedClans;

  const nextResources = {
    ...settlement.resources,
    pfennigs: Math.max(0, settlement.resources.pfennigs - weddingCostPf + cand.dowryPfennigs),
  };
  let foodLeft = weddingFoodKg;
  for (const fk of ['offal', 'dairy', 'meatFresh', 'meatSalted', 'flour', 'grain'] as const) {
    if (foodLeft <= 0) break;
    const avail =
      fk === 'grain' && settlement.seedReserveLocked
        ? Math.max(0, nextResources.grain - settlement.seedReserveKg)
        : nextResources[fk];
    const take = Math.min(avail, foodLeft);
    if (take > 0) {
      nextResources[fk] = Math.round((nextResources[fk] - take) * 100) / 100;
      foodLeft -= take;
    }
  }
  const nextLivestock = { ...settlement.livestock };
  if (cand.dowryLivestock === 'horse') nextLivestock.horse = (nextLivestock.horse ?? 0) + 1;
  if (cand.dowryLivestock === 'cow') nextLivestock.cow = (nextLivestock.cow ?? 0) + 1;

  const dowryText = cand.dowryLivestock
    ? `${cand.dowryPfennigs} пф. и ${cand.dowryLivestock === 'horse' ? 'конь' : 'корова'}`
    : `${cand.dowryPfennigs} пф.`;
  const text = isEqual
    ? `Равный брак: ${d.ruler.name} взял в жёны ${spouse.name} (${cand.clanName}). Пир −${weddingCostPf} пф./−${weddingFoodKg} кг, приданое +${dowryText}, Престиж +${DYNASTY_RULES.equalMarriagePrestigeGain}.`
    : `Мезальянс по Lex Saxonum: брак с ${spouse.name} (${cand.estate === 'friling' ? 'фрилинг' : 'лат'}). Престиж −${DYNASTY_RULES.mesalliancePrestigeLoss}, знать −${DYNASTY_RULES.mesallianceNobilityLoss}.`;

  const rulerStewBonus = isEqual && (cand.traits.includes('wise') || cand.traits.includes('thrifty')) ? 1 : 0;
  const rulerCombatBonus = isEqual && cand.traits.includes('brave') ? 1 : 0;
  const nextRuler =
    rulerStewBonus > 0 || rulerCombatBonus > 0
      ? {
          ...d.ruler,
          stats: {
            ...d.ruler.stats,
            stewardship: d.ruler.stats.stewardship + rulerStewBonus,
            combat: d.ruler.stats.combat + rulerCombatBonus,
          },
        }
      : d.ruler;

  const nextDynasty: DynastyState = {
    ...d,
    ruler: nextRuler,
    spouse,
    prestige: nextPrestige,
    peakPrestige: Math.max(d.peakPrestige, nextPrestige),
    nobilityRelations: nextNobility,
    alliedClans,
    candidates: d.candidates.filter((item) => item.id !== candidateId),
    chronicle: appendDynastyChronicle(d.chronicle, {
      id: `chr-mar-${dayNumber}-${d.rngCounter}`,
      year,
      day: dayNumber,
      kind: 'marriage',
      text,
    }),
  };

  const genealogy = settlement.genealogy ? { ...settlement.genealogy } : {};
  genealogy[spouse.id] = {
    id: spouse.id, name: spouse.name, gender: 'female', clanId: spouse.clanId ?? d.ruler.clanId ?? 'clan-dyn',
    birthYear: year - spouse.age, deathYear: null, deathCause: null, parentIds: [], genes: spouseGenes, spouseId: d.ruler.id,
  };
  if (genealogy[d.ruler.id]) genealogy[d.ruler.id] = { ...genealogy[d.ruler.id], spouseId: spouse.id };

  const marriedSettlement: SettlementState = {
    ...settlement,
    resources: nextResources,
    livestock: nextLivestock,
    genealogy: settlement.genealogy ? genealogy : settlement.genealogy,
    dynasty: nextDynasty,
    eventLog: appendEventLogs(settlement.eventLog, [
      { id: `dyn-mar-${dayNumber}`, day: dayNumber, kind: isEqual ? 'feast' : 'warning', text },
    ]),
  };
  return {
    ok: true,
    settlement: isEqual ? grantMarriageClaimChance(marriedSettlement, dayNumber + d.rngCounter, dayNumber) : marriedSettlement,
  };
}

export function marryVillageCommoner(
  settlement: SettlementState,
  villagerId: string,
  year: number,
  dayNumber: number,
): DynastyActionResult & { readonly settlement: SettlementState } {
  const d = settlement.dynasty;
  if (!d || d.extinct) return { ok: false, reason: 'Династия не активна', settlement };
  if (d.spouse?.alive) return { ok: false, reason: 'Правитель уже женат', settlement };
  if (d.ruler.age < DYNASTY_RULES.fertileMinAge) return { ok: false, reason: 'Правитель ещё не достиг 16 лет', settlement };

  const v = settlement.villagers.find(
    (item) => item.id === villagerId && item.gender === 'female' && (item.estate === 'friling' || item.estate === 'lat'),
  );
  if (!v) return { ok: false, reason: 'Подходящая жительница не найдена', settlement };

  const spouseGenes = v.genes ?? generateVillagerGenes(`spouse-vil:${v.id}`, { hairColor: v.appearance.hairColor });
  const spouse: DynastyMember = {
    id: `spouse-vil-${v.id}-${dayNumber}`,
    name: v.name,
    clanName: 'из общины',
    gender: 'female',
    age: Math.max(18, Math.min(38, Math.round(v.age))),
    estate: v.estate,
    alive: true,
    relation: 'spouse',
    traits: ['thrifty'],
    stats: { combat: 1, craft: Math.max(1, v.skills.craft), farming: Math.max(1, v.skills.farming), diplomacy: 1, stewardship: 2 },
    mentorPath: null,
    mentorCompleted: true,
    illegitimate: false,
    inClergy: false,
    retinueCommander: false,
    hairColor: v.appearance.hairColor,
    tunicColor: v.appearance.tunicColor,
    cloakColor: v.appearance.cloakColor,
    hasBeard: false,
    clanId: v.clanId ?? d.ruler.clanId,
    fatherId: v.fatherId ?? null,
    motherId: v.motherId ?? null,
    genes: spouseGenes,
  };

  const nextPrestige = Math.max(0, d.prestige - DYNASTY_RULES.mesalliancePrestigeLoss);
  const nextNobility = Math.max(0, d.nobilityRelations - DYNASTY_RULES.mesallianceNobilityLoss);
  const text = `Мезальянс с жительницей деревни: ${d.ruler.name} обвенчался с ${v.name}. Престиж −${DYNASTY_RULES.mesalliancePrestigeLoss}, отношения со знатью −${DYNASTY_RULES.mesallianceNobilityLoss}.`;

  const genealogy = settlement.genealogy ? { ...settlement.genealogy } : {};
  genealogy[spouse.id] = {
    id: spouse.id, name: spouse.name, gender: 'female', clanId: spouse.clanId ?? d.ruler.clanId ?? 'clan-dyn',
    birthYear: year - spouse.age, deathYear: null, deathCause: null,
    parentIds: [v.fatherId, v.motherId].filter((x): x is string => Boolean(x)), genes: spouseGenes, spouseId: d.ruler.id,
  };
  if (genealogy[d.ruler.id]) genealogy[d.ruler.id] = { ...genealogy[d.ruler.id], spouseId: spouse.id };

  return {
    ok: true,
    settlement: {
      ...settlement,
      genealogy: settlement.genealogy ? genealogy : settlement.genealogy,
      dynasty: {
        ...d,
        spouse,
        prestige: nextPrestige,
        nobilityRelations: nextNobility,
        chronicle: appendDynastyChronicle(d.chronicle, {
          id: `chr-mes-${dayNumber}-${d.rngCounter}`,
          year,
          day: dayNumber,
          kind: 'marriage',
          text,
        }),
      },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `dyn-mes-${dayNumber}`, day: dayNumber, kind: 'warning', text }]),
    },
  };
}

export { createChildMember } from './dynastyChildren';

