export type CourtPlotType = 'embezzlement' | 'leak_secrets' | 'usurp_attempt';
export type CourtPlotDecisionId = 'imprison' | 'banish' | 'thing_trial' | 'hush_bribe';

export interface CourtPlotDecisionMeta {
  readonly id: CourtPlotDecisionId;
  readonly label: string;
  readonly summary: string;
}

export const COURT_PLOT_DECISIONS: readonly CourtPlotDecisionMeta[] = [
  {
    id: 'imprison',
    label: 'Бросить в темницу',
    summary: 'Снять с должности, в пленные, +10 Престижа, −10 отн. с сословием',
  },
  {
    id: 'banish',
    label: 'Изгнать из удела',
    summary: 'Снять с должности и удалить из двора без штрафа к Настрою',
  },
  {
    id: 'thing_trial',
    label: 'Суд схода (Thing)',
    summary: '50% штраф виновному (+40 пф.), при провале −5 лояльности советникам',
  },
  {
    id: 'hush_bribe',
    label: 'Замять и откупиться (−30 пф.)',
    summary: '−30 пф., +20% лояльности, заговор закрыт тихо',
  },
];

export const INTRIGUE_RULES = {
  minTier: 2,
  usurpMinTier: 3,
  disloyalThreshold: 30,
  minIntervalDays: 25,
  maxIntervalDays: 40,
  winterIntervalMult: 0.7,
  embezzleMinPf: 25,
  embezzleMaxPf: 50,
  leakVigilancePenalty: 20,
  leakDurationDays: 15,
  hushCostPf: 30,
  hushLoyaltyBonus: 20,
  thingSuccessBonusPf: 40,
  thingFailLoyaltyPenalty: 5,
  imprisonPrestigeBonus: 10,
  imprisonEstatePenalty: 10,
} as const;

export type HoftagActionId = 'imperial_claim' | 'mediate_peace' | 'royal_protection';

export const HOFTAG_RULES = {
  initialInfluence: 10,
  maxInfluence: 100,
  feastGain: 8,
  allySupportGain: 6,
  advisorSeasonGain: 2,
  claimInfluenceCost: 35,
  claimPfCost: 50,
  mediateInfluenceCost: 25,
  mediateRelationsBonus: 15,
  mediatePrestigeBonus: 10,
  protectionInfluenceCost: 30,
  protectionPfCost: 40,
  protectionDurationDays: 30,
  protectionThreatMult: 0.5,
} as const;

export const AI_ALLIANCE_RULES = {
  minIntervalDays: 30,
  maxIntervalDays: 50,
  maxActiveAlliances: 3,
  allyAttackRelationsPenalty: -25,
  marriageClaimChance: 0.4,
  claimSubjugatePrestigeBonus: 15,
  claimSubjugatePenaltyMult: 0.5,
} as const;
