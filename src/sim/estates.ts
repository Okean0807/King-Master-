import {
  ESTATES_CONFIG,
  ESTATE_PROMOTION_RULES,
  type SocialEstateId,
} from '../data/estatesConfig';
import type { EquipmentStock } from '../data/equipmentConfig';
import type { VillagerRoleId } from '../data/villagersConfig';
import { appendEventLogs, round2 } from './economyHelpers';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';

export interface EstateActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export function canAssignVillagerRole(
  estate: SocialEstateId,
  role: VillagerRoleId,
): { readonly ok: boolean; readonly reason?: string } {
  const cfg = ESTATES_CONFIG[estate];
  if (!cfg.canLabor && role === 'laborer') {
    return {
      ok: false,
      reason: 'Эделинги не выполняют чёрную работу (роль «Разнорабочий» запрещена)',
    };
  }
  if (role === 'retainer' && !cfg.canJoinRetinue) {
    return {
      ok: false,
      reason: `Сословие «${cfg.label}» не допускается в постоянную дружину`,
    };
  }
  return { ok: true };
}

export function getEstateWorkSpeedBonus(estate: SocialEstateId, role: VillagerRoleId): number {
  const cfg = ESTATES_CONFIG[estate];
  return cfg.bonusRoles.includes(role) ? cfg.roleWorkSpeedBonus : 0;
}

export function returnVillagerEquipmentToStock(
  stock: Readonly<EquipmentStock>,
  v: Villager,
): EquipmentStock {
  const next = { ...stock };
  const slots = ['weapon', 'shield', 'armor', 'helmet'] as const;
  for (const slot of slots) {
    const itemId = v.equipment[slot];
    if (itemId) {
      next[itemId] = (next[itemId] ?? 0) + 1;
    }
  }
  return next;
}

export function promoteKnechtToMinisterial(
  settlement: SettlementState,
  villagerId: string,
  dayNumber: number,
): EstateActionResult {
  if (settlement.settlementTier < ESTATE_PROMOTION_RULES.minTier) {
    return {
      ok: false,
      reason: 'Возвышение в министериалы доступно с Тира 2 («Укреплённый двор»)',
      settlement,
    };
  }

  const target = settlement.villagers.find((v) => v.id === villagerId);
  if (!target) {
    return { ok: false, reason: 'Житель не найден', settlement };
  }
  if (target.estate !== 'knecht') {
    return { ok: false, reason: 'Возвысить в министериалы можно только кнехта', settlement };
  }
  if (settlement.resources.pfennigs < ESTATE_PROMOTION_RULES.costPfennigs) {
    return {
      ok: false,
      reason: `Нужно ${ESTATE_PROMOTION_RULES.costPfennigs} пф. в казне`,
      settlement,
    };
  }

  const nextVillagers = settlement.villagers.map((v) => {
    if (v.id === villagerId) {
      return {
        ...v,
        estate: 'ministerial' as const,
        skills: {
          ...v.skills,
          combat: Math.min(10, v.skills.combat + ESTATE_PROMOTION_RULES.combatBonus),
        },
        needs: {
          ...v.needs,
          mood: Math.min(100, v.needs.mood + ESTATE_PROMOTION_RULES.moodBoost),
        },
        lowMoodDays: 0,
      };
    }
    if (v.estate === 'edeling') {
      return {
        ...v,
        needs: {
          ...v.needs,
          mood: Math.max(5, v.needs.mood + ESTATE_PROMOTION_RULES.edelingMoodPenalty),
        },
      };
    }
    return v;
  });

  const edelingCount = settlement.villagers.filter((v) => v.estate === 'edeling').length;
  const log: SettlementEventLogEntry = {
    id: `promote-ministerial-${dayNumber}-${target.id}`,
    day: dayNumber,
    kind: 'feast',
    text: `${target.name} возвышен в министериалы (−${ESTATE_PROMOTION_RULES.costPfennigs} пф., +${ESTATE_PROMOTION_RULES.combatBonus} к бою)${
      edelingCount > 0 ? `; эделинги недовольны (${ESTATE_PROMOTION_RULES.edelingMoodPenalty} настроя)` : ''
    }`,
  };

  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: {
        ...settlement.resources,
        pfennigs: round2(settlement.resources.pfennigs - ESTATE_PROMOTION_RULES.costPfennigs),
      },
      villagers: nextVillagers,
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function stepEstateDailyEffects(
  settlement: SettlementState,
  dayNumber: number,
): SettlementState {
  const remaining: Villager[] = [];
  const departed: Villager[] = [];
  let nextStock = { ...settlement.equipmentStock };

  for (const v of settlement.villagers) {
    const cfg = ESTATES_CONFIG[v.estate];
    const nextLowDays =
      v.needs.mood < 20 ? (Number.isFinite(v.lowMoodDays) ? v.lowMoodDays : 0) + 1 : 0;

    if (cfg.leavesOnLowMood && nextLowDays > cfg.lowMoodMaxDays) {
      departed.push(v);
      nextStock = returnVillagerEquipmentToStock(nextStock, v);
      continue;
    }

    remaining.push(nextLowDays === v.lowMoodDays ? v : { ...v, lowMoodDays: nextLowDays });
  }

  if (departed.length === 0) {
    const changed = remaining.some((v, idx) => v !== settlement.villagers[idx]);
    return changed ? { ...settlement, villagers: remaining } : settlement;
  }

  const synced = reassignHomesAndSyncOccupants(remaining, settlement.buildings);
  const warmClothesCount = synced.villagers.filter((v) => v.hasWarmClothes).length;
  const names = departed.map((v) => v.name).join(', ');
  const log: SettlementEventLogEntry = {
    id: `friling-leave-${dayNumber}-${departed.length}`,
    day: dayNumber,
    kind: 'warning',
    text:
      departed.length === 1
        ? `Фрилинг ${names} покинул поселение из-за долгого уныния (<20% настроя >5 дн.)`
        : `Фрилинги (${names}) покинули поселение из-за долгого уныния (<20% настроя >5 дн.)`,
  };

  return {
    ...settlement,
    population: synced.villagers.length,
    villagers: synced.villagers,
    buildings: synced.buildings,
    equipmentStock: nextStock,
    resources: { ...settlement.resources, warmClothes: warmClothesCount },
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}
