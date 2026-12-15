import type { BiomeId } from './biomesConfig';
import type { SeasonId } from './worldConfig';

export type WeatherId = 'clear' | 'rain' | 'snowstorm';

export type DisasterId = 'drought' | 'flood' | 'wildfire' | 'landslide' | 'locusts';

export interface WeatherMeta {
  readonly id: WeatherId;
  readonly label: string;
  readonly icon: string;
  readonly allowedSeasons: readonly SeasonId[];
  readonly buildSpeedMult: number;
  readonly walkSpeedMult: number;
  readonly outdoorColdMult: number;
  readonly warmthLossPerHour: number;
  readonly warmthLossPerHourWarmClothes: number;
  readonly moodLossPerHour: number;
  readonly energyLossPerHour: number;
  readonly coldIllnessWarmthThreshold: number;
  readonly frostbiteHpPerDay: number;
  readonly extinguishesFire: boolean;
  readonly penaltySummary: string;
}

export const WEATHER_CONFIG: Record<WeatherId, WeatherMeta> = {
  clear: {
    id: 'clear',
    label: 'Ясно',
    icon: '☀️',
    allowedSeasons: ['spring', 'summer', 'autumn', 'winter'],
    buildSpeedMult: 1,
    walkSpeedMult: 1,
    outdoorColdMult: 1,
    warmthLossPerHour: 0,
    warmthLossPerHourWarmClothes: 0,
    moodLossPerHour: 0,
    energyLossPerHour: 0,
    coldIllnessWarmthThreshold: 0,
    frostbiteHpPerDay: 0,
    extinguishesFire: false,
    penaltySummary: 'Погодных штрафов нет',
  },
  rain: {
    id: 'rain',
    label: 'Дождь',
    icon: '🌧️',
    allowedSeasons: ['spring', 'summer', 'autumn'],
    buildSpeedMult: 0.85,
    walkSpeedMult: 0.9,
    outdoorColdMult: 1.15,
    warmthLossPerHour: 1.5,
    warmthLossPerHourWarmClothes: 1.5,
    moodLossPerHour: 1.2,
    energyLossPerHour: 0,
    coldIllnessWarmthThreshold: 30,
    frostbiteHpPerDay: 0,
    extinguishesFire: true,
    penaltySummary: 'Снаружи: Тепло −1.5/ч, Настрой −1.2/ч, шаг −10%, риск простуды (<30% тепла); под крышей без штрафов',
  },
  snowstorm: {
    id: 'snowstorm',
    label: 'Метель',
    icon: '🌨️',
    allowedSeasons: ['winter'],
    buildSpeedMult: 0.85,
    walkSpeedMult: 0.75,
    outdoorColdMult: 1.55,
    warmthLossPerHour: 4.0,
    warmthLossPerHourWarmClothes: 2.0,
    moodLossPerHour: 2.0,
    energyLossPerHour: 1.5,
    coldIllnessWarmthThreshold: 0,
    frostbiteHpPerDay: 3,
    extinguishesFire: true,
    penaltySummary: 'Снаружи: Тепло −4/ч (−2/ч в тулупе), Настрой −2/ч, Бодрость −1.5/ч, шаг −25%, обморожение при 0% тепла',
  },
};

export const WEATHER_ORDER: readonly WeatherId[] = ['clear', 'rain', 'snowstorm'];

export function getWeatherHudTooltip(dayPhaseLabel: string, weather: WeatherId): string {
  const meta = WEATHER_CONFIG[weather];
  return `${dayPhaseLabel} · ${meta.icon} ${meta.label} — ${meta.penaltySummary}`;
}

export interface VillagerWeatherStatus {
  readonly label: string;
  readonly icon: string;
  readonly tone: 'warm' | 'rain' | 'snow' | 'flood' | 'flood_cold';
}

export function getVillagerWeatherStatus(
  weather: WeatherId,
  isIndoors: boolean,
): VillagerWeatherStatus | null {
  if (weather === 'clear') return null;
  if (isIndoors) {
    return { label: 'Укрылся в тепле', icon: '🏠', tone: 'warm' };
  }
  if (weather === 'rain') {
    return { label: 'Промок под дождём', icon: '🌧️', tone: 'rain' };
  }
  return { label: 'Стынет в метель', icon: '🌨️', tone: 'snow' };
}

