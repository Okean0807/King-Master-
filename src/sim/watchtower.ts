import { WATCHTOWER_RULES } from '../data/dogsConfig';
import { TIER4_RULES } from '../data/tier4BuildingsConfig';
import { appendEventLogs } from './economyHelpers';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';
import type { Villager } from './villagers';

export interface WatchtowerActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export interface WatchtowerEffects {
  readonly completedTowers: number;
  readonly completedBergfrieds: number;
  readonly garrisonedArchers: number;
  readonly securityMoodBonus: number;
  readonly hasEarlyRaidWarning: boolean;
  readonly garrisonRangeBonusPct: number;
  readonly garrisonDamageReductionPct: number;
}

export function isDefenseTower(typeId: BuildingInstance['typeId']): boolean {
  return typeId === 'watchtower' || typeId === 'bergfried';
}

export function getTowerMaxGarrison(typeId: BuildingInstance['typeId']): number {
  return typeId === 'bergfried' ? TIER4_RULES.bergfried.maxGarrison : WATCHTOWER_RULES.maxGarrisonPerTower;
}

export function getWatchtowerGarrisonIds(
  settlement: SettlementState,
  buildingId: string,
): readonly string[] {
  const tower = settlement.buildings.find((b) => b.id === buildingId);
  const maxSlots = tower ? getTowerMaxGarrison(tower.typeId) : WATCHTOWER_RULES.maxGarrisonPerTower;
  const raw = settlement.watchtowerGarrisons[buildingId] ?? [];
  const aliveIds = new Set(settlement.villagers.map((v) => v.id));
  return raw.filter((id) => aliveIds.has(id)).slice(0, maxSlots);
}

export function getWatchtowerBuildingForVillager(
  settlement: SettlementState,
  villagerId: string,
): BuildingInstance | null {
  for (const b of settlement.buildings) {
    if (!isDefenseTower(b.typeId) || b.status !== 'completed') continue;
    const ids = settlement.watchtowerGarrisons[b.id];
    if (ids?.includes(villagerId)) return b;
  }
  return null;
}

export function isVillagerOnWatchtowerDuty(settlement: SettlementState, villagerId: string): boolean {
  return getWatchtowerBuildingForVillager(settlement, villagerId) !== null;
}

export function getWatchtowerCandidates(
  settlement: SettlementState,
  buildingId: string,
): readonly Villager[] {
  const assignedElsewhere = new Set<string>();
  for (const [bId, ids] of Object.entries(settlement.watchtowerGarrisons)) {
    if (bId === buildingId) continue;
    for (const id of ids) assignedElsewhere.add(id);
  }
  const currentSet = new Set(getWatchtowerGarrisonIds(settlement, buildingId));

  return settlement.villagers
    .filter((v) => !v.isMercenary && v.estate !== 'knecht' && !assignedElsewhere.has(v.id) && !currentSet.has(v.id))
    .sort((a, b) => {
      const aBow = a.equipment.weapon === 'bow' ? 1 : 0;
      const bBow = b.equipment.weapon === 'bow' ? 1 : 0;
      if (bBow !== aBow) return bBow - aBow;
      const aScore = a.skills.hunting * 2 + a.skills.combat;
      const bScore = b.skills.hunting * 2 + b.skills.combat;
      return bScore - aScore || a.name.localeCompare(b.name, 'ru');
    });
}

