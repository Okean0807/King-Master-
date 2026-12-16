import type { VillagerMemoryId } from './villagerLifeConfig';

export type StoryArcId =
  | 'boundary_dispute'
  | 'wandering_monk'
  | 'secret_love'
  | 'river_ford'
  | 'master_blade'
  | 'old_oak';

export interface StoryChoice {
  readonly label: string;
  readonly consequenceHint: string;
  readonly pfDelta?: number;
  readonly ironDelta?: number;
  readonly foodDelta?: number;
  readonly prestigeDelta?: number;
  readonly pietyDelta?: number;
  readonly memoryId?: VillagerMemoryId;
  readonly unlockCodexId?: string;
  readonly triggerThingRite?: boolean;
}

export interface StoryChapter {
  readonly heading: string;
  readonly body: string;
  readonly choices: readonly StoryChoice[];
}

export interface StoryArcConfig {
  readonly id: StoryArcId;
  readonly title: string;
  readonly unlockCodexId?: string;
  readonly chapters: readonly [StoryChapter, StoryChapter, StoryChapter];
}

export const STORY_ARCS_CONFIG: Record<StoryArcId, StoryArcConfig> = {
  boundary_dispute: {
    id: 'boundary_dispute',
    title: 'Межа раздора',
    unlockCodexId: 'feud_reconcile',
    chapters: [
      {
        heading: 'Спор у пашни',
        body: '{actorA} и {actorB} вышли к двору с кольями: каждый уверяет, что межевой камень сдвинут ночью на два шага.',
        choices: [
          { label: 'Созвать Сход (Thing)', consequenceHint: 'Обряд Схода у очага, +3 Престижа', prestigeDelta: 3, triggerThingRite: true },
          { label: 'Приказать разделить полосу поровну', consequenceHint: 'Быстрый мир без затрат', memoryId: 'story_blessing' },
        ],
      },
      {
        heading: 'Свидетели и старый обычай',
        body: 'Старики напоминают о вире Wergeld: {actorA} требует уплатить за поруганную честь семьи.',
        choices: [
          { label: 'Уплатить виру из казны (−15 пф.)', consequenceHint: '−15 пф., +5 Престижа, добрая память', pfDelta: -15, prestigeDelta: 5, memoryId: 'story_blessing' },
          { label: 'Обязать обоих вспахать общий клин', consequenceHint: 'Без трат серебра, мир трудом' },
        ],
      },
      {
        heading: 'Клятва на меже',
        body: 'Стороны готовы положить конец распре. Ваше последнее слово закрепит приговор.',
        choices: [
          { label: 'Скрепить мирным пиром (−15 кг еды)', consequenceHint: '−15 кг еды, +6 Престижа, глава Кодекса', foodDelta: -15, prestigeDelta: 6, memoryId: 'feast', unlockCodexId: 'feud_reconcile' },
          { label: 'Записать приговор в грамоту', consequenceHint: '+4 Престижа, глава Кодекса', prestigeDelta: 4, unlockCodexId: 'feud_reconcile' },
        ],
      },
    ],
  },
  wandering_monk: {
    id: 'wandering_monk',
    title: 'Странствующий монах-летописец',
    unlockCodexId: 'monk_chronicles',
    chapters: [
      {
        heading: 'Гость из Корвея',
        body: 'У ворот появился брат Бернхард с дорожным посохом и тубусом пергамента. {actorA} просит принять путника.',
        choices: [
          { label: 'Предоставить кров и трапезу (−10 кг еды)', consequenceHint: '−10 кг еды, +4 Благочестия', foodDelta: -10, pietyDelta: 4 },
          { label: 'Дать лишь воды и отправить дальше', consequenceHint: 'Экономия припасов, без бонусов' },
        ],
      },
      {
        heading: 'Дорогие чернила',
        body: 'Монах переписывает деяния вашего рода и просит немного серебра на чернильные орешки.',
        choices: [
          { label: 'Пожаловать серебро (−20 пф.)', consequenceHint: '−20 пф., +6 Престижа и +4 Благочестия', pfDelta: -20, prestigeDelta: 6, pietyDelta: 4 },
          { label: 'Ограничиться устным рассказом', consequenceHint: '+2 Престижа', prestigeDelta: 2 },
        ],
      },
      {
        heading: 'Страница в анналах',
        body: 'Перед уходом летописец вручает вам переписанный свиток саксонской истории.',
        choices: [
          { label: 'Сохранить свиток в палатах', consequenceHint: '+5 Престижа, открывает главу Кодекса', prestigeDelta: 5, memoryId: 'story_blessing', unlockCodexId: 'monk_chronicles' },
          { label: 'Передать копию в часовню', consequenceHint: '+6 Благочестия, открывает главу Кодекса', pietyDelta: 6, unlockCodexId: 'monk_chronicles' },
        ],
      },
    ],
  },
  secret_love: {
    id: 'secret_love',
    title: 'Тайная любовь',
    unlockCodexId: 'daily_craft',
    chapters: [
      {
        heading: 'Шёпот у колодца',
        body: 'Старейшины донесли: {actorA} и {actorB} из разных сословий тайно встречаются за околицей.',
        choices: [
          { label: 'Выслушать влюблённых лично', consequenceHint: '+2 Престижа, разговор без наказания', prestigeDelta: 2 },
          { label: 'Предупредить о строгости обычая', consequenceHint: 'Обычай соблюдён' },
        ],
      },
      {
        heading: 'Голос рода',
        body: '{actorA} просит вашего благословения перед общиной.',
        choices: [
          { label: 'Благословить союз (−15 пф.)', consequenceHint: '−15 пф., +12 Настроя и добрая память', pfDelta: -15, memoryId: 'marriage' },
          { label: 'Запретить неравную связь', consequenceHint: '+5 Престижа, но суровый суд', prestigeDelta: 5 },
        ],
      },
      {
        heading: 'Слово правителя',
        body: 'Вся деревня ждёт, чем завершится эта история.',
        choices: [
          { label: 'Устроить скромное угощение (−10 кг еды)', consequenceHint: '−10 кг еды, +4 Престижа, глава Кодекса', foodDelta: -10, prestigeDelta: 4, memoryId: 'feast', unlockCodexId: 'daily_craft' },
          { label: 'Закрыть дело тихо', consequenceHint: '+2 Престижа, глава Кодекса', prestigeDelta: 2, unlockCodexId: 'daily_craft' },
        ],
      },
    ],
  },
  river_ford: {
    id: 'river_ford',
    title: 'Спор о речном броде',
    unlockCodexId: 'salt_rivers',
    chapters: [
      {
        heading: 'Застава на переправе',
        body: 'Люди соседнего фогта вбили колья у брода и требуют мыто с повозок. {actorA} докладывает о ссоре.',
        choices: [
          { label: 'Послать дружину к броду', consequenceHint: 'Демонстрация силы, +4 Престижа', prestigeDelta: 4 },
          { label: 'Вызвать посланника на переговоры', consequenceHint: 'Мирный путь' },
        ],
      },
      {
        heading: 'Торг о пошлине',
        body: 'Фогт согласен убрать заставу в обмен на отступное или уступку на Сходе.',
        choices: [
          { label: 'Выплатить отступное (−25 пф.)', consequenceHint: '−25 пф., свободный путь', pfDelta: -25, prestigeDelta: 3 },
          { label: 'Твёрдо отстоять старую грамоту', consequenceHint: '+6 Престижа', prestigeDelta: 6 },
        ],
      },
      {
        heading: 'Свободный путь',
        body: 'Переправа вновь открыта для обозов и рыбаков.',
        choices: [
          { label: 'Закрепить право на Сходе', consequenceHint: '+5 Престижа, глава Кодекса', prestigeDelta: 5, triggerThingRite: true, unlockCodexId: 'salt_rivers' },
          { label: 'Ограничиться стражей на берегу', consequenceHint: '+3 Престижа, глава Кодекса', prestigeDelta: 3, unlockCodexId: 'salt_rivers' },
        ],
      },
    ],
  },
  master_blade: {
    id: 'master_blade',
    title: 'Клинок мастера',
    unlockCodexId: 'wallburg_pfalz',
    chapters: [
      {
        heading: 'Замысел кузнеца',
        body: '{actorA} осмотрел старый франкский обломок и уверяет, что сумеет выковать именной клинок для дружины.',
        choices: [
          { label: 'Выдать 8 кг железа на пробу', consequenceHint: '−8 кг железа, запуск ковки', ironDelta: -8 },
          { label: 'Отложить до лучших времён', consequenceHint: 'Без затрат железа' },
        ],
      },
      {
        heading: 'Закалка у горна',
        body: 'Горн гудит до полуночи: мастер просит углей и благословения перед финальной закалкой.',
        choices: [
          { label: 'Пожаловать эль и серебро (−15 пф.)', consequenceHint: '−15 пф., +5 Престижа', pfDelta: -15, prestigeDelta: 5, memoryId: 'story_blessing' },
          { label: 'Подбодрить добрым словом', consequenceHint: '+2 Престижа', prestigeDelta: 2 },
        ],
      },
      {
        heading: 'Именной клинок',
        body: 'На лезвии блестит клеймо вашего дома. {actorA} кладёт меч перед вами.',
        choices: [
          { label: 'Вручить лучшим дружинникам', consequenceHint: '+8 Престижа, глава Кодекса', prestigeDelta: 8, memoryId: 'dream_fulfilled', unlockCodexId: 'wallburg_pfalz' },
          { label: 'Поместить в зал Пфальца', consequenceHint: '+10 Престижа, глава Кодекса', prestigeDelta: 10, unlockCodexId: 'wallburg_pfalz' },
        ],
      },
    ],
  },
  old_oak: {
    id: 'old_oak',
    title: 'Старый дуб у околицы',
    unlockCodexId: 'burial_mounds',
    chapters: [
      {
        heading: 'Спор о святилище',
        body: '{actorA} зовёт срубить древний дуб, у которого старики по старой памяти оставляют дары.',
        choices: [
          { label: 'Выслушать обе стороны', consequenceHint: 'Взвешенное начало', triggerThingRite: true },
          { label: 'Встать на сторону общины', consequenceHint: '+3 Престижа среди людей', prestigeDelta: 3 },
        ],
      },
      {
        heading: 'Корни и вера',
        body: '{actorB} просит не трогать дерево предков, обещая общинный покой.',
        choices: [
          { label: 'Освятить поляну и поставить крест (−10 пф.)', consequenceHint: '−10 пф., +6 Благочестия', pfDelta: -10, pietyDelta: 6 },
          { label: 'Оставить рощу нетронутой', consequenceHint: 'Добрая память среди простолюдинов', memoryId: 'story_blessing' },
        ],
      },
      {
        heading: 'Мир у околицы',
        body: 'Община ждёт окончательного решения о старой поляне.',
        choices: [
          { label: 'Учредить тихое место памяти', consequenceHint: '+4 Престижа, открывает главу Кодекса', prestigeDelta: 4, unlockCodexId: 'burial_mounds' },
          { label: 'Объявить волю у часовни', consequenceHint: '+5 Благочестия, открывает главу Кодекса', pietyDelta: 5, unlockCodexId: 'burial_mounds' },
        ],
      },
    ],
  },
};

export const STORY_ARC_ORDER: readonly StoryArcId[] = [
  'boundary_dispute',
  'wandering_monk',
  'secret_love',
  'river_ford',
  'master_blade',
  'old_oak',
];
