export type RelationshipStatus =
  | 'neutral'
  | 'friend'
  | 'rival'
  | 'lover'
  | 'spouse'
  | 'blood_enemy';

export interface RelationshipEdge {
  readonly a: string;
  readonly b: string;
  readonly score: number;
  readonly status: RelationshipStatus;
  readonly lastInteractionDay?: number;
}

export type RelationshipMap = Readonly<Record<string, RelationshipEdge>>;

export const RELATIONSHIP_THRESHOLDS = {
  minScore: -100,
  maxScore: 100,
  friendMin: 55,
  rivalMax: -45,
  bloodEnemyMax: -80,
  marriageMinScore: 60,
  affairMinScore: 30,
} as const;

export const SOCIAL_RULES = {
  nearbyRadiusTiles: 6.5,
  friendWorkSpeedMult: 1.1,
  rivalWorkSpeedMult: 0.9,
  brotherhoodMoraleBonus: 10,
  brotherhoodDefenseMult: 1.1,
  griefDaysOnLoss: 10,
  griefMoodPenalty: -15,
  commonerMarriageMinAge: 17,
  commonerMarriageMaxAge: 42,
  infantMaxAge: 5,
  youthMaxAge: 14,
  adultMinAge: 15,
  youthWorkSpeedMult: 0.55,
  youthSkillInheritBonus: 2,
  inbreedingMinCoeffForTrait: 0.0625,
  inbreedingTraitChance: 0.45,
  hearthFeastRelationGain: 6,
  greatFeastRelationGain: 12,
  brawlDamageHp: 4,
} as const;

export const RELATIONSHIP_STATUS_LABELS: Readonly<Record<RelationshipStatus, string>> = {
  neutral: 'Знакомый',
  friend: 'Друг',
  rival: 'Соперник',
  lover: 'Возлюбленный',
  spouse: 'Супруг(а)',
  blood_enemy: 'Кровный враг',
};