export function assignWatchtowerArcher(
  settlement: SettlementState,
  buildingId: string,
  villagerId: string,
  dayNumber: number,
): WatchtowerActionResult {
  const tower = settlement.buildings.find(
    (b) => b.id === buildingId && isDefenseTower(b.typeId) && b.status === 'completed',
  );
  if (!tower) return { ok: false, reason: 'Башня не достроена', settlement };

  const villager = settlement.villagers.find((v) => v.id === villagerId);
  if (!villager) return { ok: false, reason: 'Житель не найден', settlement };
  if (villager.isMercenary || villager.estate === 'knecht') {
    return { ok: false, reason: 'Кнехтов и наёмников нельзя ставить в дозор на башню', settlement };
  }

  const maxSlots = getTowerMaxGarrison(tower.typeId);
  const current = getWatchtowerGarrisonIds(settlement, buildingId);
  if (current.includes(villagerId)) return { ok: true, settlement };
  if (current.length >= maxSlots) {
    return { ok: false, reason: `В гарнизоне максимум ${maxSlots} стрелков`, settlement };
  }

  const nextGarrisons: Record<string, readonly string[]> = {};
  for (const [bId, ids] of Object.entries(settlement.watchtowerGarrisons)) {
    nextGarrisons[bId] = ids.filter((id) => id !== villagerId);
  }
  nextGarrisons[buildingId] = [...current, villagerId];

  const log: SettlementEventLogEntry = {
    id: `watchtower-assign-${dayNumber}-${buildingId}-${villagerId}`,
    day: dayNumber,
    kind: 'craft',
    text: `Дозор: ${villager.name} заступил на пост (${tower.label}).`,
  };
  return {
    ok: true,
    settlement: {
      ...settlement,
      watchtowerGarrisons: nextGarrisons,
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function removeWatchtowerArcher(
  settlement: SettlementState,
  buildingId: string,
  villagerId: string,
): WatchtowerActionResult {
  const current = getWatchtowerGarrisonIds(settlement, buildingId);
  if (!current.includes(villagerId)) return { ok: false, reason: 'Стрелок не состоит в этом дозоре', settlement };
  return {
    ok: true,
    settlement: {
      ...settlement,
      watchtowerGarrisons: {
        ...settlement.watchtowerGarrisons,
        [buildingId]: current.filter((id) => id !== villagerId),
      },
    },
  };
}

export function getWatchtowerEffects(settlement: SettlementState): WatchtowerEffects {
  let completedTowers = 0;
  let completedBergfrieds = 0;
  let garrisonedArchers = 0;
  for (const b of settlement.buildings) {
    if (b.status !== 'completed') continue;
    if (b.typeId === 'watchtower') {
      completedTowers += 1;
      garrisonedArchers += getWatchtowerGarrisonIds(settlement, b.id).length;
    } else if (b.typeId === 'bergfried') {
      completedBergfrieds += 1;
      garrisonedArchers += getWatchtowerGarrisonIds(settlement, b.id).length;
    }
  }
  const hasBergfried = completedBergfrieds > 0;
  const totalTowers = completedTowers + completedBergfrieds;
  return {
    completedTowers: totalTowers,
    completedBergfrieds,
    garrisonedArchers,
    securityMoodBonus: hasBergfried
      ? TIER4_RULES.bergfried.securityMoodBonus
      : completedTowers > 0
        ? WATCHTOWER_RULES.securityMoodBonus
        : 0,
    hasEarlyRaidWarning: totalTowers > 0,
    garrisonRangeBonusPct: hasBergfried
      ? Math.round(TIER4_RULES.bergfried.rangeBonus * 100)
      : WATCHTOWER_RULES.garrisonRangeBonusPct,
    garrisonDamageReductionPct: hasBergfried
      ? Math.round(TIER4_RULES.bergfried.incomingDamageReduction * 100)
      : WATCHTOWER_RULES.garrisonDamageReductionPct,
  };
}

export function normalizeWatchtowerGarrisons(
  raw: unknown,
  buildings: readonly BuildingInstance[],
  villagers: readonly Villager[],
): Readonly<Record<string, readonly string[]>> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const towerById = new Map(buildings.filter((b) => isDefenseTower(b.typeId)).map((b) => [b.id, b]));
  const validVillagers = new Set(villagers.map((v) => v.id));
  const used = new Set<string>();
  const out: Record<string, readonly string[]> = {};
  for (const [bId, val] of Object.entries(raw as Record<string, unknown>)) {
    const tower = towerById.get(bId);
    if (!tower || !Array.isArray(val)) continue;
    const maxSlots = getTowerMaxGarrison(tower.typeId);
    const list: string[] = [];
    for (const id of val) {
      if (typeof id === 'string' && validVillagers.has(id) && !used.has(id) && list.length < maxSlots) {
        used.add(id);
        list.push(id);
      }
    }
    if (list.length > 0) out[bId] = list;
  }
  return out;
}
