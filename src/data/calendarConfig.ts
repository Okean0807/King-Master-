import type { SeasonId } from './worldConfig';

export const START_YEAR_OPTIONS = [850, 919, 962] as const;
export type StartYearOption = (typeof START_YEAR_OPTIONS)[number];
export const DEFAULT_START_YEAR = 919;

export const DAYS_PER_MONTH = 15;
export const MONTHS_PER_YEAR = 12;

export interface HistoricalMonthMeta {
  readonly index: number;
  readonly name: string;
  readonly genitive: string;
  readonly short: string;
  readonly season: SeasonId;
}

export const HISTORICAL_MONTHS: readonly HistoricalMonthMeta[] = [
  { index: 0, name: 'Март', genitive: 'марта', short: 'мар.', season: 'spring' },
  { index: 1, name: 'Апрель', genitive: 'апреля', short: 'апр.', season: 'spring' },
  { index: 2, name: 'Май', genitive: 'мая', short: 'мая', season: 'spring' },
  { index: 3, name: 'Июнь', genitive: 'июня', short: 'июн.', season: 'summer' },
  { index: 4, name: 'Июль', genitive: 'июля', short: 'июл.', season: 'summer' },
  { index: 5, name: 'Август', genitive: 'августа', short: 'авг.', season: 'summer' },
  { index: 6, name: 'Сентябрь', genitive: 'сентября', short: 'сен.', season: 'autumn' },
  { index: 7, name: 'Октябрь', genitive: 'октября', short: 'окт.', season: 'autumn' },
  { index: 8, name: 'Ноябрь', genitive: 'ноября', short: 'ноя.', season: 'autumn' },
  { index: 9, name: 'Декабрь', genitive: 'декабря', short: 'дек.', season: 'winter' },
  { index: 10, name: 'Январь', genitive: 'января', short: 'янв.', season: 'winter' },
  { index: 11, name: 'Февраль', genitive: 'февраля', short: 'фев.', season: 'winter' },
];

export interface CalendarMilestoneMeta {
  readonly dayOfYear: number;
  readonly label: string;
}

export const CALENDAR_MILESTONES: readonly CalendarMilestoneMeta[] = [
  { dayOfYear: 31, label: 'Майский сход' },
  { dayOfYear: 121, label: 'Мартынов день' },
  { dayOfYear: 145, label: 'Йоль / Рождество' },
];
