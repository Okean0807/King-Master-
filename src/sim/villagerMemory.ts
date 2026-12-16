import {
  DREAMS_CONFIG,
  DREAM_ORDER,
  MEMORY_TEMPLATES,
  type VillagerDream,
  type VillagerMemory,
  type VillagerMemoryId,
} from '../data/villagerLifeConfig';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs } from './economyHelpers';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function assignInitialDream(villagerId: string, age: number): VillagerDream | null {
  if (age < 15) return null;
  const idx = hashStr(villagerId) % DREAM_ORDER.length;
  const id = DREAM_ORDER[idx]!;
  return { ...DREAMS_CONFIG[id] };
}

export function addVillagerMemory(
  villager: Villager,
  templateId: VillagerMemoryId,
  dayNumber: number,
  customLabel?: string,
): Villager {
  const tpl = MEMORY_TEMPLATES[templateId];
  const entry: VillagerMemory = {
    id: templateId,
    label: customLabel ?? tpl.label,
    moodDelta: tpl.moodDelta,
    expiresOnDay: dayNumber + tpl.durationDays,
  };
  const filtered = (villager.memories ?? []).filter((m) => m.id !== templateId && m.expiresOnDay >= dayNumber);
  const nextMemories = [entry, ...filtered].slice(0, 6);
  const nextMood = Math.max(0, Math.min(100, villager.needs.mood + Math.round(tpl.moodDelta * 0.4)));
  return {
    ...villager,
    memories: nextMemories,
    needs: { ...villager.needs, mood: nextMood },
  };
}

export function getVillagerMemoryMoodDelta(villager: Villager, dayNumber: number): number {
  let sum = 0;
  for (const m of villager.memories ?? []) {
    if (m.expiresOnDay >= dayNumber) sum += m.moodDelta;
  }
  return Math.max(-30, Math.min(30, sum));
}

export function checkDreamFulfilled(villager: Villager, settlement: SettlementState): boolean {
  const dream = villager.dream;
  if (!dream || dream.fulfilledDay !== undefined) return false;
  switch (dream.id) {
    case 'warm_home':
      return Boolean(villager.homeId) && villager.needs.warmth >= 70 && settlement.resources.firewood >= 120;
    case 'family':
      return Boolean(villager.spouseId);
    case 'stone_temple':
      return settlement.buildings.some(
        (b) => b.status === 'completed' && (b.typeId === 'chapel' || b.typeId === 'sacred_grove' || b.typeId === 'cathedral'),
      ) || Boolean(settlement.modularRooms?.some((r) => r.roomType === 'chapel'));
    case 'good_blade':
      return Boolean(villager.equipment.weapon)
        || settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'smithy');
    case 'court_seat':
      return villager.estate === 'edeling'
        || Object.values(settlement.court?.advisors ?? {}).some((a) => a?.villagerId === villager.id);
    case 'prosperous_fair':
      return Boolean(settlement.deepTrade?.hasMarktrecht) || Boolean(settlement.activeRites?.some((r) => r.kind === 'fair_tents'));
  }
}

export function applyDreamFulfillment(
  villager: Villager,
  dayNumber: number,
): Villager {
  if (!villager.dream) return villager;
  const skillKey = villager.dream.skillReward;
  const curSkill = villager.skills[skillKey] ?? 1;
  const withDream: Villager = {
    ...villager,
    dream: { ...villager.dream, fulfilledDay: dayNumber },
    skills: { ...villager.skills, [skillKey]: Math.min(10, curSkill + 1) },
  };
  return addVillagerMemory(withDream, 'dream_fulfilled', dayNumber);
}

export function stepVillagerMemoriesAndDreams(
  settlement: SettlementState,
  dayNumber: number,
): SettlementState {
  let changed = false;
  const hasStoneRoom = (settlement.modularRooms ?? []).some(
    (r) => r.quality === 'stone_manor' || r.quality === 'noble_chambers',
  );
  const newEvents: { id: string; day: number; kind: 'feast'; text: string }[] = [];
  let nextChronicle = settlement.dynasty?.chronicle;

  const nextVillagers = settlement.villagers.map((v) => {
    let cur = v;
    if (!cur.dream && cur.age >= 15) {
      cur = { ...cur, dream: assignInitialDream(cur.id, cur.age) };
      changed = true;
    }

    const activeMem = (cur.memories ?? []).filter((m) => m.expiresOnDay >= dayNumber);
    if (activeMem.length !== (cur.memories ?? []).length) {
      cur = { ...cur, memories: activeMem };
      changed = true;
    }

    if (cur.needs.hunger < 22 && !activeMem.some((m) => m.id === 'hunger')) {
      cur = addVillagerMemory(cur, 'hunger', dayNumber);
      changed = true;
    } else if (cur.needs.warmth < 25 && !activeMem.some((m) => m.id === 'cold')) {
      cur = addVillagerMemory(cur, 'cold', dayNumber);
      changed = true;
    } else if (hasStoneRoom && cur.homeId && !activeMem.some((m) => m.id === 'stone_home')) {
      cur = addVillagerMemory(cur, 'stone_home', dayNumber);
      changed = true;
    }

    if (checkDreamFulfilled(cur, settlement)) {
      cur = applyDreamFulfillment(cur, dayNumber);
      changed = true;
      const msg = `${cur.name} исполнил мечту «${cur.dream?.label}» (+15 Настроя, +1 навык).`;
      newEvents.push({ id: `dream-${cur.id}-${dayNumber}`, day: dayNumber, kind: 'feast', text: msg });
      if (nextChronicle) {
        nextChronicle = appendDynastyChronicle(nextChronicle, {
          id: `chr-dream-${cur.id}-${dayNumber}`,
          year: Math.floor((dayNumber - 1) / 180) + 1,
          day: dayNumber,
          kind: 'event',
          text: msg,
        });
      }
    }

    const memDelta = getVillagerMemoryMoodDelta(cur, dayNumber);
    if (memDelta !== 0 && dayNumber % 3 === 0) {
      const nudge = memDelta > 0 ? 1 : -1;
      cur = { ...cur, needs: { ...cur.needs, mood: Math.max(0, Math.min(100, cur.needs.mood + nudge)) } };
      changed = true;
    }
    return cur;
  });

  if (!changed) return settlement;
  return {
    ...settlement,
    villagers: nextVillagers,
    ...(settlement.dynasty && nextChronicle ? { dynasty: { ...settlement.dynasty, chronicle: nextChronicle } } : {}),
    ...(newEvents.length > 0 ? { eventLog: appendEventLogs(settlement.eventLog, newEvents) } : {}),
  };
}

export function fulfillRandomVillagerDream(settlement: SettlementState, dayNumber: number): SettlementState {
  const idx = settlement.villagers.findIndex((v) => v.dream && v.dream.fulfilledDay === undefined);
  const targetIdx = idx >= 0 ? idx : settlement.villagers.findIndex((v) => v.age >= 15);
  if (targetIdx < 0) return settlement;
  const target = settlement.villagers[targetIdx]!;
  const withDream = target.dream ? target : { ...target, dream: assignInitialDream(target.id, target.age) };
  const done = applyDreamFulfillment(withDream, dayNumber);
  const nextVillagers = [...settlement.villagers];
  nextVillagers[targetIdx] = done;
  return {
    ...settlement,
    villagers: nextVillagers,
    eventLog: appendEventLogs(settlement.eventLog, [
      { id: `dev-dream-${done.id}-${dayNumber}`, day: dayNumber, kind: 'feast', text: `${done.name} исполнил мечту «${done.dream?.label}»!` },
    ]),
  };
}
