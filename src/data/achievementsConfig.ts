export type AchievementId =
  | 'first_winter'
  | 'full_granary'
  | 'iron_forge'
  | 'marktrecht_charter'
  | 'shield_wall_victory'
  | 'panzerreiter_charge'
  | 'three_generations'
  | 'redeemed_deserter'
  | 'spy_network'
  | 'royal_court'
  | 'break_chains'
  | 'faith_pillar'
  | 'burgstadt_tier4'
  | 'duke_of_saxony';

export interface AchievementConfig {
  readonly id: AchievementId;
  readonly title: string;
  readonly description: string;
  readonly icon: string;
}

export const ACHIEVEMENTS_CONFIG: Readonly<Record<AchievementId, AchievementConfig>> = {
  first_winter: {
    id: 'first_winter',
    title: 'Пережить первую зиму',
    description: 'Дожить до Дня 181 с ≥ 6 жителями в поселении.',
    icon: '❄',
  },
  full_granary: {
    id: 'full_granary',
    title: 'Полные закрома',
    description: 'Накопить ≥ 600 кг зерна и ≥ 200 кг провизии.',
    icon: '🌾',
  },
  iron_forge: {
    id: 'iron_forge',
    title: 'Огонь и железо',
    description: 'Построить Кузницу и выковать инструменты.',
    icon: '⚒',
  },
  marktrecht_charter: {
    id: 'marktrecht_charter',
    title: 'Право рынка',
    description: 'Получить грамоту «Право рынка» (Marktrecht) от герцога или епископа.',
    icon: '📜',
  },
  shield_wall_victory: {
    id: 'shield_wall_victory',
    title: 'Стена щитов',
    description: 'Одержать первую победу в тактическом бою.',
    icon: '🛡',
  },
  panzerreiter_charge: {
    id: 'panzerreiter_charge',
    title: 'Железный натиск',
    description: 'Выездить боевого коня в Конюшне.',
    icon: '🐎',
  },
  three_generations: {
    id: 'three_generations',
    title: 'Корни рода',
    description: 'Достичь 3-го поколения в Родовом древе династии.',
    icon: '🌳',
  },
  redeemed_deserter: {
    id: 'redeemed_deserter',
    title: 'Искупление кровью',
    description: 'Снять клеймо дезертира с бойца в трёх победных боях.',
    icon: '⚔',
  },
  spy_network: {
    id: 'spy_network',
    title: 'Глаза и уши Саксонии',
    description: 'Внедрить лазутчика или поймать вражеского шпиона.',
    icon: '👁',
  },
  royal_court: {
    id: 'royal_court',
    title: 'Ближний круг',
    description: 'Назначить всех 4 советников при дворе правителя.',
    icon: '👑',
  },
  break_chains: {
    id: 'break_chains',
    title: 'Скинуть ярмо',
    description: 'Поднять восстание за независимость против сюзерена.',
    icon: '⛓',
  },
  faith_pillar: {
    id: 'faith_pillar',
    title: 'Оплот веры',
    description: 'Достичь Благочестия ≥ 100 или сменить веру.',
    icon: '⛪',
  },
  burgstadt_tier4: {
    id: 'burgstadt_tier4',
    title: 'Торговый град',
    description: 'Развить поселение до Тира 4 (Бургштадт).',
    icon: '🏰',
  },
  duke_of_saxony: {
    id: 'duke_of_saxony',
    title: 'Пфальц и корона',
    description: 'Достичь Тира 5 и возвести Монетный двор или Собор («Триумф рода»).',
    icon: '🏆',
  },
};

export const ACHIEVEMENT_ORDER: readonly AchievementId[] = [
  'first_winter',
  'full_granary',
  'iron_forge',
  'marktrecht_charter',
  'shield_wall_victory',
  'panzerreiter_charge',
  'three_generations',
  'redeemed_deserter',
  'spy_network',
  'royal_court',
  'break_chains',
  'faith_pillar',
  'burgstadt_tier4',
  'duke_of_saxony',
];
