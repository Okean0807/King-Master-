import { EQUIPMENT_ORDER, type VillagerEquipment } from '../data/equipmentConfig';
import { ESTATES_CONFIG } from '../data/estatesConfig';
import { appendEventLogs } from './economyHelpers';
import type { SettlementEventLogEntry, SettlementState } from './settlement';

export const DEV_EQUIPMENT_KIT = {
  spear: 4,
  sax: 4,
  roundShield: 4,
  gambeson: 4,
  helmet: 4,
  chainmail: 2,
  sword: 2,
} as const;

export function forceUnlockTier3State(
  settlement: SettlementState,
  dayNumber: number,
): SettlementState {
  if (settlement.settlementTier >= 3) {
    return settlement;
  }
  const log: SettlementEventLogEntry = {
    id: `dev-tier3-${dayNumber}`,
    day: dayNumber,
    kind: 'feast',
    text: '[DEV] Мгновенно открыт Тир 3: Деревянный бург (Wallburg).',
  };
  return {
    ...settlement,
    settlementTier: 3,
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}

export function addDevEquipmentKitState(
  settlement: SettlementState,
  dayNumber: number,
): SettlementState {
  const nextStock = { ...settlement.equipmentStock };
  for (const id of EQUIPMENT_ORDER) {
    const bonus = DEV_EQUIPMENT_KIT[id as keyof typeof DEV_EQUIPMENT_KIT] ?? 0;
    if (bonus > 0) {
      nextStock[id] = (nextStock[id] ?? 0) + bonus;
    }
  }
  const log: SettlementEventLogEntry = {
    id: `dev-equipment-kit-${dayNumber}-${nextStock.spear}`,
    day: dayNumber,
    kind: 'craft',
    text: '[DEV] Выдан комплект дружины (+4 копья, +4 скрамасакса, +4 щита, +4 стёганки, +4 шлема, +2 кольчуги, +2 меча).',
  };
  return {
    ...settlement,
    equipmentStock: nextStock,
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}

export function assembleDevTestRetinueState(
  settlement: SettlementState,
  dayNumber: number,
): SettlementState {
  const estateRank = (e: SettlementState['villagers'][number]['estate']): number =>
    e === 'edeling' ? 0 : e === 'ministerial' ? 1 : e === 'friling' ? 2 : 3;
  const eligibleIds = settlement.villagers
    .filter((v) => !v.isMercenary && ESTATES_CONFIG[v.estate].canJoinRetinue)
    .sort((a, b) => estateRank(a.estate) - estateRank(b.estate) || b.skills.combat - a.skills.combat)
    .slice(0, 4)
    .map((v) => v.id);

  const selected = new Set(eligibleIds);
  let kitIdx = 0;
  const nextVillagers = settlement.villagers.map((v) => {
    if (!selected.has(v.id)) return v;
    const eq: VillagerEquipment = {
      weapon: kitIdx === 0 ? 'sword' : kitIdx % 2 === 1 ? 'spear' : 'sax',
      shield: 'roundShield',
      armor: kitIdx < 2 ? 'chainmail' : 'gambeson',
      helmet: 'helmet',
    };
    kitIdx += 1;
    return {
      ...v,
      role: 'retainer' as const,
      squadId: 'squad-1',
      hasWarmClothes: true,
      equipment: eq,
      skills: { ...v.skills, combat: Math.max(v.skills.combat, 6) },
    };
  });

  const nextPrevRoles = { ...settlement.militiaPreviousRoles };
  for (const id of eligibleIds) delete nextPrevRoles[id];

  const log: SettlementEventLogEntry = {
    id: `dev-retinue-${dayNumber}-${eligibleIds.length}`,
    day: dayNumber,
    kind: 'feast',
    text: `[DEV] Собрана тест-дружина (${eligibleIds.length} бойц. в броне) в отряде «Дружина».`,
  };
  return {
    ...settlement,
    militiaPreviousRoles: nextPrevRoles,
    villagers: nextVillagers,
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}
