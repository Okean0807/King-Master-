import { INITIAL_UNLOCKED_CODEX_IDS } from '../data/codexConfig';
import {
  STORY_ARCS_CONFIG,
  STORY_ARC_ORDER,
  type StoryArcId,
} from '../data/storyArcsConfig';
import { startMapRite } from './communityRites';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs, round2 } from './economyHelpers';
import type { SettlementState } from './settlement';
import { addVillagerMemory } from './villagerMemory';

export interface ActiveStoryArc {
  readonly arcId: StoryArcId;
  readonly chapterIndex: 0 | 1 | 2;
  readonly actorAId: string;
  readonly actorAName: string;
  readonly actorBId?: string;
  readonly actorBName?: string;
  readonly startedDay: number;
}

export interface StoryArcState {
  readonly activeArc: ActiveStoryArc | null;
  readonly completedArcIds: readonly StoryArcId[];
  readonly nextArcDay: number;
}

export function createInitialStoryArcState(): StoryArcState {
  return {
    activeArc: null,
    completedArcIds: [],
    nextArcDay: 20,
  };
}

export function getUnlockedCodexIds(settlement: SettlementState): readonly string[] {
  return settlement.unlockedCodexIds ?? INITIAL_UNLOCKED_CODEX_IDS;
}

export function unlockCodexEntry(settlement: SettlementState, codexId: string | undefined, dayNumber: number): SettlementState {
  if (!codexId) return settlement;
  const cur = getUnlockedCodexIds(settlement);
  if (cur.includes(codexId)) return settlement;
  return {
    ...settlement,
    unlockedCodexIds: [...cur, codexId],
    eventLog: appendEventLogs(settlement.eventLog, [
      { id: `codex-${codexId}-${dayNumber}`, day: dayNumber, kind: 'feast', text: 'Новая запись открыта в Кодексе Саксонии.' },
    ]),
  };
}

export function startStoryArc(
  settlement: SettlementState,
  dayNumber: number,
  seed: number,
  forcedArcId?: StoryArcId,
): SettlementState {
  const adults = settlement.villagers.filter((v) => v.age >= 16);
  if (adults.length === 0) return settlement;
  const st = settlement.storyArcState ?? createInitialStoryArcState();
  const remaining = STORY_ARC_ORDER.filter((id) => !st.completedArcIds.includes(id));
  const pool = remaining.length > 0 ? remaining : STORY_ARC_ORDER;
  const arcId = forcedArcId ?? pool[(seed + dayNumber) % pool.length]!;

  const actorA = adults[(seed + dayNumber) % adults.length]!;
  const actorB = adults.length > 1 ? adults[(seed + dayNumber + 1) % adults.length] : undefined;

  return {
    ...settlement,
    storyArcState: {
      ...st,
      activeArc: {
        arcId,
        chapterIndex: 0,
        actorAId: actorA.id,
        actorAName: actorA.name,
        ...(actorB && actorB.id !== actorA.id ? { actorBId: actorB.id, actorBName: actorB.name } : {}),
        startedDay: dayNumber,
      },
      nextArcDay: dayNumber + 22,
    },
  };
}

export function stepStoryArcsDaily(
  settlement: SettlementState,
  dayNumber: number,
  seed: number,
): SettlementState {
  const st = settlement.storyArcState ?? createInitialStoryArcState();
  if (st.activeArc || dayNumber < st.nextArcDay) return settlement;
  return startStoryArc(settlement, dayNumber, seed);
}

