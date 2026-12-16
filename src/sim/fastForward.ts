import { getActiveDisaster } from './disasterTypes';
import type { CalendarState } from './engine';
import { getFoodDaysRemaining } from './foodEmergency';
import type { SettlementState } from './settlement';

export interface FastForwardCheck {
  readonly stop: boolean;
  readonly reason?: string;
}

export function shouldStopFastForward(
  prevCal: CalendarState,
  nextCal: CalendarState,
  prevSettlement: SettlementState,
  nextSettlement: SettlementState,
  prevCompletedCount: number,
  nextCompletedCount: number,
): FastForwardCheck {
  if (nextCal.season !== prevCal.season) {
    return { stop: true, reason: 'Сменился сезон' };
  }
  if (nextCompletedCount > prevCompletedCount) {
    return { stop: true, reason: 'Завершена постройка' };
  }
  if (
    (nextSettlement.merchants.overland !== null && prevSettlement.merchants.overland === null) ||
    (nextSettlement.merchants.river !== null && prevSettlement.merchants.river === null)
  ) {
    return { stop: true, reason: 'Прибыл купец' };
  }
  if (
    (nextSettlement.activeRaid && !prevSettlement.activeRaid) ||
    (nextSettlement.pendingRaidWarning && !prevSettlement.pendingRaidWarning)
  ) {
    return { stop: true, reason: 'Военная тревога' };
  }
  if (getActiveDisaster(nextSettlement) && !getActiveDisaster(prevSettlement)) {
    return { stop: true, reason: 'Стихийное бедствие' };
  }
  if (
    (nextSettlement.activeEvent && !prevSettlement.activeEvent) ||
    (nextSettlement.nobleVisits?.pendingVisit && !prevSettlement.nobleVisits?.pendingVisit) ||
    (nextSettlement.courtIntrigue?.activePlot && !prevSettlement.courtIntrigue?.activePlot) ||
    (nextSettlement.capturedSpies?.length ?? 0) > (prevSettlement.capturedSpies?.length ?? 0)
  ) {
    return { stop: true, reason: 'Важное событие' };
  }
  const prevFoodDays = getFoodDaysRemaining(prevSettlement, prevCal.season);
  const nextFoodDays = getFoodDaysRemaining(nextSettlement, nextCal.season);
  if (nextFoodDays < 5 && prevFoodDays >= 5) {
    return { stop: true, reason: 'Угроза голода (< 5 дн. еды)' };
  }
  if (nextSettlement.outcome.status !== prevSettlement.outcome.status) {
    return { stop: true, reason: 'Итог кампании' };
  }
  return { stop: false };
}

export function shouldAutoPauseOnEvent(
  prevCal: CalendarState,
  nextCal: CalendarState,
  prevSettlement: SettlementState,
  nextSettlement: SettlementState,
): string | null {
  if (
    (nextSettlement.merchants.overland !== null && prevSettlement.merchants.overland === null) ||
    (nextSettlement.merchants.river !== null && prevSettlement.merchants.river === null)
  ) {
    return 'Прибыл купец';
  }
  if (
    (nextSettlement.activeRaid && !prevSettlement.activeRaid) ||
    (nextSettlement.pendingRaidWarning && !prevSettlement.pendingRaidWarning)
  ) {
    return 'Военная тревога';
  }
  if (getActiveDisaster(nextSettlement) && !getActiveDisaster(prevSettlement)) {
    return 'Стихийное бедствие';
  }
  if (
    (nextSettlement.activeEvent && !prevSettlement.activeEvent) ||
    (nextSettlement.nobleVisits?.pendingVisit && !prevSettlement.nobleVisits?.pendingVisit) ||
    (nextSettlement.courtIntrigue?.activePlot && !prevSettlement.courtIntrigue?.activePlot) ||
    (nextSettlement.capturedSpies?.length ?? 0) > (prevSettlement.capturedSpies?.length ?? 0)
  ) {
    return 'Важное событие';
  }
  const prevFoodDays = getFoodDaysRemaining(prevSettlement, prevCal.season);
  const nextFoodDays = getFoodDaysRemaining(nextSettlement, nextCal.season);
  if (nextFoodDays < 3 && prevFoodDays >= 3) {
    return 'Угроза голода (< 3 дн. еды)';
  }
  return null;
}

