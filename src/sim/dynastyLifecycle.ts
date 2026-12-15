import { DYNASTY_RULES, type DynastyTraitId } from '../data/dynastyConfig';
import { RELIGION_RULES } from '../data/religionConfig';
import { DAYS_PER_SEASON, DAYS_PER_YEAR, type SeasonId } from '../data/worldConfig';
import { appendEventLogs } from './economyHelpers';
import { buildMarriageCandidates, createChildMember } from './dynastyMarriage';
import {
  appendDynastyChronicle,
  nextDynastyRand,
  type DynastyMember,
  type DynastyState,
} from './dynastyTypes';
import type { SettlementState } from './settlement';
import { createInitialDynasty, triggerRulerSuccession } from './dynasty';
import type { AncestorRecord } from './geneticsRegistry';

function graduateChildAt16(
  child: DynastyMember,
  seed: number,
  counter: number,
): { readonly child: DynastyMember; readonly rngCounter: number } {
  if (child.mentorCompleted || child.age < 16) return { child, rngCounter: counter };
  const path = child.mentorPath ?? 'master';
  const r = nextDynastyRand(seed + 77, counter);
  const nextStats = { ...child.stats };
  const traits = [...child.traits];
  const pushTrait = (t: DynastyTraitId) => { if (!traits.includes(t)) traits.push(t); };

  if (path === 'voevoda') {
    nextStats.combat = Math.min(10, nextStats.combat + 3);
    pushTrait(r.value < 0.55 ? 'brave' : 'stern');
  } else if (path === 'master') {
    nextStats.craft = Math.min(10, nextStats.craft + 2);
    nextStats.farming = Math.min(10, nextStats.farming + 2);
    pushTrait('thrifty');
  } else {
    nextStats.diplomacy = Math.min(10, nextStats.diplomacy + 3);
    nextStats.stewardship = Math.min(10, nextStats.stewardship + 3);
    pushTrait('wise');
  }

  return {
    child: { ...child, stats: nextStats, traits, mentorCompleted: true, hasBeard: child.gender === 'male' },
    rngCounter: r.nextCounter,
  };
}

