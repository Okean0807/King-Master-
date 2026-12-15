import type { SkillId } from './villagersConfig';

export type BackgroundId =
  | 'hunters_son' | 'runaway_serf' | 'elbe_veteran' | 'smith_apprentice'
  | 'monastery_novice' | 'river_fisher' | 'free_bond' | 'younger_edeling';

export type HairStyleId = 'short' | 'long' | 'braided' | 'shaved' | 'wavy';
export type BodyBuildId = 'lean' | 'average' | 'stocky';
export type PerkBranchId = 'peaceful' | 'combat' | 'stigma';

export type PerkId =
  | 'golden_hands' | 'thrifty_farmer' | 'pathfinder' | 'iron_constitution' | 'master_smith' | 'born_leader'
  | 'shield_wall_master' | 'shield_breaker' | 'deadeye' | 'steadfast' | 'berserker' | 'veteran_survivor'
  | 'deserter';

export type CombatAbilityId = 'war_cry' | 'shield_bash' | 'arrow_volley';
export type InjuryId = 'facial_scar' | 'broken_ribs' | 'bad_leg' | 'lost_eye' | 'maimed_arm';

export interface BackgroundConfig {
  readonly id: BackgroundId;
  readonly label: string;
  readonly shortBio: string;
  readonly skillBonuses: Readonly<Partial<Record<SkillId, number>>>;
}

export interface PerkConfig {
  readonly id: PerkId;
  readonly branch: PerkBranchId;
  readonly label: string;
  readonly shortEffect: string;
  readonly requiredSkill: SkillId;
  readonly minSkillLevel: number;
}

export interface CombatAbilityConfig {
  readonly id: CombatAbilityId;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: string;
  readonly description: string;
  readonly cooldownSec: number;
  readonly durationSec: number;
}

export interface InjuryConfig {
  readonly id: InjuryId;
  readonly label: string;
  readonly isScar: boolean;
  readonly permanent: boolean;
  readonly healDays: number;
  readonly workMult: number;
  readonly meleeMult: number;
  readonly rangedMult: number;
  readonly speedMult: number;
  readonly enemyMoraleIntimidate: number;
  readonly shortEffect: string;
}

export interface VillagerInjuryRecord {
  readonly id: InjuryId;
  readonly acquiredDay: number;
  readonly remainingDays: number; // 0 = permanent
}

export const PERK_UNLOCK_SKILL_THRESHOLDS = [3, 6, 9] as const;
export const MAX_PERKS_PER_VILLAGER = 4;
export const COMBAT_ABILITY_MIN_SKILL = 5;
export const COMBAT_ABILITY_COOLDOWN_SEC = 30;
export const GRAYING_AGE_THRESHOLD = 46;

export const HAIR_STYLE_ORDER: readonly HairStyleId[] = ['short', 'long', 'braided', 'shaved', 'wavy'];
export const BODY_BUILD_ORDER: readonly BodyBuildId[] = ['lean', 'average', 'stocky'];
export const EYE_COLOR_PALETTE: readonly string[] = ['#3c2a1d', '#5a6d49', '#46637a', '#6c5334', '#5d646b'];

export const BACKGROUND_ORDER: readonly BackgroundId[] = [
  'hunters_son', 'runaway_serf', 'elbe_veteran', 'smith_apprentice',
  'monastery_novice', 'river_fisher', 'free_bond', 'younger_edeling',
];

export const BACKGROUNDS_CONFIG: Readonly<Record<BackgroundId, BackgroundConfig>> = {
  hunters_son: {
    id: 'hunters_son', label: 'Сын охотника',
    shortBio: 'Вырос у лесной чащи, знает звериные тропы и не боится волчьего воя.',
    skillBonuses: { hunting: 2, combat: 1 },
  },
  runaway_serf: {
    id: 'runaway_serf', label: 'Беглый крепостной',
    shortBio: 'Сбежал от жестокого фогта ради свободного хлеба и собственного очага.',
    skillBonuses: { farming: 2, craft: 1 },
  },
  elbe_veteran: {
    id: 'elbe_veteran', label: 'Ветеран с Эльбы',
    shortBio: 'Бился в приграничных стычках у Эльбы; привык держать щит плечом к плечу.',
    skillBonuses: { combat: 3 },
  },
  smith_apprentice: {
    id: 'smith_apprentice', label: 'Подмастерье кузнеца',
    shortBio: 'Годами раздувал меха у горна и умеет ковать прочное железо.',
    skillBonuses: { smithing: 2, craft: 1 },
  },
  monastery_novice: {
    id: 'monastery_novice', label: 'Монастырский послушник',
    shortBio: 'Учился грамоте и уходу за садом при аббатстве, но выбрал мирную жизнь.',
    skillBonuses: { craft: 2, farming: 1 },
  },
  river_fisher: {
    id: 'river_fisher', label: 'Речной рыбак',
    shortBio: 'С детства ставил сети на протоках и чинил лодки на сыром берегу.',
    skillBonuses: { hunting: 1, craft: 2 },
  },
  free_bond: {
    id: 'free_bond', label: 'Свободный бонд',
    shortBio: 'Привык сам вести хозяйство, пахать поле и стоять за свой двор с копьём.',
    skillBonuses: { farming: 1, combat: 1, craft: 1 },
  },
  younger_edeling: {
    id: 'younger_edeling', label: 'Младший сын эделинга',
    shortBio: 'Не получил отцовского надела, но с юности обучен мечу и управлению людьми.',
    skillBonuses: { combat: 2, smithing: 1 },
  },
};

