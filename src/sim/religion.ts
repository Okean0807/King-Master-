import type { BuildingTypeId } from '../data/buildingsConfig';
import { CULTURES_CONFIG } from '../data/culturesConfig';
import {
  RELIGIONS_CONFIG,
  RELIGION_RULES,
  type ReligionId,
  type TitheModeId,
} from '../data/religionConfig';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import type { SeasonId } from '../data/worldConfig';
import { getSettlementCulture } from './cultureModifiers';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { isOnMilitaryDuty } from './squads';
import type { Villager } from './villagers';

export interface ReligionActionResult { readonly ok: boolean; readonly reason?: string; readonly summary?: string; readonly settlement: SettlementState; }

export interface VillageReligionBreakdown { readonly total: number; readonly counts: Readonly<Record<ReligionId, number>>; readonly percentages: Readonly<Record<ReligionId, number>>; readonly paganSharePct: number; }

export function getSettlementReligion(settlement: SettlementState): ReligionId {
  if (settlement.religion === 'christian' || settlement.religion === 'norse_pagan' || settlement.religion === 'slavic_pagan') {
    return settlement.religion;
  }
  return CULTURES_CONFIG[getSettlementCulture(settlement)].defaultReligion;
}

export function getVillagerReligion(settlement: SettlementState, v: Villager): ReligionId {
  if (v.religion === 'christian' || v.religion === 'norse_pagan' || v.religion === 'slavic_pagan') {
    return v.religion;
  }
  return getSettlementReligion(settlement);
}

export function getVillageReligionBreakdown(settlement: SettlementState): VillageReligionBreakdown {
  const counts: Record<ReligionId, number> = { christian: 0, norse_pagan: 0, slavic_pagan: 0 };
  for (const v of settlement.villagers) {
    counts[getVillagerReligion(settlement, v)] += 1;
  }
  const total = Math.max(1, settlement.villagers.length);
  const percentages: Record<ReligionId, number> = {
    christian: Math.round((counts.christian / total) * 100),
    norse_pagan: Math.round((counts.norse_pagan / total) * 100),
    slavic_pagan: Math.round((counts.slavic_pagan / total) * 100),
  };
  const paganCount = counts.norse_pagan + counts.slavic_pagan;
  return { total: settlement.villagers.length, counts, percentages, paganSharePct: Math.round((paganCount / total) * 100) };
}

export function isBuildingAllowedForReligion(
  typeId: BuildingTypeId,
  religion: ReligionId,
): { readonly ok: true } | { readonly ok: false; readonly reason: string } {
  const isChristian = religion === 'christian';
  if ((typeId === 'chapel' || typeId === 'church' || typeId === 'cathedral') && !isChristian) {
    return { ok: false, reason: 'Доступно после крещения' };
  }
  if (typeId === 'sacred_grove' && isChristian) {
    return { ok: false, reason: 'Только для языческой веры' };
  }
  return { ok: true };
}

export function getActiveClericInfo(settlement: SettlementState): {
  readonly hasTemple: boolean;
  readonly priestCount: number;
  readonly active: boolean;
} {
  const religion = getSettlementReligion(settlement);
  const hasChristianTemple =
    hasCompletedBuilding(settlement.buildings, 'chapel') ||
    hasCompletedBuilding(settlement.buildings, 'church') ||
    hasCompletedBuilding(settlement.buildings, 'cathedral');
  const hasGrove = hasCompletedBuilding(settlement.buildings, 'sacred_grove');
  const hasTemple = religion === 'christian' ? hasChristianTemple : hasGrove;
  const priestCount = settlement.villagers.filter(
    (v) => v.role === 'priest' && v.age >= 15 && !isOnMilitaryDuty(settlement, v),
  ).length;
  return { hasTemple, priestCount, active: hasTemple && priestCount > 0 };
}

export function getReligionMoodModifier(
  settlement: SettlementState,
  v: Villager,
  dayNumber: number,
  clericActive?: boolean,
): number {
  const active = clericActive ?? getActiveClericInfo(settlement).active;
  let mod = active ? RELIGION_RULES.priestMoodBonus : 0;
  const rulerRel = getSettlementReligion(settlement);
  const vRel = getVillagerReligion(settlement, v);
  if ((settlement.religionUnrestUntilDay ?? 0) >= dayNumber && vRel !== rulerRel) {
    mod += RELIGION_RULES.baptismUnrestMoodDelta;
  }
  return mod;
}

