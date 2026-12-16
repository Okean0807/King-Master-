import type { SeasonId } from '../data/worldConfig';
import { evaluateAchievementsDaily } from './achievements';
import { stepAiAlliancesDaily } from './aiAlliances';
import { stepAiWarsDaily } from './aiWars';
import { stepCourtDaily } from './court';
import { stepCourtIntrigueDaily } from './courtIntrigue';
import { stepDucalInfluenceSeasonal } from './ducalInfluence';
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
  const afterIntrigue = stepCourtIntrigueDaily(afterCourt, season, dayNumber, seed);
  const afterWars = stepAiWarsDaily(afterIntrigue, dayNumber, year, seed);
  const afterAlliances = stepAiAlliancesDaily(afterWars, dayNumber, seed);
  const afterVisits = stepNobleVisitsDaily(afterAlliances, season, dayNumber, seed);
  const afterInfluence = isSeasonRollover ? stepDucalInfluenceSeasonal(afterVisits) : afterVisits;
  const afterVassal = isSeasonRollover ? stepPlayerVassalSeasonal(afterInfluence, dayNumber) : afterInfluence;
  return evaluateAchievementsDaily(afterVassal, dayNumber, year);
}
