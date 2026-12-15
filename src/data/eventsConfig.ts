import type { SeasonId } from './worldConfig';

export type HistoricalEventId =
  | 'fehde_wergeld'
  | 'thing_assembly'
  | 'runaway_knechts'
  | 'winter_plague'
  | 'knecht_heroism'
  | 'duke_envoy';

export interface HistoricalEventChoiceDef {
  readonly id: string;
  readonly label: string;
  readonly effectSummary: string;
  readonly tone: 'gold' | 'verdant' | 'crimson' | 'neutral';
  readonly minPfennigs?: number;
  readonly minFoodKg?: number;
}

export interface HistoricalEventDef {
  readonly id: HistoricalEventId;
  readonly title: string;
  readonly subtitle: string;
  readonly description: string;
  readonly seasons?: readonly SeasonId[];
  readonly minTier?: 1 | 2 | 3 | 4;
  readonly choices: readonly HistoricalEventChoiceDef[];
}

export const EVENT_SCHEDULER_RULES = {
  minIntervalDays: 22,
  maxIntervalDays: 36,
  firstEventMinDay: 14,
} as const;

export const HISTORICAL_EVENTS_CONFIG: Record<HistoricalEventId, HistoricalEventDef> = {
  fehde_wergeld: {
    id: 'fehde_wergeld',
    title: 'Кровная месть (Fehde) и Вира (Wergeld)',
    subtitle: 'Суд по Lex Saxonum',
    description:
      'Один из ваших бойцов в ссоре у тракта зарубил фрилинга из соседнего владения. Вооружённые родичи убитого стоят у межи и требуют законную виру (Wergeld), грозя кровной местью.',
    choices: [
      {
        id: 'pay_wergeld',
        label: 'Заплатить виру',
        effectSummary: '−120 пф., +5 Престижа, мир с соседями',
        tone: 'gold',
        minPfennigs: 120,
      },
      {
        id: 'surrender_fighter',
        label: 'Выдать виновного бойца',
        effectSummary: '−1 воин/житель, −10 Престижа, избегаете боя',
        tone: 'neutral',
      },
      {
        id: 'refuse_wergeld',
        label: 'Отказать в вире',
        effectSummary: 'Запускает немедленный набег мстителей!',
        tone: 'crimson',
      },
    ],
  },
  thing_assembly: {
    id: 'thing_assembly',
    title: 'Народный сход (Thing)',
    subtitle: 'Воля свободных фрилингов',
    description:
      'Свободные общинники созвали Тинг у очага и требуют послаблений в повинностях и общинного угощения, ссылаясь на древнее право саксов.',
    choices: [
      {
        id: 'concede_thing',
        label: 'Уступить сходу',
        effectSummary: '−15% выработки на 10 дн., +10 Настроя',
        tone: 'neutral',
      },
      {
        id: 'feast_thing',
        label: 'Устроить общинный пир',
        effectSummary: '−40 кг еды, +20 Настроя, +3 Престижа',
        tone: 'verdant',
        minFoodKg: 40,
      },
      {
        id: 'refuse_thing',
        label: 'Отказать сходу',
        effectSummary: '−15 Настроя всем, +5 Престижа власти',
        tone: 'crimson',
      },
    ],
  },
  runaway_knechts: {
    id: 'runaway_knechts',
    title: 'Беглые кнехты соседа',
    subtitle: 'Право убежища и соседство',
    description:
      'На рассвете к воротам вышли двое измученных кнехтов, бежавших от жестокого соседа. Их господин уже разослал гонцов и обещает награду за выдачу.',
    choices: [
      {
        id: 'shelter_knechts',
        label: 'Принять на двор',
        effectSummary: '+2 кнехта в поселение, −15 отношений со знатью',
        tone: 'verdant',
      },
      {
        id: 'return_knechts',
        label: 'Выдать соседу',
        effectSummary: '+60 пф. награды, +10 отношений со знатью',
        tone: 'gold',
      },
    ],
  },
  winter_plague: {
    id: 'winter_plague',
    title: 'Зимний мор и лихорадка',
    subtitle: 'Испытание стужей',
    description:
      'Сырые туманы и морозы принесли лихорадку в длинные дома. Жители боятся поветрия и ждут решительного приказа правителя.',
    seasons: ['winter', 'autumn'],
    choices: [
      {
        id: 'quarantine_village',
        label: 'Ввести строгий карантин',
        effectSummary: '−20% выработки на 7 дн., жители спасены',
        tone: 'neutral',
      },
      {
        id: 'herbs_and_ale',
        label: 'Раздать травы и горячий эль',
        effectSummary: '−20 л эля (или −50 пф.), +8 Настроя, без потерь',
        tone: 'verdant',
      },
      {
        id: 'pray_only',
        label: 'Положиться на судьбу',
        effectSummary: '1–2 жителя слягут от болезни (меньше при наличии эля)',
        tone: 'crimson',
      },
    ],
  },
  knecht_heroism: {
    id: 'knecht_heroism',
    title: 'Подвиг кнехта',
    subtitle: 'Честь выше сословия',
    description:
      'Простой кнехт с риском для жизни отбил обоз и деревенских детей от матёрого вепря у опушки. Община ждёт, как правитель отметит его доблесть.',
    choices: [
      {
        id: 'free_to_lat',
        label: 'Даровать статус Лата',
        effectSummary: 'Кнехт становится латом, +8 Настроя, +5 Престижа',
        tone: 'verdant',
      },
      {
        id: 'reward_silver',
        label: 'Наградить серебром',
        effectSummary: '−25 пф., +6 Настроя',
        tone: 'gold',
        minPfennigs: 25,
      },
      {
        id: 'ignore_deed',
        label: 'Оставить без награды',
        effectSummary: '−8 Настроя в деревне',
        tone: 'crimson',
      },
    ],
  },
  duke_envoy: {
    id: 'duke_envoy',
    title: 'Посланник герцога Саксонии',
    subtitle: 'Феодальная повинность',
    description:
      'В ворота въехал конный гонец герцога. Владыка собирает ополчение на восточную марку и требует 80 пф. военного сбора или опытного дружинника.',
    minTier: 2,
    choices: [
      {
        id: 'pay_duke_tax',
        label: 'Уплатить военный сбор',
        effectSummary: '−80 пф., +12 Престижа, +12 отношений со знатью',
        tone: 'gold',
        minPfennigs: 80,
      },
      {
        id: 'send_ministerial',
        label: 'Отправить бойца герцогу',
        effectSummary: '−1 боец, +18 Престижа, +15 отношений со знатью',
        tone: 'verdant',
      },
      {
        id: 'refuse_duke',
        label: 'Отказать посланнику',
        effectSummary: '−20 отношений со знатью, −10 Престижа',
        tone: 'crimson',
      },
    ],
  },
};

export const HISTORICAL_EVENT_ORDER: readonly HistoricalEventId[] = [
  'fehde_wergeld',
  'thing_assembly',
  'runaway_knechts',
  'winter_plague',
  'knecht_heroism',
  'duke_envoy',
];
