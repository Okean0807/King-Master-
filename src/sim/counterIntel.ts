import { COUNTER_INTEL_RULES, ESPIONAGE_RULES } from '../data/espionageConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID, type SaxonyFactionId } from '../data/saxonyMapConfig';
import { getCourtBonuses } from './court';
import { getDecreeModifiers } from './decrees';
import { countPatrollingFallbackWorkers } from './workerAi';
import { appendEventLogs, round2 } from './economyHelpers';
import { revealNodeAndNeighbors } from './espionage';
import type { WorldMap } from './mapGen';
import { createPrisonerRecord } from './prisonersDeep';
import type { SettlementState } from './settlement';
import { createInitialWorldMapState } from './worldTick';

export interface PendingCounterIntelEvent {
  readonly id: string;
  readonly sourceNodeId: string;
  readonly sourceNodeName: string;
  readonly faction: SaxonyFactionId;
  readonly spyName: string;
  readonly dayNumber: number;
}

export interface CounterIntelState {
  readonly vigilanceBonusUntilDay: number;
  readonly nextEnemySpyDay: number;
  readonly pendingSpyEvent: PendingCounterIntelEvent | null;
  readonly totalCaught: number;
  readonly totalSabotages: number;
}

const ENEMY_SPY_NAMES = ['Хинрик', 'Бернхард', 'Олаф', 'Мирослав', 'Тильман', 'Гуго'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function detRoll(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt, 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function createInitialCounterIntelState(): CounterIntelState {
  return {
    vigilanceBonusUntilDay: 0,
    nextEnemySpyDay: COUNTER_INTEL_RULES.enemyWaveMinDays,
    pendingSpyEvent: null,
    totalCaught: 0,
    totalSabotages: 0,
  };
}

export function computeCounterIntelVigilance(
  settlement: SettlementState,
  dayNumber: number,
): number {
  let score = COUNTER_INTEL_RULES.defaultVigilance;
  const built = settlement.buildings.filter((b) => b.status === 'completed');
  if (built.some((b) => b.typeId === 'stone_wall')) score += COUNTER_INTEL_RULES.stoneWallBonus;
  else if (built.some((b) => b.typeId === 'palisade')) score += COUNTER_INTEL_RULES.palisadeBonus;

  const towers = built.filter((b) => b.typeId === 'watchtower').length;
  score += Math.min(COUNTER_INTEL_RULES.watchtowerBonusCap, towers * COUNTER_INTEL_RULES.watchtowerBonusPerBuilding);

  const dogs = (settlement.animals ?? []).filter((a) => a.species === 'dog' && a.stage !== 'young').length;
  score += Math.min(COUNTER_INTEL_RULES.guardDogBonusCap, dogs * COUNTER_INTEL_RULES.guardDogBonusPerDog);

  const retainers = settlement.villagers.filter((v) => v.role === 'retainer' && !v.isMercenary).length;
  score += Math.min(COUNTER_INTEL_RULES.retainerBonusCap, retainers * COUNTER_INTEL_RULES.retainerBonusPerFighter);

  const guards = Object.values(settlement.watchtowerGarrisons).flat().length;
  score += Math.min(COUNTER_INTEL_RULES.guardRoleBonusCap, guards * COUNTER_INTEL_RULES.guardRoleBonusPerGuard);

  if (settlement.deepTrade?.activeFair?.active) {
    score += COUNTER_INTEL_RULES.fairPenalty;
  }
  if ((settlement.counterIntel?.vigilanceBonusUntilDay ?? 0) >= dayNumber) {
    score += ESPIONAGE_RULES.patrolBoostVigilance;
  }
  score += getCourtBonuses(settlement).spymasterVigilanceDelta;
  score += getDecreeModifiers(settlement, dayNumber).vigilanceBonus;
  score += Math.min(10, countPatrollingFallbackWorkers(settlement) * 2);
  return clamp(Math.round(score), 5, 100);
}

export function boostCounterIntelPatrols(
  settlement: SettlementState,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  if (settlement.resources.pfennigs < ESPIONAGE_RULES.patrolBoostCostPf) {
    return { ok: false, reason: `Нужно ${ESPIONAGE_RULES.patrolBoostCostPf} пф.`, settlement };
  }
  const ci = settlement.counterIntel ?? createInitialCounterIntelState();
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - ESPIONAGE_RULES.patrolBoostCostPf) },
      counterIntel: { ...ci, vigilanceBonusUntilDay: dayNumber + ESPIONAGE_RULES.patrolBoostDurationDays },
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `ci-boost-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Дозоры усилены на сезон (−${ESPIONAGE_RULES.patrolBoostCostPf} пф., +${ESPIONAGE_RULES.patrolBoostVigilance}% бдительности).` },
      ]),
    },
  };
}

