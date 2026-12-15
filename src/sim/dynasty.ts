import { CULTURES_CONFIG, type CultureId } from '../data/culturesConfig';
import {
  DYNASTY_RULES,
  MENTOR_PATHS,
  type MentorPathId,
} from '../data/dynastyConfig';
import { RELIGION_RULES } from '../data/religionConfig';
import { appendEventLogs, hasCompletedBuilding } from './economyHelpers';
import { buildMarriageCandidates } from './dynastyMarriage';
import {
  appendDynastyChronicle,
  getEligibleHeirs,
  getPrimaryHeir,
  nextDynastyRand,
  type DynastyActionResult,
  type DynastyMember,
  type DynastyState,
} from './dynastyTypes';
import type { SettlementState } from './settlement';

export * from './dynastyTypes';
export { executeDynastyMarriage, marryVillageCommoner, refreshDynastyCandidates } from './dynastyMarriage';
export { ageDynastyByOneYear, normalizeDynastyState, spawnDevHeirState, stepDynastyDaily } from './dynastyLifecycle';

export function createInitialDynasty(seed = 842, culture: CultureId = 'saxon'): DynastyState {
  let c = 1;
  const rName = nextDynastyRand(seed + 5, c); c = rName.nextCounter;
  const rClan = nextDynastyRand(seed + 19, c); c = rClan.nextCounter;
  const rAge = nextDynastyRand(seed + 37, c); c = rAge.nextCounter;
  const cCfg = CULTURES_CONFIG[culture];
  const houseName = cCfg.clanNames[Math.floor(rClan.value * cCfg.clanNames.length)] ?? cCfg.clanNames[0];
  const founderName = cCfg.nobleMaleNames[Math.floor(rName.value * cCfg.nobleMaleNames.length)] ?? cCfg.nobleMaleNames[0];
  const age =
    DYNASTY_RULES.founderMinAge +
    Math.floor(rAge.value * (DYNASTY_RULES.founderMaxAge - DYNASTY_RULES.founderMinAge + 1));

  const ruler: DynastyMember = {
    id: 'dyn-founder-1',
    name: founderName,
    clanName: houseName,
    gender: 'male',
    age,
    estate: 'edeling',
    alive: true,
    relation: 'ruler',
    traits: ['noble_blood', 'brave'],
    stats: { combat: 3, craft: 2, farming: 2, diplomacy: 3, stewardship: 3 },
    mentorPath: null,
    mentorCompleted: true,
    illegitimate: false,
    inClergy: false,
    retinueCommander: false,
    hairColor: '#5b3c24',
    tunicColor: '#5a2f26',
    cloakColor: '#7a2c24',
    hasBeard: true,
  };

  const base: DynastyState = {
    houseName,
    ruler,
    spouse: null,
    regent: null,
    children: [],
    relatives: [],
    prestige: DYNASTY_RULES.initialPrestige,
    nobilityRelations: DYNASTY_RULES.initialNobilityRelations,
    successionLaw: 'realteilung',
    alliedClans: [],
    candidates: [],
    candidatesGeneratedSeasonKey: 1,
    generation: 1,
    rulersCount: 1,
    peakPrestige: DYNASTY_RULES.initialPrestige,
    yearsRuled: 0,
    rngCounter: c,
    chronicle: [
      {
        id: 'chr-founding',
        year: 1,
        day: 1,
        kind: 'founding',
        text: `${founderName} ${houseName} (${age} л., ${cCfg.shortName}) основал двор со званием «${cCfg.titles.bauermeister}».`,
      },
    ],
    piety: RELIGION_RULES.initialPiety,
    excommunicated: false,
    extinct: false,
    extinctCause: null,
  };

  const built = buildMarriageCandidates(base, seed, 1);
  return { ...base, candidates: built.candidates, rngCounter: built.rngCounter };
}