export function resolveStoryArcChoice(
  settlement: SettlementState,
  choiceIndex: number,
  dayNumber: number,
): { readonly ok: boolean; readonly summary: string; readonly settlement: SettlementState } {
  const st = settlement.storyArcState ?? createInitialStoryArcState();
  const active = st.activeArc;
  if (!active) return { ok: false, summary: 'Нет активной сюжетной арки', settlement };

  const cfg = STORY_ARCS_CONFIG[active.arcId];
  const chapter = cfg.chapters[active.chapterIndex];
  const choice = chapter.choices[choiceIndex] ?? chapter.choices[0]!;

  let next = settlement;
  const res = { ...next.resources };
  if (choice.pfDelta) res.pfennigs = Math.max(0, round2(res.pfennigs + choice.pfDelta));
  if (choice.ironDelta) res.iron = Math.max(0, round2(res.iron + choice.ironDelta));
  if (choice.foodDelta) res.grain = Math.max(0, round2(res.grain + choice.foodDelta));
  next = { ...next, resources: res };

  if (choice.prestigeDelta && next.dynasty) {
    const p = Math.max(0, next.dynasty.prestige + choice.prestigeDelta);
    next = { ...next, dynasty: { ...next.dynasty, prestige: p, peakPrestige: Math.max(next.dynasty.peakPrestige, p) } };
  }
  if (choice.pietyDelta && next.dynasty) {
    const py = Math.max(0, Math.min(200, (next.dynasty.piety ?? 15) + choice.pietyDelta));
    next = { ...next, dynasty: { ...next.dynasty, piety: py } };
  }
  if (choice.memoryId) {
    next = {
      ...next,
      villagers: next.villagers.map((v) =>
        v.id === active.actorAId || v.id === active.actorBId
          ? addVillagerMemory(v, choice.memoryId!, dayNumber)
          : v,
      ),
    };
  }
  if (choice.triggerThingRite) {
    const a = next.villagers.find((v) => v.id === active.actorAId);
    next = startMapRite(next, 'thing_assembly', `Сход: ${cfg.title}`, a?.x ?? 80, a?.y ?? 80, dayNumber + 1);
  }
  if (choice.unlockCodexId) {
    next = unlockCodexEntry(next, choice.unlockCodexId, dayNumber);
  }

  const isFinal = active.chapterIndex >= 2;
  const nextArcState: StoryArcState = isFinal
    ? {
        activeArc: null,
        completedArcIds: st.completedArcIds.includes(active.arcId)
          ? st.completedArcIds
          : [...st.completedArcIds, active.arcId],
        nextArcDay: dayNumber + 24,
      }
    : {
        ...st,
        activeArc: { ...active, chapterIndex: (active.chapterIndex + 1) as 0 | 1 | 2 },
      };

  const logText = `${cfg.title} (гл. ${active.chapterIndex + 1}): ${choice.label}.`;
  if (isFinal && next.dynasty) {
    next = {
      ...next,
      dynasty: {
        ...next.dynasty,
        chronicle: appendDynastyChronicle(next.dynasty.chronicle, {
          id: `chr-arc-${active.arcId}-${dayNumber}`,
          year: Math.floor((dayNumber - 1) / 180) + 1,
          day: dayNumber,
          kind: 'event',
          text: `Завершена история «${cfg.title}» (${active.actorAName}): ${choice.label}.`,
        }),
      },
    };
  }

  return {
    ok: true,
    summary: logText,
    settlement: {
      ...next,
      storyArcState: nextArcState,
      eventLog: appendEventLogs(next.eventLog, [{ id: `arc-${active.arcId}-${active.chapterIndex}-${dayNumber}`, day: dayNumber, kind: 'feast', text: logText }]),
    },
  };
}

export function normalizeV240SettlementFields(s: Record<string, unknown>): Pick<
  SettlementState,
  'gravestones' | 'activeRites' | 'storyArcState' | 'unlockedCodexIds'
> {
  const gravestones = Array.isArray(s.gravestones) ? (s.gravestones as SettlementState['gravestones']) : [];
  const activeRites = Array.isArray(s.activeRites) ? (s.activeRites as SettlementState['activeRites']) : [];
  const unlockedCodexIds = Array.isArray(s.unlockedCodexIds)
    ? s.unlockedCodexIds.filter((x): x is string => typeof x === 'string')
    : [...INITIAL_UNLOCKED_CODEX_IDS];
  const rawArc = s.storyArcState;
  const storyArcState: StoryArcState =
    rawArc && typeof rawArc === 'object' && !Array.isArray(rawArc)
      ? {
          activeArc: null,
          completedArcIds: Array.isArray((rawArc as Record<string, unknown>).completedArcIds)
            ? ((rawArc as Record<string, unknown>).completedArcIds as StoryArcId[])
            : [],
          nextArcDay:
            typeof (rawArc as Record<string, unknown>).nextArcDay === 'number'
              ? ((rawArc as Record<string, unknown>).nextArcDay as number)
              : 20,
        }
      : createInitialStoryArcState();
  return { gravestones, activeRites, storyArcState, unlockedCodexIds };
}