export function stepCounterIntelDaily(
  settlement: SettlementState,
  dayNumber: number,
  seed: number,
): SettlementState {
  const ci = settlement.counterIntel ?? createInitialCounterIntelState();
  if (dayNumber < ci.nextEnemySpyDay || ci.pendingSpyEvent) return settlement;

  const wm = settlement.worldMap ?? createInitialWorldMapState(seed);
  const hostileNodes = SAXONY_NODES.filter((cfg) => {
    if (cfg.id === 'player_capital' || cfg.kind === 'bandit_camp') return false;
    const rt = wm.nodes[cfg.id];
    return Boolean(rt && rt.relations <= COUNTER_INTEL_RULES.hostileRelationsThreshold);
  });

  const nextDelay = Math.round(
    COUNTER_INTEL_RULES.enemyWaveMinDays +
      detRoll(seed + dayNumber, 51) * (COUNTER_INTEL_RULES.enemyWaveMaxDays - COUNTER_INTEL_RULES.enemyWaveMinDays),
  );
  if (hostileNodes.length === 0) {
    return { ...settlement, counterIntel: { ...ci, nextEnemySpyDay: dayNumber + nextDelay } };
  }

  const pickIdx = Math.floor(detRoll(seed + dayNumber * 7, 19) * hostileNodes.length);
  const source = hostileNodes[Math.min(hostileNodes.length - 1, pickIdx)];
  const vigilance = computeCounterIntelVigilance(settlement, dayNumber);
  const roll = detRoll(seed + dayNumber * 13, source.x + source.y);

  if (roll * 100 < vigilance) {
    const spyName = ENEMY_SPY_NAMES[(dayNumber + source.x) % ENEMY_SPY_NAMES.length];
    const pending: PendingCounterIntelEvent = {
      id: `ci-caught-${dayNumber}-${source.id}`,
      sourceNodeId: source.id,
      sourceNodeName: source.name,
      faction: source.faction,
      spyName,
      dayNumber,
    };
    return {
      ...settlement,
      counterIntel: {
        ...ci,
        nextEnemySpyDay: dayNumber + nextDelay,
        pendingSpyEvent: pending,
        totalCaught: ci.totalCaught + 1,
      },
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `ci-log-cap-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Стража поймала вражеского лазутчика (${spyName} из ${source.name})!` },
      ]),
    };
  }

  // Sabotage succeeds
  const sabRoll = detRoll(seed + 41, dayNumber);
  let next = settlement;
  let msg = '';
  if (sabRoll < 0.4 && settlement.resources.pfennigs > 10) {
    const steal = Math.min(
      settlement.resources.pfennigs,
      Math.round(COUNTER_INTEL_RULES.sabotageStealMinPf + detRoll(seed, dayNumber) * (COUNTER_INTEL_RULES.sabotageStealMaxPf - COUNTER_INTEL_RULES.sabotageStealMinPf)),
    );
    next = { ...next, resources: { ...next.resources, pfennigs: round2(next.resources.pfennigs - steal) } };
    msg = `Диверсия вражеского шпиона (${source.name}): из казны похищено ${steal} пф.!`;
  } else if (sabRoll < 0.75) {
    const lostGrain = round2(next.resources.grain * COUNTER_INTEL_RULES.sabotageFoodSpoilRatio);
    const lostMeat = round2(next.resources.meatSalted * COUNTER_INTEL_RULES.sabotageFoodSpoilRatio);
    next = {
      ...next,
      resources: {
        ...next.resources,
        grain: round2(next.resources.grain - lostGrain),
        meatSalted: round2(next.resources.meatSalted - lostMeat),
      },
    };
    msg = `Диверсия в амбаре (${source.name}): испорчено ${Math.round(lostGrain + lostMeat)} кг припасов!`;
  } else {
    next = {
      ...next,
      villagers: next.villagers.map((v) => ({
        ...v,
        needs: { ...v.needs, mood: clamp(v.needs.mood + COUNTER_INTEL_RULES.sabotageMoodPenalty, 0, 100) },
      })),
    };
    msg = `Шпион из ${source.name} распустил панические слухи (−10 Настроя)!`;
  }

  const nextDynasty = next.dynasty
    ? {
        ...next.dynasty,
        chronicle: [
          {
            id: `chr-ci-sab-${dayNumber}`,
            year: Math.floor((dayNumber - 1) / 180) + 1,
            day: dayNumber,
            kind: 'event' as const,
            text: msg,
          },
          ...next.dynasty.chronicle,
        ].slice(0, 80),
      }
    : next.dynasty;

  return {
    ...next,
    dynasty: nextDynasty,
    counterIntel: { ...ci, nextEnemySpyDay: dayNumber + nextDelay, totalSabotages: ci.totalSabotages + 1 },
    eventLog: appendEventLogs(next.eventLog, [{ id: `ci-sab-${dayNumber}`, day: dayNumber, kind: 'warning', text: msg }]),
  };
}

