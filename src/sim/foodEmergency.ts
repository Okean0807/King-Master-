import { LIVESTOCK_ORDER } from '../data/livestockConfig';
import { getNonGrainFoodKg } from '../data/resourcesConfig';
import type { SeasonId } from '../data/worldConfig';
import { appendEventLogs, round2 } from './economyHelpers';
import { slaughterLivestockAnimal } from './livestock';
import { calculateDailyDemand, type SettlementState } from './settlement';

export const EMERGENCY_FOOD_BUY_COST_PF = 40;
export const EMERGENCY_FOOD_BUY_GAIN_KG = 80;
export const EMERGENCY_FOOD_BUY_COOLDOWN_DAYS = 15;

export interface EmergencyFoodResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export function getAvailableFoodKg(settlement: SettlementState): number {
  const r = settlement.resources;
  const nonGrain = getNonGrainFoodKg(r);
  const availGrain = settlement.seedReserveLocked
    ? Math.max(0, r.grain - settlement.seedReserveKg)
    : r.grain;
  return round2(nonGrain + availGrain);
}

export function getFoodDaysRemaining(
  settlement: SettlementState,
  season: SeasonId,
): number {
  const demand = calculateDailyDemand(settlement, season).foodKgPerDay;
  if (demand <= 0) return 99;
  return Math.max(0, Math.floor(getAvailableFoodKg(settlement) / demand));
}

export function getEmergencyFoodBuyStatus(
  settlement: SettlementState,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly cooldownLeftDays: number } {
  const lastDay = settlement.lastEmergencyFoodBuyDay ?? -999;
  const elapsed = dayNumber - lastDay;
  if (elapsed < EMERGENCY_FOOD_BUY_COOLDOWN_DAYS) {
    const left = EMERGENCY_FOOD_BUY_COOLDOWN_DAYS - elapsed;
    return {
      ok: false,
      cooldownLeftDays: left,
      reason: `Повторная закупка через ${left} дн.`,
    };
  }
  if (settlement.resources.pfennigs < EMERGENCY_FOOD_BUY_COST_PF) {
    return {
      ok: false,
      cooldownLeftDays: 0,
      reason: `Нужно ${EMERGENCY_FOOD_BUY_COST_PF} пф. (в казне ${Math.floor(settlement.resources.pfennigs)} пф.)`,
    };
  }
  return { ok: true, cooldownLeftDays: 0 };
}

export function buyEmergencyFood(
  settlement: SettlementState,
  dayNumber: number,
): EmergencyFoodResult {
  const status = getEmergencyFoodBuyStatus(settlement, dayNumber);
  if (!status.ok) {
    return { ok: false, reason: status.reason, settlement };
  }
  const nextRes = {
    ...settlement.resources,
    pfennigs: round2(settlement.resources.pfennigs - EMERGENCY_FOOD_BUY_COST_PF),
    meatSalted: round2(settlement.resources.meatSalted + 40),
    grain: round2(settlement.resources.grain + 40),
  };
  const msg = `Срочная закупка провизии у соседей: −${EMERGENCY_FOOD_BUY_COST_PF} пф. → +40 кг солёного мяса и +40 кг зерна.`;
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: nextRes,
      lastEmergencyFoodBuyDay: dayNumber,
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `emerg-food-${dayNumber}`, day: dayNumber, kind: 'trade', text: msg },
      ]),
    },
  };
}

export function slaughterEmergencyLivestock(
  settlement: SettlementState,
  dayNumber: number,
): EmergencyFoodResult {
  const preferredOrder = ['pig', 'sheep', 'cow', 'ox', 'chickens', 'horse'] as const;
  const species =
    preferredOrder.find((sp) => (settlement.livestock[sp] ?? 0) > 0) ??
    LIVESTOCK_ORDER.find((sp) => (settlement.livestock[sp] ?? 0) > 0);
  if (!species) {
    return { ok: false, reason: 'В хлеву нет скота для срочного забоя', settlement };
  }
  const res = slaughterLivestockAnimal(settlement, species, dayNumber);
  return { ok: res.ok, reason: res.reason, settlement: res.settlement };
}
