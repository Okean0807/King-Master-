import type { CultureId } from '../data/culturesConfig';
import { createEmptyVillagerEquipment } from '../data/equipmentConfig';
import { FACTION_LABELS_SHORT, PRISONER_RULES } from '../data/expeditionBattleConfig';
import type { SaxonyFactionId } from '../data/saxonyMapConfig';
import { APPEARANCE_PALETTES } from '../data/villagersConfig';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs, round2 } from './economyHelpers';
import type { WorldMap } from './mapGen';
import { nextVillagerOrdinal } from './progression';
import { getSettlementReligion } from './religion';
import type { SettlementState } from './settlement';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';
import { createInitialWorldMapState } from './worldTick';

export interface PrisonerRecord {
  readonly id: string;
  readonly name: string;
  readonly culture: CultureId;
  readonly faction: SaxonyFactionId;
  readonly combatSkill: number;
  readonly isNoble: boolean;
  readonly capturedDay: number;
  readonly estimatedRansomPf: number;
  readonly sourceNodeName: string;
}

export interface PrisonerActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly summary?: string;
  readonly settlement: SettlementState;
}

const CAPTIVE_NAMES: Record<CultureId, readonly string[]> = {
  saxon: ['Адальберт', 'Бруно', 'Вольфрам', 'Дитрих', 'Эгберт', 'Зигфрид'],
  dane: ['Хальвдан', 'Рольф', 'Торстейн', 'Свен', 'Кнут', 'Бьёрн'],
  slav: ['Ратибор', 'Мстивой', 'Богуслав', 'Драгомир', 'Любомир', 'Яромир'],
  frank: ['Лотарь', 'Карломан', 'Пипин', 'Готфрид', 'Теодерик', 'Бернар'],
};

export function factionToCulture(faction: SaxonyFactionId): CultureId {
  if (faction === 'danes') return 'dane';
  if (faction === 'slavs') return 'slav';
  if (faction === 'franks') return 'frank';
  return 'saxon';
}

export function createPrisonerRecord(
  id: string,
  faction: SaxonyFactionId,
  combatSkill: number,
  isNoble: boolean,
  capturedDay: number,
  sourceNodeName: string,
  idx: number,
): PrisonerRecord {
  const culture = factionToCulture(faction);
  const pool = CAPTIVE_NAMES[culture];
  const name = pool[idx % pool.length] ?? 'Пленник';
  const estimatedRansomPf = isNoble
    ? PRISONER_RULES.nobleRansomMinPf + ((idx * 17 + combatSkill * 9) % (PRISONER_RULES.nobleRansomMaxPf - PRISONER_RULES.nobleRansomMinPf + 1))
    : PRISONER_RULES.commonRansomMinPf + ((idx * 7 + combatSkill * 3) % (PRISONER_RULES.commonRansomMaxPf - PRISONER_RULES.commonRansomMinPf + 1));
  return { id, name, culture, faction, combatSkill, isNoble, capturedDay, estimatedRansomPf, sourceNodeName };
}

export function capturePrisonersFromBattle(
  settlement: SettlementState,
  defeatedEnemies: ReadonlyArray<{ readonly combatSkill: number; readonly isNoble: boolean; readonly routed: boolean }>,
  faction: SaxonyFactionId,
  sourceNodeName: string,
  dayNumber: number,
  seed: number,
): { readonly settlement: SettlementState; readonly capturedCount: number } {
  const existing = settlement.prisoners ?? [];
  const room = Math.max(0, PRISONER_RULES.maxPrisoners - existing.length);
  if (room === 0 || defeatedEnemies.length === 0) return { settlement, capturedCount: 0 };

  const added: PrisonerRecord[] = [];
  defeatedEnemies.forEach((e, i) => {
    if (added.length >= room) return;
    const roll = Math.abs(Math.sin((seed + dayNumber) * 19.7 + i * 31.3) * 43758.5453) % 1;
    const chance = e.routed ? PRISONER_RULES.routCaptureChance : PRISONER_RULES.koCaptureChance;
    if (roll < chance) {
      added.push(
        createPrisonerRecord(
          `pris-${dayNumber}-${existing.length + added.length + 1}`,
          faction,
          e.combatSkill,
          e.isNoble,
          dayNumber,
          sourceNodeName,
          existing.length + i,
        ),
      );
    }
  });
  if (added.length === 0) return { settlement, capturedCount: 0 };
  return {
    capturedCount: added.length,
    settlement: {
      ...settlement,
      prisoners: [...existing, ...added],
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `pris-cap-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Взято в плен (${sourceNodeName}): ${added.length} чел.` },
      ]),
    },
  };
}