export const PERK_ORDER: readonly PerkId[] = [
  'golden_hands', 'thrifty_farmer', 'pathfinder', 'iron_constitution', 'master_smith', 'born_leader',
  'shield_wall_master', 'shield_breaker', 'deadeye', 'steadfast', 'berserker', 'veteran_survivor',
];

export const PERKS_CONFIG: Readonly<Record<PerkId, PerkConfig>> = {
  golden_hands: {
    id: 'golden_hands', branch: 'peaceful', label: 'Золотые руки',
    shortEffect: '−40% износа инструментов при работе', requiredSkill: 'craft', minSkillLevel: 3,
  },
  thrifty_farmer: {
    id: 'thrifty_farmer', branch: 'peaceful', label: 'Рачительный пахарь',
    shortEffect: '+20% к сбору урожая зерна и льна', requiredSkill: 'farming', minSkillLevel: 3,
  },
  pathfinder: {
    id: 'pathfinder', branch: 'peaceful', label: 'Следопыт',
    shortEffect: '+25% к добыче пушнины и скорости хода по лесу', requiredSkill: 'hunting', minSkillLevel: 3,
  },
  iron_constitution: {
    id: 'iron_constitution', branch: 'peaceful', label: 'Железное здоровье',
    shortEffect: '−50% потери тепла на холоде и риска болезни', requiredSkill: 'farming', minSkillLevel: 3,
  },
  master_smith: {
    id: 'master_smith', branch: 'peaceful', label: 'Мастер горна',
    shortEffect: '+25% скорости ковки и оружейных работ', requiredSkill: 'smithing', minSkillLevel: 3,
  },
  born_leader: {
    id: 'born_leader', branch: 'peaceful', label: 'Прирождённый вожак',
    shortEffect: '+10% скорости труда соседним жителям рядом', requiredSkill: 'craft', minSkillLevel: 3,
  },
  shield_wall_master: {
    id: 'shield_wall_master', branch: 'combat', label: 'Мастер стены щитов',
    shortEffect: '+20% к шансу блока в плотном строю', requiredSkill: 'combat', minSkillLevel: 3,
  },
  shield_breaker: {
    id: 'shield_breaker', branch: 'combat', label: 'Сокрушитель щитов',
    shortEffect: '+35% урона по защищённым врагам и щитам', requiredSkill: 'combat', minSkillLevel: 3,
  },
  deadeye: {
    id: 'deadeye', branch: 'combat', label: 'Меткий глаз',
    shortEffect: '+25% точности и пробития брони из лука', requiredSkill: 'combat', minSkillLevel: 3,
  },
  steadfast: {
    id: 'steadfast', branch: 'combat', label: 'Несгибаемый',
    shortEffect: 'Не подвержен панике при падении знамени', requiredSkill: 'combat', minSkillLevel: 3,
  },
  berserker: {
    id: 'berserker', branch: 'combat', label: 'Берсерк',
    shortEffect: '+25% урона при здоровье ниже 50%', requiredSkill: 'combat', minSkillLevel: 3,
  },
  veteran_survivor: {
    id: 'veteran_survivor', branch: 'combat', label: 'Ветеран-выживший',
    shortEffect: '+40% шанса выжить с травмой вместо гибели при 0 HP', requiredSkill: 'combat', minSkillLevel: 3,
  },
  deserter: {
    id: 'deserter', branch: 'stigma', label: 'Дезертир',
    shortEffect: 'Клеймо: −20 боевой морали, −50% найма/содержания, риск побега при Настрое < 25% или долге; снимается за 3 победы («Искупивший»)',
    requiredSkill: 'combat', minSkillLevel: 0,
  },
};