export function assignChildMentor(
  settlement: SettlementState,
  childId: string,
  path: MentorPathId,
  year: number,
  dayNumber: number,
): DynastyActionResult & { readonly settlement: SettlementState } {
  const d = settlement.dynasty;
  if (!d || d.extinct) return { ok: false, reason: 'Династия не активна', settlement };
  const child = d.children.find((c) => c.id === childId && c.alive);
  if (!child) return { ok: false, reason: 'Ребёнок не найден', settlement };
  if (child.age < 6 || child.age >= 16) return { ok: false, reason: 'Воспитание доступно с 6 до 15 лет', settlement };
  if (child.inClergy) return { ok: false, reason: 'Уже направлен в клир', settlement };

  const meta = MENTOR_PATHS[path];
  const hasChurch =
    hasCompletedBuilding(settlement.buildings, 'church') ||
    hasCompletedBuilding(settlement.buildings, 'chapel') ||
    hasCompletedBuilding(settlement.buildings, 'sacred_grove');
  const needsFee =
    path === 'cleric' &&
    !hasChurch &&
    settlement.settlementTier < meta.freeFromTier &&
    child.mentorPath !== 'cleric';
  const fee = needsFee ? meta.costPfennigsIfLowTier : 0;
  if (fee > 0 && settlement.resources.pfennigs < fee) {
    return { ok: false, reason: `Нужно ${fee} пф. (или Часовня/Роща/Церковь) для обучения грамоте`, settlement };
  }

  const nextChildren = d.children.map((c) => (c.id === childId ? { ...c, mentorPath: path } : c));
  const text = `Наставник для ${child.name}: ${meta.label}${fee > 0 ? ` (−${fee} пф.)` : ''}.`;
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: fee > 0 ? { ...settlement.resources, pfennigs: settlement.resources.pfennigs - fee } : settlement.resources,
      dynasty: {
        ...d,
        children: nextChildren,
        chronicle: appendDynastyChronicle(d.chronicle, {
          id: `chr-mnt-${dayNumber}-${childId}`,
          year,
          day: dayNumber,
          kind: 'education',
          text,
        }),
      },
    },
  };
}

export function sendSonToClergy(
  settlement: SettlementState,
  childId: string,
  year: number,
  dayNumber: number,
): DynastyActionResult & { readonly settlement: SettlementState } {
  const d = settlement.dynasty;
  if (!d || d.extinct) return { ok: false, reason: 'Династия не активна', settlement };
  const child = d.children.find((c) => c.id === childId && c.alive);
  if (!child || child.gender !== 'male') return { ok: false, reason: 'Постриг доступен только сыновьям', settlement };
  if (child.mentorPath !== 'cleric') return { ok: false, reason: 'Сначала выберите путь «Священник / Грамота»', settlement };
  const primary = getPrimaryHeir(d);
  if (primary?.id === child.id) return { ok: false, reason: 'Нельзя постричь единственного/старшего наследника', settlement };
  if (child.inClergy) return { ok: false, reason: 'Сын уже в клире', settlement };

  const nextChildren = d.children.map((c) => (c.id === childId ? { ...c, inClergy: true } : c));
  const nextPrestige = d.prestige + 5;
  const text = `${child.name} принял постриг (в клир) и отказался от доли наследства (+5 Престижа).`;
  return {
    ok: true,
    settlement: {
      ...settlement,
      dynasty: {
        ...d,
        prestige: nextPrestige,
        peakPrestige: Math.max(d.peakPrestige, nextPrestige),
        children: nextChildren,
        chronicle: appendDynastyChronicle(d.chronicle, {
          id: `chr-clergy-${dayNumber}-${childId}`,
          year,
          day: dayNumber,
          kind: 'clergy',
          text,
        }),
      },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `dyn-clergy-${dayNumber}`, day: dayNumber, kind: 'feast', text }]),
    },
  };
}

