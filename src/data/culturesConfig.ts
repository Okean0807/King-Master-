import type { SaxonyFactionId } from './saxonyMapConfig';

export type CultureId = 'saxon' | 'dane' | 'slav' | 'frank';
export type ReligionId = 'christian' | 'norse_pagan' | 'slavic_pagan';

export const DEFAULT_CULTURE_ID: CultureId = 'saxon';
export const CULTURE_ORDER: readonly CultureId[] = ['saxon', 'dane', 'slav', 'frank'];
export const CULTURE_ICONS: Readonly<Record<CultureId, string>> = {
  saxon: '🛡️',
  dane: '🪓',
  slav: '🏹',
  frank: '⚜️',
};

export interface CultureConfig {
  readonly id: CultureId;
  readonly name: string;
  readonly shortName: string;
  readonly defaultReligion: ReligionId;
  readonly religionLabel: string;
  readonly color: string;
  readonly accent: string;
  readonly summary: string;
  readonly pros: string;
  readonly cons: string;
  readonly shieldwallBlockBonus: number;
  readonly ministerialWorkBonus: number;
  readonly boatCostMult: number;
  readonly boatSpeedMult: number;
  readonly raidLootMult: number;
  readonly saxAttackMult: number;
  readonly bowAttackMult: number;
  readonly warhorsePowerMult: number;
  readonly furHuntMult: number;
  readonly ignoreForestSwampSlowdown: boolean;
  readonly woodCostMult: number;
  readonly stoneBuildingCostMult: number;
  readonly tradeDiplomacyGainMult: number;
  readonly factionRelationOffsets: Readonly<Partial<Record<SaxonyFactionId, number>>>;
  readonly titles: {
    readonly bauermeister: string;
    readonly vogt: string;
    readonly graf: string;
    readonly markgraf: string;
    readonly herzog: string;
  };
  readonly maleNames: readonly string[];
  readonly femaleNames: readonly string[];
  readonly nobleMaleNames: readonly string[];
  readonly nobleFemaleNames: readonly string[];
  readonly clanNames: readonly string[];
}

