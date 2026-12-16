import type { SeasonId } from '../data/worldConfig';
import { evaluateAchievementsDaily } from './achievements';
import { stepAiAlliancesDaily } from './aiAlliances';
import { stepAiWarsDaily } from './aiWars';
import { stepCommunityRitesDaily } from './communityRites';
import { stepCourtDaily } from './court';
import { stepCourtIntrigueDaily } from './courtIntrigue';
import { stepDucalInfluenceSeasonal } from './ducalInfluence';
import { stepNobleVisitsDaily } from './nobleVisits';
import type { SettlementState } from './settlement';
import { stepStoryArcsDaily } from './storyArcs';
import { stepPlayerVassalSeasonal } from './vassalPlayer';
import { stepVillagerMemoriesAndDreams } from './villagerMemory';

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
  const afterLife = stepVillagerMemoriesAndDreams(afterVassal, dayNumber);
  const afterRites = stepCommunityRitesDaily(afterLife, dayNumber);
  const afterArcs = stepStoryArcsDaily(afterRites, dayNumber, seed);
  return evaluateAchievementsDaily(afterArcs, dayNumber, year);
}
