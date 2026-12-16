import type { SeasonId } from '../data/worldConfig';
import { stepAiWarsDaily } from './aiWars';
import { stepCourtDaily } from './court';
import { stepNobleVisitsDaily } from './nobleVisits';
import type { SettlementState } from './settlement';
import { stepPlayerVassalSeasonal } from './vassalPlayer';

export function stepV093SystemsDaily(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  year: number,
  isSeasonRollover: boolean,
  seed: number,
): SettlementState {
  const afterCourt = stepCourtDaily(settlement, dayNumber, isSeasonRollover);
  const afterWars = stepAiWarsDaily(afterCourt, dayNumber, year, seed);
  const afterVisits = stepNobleVisitsDaily(afterWars, season, dayNumber, seed);
  return isSeasonRollover ? stepPlayerVassalSeasonal(afterVisits, dayNumber) : afterVisits;
}