export function getSacrificeMoraleBonus(settlement: SettlementState, dayNumber: number): number {
  let bonus = 0;
  if ((settlement.sacrificeMoraleUntilDay ?? 0) >= dayNumber) bonus += RELIGION_RULES.sacrificeMoraleBonus;
  if (settlement.paganApostate && getSettlementReligion(settlement) !== 'christian') {
    bonus += RELIGION_RULES.apostateCombatMoraleBonus;
  }
  return bonus;
}

export function adjustRulerPiety(settlement: SettlementState, delta: number): SettlementState {
  const d = settlement.dynasty;
  if (!d) return settlement;
  const cur = d.piety ?? RELIGION_RULES.initialPiety;
  const nextPiety = Math.max(RELIGION_RULES.minPiety, Math.min(RELIGION_RULES.maxPiety, Math.round(cur + delta)));
  return { ...settlement, dynasty: { ...d, piety: nextPiety } };
}

export function setTitheMode(settlement: SettlementState, mode: TitheModeId): ReligionActionResult {
  if (getSettlementReligion(settlement) !== 'christian') {
    return { ok: false, reason: 'Десятина доступна только христианскому правителю', settlement };
  }
  const summary =
    mode === 'eigenkirche'
      ? 'Установлена десятина в собственную церковь (Eigenkirche).'
      : 'Установлена десятина в епархию имперского епископа.';
  return { ok: true, summary, settlement: { ...settlement, titheMode: mode } };
}

export function performPaganSacrifice(settlement: SettlementState, dayNumber: number): ReligionActionResult {
  const rel = getSettlementReligion(settlement);
  if (!RELIGIONS_CONFIG[rel].isPagan) {
    return { ok: false, reason: 'Жертвоприношение доступно только языческим народам', settlement };
  }
  if ((settlement.sacrificeMoraleUntilDay ?? 0) >= dayNumber) {
    const left = (settlement.sacrificeMoraleUntilDay ?? 0) - dayNumber + 1;
    return { ok: false, reason: `Благословение жертвы уже действует (ещё ${left} дн.)`, settlement };
  }
  const nextRes = { ...settlement.resources };
  let nextHerd = { ...settlement.livestock };
  let nextAnimals = settlement.animals ? [...settlement.animals] : undefined;
  let spentLabel = '';

  if (nextHerd.sheep > 0 || nextHerd.pig > 0) {
    const species = nextHerd.sheep > 0 ? 'sheep' : 'pig';
    nextHerd = { ...nextHerd, [species]: Math.max(0, nextHerd[species] - 1) };
    if (nextAnimals) {
      const idx = nextAnimals.findIndex((a) => a.species === species);
      if (idx >= 0) nextAnimals = nextAnimals.filter((_, i) => i !== idx);
    }
    spentLabel = species === 'sheep' ? '1 овца' : '1 свинья';
  } else if (nextRes.meatFresh + nextRes.meatSalted >= RELIGION_RULES.sacrificeMeatKg) {
    let need = RELIGION_RULES.sacrificeMeatKg;
    const takeFresh = Math.min(need, nextRes.meatFresh);
    nextRes.meatFresh = round2(nextRes.meatFresh - takeFresh);
    need -= takeFresh;
    if (need > 0) nextRes.meatSalted = round2(nextRes.meatSalted - need);
    spentLabel = `${RELIGION_RULES.sacrificeMeatKg} кг мяса`;
  } else {
    return { ok: false, reason: `Нужна 1 овца/свинья или ${RELIGION_RULES.sacrificeMeatKg} кг мяса`, settlement };
  }

  const until = dayNumber + RELIGION_RULES.sacrificeDurationDays;
  const summary = `Совершено жертвоприношение (${spentLabel}): +${RELIGION_RULES.sacrificeMoraleBonus} к боевому духу на ${RELIGION_RULES.sacrificeDurationDays} дн., +${RELIGION_RULES.sacrificePietyGain} Благочестия.`;
  const withPiety = adjustRulerPiety(
    {
      ...settlement,
      resources: nextRes,
      livestock: nextHerd,
      animals: nextAnimals,
      sacrificeMoraleUntilDay: until,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `sac-${dayNumber}`, day: dayNumber, kind: 'feast', text: summary }]),
    },
    RELIGION_RULES.sacrificePietyGain,
  );
  return { ok: true, summary, settlement: withPiety };
}