export function ageDynastyByOneYear(
  settlement: SettlementState,
  seed: number,
  year: number,
  dayNumber: number,
  season: SeasonId,
): SettlementState {
  const d = settlement.dynasty;
  if (!d || d.extinct) return settlement;

  let counter = d.rngCounter;
  let chronicle = d.chronicle;
  const logs: { id: string; day: number; kind: 'feast' | 'warning'; text: string }[] = [];

  const agedRuler: DynastyMember = { ...d.ruler, age: d.ruler.age + 1 };
  let agedSpouse: DynastyMember | null = d.spouse?.alive ? { ...d.spouse, age: d.spouse.age + 1 } : d.spouse;
  let agedRegent: DynastyMember | null = d.regent?.alive ? { ...d.regent, age: d.regent.age + 1 } : null;

  if (agedRegent && agedRuler.age >= 16) {
    const t = `${agedRuler.name} достиг совершеннолетия (16 лет): регентство ${agedRegent.name} завершено.`;
    chronicle = appendDynastyChronicle(chronicle, { id: `chr-reg-end-${dayNumber}`, year, day: dayNumber, kind: 'succession', text: t });
    agedRegent = null;
  }

  const coldOrHungry =
    (settlement.lastDailySummary?.foodDeficitKg ?? 0) > 0 || (settlement.lastDailySummary?.firewoodDeficitKg ?? 0) > 0;
  const nextChildren: DynastyMember[] = [];
  for (const child of d.children) {
    if (!child.alive) { nextChildren.push(child); continue; }
    let nextChild: DynastyMember = { ...child, age: child.age + 1 };
    if (nextChild.age <= 5 && season === 'winter' && coldOrHungry) {
      const rMort = nextDynastyRand(seed + dayNumber + nextChild.age, counter); counter = rMort.nextCounter;
      if (rMort.value < DYNASTY_RULES.infantWinterFamineDeathChance) {
        nextChild = { ...nextChild, alive: false };
        const t = `Младенец ${nextChild.name} не пережил голодную и холодную зиму.`;
        chronicle = appendDynastyChronicle(chronicle, { id: `chr-inf-${dayNumber}-${nextChild.id}`, year, day: dayNumber, kind: 'death', text: t });
        logs.push({ id: `dyn-inf-${dayNumber}-${nextChild.id}`, day: dayNumber, kind: 'warning', text: t });
        nextChildren.push(nextChild);
        continue;
      }
    }
    if (nextChild.age === 16 && !nextChild.mentorCompleted) {
      const grad = graduateChildAt16(nextChild, seed + dayNumber, counter);
      nextChild = grad.child;
      counter = grad.rngCounter;
      const t = `${nextChild.name} достиг 16 лет и завершил воспитание.`;
      chronicle = appendDynastyChronicle(chronicle, { id: `chr-grad-${dayNumber}-${nextChild.id}`, year, day: dayNumber, kind: 'education', text: t });
    }
    nextChildren.push(nextChild);
  }

  if (
    agedSpouse?.alive &&
    agedRuler.age >= DYNASTY_RULES.fertileMinAge &&
    agedSpouse.age >= DYNASTY_RULES.fertileMinAge &&
    agedSpouse.age <= DYNASTY_RULES.fertileMaxAge &&
    nextChildren.filter((c) => c.alive).length < DYNASTY_RULES.maxChildrenPerRuler
  ) {
    const rBirth = nextDynastyRand(seed + year * 53 + dayNumber, counter); counter = rBirth.nextCounter;
    if (rBirth.value < DYNASTY_RULES.annualBirthChance) {
      const born = createChildMember({ ...d, ruler: agedRuler, spouse: agedSpouse, children: nextChildren, rngCounter: counter }, seed + dayNumber);
      counter = born.rngCounter;
      nextChildren.push(born.child);
      const t = `В роду ${d.houseName} родился ${born.child.gender === 'male' ? 'сын' : 'дочь'} — ${born.child.name}${born.child.illegitimate ? ' (неполнородный)' : ''}.`;
      chronicle = appendDynastyChronicle(chronicle, { id: `chr-birth-${dayNumber}-${born.child.id}`, year, day: dayNumber, kind: 'birth', text: t });
      logs.push({ id: `dyn-birth-${dayNumber}-${born.child.id}`, day: dayNumber, kind: 'feast', text: t });
    }
  }

  if (agedSpouse?.alive && agedSpouse.age > 60) {
    const rSp = nextDynastyRand(seed + dayNumber * 3, counter); counter = rSp.nextCounter;
    const chance = DYNASTY_RULES.elderBaseSeasonalDeathChance + (agedSpouse.age - 60) * DYNASTY_RULES.elderPerYearOver60DeathStep;
    if (rSp.value < chance) {
      const t = `Супруга ${agedSpouse.name} скончалась в возрасте ${agedSpouse.age} лет. Правитель овдовел.`;
      chronicle = appendDynastyChronicle(chronicle, { id: `chr-widow-${dayNumber}`, year, day: dayNumber, kind: 'death', text: t });
      agedSpouse = null;
    }
  }

  const nextRelatives = d.relatives.map((r) => (r.alive ? { ...r, age: r.age + 1 } : r));
  const nextGenealogy: Record<string, AncestorRecord> = settlement.genealogy ? { ...settlement.genealogy } : {};
  for (const ch of nextChildren) {
    if (ch.genes && !nextGenealogy[ch.id]) {
      nextGenealogy[ch.id] = {
        id: ch.id,
        name: ch.name,
        gender: ch.gender,
        clanId: ch.clanId ?? d.ruler.clanId ?? 'clan-dyn',
        birthYear: year,
        deathYear: null,
        deathCause: null,
        parentIds: [ch.fatherId, ch.motherId].filter((x): x is string => Boolean(x)),
        genes: ch.genes,
      };
    }
  }
  let updated: SettlementState = {
    ...settlement,
    genealogy: settlement.genealogy ? nextGenealogy : settlement.genealogy,
    dynasty: {
      ...d,
      ruler: agedRuler,
      spouse: agedSpouse,
      regent: agedRegent,
      children: nextChildren,
      relatives: nextRelatives,
      yearsRuled: d.yearsRuled + 1,
      rngCounter: counter,
      chronicle,
    },
    eventLog: logs.length > 0 ? appendEventLogs(settlement.eventLog, logs) : settlement.eventLog,
  };

  if (agedRuler.age > 60) {
    const rDeath = nextDynastyRand(seed + dayNumber * 7, counter);
    const sickBonus = agedRuler.traits.includes('sickly') ? 0.08 : 0;
    const chance = Math.min(0.85, DYNASTY_RULES.elderBaseSeasonalDeathChance + (agedRuler.age - 60) * DYNASTY_RULES.elderPerYearOver60DeathStep + sickBonus);
    if (rDeath.value < chance) {
      updated = triggerRulerSuccession(updated, year, dayNumber, `скончался в старости (${agedRuler.age} л.)`);
    }
  }
  return updated;
}