function adjustFactionRelations(settlement: SettlementState, faction: SaxonyFactionId, delta: number): SettlementState {
  const wm = settlement.worldMap ?? createInitialWorldMapState(842);
  const nextNodes = { ...wm.nodes };
  for (const [id, node] of Object.entries(nextNodes)) {
    if (id.includes(faction) || (faction === 'danes' && id === 'hedeby') || (faction === 'slavs' && (id === 'starigard' || id === 'brennaburg')) || (faction === 'franks' && id === 'fulda_march')) {
      nextNodes[id] = { ...node, relations: Math.max(-100, Math.min(100, node.relations + delta)) };
    }
  }
  return { ...settlement, worldMap: { ...wm, nodes: nextNodes } };
}

export function ransomPrisoner(
  settlement: SettlementState,
  prisonerId: string,
  dayNumber: number,
  year: number,
): PrisonerActionResult {
  const list = settlement.prisoners ?? [];
  const p = list.find((item) => item.id === prisonerId);
  if (!p) return { ok: false, reason: 'Пленник не найден', settlement };
  const text = `Выкуп за пленника ${p.name}${p.isNoble ? ' (знатный)' : ''}: +${p.estimatedRansomPf} пф., +${PRISONER_RULES.ransomFactionRelBonus} отн. (${FACTION_LABELS_SHORT[p.faction]}).`;
  let next: SettlementState = {
    ...settlement,
    prisoners: list.filter((item) => item.id !== prisonerId),
    resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs + p.estimatedRansomPf) },
    eventLog: appendEventLogs(settlement.eventLog, [{ id: `pris-ran-${dayNumber}-${p.id}`, day: dayNumber, kind: 'trade', text }]),
  };
  next = adjustFactionRelations(next, p.faction, PRISONER_RULES.ransomFactionRelBonus);
  if (next.dynasty) {
    next = {
      ...next,
      dynasty: {
        ...next.dynasty,
        chronicle: appendDynastyChronicle(next.dynasty.chronicle, { id: `chr-ran-${dayNumber}-${p.id}`, year, day: dayNumber, kind: 'event', text }),
      },
    };
  }
  return { ok: true, summary: text, settlement: next };
}