export const CULTURES_CONFIG: Readonly<Record<CultureId, CultureConfig>> = {
  saxon: {
    id: 'saxon',
    name: 'Саксы',
    shortName: 'Саксы',
    defaultReligion: 'christian',
    religionLabel: 'Христианство',
    color: '#c44b3c',
    accent: '#e0c078',
    summary: 'Коренные жители герцогства Саксония: стойкая стена щитов и опытные министериалы.',
    pros: '+15% блок в стене щитов, +10% скорость труда министериалов, ровные отношения в Саксонии',
    cons: '− Нет узкой скидки на стройку или корабли',
    shieldwallBlockBonus: 0.15,
    ministerialWorkBonus: 0.1,
    boatCostMult: 1,
    boatSpeedMult: 1,
    raidLootMult: 1,
    saxAttackMult: 1,
    bowAttackMult: 1,
    warhorsePowerMult: 1,
    furHuntMult: 1,
    ignoreForestSwampSlowdown: false,
    woodCostMult: 1,
    stoneBuildingCostMult: 1,
    tradeDiplomacyGainMult: 1,
    factionRelationOffsets: {},
    titles: {
      bauermeister: 'Староста / Bauermeister',
      vogt: 'Фогт / Vogt',
      graf: 'Граф / Graf',
      markgraf: 'Маркграф / Markgraf',
      herzog: 'Герцог / Herzog',
    },
    maleNames: ['Видукинд', 'Бруно', 'Дитрих', 'Герман', 'Бернхард', 'Оттон', 'Генрих', 'Экберт', 'Лотарь', 'Адальберт', 'Вольфрам', 'Зигфрид', 'Куно', 'Фолькмар'],
    femaleNames: ['Адельгейда', 'Матильда', 'Гербург', 'Лютгард', 'Ида', 'Ода', 'Хильдегарда', 'Фридеруна', 'Рихильда', 'Эмма', 'Гедвига', 'Вальбург', 'Берта', 'Гизела'],
    nobleMaleNames: ['Видукинд', 'Герман', 'Бернхард', 'Лиудольф', 'Экберт', 'Бруно', 'Дитрих', 'Лотарь', 'Оттон', 'Танкмар'],
    nobleFemaleNames: ['Матильда', 'Хильдегарда', 'Адельгейда', 'Герберга', 'Ида', 'Фридеруна', 'Ода', 'Эдита', 'Гизела', 'Рихенца'],
    clanNames: ['фон Билунг', 'фон Иммед', 'фон Вальбек', 'фон Штаде', 'фон Хальденслебен', 'фон Нортгейм'],
  },
  dane: {
    id: 'dane',
    name: 'Даны (Викинги)',
    shortName: 'Даны',
    defaultReligion: 'norse_pagan',
    religionLabel: 'Асатру (северное язычество)',
    color: '#d16b2a',
    accent: '#e8a855',
    summary: 'Мореходы из Ютландии и Хедебю: быстрые драккары, ярость саксов и богатые набеги.',
    pros: '−30% цена портов/ладей, +25% скорость судов, +25% добычи в набегах, +15% урон саксом',
    cons: '−25 к отношениям с епископствами и −10 с саксонскими графами',
    shieldwallBlockBonus: 0,
    ministerialWorkBonus: 0,
    boatCostMult: 0.7,
    boatSpeedMult: 1.25,
    raidLootMult: 1.25,
    saxAttackMult: 1.15,
    bowAttackMult: 1,
    warhorsePowerMult: 1,
    furHuntMult: 1,
    ignoreForestSwampSlowdown: false,
    woodCostMult: 1,
    stoneBuildingCostMult: 1,
    tradeDiplomacyGainMult: 1,
    factionRelationOffsets: { bishoprics: -25, saxon_counts: -10, danes: 45 },
    titles: {
      bauermeister: 'Бонд / Bondi',
      vogt: 'Херсир / Hersir',
      graf: 'Ярл / Jarl',
      markgraf: 'Морской ярл',
      herzog: 'Конунг / Konung',
    },
    maleNames: ['Рагнар', 'Сигурд', 'Ивар', 'Бьёрн', 'Кнут', 'Харальд', 'Эрик', 'Свен', 'Олаф', 'Торвальд', 'Лейф', 'Хакон', 'Гуннар', 'Ульф'],
    femaleNames: ['Тора', 'Астрид', 'Фрейя', 'Хельга', 'Сигрид', 'Ингрид', 'Гудрун', 'Лагерта', 'Сванхильда', 'Рагнхильд', 'Тира', 'Ульфхильд', 'Аслауг', 'Бодиль'],
    nobleMaleNames: ['Харальд', 'Кнут', 'Свен', 'Рагнар', 'Сигурд', 'Эрик', 'Олаф', 'Горм', 'Хакон', 'Ивар'],
    nobleFemaleNames: ['Тира', 'Астрид', 'Сигрид', 'Гуннхильда', 'Тора', 'Ингеборг', 'Рагнхильд', 'Хельга', 'Аслауг', 'Ингрид'],
    clanNames: ['Скьёльдунги', 'из Хедебю', 'Кнютлинги', 'Инглинги', 'Сыны Лодброка', 'из Рибе'],
  },
  slav: {
    id: 'slav',
    name: 'Полабские славяне',
    shortName: 'Славяне',
    defaultReligion: 'slavic_pagan',
    religionLabel: 'Славянское язычество',
    color: '#4a9966',
    accent: '#8fd4a4',
    summary: 'Ободриты и лютичи из-за Эльбы: мастера дерева, лесные следопыты и меткие лучники.',
    pros: '−30% цена частокола и деревянных построек, +25% пушнина и урон луком, нет штрафа в лесу/болоте',
    cons: '−15 к отношениям с саксонскими графами и епископствами',
    shieldwallBlockBonus: 0,
    ministerialWorkBonus: 0,
    boatCostMult: 1,
    boatSpeedMult: 1,
    raidLootMult: 1,
    saxAttackMult: 1,
    bowAttackMult: 1.25,
    warhorsePowerMult: 1,
    furHuntMult: 1.25,
    ignoreForestSwampSlowdown: true,
    woodCostMult: 0.7,
    stoneBuildingCostMult: 1,
    tradeDiplomacyGainMult: 1,
    factionRelationOffsets: { slavs: 45, saxon_counts: -15, bishoprics: -15 },
    titles: {
      bauermeister: 'Старейшина',
      vogt: 'Жупан / Сотник',
      graf: 'Воевода',
      markgraf: 'Великий воевода',
      herzog: 'Князь / Knez',
    },
    maleNames: ['Мирослав', 'Ратибор', 'Прибыслав', 'Никлот', 'Святобор', 'Яромир', 'Любомир', 'Вячеслав', 'Добрыня', 'Мстислав', 'Болеслав', 'Гостомысл', 'Радомир', 'Драгомир'],
    femaleNames: ['Людмила', 'Божена', 'Ярослава', 'Милава', 'Злата', 'Светлана', 'Добронега', 'Предслава', 'Весна', 'Радмила', 'Горислава', 'Любава', 'Зоряна', 'Владислава'],
    nobleMaleNames: ['Никлот', 'Прибыслав', 'Ратибор', 'Мстивой', 'Генрих Ободрит', 'Круто', 'Дражко', 'Якса', 'Святополк', 'Борви'],
    nobleFemaleNames: ['Славомира', 'Добронега', 'Божена', 'Злата', 'Милава', 'Предслава', 'Воислава', 'Людмила', 'Ярослава', 'Светлана'],
    clanNames: ['Ободриты', 'Лютичи', 'Вагры', 'Рароги', 'Полабы', 'Глиняне'],
  },
  frank: {
    id: 'frank',
    name: 'Франки',
    shortName: 'Франки',
    defaultReligion: 'christian',
    religionLabel: 'Христианство',
    color: '#3e62a8',
    accent: '#8db5f2',
    summary: 'Наследники Каролингов с юга: каменное зодчество, тяжёлая конница и дипломатический вес.',
    pros: '−20% цена каменных построек и Конюшни, +15% мощь боевых коней, +15% выгода дипломатии и торговли',
    cons: '− Дороже стартовать в глухой глуши без камня',
    shieldwallBlockBonus: 0,
    ministerialWorkBonus: 0,
    boatCostMult: 1,
    boatSpeedMult: 1,
    raidLootMult: 1,
    saxAttackMult: 1,
    bowAttackMult: 1,
    warhorsePowerMult: 1.15,
    furHuntMult: 1,
    ignoreForestSwampSlowdown: false,
    woodCostMult: 1,
    stoneBuildingCostMult: 0.8,
    tradeDiplomacyGainMult: 1.15,
    factionRelationOffsets: { franks: 35, bishoprics: 15, saxon_counts: 5 },
    titles: {
      bauermeister: 'Майордом / Villicus',
      vogt: 'Виконт / Vicecomes',
      graf: 'Граф / Comes',
      markgraf: 'Маркграф / Marchio',
      herzog: 'Герцог / Dux',
    },
    maleNames: ['Карл', 'Пипин', 'Людовик', 'Лотарь', 'Роланд', 'Гуго', 'Эйнхард', 'Годефрид', 'Беренгар', 'Оливье', 'Тибо', 'Робер', 'Адальгард', 'Арнульф'],
    femaleNames: ['Бертрада', 'Ирментруда', 'Гизела', 'Эмма', 'Адела', 'Розамунда', 'Юдифь', 'Рихильда', 'Констанция', 'Алиенора', 'Теодрада', 'Хилдегарда', 'Берта', 'Агнес'],
    nobleMaleNames: ['Карл', 'Лотарь', 'Пипин', 'Гуго', 'Роланд', 'Годефрид', 'Беренгар', 'Арнульф', 'Робер', 'Людовик'],
    nobleFemaleNames: ['Юдифь', 'Бертрада', 'Ирментруда', 'Гизела', 'Адела', 'Эмма', 'Констанция', 'Теодрада', 'Рихильда', 'Алиенора'],
    clanNames: ['де Фульда', 'фон Майнц', 'де Реймс', 'фон Вормс', 'фон Ахен', 'Каролинги'],
  },
};

export function isValidCultureId(value: unknown): value is CultureId {
  return value === 'saxon' || value === 'dane' || value === 'slav' || value === 'frank';
}