export function stepDynastyDaily(
  settlement: SettlementState,
  seed: number,
  season: SeasonId,
  dayNumber: number,
): SettlementState {
  const d = settlement.dynasty;
  if (!d || d.extinct) return settlement;

  let next = settlement;
  const year = Math.floor((dayNumber - 1) / DAYS_PER_YEAR) + 1;
  const isSeasonEnd = dayNumber > 0 && dayNumber % DAYS_PER_SEASON === 0;
  const isYearEnd = dayNumber > 0 && dayNumber % DAYS_PER_YEAR === 0;

  if (isYearEnd) {
    next = ageDynastyByOneYear(next, seed, year, dayNumber, season);
  }

  const cur = next.dynasty;
  if (isSeasonEnd && cur && !cur.extinct) {
    const seasonKey = Math.floor(dayNumber / DAYS_PER_SEASON) + 1;
    const built = buildMarriageCandidates(cur, seed, seasonKey);
    let updatedDynasty: DynastyState = {
      ...cur,
      candidates: built.candidates,
      candidatesGeneratedSeasonKey: seasonKey,
      rngCounter: built.rngCounter,
    };
    next = { ...next, dynasty: updatedDynasty };
    if (!isYearEnd && updatedDynasty.ruler.age > 60) {
      const r = nextDynastyRand(seed + dayNumber * 11, updatedDynasty.rngCounter);
      const chance = Math.min(0.65, DYNASTY_RULES.elderBaseSeasonalDeathChance + (updatedDynasty.ruler.age - 60) * DYNASTY_RULES.elderPerYearOver60DeathStep);
      updatedDynasty = { ...updatedDynasty, rngCounter: r.nextCounter };
      next = { ...next, dynasty: updatedDynasty };
      if (r.value < chance) {
        next = triggerRulerSuccession(next, year, dayNumber, `угас в преклонных летах (${updatedDynasty.ruler.age} л.)`);
      }
    }
  }
  return next;
}

export function spawnDevHeirState(settlement: SettlementState, seed: number, year: number, dayNumber: number): SettlementState {
  const d = settlement.dynasty;
  if (!d || d.extinct) return settlement;
  const born = createChildMember(d, seed + dayNumber + 99, true);
  const text = `[DEV] Родился наследник ${born.child.name} (сын, 0 лет).`;
  return {
    ...settlement,
    dynasty: {
      ...d,
      children: [...d.children, born.child],
      rngCounter: born.rngCounter,
      chronicle: appendDynastyChronicle(d.chronicle, { id: `chr-dev-heir-${dayNumber}-${born.rngCounter}`, year, day: dayNumber, kind: 'birth', text }),
    },
  };
}

export function normalizeDynastyState(raw: unknown, seed: number): DynastyState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return createInitialDynasty(seed);
  const r = raw as Partial<DynastyState>;
  if (!r.ruler || typeof r.ruler !== 'object' || typeof r.ruler.name !== 'string') return createInitialDynasty(seed);
  const fallback = createInitialDynasty(seed);
  return {
    houseName: typeof r.houseName === 'string' && r.houseName ? r.houseName : fallback.houseName,
    ruler: r.ruler,
    spouse: r.spouse && typeof r.spouse === 'object' ? r.spouse : null,
    regent: r.regent && typeof r.regent === 'object' ? r.regent : null,
    children: Array.isArray(r.children) ? r.children : [],
    relatives: Array.isArray(r.relatives) ? r.relatives : [],
    prestige: typeof r.prestige === 'number' && Number.isFinite(r.prestige) ? Math.max(0, r.prestige) : fallback.prestige,
    nobilityRelations: typeof r.nobilityRelations === 'number' && Number.isFinite(r.nobilityRelations) ? Math.max(0, Math.min(100, r.nobilityRelations)) : fallback.nobilityRelations,
    successionLaw: r.successionLaw === 'primogenitur' ? 'primogenitur' : 'realteilung',
    alliedClans: Array.isArray(r.alliedClans) ? r.alliedClans.filter((x): x is string => typeof x === 'string') : [],
    candidates: Array.isArray(r.candidates) ? r.candidates : fallback.candidates,
    candidatesGeneratedSeasonKey: typeof r.candidatesGeneratedSeasonKey === 'number' ? r.candidatesGeneratedSeasonKey : 1,
    generation: typeof r.generation === 'number' && r.generation >= 1 ? Math.floor(r.generation) : 1,
    rulersCount: typeof r.rulersCount === 'number' && r.rulersCount >= 1 ? Math.floor(r.rulersCount) : 1,
    peakPrestige: typeof r.peakPrestige === 'number' && Number.isFinite(r.peakPrestige) ? Math.max(0, r.peakPrestige) : fallback.prestige,
    yearsRuled: typeof r.yearsRuled === 'number' && Number.isFinite(r.yearsRuled) ? Math.max(0, Math.floor(r.yearsRuled)) : 0,
    rngCounter: typeof r.rngCounter === 'number' && Number.isFinite(r.rngCounter) ? Math.max(1, Math.floor(r.rngCounter)) : 10,
    chronicle: Array.isArray(r.chronicle) ? r.chronicle : fallback.chronicle,
    piety: typeof r.piety === 'number' && Number.isFinite(r.piety) ? Math.max(RELIGION_RULES.minPiety, Math.min(RELIGION_RULES.maxPiety, Math.round(r.piety))) : RELIGION_RULES.initialPiety,
    excommunicated: Boolean(r.excommunicated),
    extinct: Boolean(r.extinct),
    extinctCause: typeof r.extinctCause === 'string' ? r.extinctCause : null,
  };
}