export function enslavePrisonerAsKnecht(
  settlement: SettlementState,
  map: WorldMap,
  prisonerId: string,
  dayNumber: number,
): PrisonerActionResult {
  const list = settlement.prisoners ?? [];
  const p = list.find((item) => item.id === prisonerId);
  if (!p) return { ok: false, reason: 'Пленник не найден', settlement };
  const ord = nextVillagerOrdinal(settlement.villagers);
  const c = map.landmarks.clearingCenter;
  const knecht: Villager = {
    id: `villager-${ord}`,
    name: p.name,
    gender: 'male',
    age: 24 + (ord % 10),
    estate: 'knecht',
    role: 'laborer',
    religion: p.culture === 'dane' ? 'norse_pagan' : p.culture === 'slav' ? 'slavic_pagan' : 'christian',
    hasWarmClothes: false,
    homeId: null,
    homeSlot: 0,
    traits: ['hardy'],
    skills: { farming: 2, craft: 2, hunting: 1, smithing: 1, combat: p.combatSkill },
    needs: { hunger: 72, warmth: 75, energy: 80, mood: PRISONER_RULES.knechtMoodBase },
    appearance: {
      skinTone: APPEARANCE_PALETTES.skinTones[ord % APPEARANCE_PALETTES.skinTones.length],
      hairColor: APPEARANCE_PALETTES.hairColors[ord % APPEARANCE_PALETTES.hairColors.length],
      tunicColor: '#5e5548', cloakColor: '#3f3830', headgear: 'none', headgearColor: '#4c4237', hasBeard: true, beardStyle: 1,
    },
    x: c.x + 0.5, y: c.y + 0.5, targetX: c.x + 0.5, targetY: c.y + 0.5,
    facing: 1, walkPhase: 0, activity: 'idle', activityLabel: 'Невольный кнехт',
    targetBuildingId: null, isIndoors: false, health: 90,
    equipment: createEmptyVillagerEquipment(),
    perks: ['thrifty_farmer'],
    lowMoodDays: 0, squadId: null, isMercenary: false, mercenaryOrigin: null, mercenaryWagePerSeason: 0,
  };
  const synced = reassignHomesAndSyncOccupants([...settlement.villagers, knecht], settlement.buildings);
  const text = `Пленник ${p.name} обращён в кнехты на работы в поселении.`;
  return {
    ok: true,
    summary: text,
    settlement: {
      ...settlement,
      prisoners: list.filter((item) => item.id !== prisonerId),
      villagers: synced.villagers,
      buildings: synced.buildings,
      population: synced.villagers.length,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `pris-kn-${dayNumber}-${p.id}`, day: dayNumber, kind: 'warning', text }]),
    },
  };
}

export function recruitPrisonerToRetinue(
  settlement: SettlementState,
  map: WorldMap,
  prisonerId: string,
  dayNumber: number,
): PrisonerActionResult {
  const list = settlement.prisoners ?? [];
  const p = list.find((item) => item.id === prisonerId);
  if (!p) return { ok: false, reason: 'Пленник не найден', settlement };
  const daysHeld = dayNumber - p.capturedDay;
  const freeByPrestige = (settlement.dynasty?.prestige ?? 0) >= PRISONER_RULES.recruitPrestigeFreeThreshold;
  const freeByTime = daysHeld >= PRISONER_RULES.recruitDaysFreeThreshold;
  const costPf = freeByPrestige || freeByTime ? 0 : p.isNoble ? PRISONER_RULES.recruitCostNoblePf : PRISONER_RULES.recruitCostCommonPf;
  if (settlement.resources.pfennigs < costPf) {
    return { ok: false, reason: `Нужно ${costPf} пф. (или Престиж ≥ ${PRISONER_RULES.recruitPrestigeFreeThreshold}, или ${PRISONER_RULES.recruitDaysFreeThreshold} дн. в плену)`, settlement };
  }
  const ord = nextVillagerOrdinal(settlement.villagers);
  const c = map.landmarks.clearingCenter;
  const fighter: Villager = {
    id: `villager-${ord}`,
    name: p.name,
    gender: 'male',
    age: 25 + (ord % 9),
    estate: p.isNoble ? 'ministerial' : 'friling',
    role: 'retainer',
    religion: p.culture === 'dane' ? 'norse_pagan' : p.culture === 'slav' ? 'slavic_pagan' : 'christian',
    hasWarmClothes: true,
    homeId: null,
    homeSlot: 0,
    traits: ['hardy'],
    skills: { farming: 1, craft: 1, hunting: 2, smithing: 1, combat: Math.max(4, p.combatSkill) },
    needs: { hunger: 80, warmth: 80, energy: 85, mood: 64 },
    appearance: {
      skinTone: APPEARANCE_PALETTES.skinTones[ord % APPEARANCE_PALETTES.skinTones.length],
      hairColor: APPEARANCE_PALETTES.hairColors[ord % APPEARANCE_PALETTES.hairColors.length],
      tunicColor: '#4c463d', cloakColor: '#3d332a', headgear: 'cap', headgearColor: '#524438', hasBeard: true, beardStyle: 0,
    },
    x: c.x + 0.5, y: c.y + 0.5, targetX: c.x + 0.5, targetY: c.y + 0.5,
    facing: 1, walkPhase: 0, activity: 'idle', activityLabel: 'Перевербован в дружину',
    targetBuildingId: null, isIndoors: false, health: 95,
    equipment: { weapon: 'spear', shield: null, armor: 'gambeson', helmet: null },
    perks: ['deserter'],
    deserterWinsWithoutFlee: 0,
    lowMoodDays: 0, squadId: settlement.squads[0]?.id ?? 'squad-1', isMercenary: false, mercenaryOrigin: null, mercenaryWagePerSeason: 0,
  };
  const synced = reassignHomesAndSyncOccupants([...settlement.villagers, fighter], settlement.buildings);
  const text = `${p.name} перевербован в дружину${costPf > 0 ? ` (−${costPf} пф.)` : ' (бесплатно)'} с клеймом deserter (искупится за 3 боя).`;
  return {
    ok: true,
    summary: text,
    settlement: {
      ...settlement,
      prisoners: list.filter((item) => item.id !== prisonerId),
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - costPf) },
      villagers: synced.villagers,
      buildings: synced.buildings,
      population: synced.villagers.length,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `pris-rec-${dayNumber}-${p.id}`, day: dayNumber, kind: 'trade', text }]),
    },
  };
}