export const DESERTER_STIGMA_RULES = {
  combatMoralePenalty: 20,
  upkeepMultiplier: 0.5,
  lowMoodDesertionThreshold: 25,
  dailyDesertionChance: 0.16,
  victoriesToRedeem: 3,
  redeemedNickname: 'Искупивший',
  waveIntervalMinDays: 10,
  waveIntervalMaxDays: 15,
  waveArrivalChance: 0.25,
} as const;

export const COMBAT_ABILITIES_CONFIG: Readonly<Record<CombatAbilityId, CombatAbilityConfig>> = {
  war_cry: {
    id: 'war_cry', label: 'Боевой клич', shortLabel: 'Клич', icon: '📯',
    description: '+20 морали своему отряду и −12 морали ближайшим врагам.',
    cooldownSec: COMBAT_ABILITY_COOLDOWN_SEC, durationSec: 6,
  },
  shield_bash: {
    id: 'shield_bash', label: 'Прорыв', shortLabel: 'Прорыв', icon: '🛡',
    description: 'Оглушает врагов в ближнем бою (3.5с) и пробивает их строй.',
    cooldownSec: COMBAT_ABILITY_COOLDOWN_SEC, durationSec: 3.5,
  },
  arrow_volley: {
    id: 'arrow_volley', label: 'Град стрел', shortLabel: 'Град стрел', icon: '🏹',
    description: 'Ускоренный залп лучников отряда в течение 6 сек.',
    cooldownSec: COMBAT_ABILITY_COOLDOWN_SEC, durationSec: 6,
  },
};

export const INJURIES_CONFIG: Readonly<Record<InjuryId, InjuryConfig>> = {
  facial_scar: {
    id: 'facial_scar', label: 'Шрам на лице', isScar: true, permanent: true, healDays: 0,
    workMult: 1, meleeMult: 1.05, rangedMult: 1, speedMult: 1, enemyMoraleIntimidate: 4,
    shortEffect: 'Постоянный · Устрашает врагов (−4 морали, +5% атаки)',
  },
  broken_ribs: {
    id: 'broken_ribs', label: 'Сломанные рёбра', isScar: false, permanent: false, healDays: 8,
    workMult: 0.78, meleeMult: 0.8, rangedMult: 0.9, speedMult: 0.88, enemyMoraleIntimidate: 0,
    shortEffect: 'Временная (8 дн.) · −22% труда, −20% ближнего боя',
  },
  bad_leg: {
    id: 'bad_leg', label: 'Хромота', isScar: false, permanent: true, healDays: 0,
    workMult: 0.9, meleeMult: 0.92, rangedMult: 1, speedMult: 0.75, enemyMoraleIntimidate: 0,
    shortEffect: 'Постоянная · −25% скорости хода, −10% труда',
  },
  lost_eye: {
    id: 'lost_eye', label: 'Потеря глаза', isScar: false, permanent: true, healDays: 0,
    workMult: 0.92, meleeMult: 0.94, rangedMult: 0.65, speedMult: 1, enemyMoraleIntimidate: 3,
    shortEffect: 'Постоянная · −35% стрельбы из лука, устрашает врагов',
  },
  maimed_arm: {
    id: 'maimed_arm', label: 'Изувеченная рука', isScar: false, permanent: true, healDays: 0,
    workMult: 0.75, meleeMult: 0.78, rangedMult: 0.75, speedMult: 1, enemyMoraleIntimidate: 0,
    shortEffect: 'Постоянная · −25% труда и силы удара',
  },
};

export function applyBackgroundSkillBonuses(
  skills: Readonly<Record<SkillId, number>>,
  bgId: BackgroundId,
): Record<SkillId, number> {
  const bonuses = BACKGROUNDS_CONFIG[bgId].skillBonuses;
  const clamp = (v: number) => Math.max(0, Math.min(10, Math.round(v)));
  return {
    farming: clamp(skills.farming + (bonuses.farming ?? 0)),
    craft: clamp(skills.craft + (bonuses.craft ?? 0)),
    hunting: clamp(skills.hunting + (bonuses.hunting ?? 0)),
    smithing: clamp(skills.smithing + (bonuses.smithing ?? 0)),
    combat: clamp(skills.combat + (bonuses.combat ?? 0)),
  };
}
