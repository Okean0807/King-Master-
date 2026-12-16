import type { SeasonId } from '../data/worldConfig';
import { round2 } from './economyHelpers';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';

export type FallbackTaskId =
  | 'firefighting'
  | 'rubble'
  | 'emergency_firewood'
  | 'chop_wood'
  | 'haul_stone'
  | 'tend_barn'
  | 'patrol_border'
  | 'haul_goods';

export const FALLBACK_TASK_LABELS: Readonly<Record<FallbackTaskId, string>> = {
  firefighting: 'тушение пожара',
  rubble: 'разбор завалов',
  emergency_firewood: 'срочная колка дров',
  chop_wood: 'колка дров',
  haul_stone: 'добыча камня',
  tend_barn: 'помощь в хлеву',
  patrol_border: 'патруль границ',
  haul_goods: 'переноска припасов',
};

export function selectWorkerFallbackTask(
  settlement: SettlementState,
  villager: Villager,
  _season: SeasonId,
): FallbackTaskId | null {
  if (settlement.autoHelpIdleWorkers === false) return null;
  if (villager.age < 14 || villager.isMercenary || villager.role === 'retainer' || villager.role === 'priest') {
    return null;
  }

  // 1. Critical settlement tasks
  const activeDis = settlement.environment?.activeDisaster?.id;
  if (activeDis === 'wildfire') return 'firefighting';
  if (activeDis === 'landslide') return 'rubble';
  const houseCount = Math.max(1, settlement.buildings.filter((b) => b.status === 'completed' && b.typeId === 'langhaus').length);
  if (settlement.resources.firewood < houseCount * 15 * 45) {
    return 'emergency_firewood';
  }

  // 2. Role-aligned helper tasks
  switch (villager.role) {
    case 'farmer':
      return settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'barn')
        ? 'tend_barn'
        : 'chop_wood';
    case 'builder':
      return settlement.resources.stone < 250 ? 'haul_stone' : 'chop_wood';
    case 'fisher':
      return settlement.resources.firewood < 1200 ? 'chop_wood' : 'haul_goods';
    case 'hunter':
      return 'patrol_border';
    case 'smith':
      return settlement.resources.firewood < 1000 ? 'chop_wood' : 'haul_goods';
    default:
      return 'haul_goods';
  }
}

export function applyFallbackTasksProduction(
  settlement: SettlementState,
  deltaDays: number,
): SettlementState {
  if (settlement.autoHelpIdleWorkers === false || deltaDays <= 0) return settlement;
  const r = { ...settlement.resources };
  let changed = false;

  for (const v of settlement.villagers) {
    const task = v.currentFallbackTask;
    if (!task) continue;
    changed = true;
    if (task === 'emergency_firewood' || task === 'chop_wood') {
      r.firewood = round2(r.firewood + 14 * deltaDays);
    } else if (task === 'haul_stone') {
      r.stone = round2(r.stone + 8 * deltaDays);
    } else if (task === 'tend_barn') {
      r.dairy = round2(r.dairy + 1.5 * deltaDays);
    }
  }
  return changed ? { ...settlement, resources: r } : settlement;
}

export function countPatrollingFallbackWorkers(settlement: SettlementState): number {
  if (settlement.autoHelpIdleWorkers === false) return 0;
  return settlement.villagers.filter((v) => v.currentFallbackTask === 'patrol_border').length;
}