export function convertSettlementReligion(
  settlement: SettlementState,
  targetReligion: ReligionId,
  dayNumber: number,
  year: number,
): ReligionActionResult {
  const curRel = getSettlementReligion(settlement);
  if (curRel === targetReligion) {
    return { ok: false, reason: 'Поселение уже исповедует эту веру', settlement };
  }
  const culture = getSettlementCulture(settlement);
  let nextWorld = settlement.worldMap;
  let nextVillagers = settlement.villagers;
  let nextSettlement: SettlementState = settlement;
  let summary = '';

  if (targetReligion === 'christian') {
    if (nextWorld) {
      const nextNodes = { ...nextWorld.nodes };
      for (const [id, n] of Object.entries(nextNodes)) {
        const cfg = SAXONY_NODE_BY_ID[id];
        if (cfg && (cfg.isBishopric || cfg.faction === 'bishoprics' || cfg.faction === 'franks')) {
          nextNodes[id] = { ...n, relations: Math.min(100, n.relations + RELIGION_RULES.baptismBishopRelationsBonus) };
        }
      }
      nextWorld = { ...nextWorld, nodes: nextNodes };
    }
    nextVillagers = nextVillagers.map((v, i) =>
      i === 0 || v.estate === 'edeling' || v.estate === 'ministerial' || v.role === 'priest'
        ? { ...v, religion: 'christian' }
        : { ...v, needs: { ...v.needs, mood: Math.max(5, v.needs.mood + RELIGION_RULES.baptismUnrestMoodDelta) } },
    );
    summary = 'Правитель принял крещение! Отношения с епископствами и франками выросли (+20), открыты часовни; часть общины ропщет.';
    nextSettlement = {
      ...settlement,
      religion: 'christian',
      paganApostate: false,
      religionUnrestUntilDay: dayNumber + RELIGION_RULES.baptismUnrestDays,
      worldMap: nextWorld,
      villagers: nextVillagers,
    };
    nextSettlement = adjustRulerPiety(nextSettlement, 15);
  } else {
    const oldGods: ReligionId = culture === 'slav' ? 'slavic_pagan' : 'norse_pagan';
    if (nextWorld) {
      const nextNodes = { ...nextWorld.nodes };
      for (const [id, n] of Object.entries(nextNodes)) {
        const cfg = SAXONY_NODE_BY_ID[id];
        if (cfg && (cfg.isBishopric || cfg.faction === 'bishoprics' || cfg.faction === 'franks')) {
          nextNodes[id] = { ...n, relations: Math.max(-100, n.relations + RELIGION_RULES.apostasyBishopRelationsPenalty) };
        }
      }
      nextWorld = { ...nextWorld, nodes: nextNodes };
    }
    nextVillagers = nextVillagers.map((v, i) => (i % 3 !== 0 ? { ...v, religion: oldGods } : v));
    summary = 'Возврат к старым богам! Десятина отменена, епископства в гневе (−45 отн.), но дух воинов в бою окреп (+10 морали).';
    nextSettlement = {
      ...settlement,
      religion: oldGods,
      paganApostate: true,
      religionUnrestUntilDay: dayNumber + 8,
      worldMap: nextWorld,
      villagers: nextVillagers,
      dynasty: settlement.dynasty ? { ...settlement.dynasty, excommunicated: false } : settlement.dynasty,
    };
  }

  const d = nextSettlement.dynasty;
  if (d) {
    nextSettlement = {
      ...nextSettlement,
      dynasty: {
        ...d,
        chronicle: appendDynastyChronicle(d.chronicle, { id: `chr-rel-${dayNumber}`, year, day: dayNumber, kind: 'event', text: summary }),
      },
    };
  }
  return {
    ok: true,
    summary,
    settlement: {
      ...nextSettlement,
      eventLog: appendEventLogs(nextSettlement.eventLog, [{ id: `rel-conv-${dayNumber}`, day: dayNumber, kind: 'feast', text: summary }]),
    },
  };
}

