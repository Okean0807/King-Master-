import {
  CALENDAR_MILESTONES,
  DAYS_PER_MONTH,
  DEFAULT_START_YEAR,
  HISTORICAL_MONTHS,
  MONTHS_PER_YEAR,
  type HistoricalMonthMeta,
} from '../data/calendarConfig';
import { DAYS_PER_YEAR } from '../data/worldConfig';

export interface HistoricalDateInfo {
  readonly dayOfMonth: number;
  readonly month: HistoricalMonthMeta;
  readonly historicalYear: number;
  readonly dayOfYear: number;
  readonly milestoneLabel: string | null;
}

export function getHistoricalYear(totalDays: number, startYear = DEFAULT_START_YEAR): number {
  const safeDays = Math.max(0, Math.floor(totalDays));
  const yearOffset = Math.floor(safeDays / DAYS_PER_YEAR);
  const dayInYear = safeDays % DAYS_PER_YEAR;
  const monthIdx = Math.min(MONTHS_PER_YEAR - 1, Math.floor(dayInYear / DAYS_PER_MONTH));
  // January (index 10) and February (index 11) belong to the next civil year after March start
  const winterRollover = monthIdx >= 10 ? 1 : 0;
  return startYear + yearOffset + winterRollover;
}

export function getHistoricalDateInfo(
  totalDays: number,
  startYear = DEFAULT_START_YEAR,
): HistoricalDateInfo {
  const safeDays = Math.max(0, Math.floor(totalDays));
  const dayInYearZero = safeDays % DAYS_PER_YEAR;
  const monthIdx = Math.min(MONTHS_PER_YEAR - 1, Math.floor(dayInYearZero / DAYS_PER_MONTH));
  const dayOfMonth = (dayInYearZero % DAYS_PER_MONTH) + 1;
  const month = HISTORICAL_MONTHS[monthIdx];
  const historicalYear = getHistoricalYear(safeDays, startYear);
  const dayOfYear = dayInYearZero + 1;
  const milestone = CALENDAR_MILESTONES.find((m) => m.dayOfYear === dayOfYear)?.label ?? null;
  return { dayOfMonth, month, historicalYear, dayOfYear, milestoneLabel: milestone };
}

export function formatGameDate(totalDays: number, startYear = DEFAULT_START_YEAR): string {
  const info = getHistoricalDateInfo(totalDays, startYear);
  return `${info.dayOfMonth} ${info.month.genitive} ${info.historicalYear} г.`;
}

export function formatShortDate(totalDays: number, startYear = DEFAULT_START_YEAR): string {
  const info = getHistoricalDateInfo(totalDays, startYear);
  return `${info.dayOfMonth} ${info.month.short} ${info.historicalYear}`;
}