export function resolveCounterIntelSpyChoice(
  settlement: SettlementState,
  _map: WorldMap,
  choice: 'interrogate' | 'prisoner' | 'execute',
  dayNumber: number,
  seed: number,
): { readonly ok: boolean; readonly summary?: string; readonly settlement: SettlementState } {
  const ci = settlement.counterIntel ?? createInitialCounterIntelState();
  const ev = ci.pendingSpyEvent;
  if (!ev) return { ok: false, settlement };

  const wm = settlement.worldMap ?? createInitialWorldMapState(seed);
  if (choice === 'interrogate') {
    const nextIntel = revealNodeAndNeighbors(wm.intelByNode, ev.sourceNodeId, 'scouted', dayNumber, true);
    const text = `Лазутчик ${ev.spyName} допрошен: поселение ${ev.sourceNodeName} и окрестности раскрыты на 30 дн.!`;
    return {
      ok: true,
      summary: text,
      settlement: {
        ...settlement,
        worldMap: { ...wm, intelByNode: nextIntel },
        counterIntel: { ...ci, pendingSpyEvent: null },
        eventLog: appendEventLogs(settlement.eventLog, [{ id: `ci-int-${dayNumber}`, day: dayNumber, kind: 'trade', text }]),
      },
    };
  }

  if (choice === 'prisoner') {
    const p = createPrisonerRecord(
      `pris-spy-${dayNumber}-${(settlement.prisoners?.length ?? 0) + 1}`,
      ev.faction,
      4,
      false,
      dayNumber,
      ev.sourceNodeName,
      dayNumber,
    );
    const text = `Шпион ${ev.spyName} из ${ev.sourceNodeName} брошен в темницу (доступен во вкладке «Пленные»).`;
    return {
      ok: true,
      summary: text,
      settlement: {
        ...settlement,
        prisoners: [...(settlement.prisoners ?? []), { ...p, name: ev.spyName }],
        counterIntel: { ...ci, pendingSpyEvent: null },
        eventLog: appendEventLogs(settlement.eventLog, [{ id: `ci-prs-${dayNumber}`, day: dayNumber, kind: 'trade', text }]),
      },
    };
  }

  // Execute at the gate
  const d = settlement.dynasty;
  const nextPrestige = (d?.prestige ?? 0) + COUNTER_INTEL_RULES.executePrestigeGain;
  const nextNodes = { ...wm.nodes };
  if (nextNodes[ev.sourceNodeId]) {
    nextNodes[ev.sourceNodeId] = {
      ...nextNodes[ev.sourceNodeId],
      relations: clamp(nextNodes[ev.sourceNodeId].relations + COUNTER_INTEL_RULES.executeRelationsPenalty, -100, 100),
    };
  }
  const text = `Шпион ${ev.spyName} казнён у ворот: +${COUNTER_INTEL_RULES.executePrestigeGain} Престижа, отношения с ${ev.sourceNodeName} −15.`;
  return {
    ok: true,
    summary: text,
    settlement: {
      ...settlement,
      dynasty: d ? { ...d, prestige: nextPrestige, peakPrestige: Math.max(d.peakPrestige, nextPrestige) } : d,
      worldMap: { ...wm, nodes: nextNodes },
      counterIntel: { ...ci, pendingSpyEvent: null },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `ci-exe-${dayNumber}`, day: dayNumber, kind: 'warning', text }]),
    },
  };
}

export function devTriggerCaughtEnemySpy(settlement: SettlementState, dayNumber: number): SettlementState {
  const ci = settlement.counterIntel ?? createInitialCounterIntelState();
  const source = SAXONY_NODE_BY_ID['stade'] ?? SAXONY_NODES[1];
  return {
    ...settlement,
    counterIntel: {
      ...ci,
      totalCaught: ci.totalCaught + 1,
      pendingSpyEvent: {
        id: `ci-dev-${dayNumber}`,
        sourceNodeId: source.id,
        sourceNodeName: source.name,
        faction: source.faction,
        spyName: 'Хинрик (DEV)',
        dayNumber,
      },
    },
  };
}