export function releaseOrSellPrisoner(
  settlement: SettlementState,
  prisonerId: string,
  mode: 'mercy' | 'market',
  dayNumber: number,
): PrisonerActionResult {
  const list = settlement.prisoners ?? [];
  const p = list.find((item) => item.id === prisonerId);
  if (!p) return { ok: false, reason: 'Пленник не найден', settlement };
  const isChristian = getSettlementReligion(settlement) === 'christian';
  if (mode === 'mercy') {
    const nextPiety = settlement.dynasty ? Math.min(200, (settlement.dynasty.piety ?? 15) + PRISONER_RULES.mercyPietyBonus) : undefined;
    const text = `Пленник ${p.name} отпущен за милосердие (+${PRISONER_RULES.mercyPietyBonus} Благочестия, +${PRISONER_RULES.mercyFactionRelBonus} отн.).`;
    let next: SettlementState = {
      ...settlement,
      prisoners: list.filter((item) => item.id !== prisonerId),
      dynasty: settlement.dynasty ? { ...settlement.dynasty, piety: nextPiety } : settlement.dynasty,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `pris-mercy-${dayNumber}-${p.id}`, day: dayNumber, kind: 'feast', text }]),
    };
    next = adjustFactionRelations(next, p.faction, PRISONER_RULES.mercyFactionRelBonus);
    return { ok: true, summary: text, settlement: next };
  }

  const salePf = p.isNoble ? PRISONER_RULES.marketSaleNoblePf : PRISONER_RULES.marketSaleCommonPf;
  const pietyDelta = isChristian ? PRISONER_RULES.marketSaleChristianPietyPenalty : 0;
  const nextPiety = settlement.dynasty ? Math.max(0, (settlement.dynasty.piety ?? 15) + pietyDelta) : undefined;
  const text = `Пленник ${p.name} продан на торге (+${salePf} пф.${pietyDelta < 0 ? `, ${pietyDelta} Благочестия` : ''}).`;
  return {
    ok: true,
    summary: text,
    settlement: {
      ...settlement,
      prisoners: list.filter((item) => item.id !== prisonerId),
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs + salePf) },
      dynasty: settlement.dynasty ? { ...settlement.dynasty, piety: nextPiety } : settlement.dynasty,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `pris-mkt-${dayNumber}-${p.id}`, day: dayNumber, kind: 'trade', text }]),
    },
  };
}