export function getVillagerEnvironmentStatus(
  weather: WeatherId,
  isIndoors: boolean,
  inFloodWater: boolean,
  warmth: number,
): VillagerWeatherStatus | null {
  if (!isIndoors && inFloodWater) {
    if (warmth < DISASTER_RULES.floodHypothermiaWarmthThreshold) {
      return { label: 'Переохлаждение в паводке', icon: '🥶', tone: 'flood_cold' };
    }
    return { label: 'В ледяной воде (спасается на сушу)', icon: '🌊', tone: 'flood' };
  }
  return getVillagerWeatherStatus(weather, isIndoors);
}

export interface DisasterMeta {
  readonly id: DisasterId;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: string;
  readonly allowedSeasons: readonly SeasonId[];
  readonly allowedBiomes: readonly BiomeId[] | 'all';
  readonly minDays: number;
  readonly maxDays: number;
  readonly baseChance: number;
  readonly summary: string;
}

export const RIVER_FLOOD_BIOMES: readonly BiomeId[] = ['river_valley', 'border_marsh'];

export const DISASTER_ORDER: readonly DisasterId[] = [
  'drought',
  'flood',
  'wildfire',
  'landslide',
  'locusts',
];

export const DISASTERS_CONFIG: Record<DisasterId, DisasterMeta> = {
  drought: {
    id: 'drought',
    label: 'Засуха',
    shortLabel: 'Засуха',
    icon: '🏜️',
    allowedSeasons: ['summer'],
    allowedBiomes: 'all',
    minDays: 6,
    maxDays: 10,
    baseChance: 0.24,
    summary: '−40% к росту и урожаю полей (Колодец смягчает до −20%), риск пожара ×3.',
  },
  flood: {
    id: 'flood',
    label: 'Весенний паводок',
    shortLabel: 'Паводок',
    icon: '🌊',
    allowedSeasons: ['spring'],
    allowedBiomes: RIVER_FLOOD_BIOMES,
    minDays: 4,
    maxDays: 6,
    baseChance: 0.28,
    summary: 'Заливает пойму (12–18 тайлов до окраин), замедляет шаг −45% в воде и портит посевы в низине; после спада +20% плодородия.',
  },
  wildfire: {
    id: 'wildfire',
    label: 'Лесной пожар',
    shortLabel: 'Пожар',
    icon: '🔥',
    allowedSeasons: ['summer'],
    allowedBiomes: 'all',
    minDays: 3,
    maxDays: 6,
    baseChance: 0.16,
    summary: 'Огонь идёт по ветру; свободные жители тушат водой (Колодец ×2), дождь гасит.',
  },
  landslide: {
    id: 'landslide',
    label: 'Оползень и камнепад',
    shortLabel: 'Оползень',
    icon: '🪨',
    allowedSeasons: ['spring', 'autumn'],
    allowedBiomes: ['rocky_foothills', 'mountain_gorge'],
    minDays: 3,
    maxDays: 5,
    baseChance: 0.3,
    summary: 'Завал валунов (4×4–5×5) перекрывает проход и добычу; строители расчищают за 2–3 раб. дня (+220 кг камня и +50 кг руды).',
  },
  locusts: {
    id: 'locusts',
    label: 'Нашествие саранчи',
    shortLabel: 'Саранча',
    icon: '🦗',
    allowedSeasons: ['summer'],
    allowedBiomes: 'all',
    minDays: 3,
    maxDays: 3,
    baseChance: 0.09,
    summary: 'Уничтожает 55–70% созревания на неубранных полях и срывает сенокос.',
  },
};

export const DISASTER_RULES = {
  droughtCropMultNoWell: 0.6,
  droughtCropMultWithWell: 0.8,
  droughtWildfireRiskMult: 3,
  floodMinDepthTiles: 12,
  floodMaxDepthTiles: 18,
  floodWalkSpeedMult: 0.55,
  floodDailyCropDamage: 0.28,
  floodWaterWarmthLossPerHour: 6.0,
  floodWaterWarmthLossPerHourWarmClothes: 3.5,
  floodWaterMoodLossPerHour: 3.0,
  floodWaterEnergyLossPerHour: 2.5,
  floodHypothermiaWarmthThreshold: 15,
  floodHypothermiaHpPerDay: 5,
  floodPostBonusYieldMult: 1.2,
  floodPostBonusDays: 120,
  floodDailyBuildingDamage: 6,
  wildfireBaseExtinguishPerSec: 0.16,
  wildfireWellExtinguishMult: 2.0,
  wildfireRainExtinguishPerSec: 0.35,
  wildfireSpreadIntervalSec: 18,
  wildfireMaxTiles: 5,
  landslideWorkDays: 2.5,
  landslideRewardStoneKg: 220,
  landslideRewardIronKg: 50,
  locustMinLoss: 0.55,
  locustMaxLoss: 0.7,
  locustHayMult: 0.35,
} as const;