export function triggerRulerSuccession(
  settlement: SettlementState,
  year: number,
  dayNumber: number,
  deathReason = 'умер от старости и недуга',
): SettlementState {
  const d = settlement.dynasty;
  if (!d || d.extinct) return settlement;

  const heirs = getEligibleHeirs(d);
  const primary = heirs[0] ?? null;

  if (!primary) {
    const cause = `Род ${d.houseName} пресёкся: ${d.ruler.name} ${deathReason}, не оставив законного наследника.`;
    return {
      ...settlement,
      dynasty: {
        ...d,
        ruler: { ...d.ruler, alive: false },
        extinct: true,
        extinctCause: cause,
        chronicle: appendDynastyChronicle(d.chronicle, {
          id: `chr-extinct-${dayNumber}`,
          year,
          day: dayNumber,
          kind: 'death',
          text: cause,
        }),
      },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `dyn-extinct-${dayNumber}`, day: dayNumber, kind: 'warning', text: cause }]),
    };
  }

  const youngerSons = d.children.filter(
    (c) => c.alive && c.gender === 'male' && !c.inClergy && c.id !== primary.id,
  );
  let treasury = settlement.resources.pfennigs;
  const isPrimogenitur = d.successionLaw === 'primogenitur';
  const commanderMode = d.nobilityRelations >= DYNASTY_RULES.retinueCommanderRelationThreshold;
  let totalSplitOut = 0;
  const nextRelatives: DynastyMember[] = [...d.relatives.filter((r) => r.alive && r.id !== primary.id)];

  for (const son of youngerSons) {
    if (isPrimogenitur) {
      nextRelatives.push({ ...son, relation: 'brother', retinueCommander: commanderMode });
    } else if (commanderMode) {
      nextRelatives.push({ ...son, relation: 'brother', retinueCommander: true });
    } else {
      const share = Math.round(treasury * DYNASTY_RULES.realteilungShareFraction);
      treasury = Math.max(0, treasury - share);
      totalSplitOut += share;
      nextRelatives.push({ ...son, relation: 'brother' });
    }
  }

  const prestigeDelta =
    (primary.illegitimate ? -DYNASTY_RULES.illegitimateInheritancePrestigePenalty : 0) +
    (primary.traits.includes('noble_blood') ? 5 : 0);
  const nextPrestige = Math.max(0, d.prestige + prestigeDelta);

  const needsRegent = primary.age < 16;
  const regent: DynastyMember | null = needsRegent
    ? d.spouse?.alive
      ? { ...d.spouse, relation: 'regent' }
      : {
          id: `regent-${dayNumber}`,
          name: 'Старший Эделинг',
          clanName: d.houseName,
          gender: 'male',
          age: 48,
          estate: 'edeling',
          alive: true,
          relation: 'regent',
          traits: ['stern'],
          stats: { combat: 3, craft: 2, farming: 2, diplomacy: 3, stewardship: 3 },
          mentorPath: null,
          mentorCompleted: true,
          illegitimate: false,
          inClergy: false,
          retinueCommander: false,
          hairColor: '#9b968e',
          tunicColor: '#4b3b2c',
          cloakColor: '#5c3c28',
          hasBeard: true,
        }
    : null;

  const nextRuler: DynastyMember = { ...primary, relation: 'ruler' };
  const splitNote =
    youngerSons.length === 0
      ? ''
      : isPrimogenitur
        ? ' По закону первородства (Primogenitur) казна сохранена неделимой.'
        : commanderMode
          ? ` Младшие сыновья (${youngerSons.length}) стали командирами дружины.`
          : ` По Realteilung младшим сыновьям выплачено ${totalSplitOut} пф.`;
  const regentNote = regent ? ` Регент до 16-летия: ${regent.name}.` : '';
  const text = `${d.ruler.name} ${deathReason}. Наследник ${nextRuler.name} (${nextRuler.age} л.) принял власть.${regentNote}${splitNote}`;

  const genealogy = settlement.genealogy ? { ...settlement.genealogy } : undefined;
  if (genealogy && genealogy[d.ruler.id]) {
    genealogy[d.ruler.id] = { ...genealogy[d.ruler.id], deathYear: year, deathCause: deathReason };
  }
  return {
    ...settlement,
    ...(genealogy ? { genealogy } : {}),
    resources: { ...settlement.resources, pfennigs: treasury },
    dynasty: {
      ...d,
      ruler: nextRuler,
      spouse: null,
      regent,
      children: [],
      relatives: nextRelatives,
      prestige: nextPrestige,
      peakPrestige: Math.max(d.peakPrestige, nextPrestige),
      generation: d.generation + 1,
      rulersCount: d.rulersCount + 1,
      piety: RELIGION_RULES.initialPiety,
      excommunicated: false,
      chronicle: appendDynastyChronicle(d.chronicle, {
        id: `chr-succ-${dayNumber}-${d.rulersCount}`,
        year,
        day: dayNumber,
        kind: 'succession',
        text,
      }),
    },
    eventLog: appendEventLogs(settlement.eventLog, [{ id: `dyn-succ-${dayNumber}`, day: dayNumber, kind: 'warning', text }]),
  };
}