export function stepReligionDaily(
  settlement: SettlementState,
  _season: SeasonId,
  dayNumber: number,
  isSeasonRollover: boolean,
): SettlementState {
  let cur = settlement;
  const rulerRel = getSettlementReligion(cur);
  const cleric = getActiveClericInfo(cur);
  const logs: SettlementEventLogEntry[] = [];

  if (cleric.active && dayNumber % RELIGION_RULES.priestConvertIntervalDays === 0) {
    const idx = cur.villagers.findIndex((v) => getVillagerReligion(cur, v) !== rulerRel);
    if (idx >= 0) {
      const target = cur.villagers[idx];
      const nextVillagers = cur.villagers.map((v, i) => (i === idx ? { ...v, religion: rulerRel } : v));
      cur = { ...cur, villagers: nextVillagers };
      logs.push({
        id: `conv-${dayNumber}-${target.id}`,
        day: dayNumber,
        kind: 'feast',
        text: `${RELIGIONS_CONFIG[rulerRel].priestTitle} обратил ${target.name} в веру двора (${RELIGIONS_CONFIG[rulerRel].label}).`,
      });
    }
  }

  if (isSeasonRollover) {
    if (cleric.active) {
      cur = adjustRulerPiety(cur, RELIGION_RULES.priestPietyPerSeason);
    }
    if (rulerRel === 'christian') {
      const hasTemple =
        hasCompletedBuilding(cur.buildings, 'chapel') ||
        hasCompletedBuilding(cur.buildings, 'church') ||
        hasCompletedBuilding(cur.buildings, 'cathedral');
      if (hasTemple) {
        const reserve = cur.seedReserveLocked ? cur.seedReserveKg : 0;
        const surplusGrain = Math.max(0, cur.resources.grain - reserve);
        const titheKg = round2(surplusGrain * RELIGION_RULES.titheFraction);
        const mode = cur.titheMode ?? 'eigenkirche';
        const nextGrain = round2(cur.resources.grain - titheKg);
        if (mode === 'eigenkirche') {
          const pfBack = titheKg > 0 ? Math.max(2, Math.round(titheKg * 0.5 * RELIGION_RULES.eigenkirchePfennigPerKg)) : 0;
          cur = adjustRulerPiety(
            { ...cur, resources: { ...cur.resources, grain: nextGrain, pfennigs: round2(cur.resources.pfennigs + pfBack) } },
            RELIGION_RULES.eigenkirchePietyPerSeason,
          );
          if (titheKg > 0) {
            logs.push({ id: `tithe-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Десятина (Eigenkirche): ${titheKg} кг зерна → +${pfBack} пф. в казну, +${RELIGION_RULES.eigenkirchePietyPerSeason} Благочестия.` });
          }
        } else {
          let nextWorld = cur.worldMap;
          if (nextWorld) {
            const nextNodes = { ...nextWorld.nodes };
            for (const [id, n] of Object.entries(nextNodes)) {
              const cfg = SAXONY_NODE_BY_ID[id];
              if (cfg && (cfg.isBishopric || cfg.faction === 'bishoprics')) {
                nextNodes[id] = { ...n, relations: Math.min(100, n.relations + RELIGION_RULES.dioceseBishopRelationPerSeason) };
              }
            }
            nextWorld = { ...nextWorld, nodes: nextNodes };
          }
          cur = adjustRulerPiety(
            { ...cur, resources: { ...cur.resources, grain: nextGrain }, worldMap: nextWorld },
            RELIGION_RULES.diocesePietyPerSeason,
          );
          logs.push({ id: `tithe-${dayNumber}`, day: dayNumber, kind: 'feast', text: `Десятина в епархию (−${titheKg} кг зерна): +${RELIGION_RULES.diocesePietyPerSeason} Благочестия, +5 отн. с епископами.` });
        }
      }
    }
  }

  return logs.length > 0 ? { ...cur, eventLog: appendEventLogs(cur.eventLog, logs) } : cur;
}
