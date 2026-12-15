import { BIOMES_CONFIG } from '../data/biomesConfig';
import { DISASTERS_CONFIG, DISASTER_ORDER, DISASTER_RULES, WEATHER_CONFIG, type DisasterId, type WeatherId } from '../data/disastersConfig';
import type { SeasonId } from '../data/worldConfig';
import {
  getEnvironment,
  type BurningTileState,
} from './disasterTypes';
import {
  findLandslideArea,
  findWildfireSpots,
  getFloodWestEdgeX,
  isBuildingFlooded,
  type LandslideArea,
} from './disasterZones';
import { getCapitalNodeCoords } from '../data/saxonyStartSites';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import { getTerrainAt, type TileCoord, type WorldMap } from './mapGen';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { isOnMilitaryDuty } from './squads';
import { isVillagerOnWatchtowerDuty } from './watchtower';
import { getCapitalRegionalDisasterCandidate, getFrontAtPoint, mapFrontToLocalWeather } from './worldWeather';

export * from './disasterTypes';

function hash01(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function setWeatherForDev(settlement: SettlementState, weather: WeatherId): SettlementState {
  const env = getEnvironment(settlement);
  return {
    ...settlement,
    environment: { ...env, weather, weatherDaysLeft: 3 },
  };
}

export function applyLandslideClearWork(
  settlement: SettlementState,
  workDays: number,
  dayNumber: number,
): SettlementState {
  if (workDays <= 0) return settlement;
  const env = getEnvironment(settlement);
  const d = env.activeDisaster;
  if (!d || d.id !== 'landslide') return settlement;

  const required = d.landslideWorkRequired ?? DISASTER_RULES.landslideWorkDays;
  const nextDone = round2((d.landslideWorkDone ?? 0) + workDays);
  if (nextDone >= required) {
    return {
      ...settlement,
      resources: {
        ...settlement.resources,
        stone: round2(settlement.resources.stone + DISASTER_RULES.landslideRewardStoneKg),
        iron: round2(settlement.resources.iron + DISASTER_RULES.landslideRewardIronKg),
      },
      environment: { ...env, activeDisaster: null },
      eventLog: appendEventLogs(settlement.eventLog, [{
        id: `landslide-cleared-${dayNumber}`,
        day: dayNumber,
        kind: 'craft',
        text: `Рабочие расчистили завал камней: +${DISASTER_RULES.landslideRewardStoneKg} кг камня и +${DISASTER_RULES.landslideRewardIronKg} кг руды.`,
      }]),
    };
  }
  return {
    ...settlement,
    environment: { ...env, activeDisaster: { ...d, landslideWorkDone: nextDone } },
  };
}

export function triggerDisasterState(
  map: WorldMap,
  settlement: SettlementState,
  id: DisasterId,
  dayNumber: number,
  seedOffset = 0,
): SettlementState {
  const meta = DISASTERS_CONFIG[id];
  const env = getEnvironment(settlement);
  const roll = hash01(map.seed * 17 + dayNumber * 43 + seedOffset);
  const totalDays = meta.minDays + Math.floor(roll * (meta.maxDays - meta.minDays + 1));
  const logs: SettlementEventLogEntry[] = [];
  let nextPlots = settlement.fieldPlots;
  let nextVillagers = settlement.villagers;
  let nextWeather: WeatherId = env.weather;
  let burningTiles: readonly BurningTileState[] = [];
  let landslideTile: TileCoord | null = null;
  let landslideArea: LandslideArea | null = null;
  let floodDepthTiles: number | undefined;
  let floodFocusTile: TileCoord | null = null;
  let locustApplied = false;

  if (id === 'drought') {
    nextWeather = 'clear';
    logs.push({ id: `disaster-drought-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Стихия: ${meta.label} (${totalDays} дн.) — рост полей снижен, берегите воду и лес!` });
  } else if (id === 'flood') {
    const span = DISASTER_RULES.floodMaxDepthTiles - DISASTER_RULES.floodMinDepthTiles + 1;
    floodDepthTiles = DISASTER_RULES.floodMinDepthTiles + Math.floor(roll * span);
    const focusY = map.landmarks.portSite.y;
    const focusX = Math.max(4, Math.round(getFloodWestEdgeX(map, focusY, floodDepthTiles) + 3));
    floodFocusTile = { x: focusX, y: focusY };
    logs.push({ id: `disaster-flood-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Стихия: ${meta.label} (${totalDays} дн.) — пойма разлилась на ${floodDepthTiles} тайлов до окраин, пристань закрыта.` });
  } else if (id === 'wildfire') {
    if (WEATHER_CONFIG[nextWeather].extinguishesFire) nextWeather = 'clear';
    burningTiles = findWildfireSpots(map, map.seed + dayNumber);
    logs.push({ id: `disaster-wildfire-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Стихия: ${meta.label}! Очагов: ${burningTiles.length} — свободные жители бегут тушить!` });
  } else if (id === 'landslide') {
    landslideArea = findLandslideArea(map, settlement.buildings, map.seed + dayNumber + seedOffset);
    landslideTile = { x: landslideArea.x + Math.floor(landslideArea.width / 2), y: landslideArea.y + Math.floor(landslideArea.height / 2) };
    const area = landslideArea;
    nextVillagers = nextVillagers.map((v) => {
      if (v.x >= area.x && v.x <= area.x + area.width && v.y >= area.y && v.y <= area.y + area.height) {
        return { ...v, x: Math.max(1.5, area.x - 0.8), y: area.y + area.height * 0.5 };
      }
      return v;
    });
    const injuredIdx = nextVillagers.findIndex((v) => (v.role === 'laborer' || v.role === 'builder') && !isOnMilitaryDuty(settlement, v));
    if (injuredIdx >= 0 && roll > 0.35) {
      const target = nextVillagers[injuredIdx];
      nextVillagers = nextVillagers.map((v, i) => (i === injuredIdx ? { ...v, injuredDays: Math.max(v.injuredDays ?? 0, 2) } : v));
      logs.push({ id: `disaster-landslide-inj-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Камнепад задел работника ${target.name} (лёгкая травма на 2 дн.)` });
    }
    logs.push({ id: `disaster-landslide-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Стихия: ${meta.label} (${area.width}×${area.height}) — завал камней перекрыл путь, строители вышли на расчистку.` });
  } else if (id === 'locusts') {
    locustApplied = true;
    const lossFraction = DISASTER_RULES.locustMinLoss + roll * (DISASTER_RULES.locustMaxLoss - DISASTER_RULES.locustMinLoss);
    const damagedPlots: Record<string, SettlementState['fieldPlots'][string]> = { ...settlement.fieldPlots };
    let affected = 0;
    for (const [fid, plot] of Object.entries(damagedPlots)) {
      if (plot.stage === 'growing' || plot.stage === 'ready') {
        affected += 1;
        damagedPlots[fid] = { ...plot, stage: 'growing', growthProgress: round2(Math.max(0.05, plot.growthProgress * (1 - lossFraction))), harvestProgress: 0 };
      }
    }
    nextPlots = damagedPlots;
    logs.push({ id: `disaster-locusts-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Стихия: ${meta.label} (${totalDays} дн.) — повреждено полей: ${affected} (−${Math.round(lossFraction * 100)}% посевов).` });
  }

  return {
    ...settlement,
    villagers: nextVillagers,
    fieldPlots: nextPlots,
    environment: {
      ...env,
      weather: nextWeather,
      activeDisaster: {
        id, startedDay: dayNumber, daysRemaining: totalDays, totalDays, burningTiles, spreadTimerSec: 0,
        landslideTile, landslideArea, landslideWorkDone: 0, landslideWorkRequired: DISASTER_RULES.landslideWorkDays,
        floodDepthTiles, floodFocusTile, locustApplied,
      },
      lastDisasterId: id,
      nextDisasterCheckDay: dayNumber + totalDays + 20,
    },
    eventLog: appendEventLogs(settlement.eventLog, logs),
  };
}

export function stepWildfireContinuous(
  map: WorldMap,
  settlement: SettlementState,
  dtSimSeconds: number,
  dayNumber: number,
): SettlementState {
  if (dtSimSeconds <= 0) return settlement;
  const env = getEnvironment(settlement);
  const d = env.activeDisaster;
  if (!d || d.id !== 'wildfire' || d.burningTiles.length === 0) return settlement;

  const isRaining = WEATHER_CONFIG[env.weather].extinguishesFire;
  const wellMult = hasCompletedBuilding(settlement.buildings, 'well') ? DISASTER_RULES.wildfireWellExtinguishMult : 1;
  const firefighters = settlement.villagers.filter(
    (v) => !isOnMilitaryDuty(settlement, v) && !isVillagerOnWatchtowerDuty(settlement, v.id) && !v.isIndoors,
  );

  let nextTiles: BurningTileState[] = [];
  for (const tile of d.burningTiles) {
    let intensity = tile.intensity;
    if (isRaining) {
      intensity -= DISASTER_RULES.wildfireRainExtinguishPerSec * dtSimSeconds;
    } else {
      let nearbyWorkers = 0;
      for (const f of firefighters) {
        if (Math.hypot(f.x - (tile.x + 0.5), f.y - (tile.y + 0.5)) <= 2.6) nearbyWorkers += 1;
      }
      if (nearbyWorkers > 0) intensity -= DISASTER_RULES.wildfireBaseExtinguishPerSec * wellMult * nearbyWorkers * dtSimSeconds;
    }
    if (intensity > 0.02) nextTiles.push({ ...tile, intensity: Math.min(1, round2(intensity)) });
  }

  let spreadTimerSec = isRaining ? 0 : d.spreadTimerSec + dtSimSeconds;
  if (!isRaining && nextTiles.length > 0 && nextTiles.length < DISASTER_RULES.wildfireMaxTiles && spreadTimerSec >= DISASTER_RULES.wildfireSpreadIntervalSec) {
    spreadTimerSec = 0;
    const src = nextTiles[nextTiles.length - 1];
    const dirs: readonly TileCoord[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: -1, y: 0 }];
    for (const dir of dirs) {
      const nx = src.x + dir.x;
      const ny = src.y + dir.y;
      if (!nextTiles.some((t) => t.x === nx && t.y === ny) && getTerrainAt(map, nx, ny) === 'forest') {
        nextTiles = [...nextTiles, { x: nx, y: ny, intensity: 0.78, buildingId: null }];
        break;
      }
    }
  }

  if (nextTiles.length === 0) {
    const reason = isRaining ? 'Дождь полностью погасил лесной пожар.' : 'Жители потушили лесной пожар водой.';
    return {
      ...settlement,
      environment: { ...env, activeDisaster: null },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `wildfire-out-${dayNumber}`, day: dayNumber, kind: 'farm', text: reason }]),
    };
  }
  return { ...settlement, environment: { ...env, activeDisaster: { ...d, burningTiles: nextTiles, spreadTimerSec } } };
}

export function stepEnvironmentDaily(
  map: WorldMap,
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
): SettlementState {
  const env = getEnvironment(settlement);
  const logs: SettlementEventLogEntry[] = [];
  let nextWeather = env.weather;
  let nextWeatherDays = env.weatherDaysLeft - 1;

  const wm = settlement.worldMap;
  if (wm?.weatherFronts && wm.weatherFronts.length > 0 && env.activeDisaster?.id !== 'drought') {
    const cap = getCapitalNodeCoords(wm);
    nextWeather = mapFrontToLocalWeather(getFrontAtPoint(wm.weatherFronts, cap.x, cap.y), season);
    nextWeatherDays = 1;
  } else if (!WEATHER_CONFIG[nextWeather].allowedSeasons.includes(season) || nextWeatherDays <= 0) {
    const r = hash01(map.seed * 37 + dayNumber * 19);
    if (env.activeDisaster?.id === 'drought') { nextWeather = 'clear'; nextWeatherDays = 2; }
    else if (season === 'winter') { nextWeather = r < 0.24 ? 'snowstorm' : 'clear'; nextWeatherDays = nextWeather === 'snowstorm' ? 2 : 3 + Math.floor(r * 3); }
    else {
      const rainProb = season === 'autumn' ? 0.34 : season === 'spring' ? 0.28 : 0.18;
      nextWeather = r < rainProb ? 'rain' : 'clear';
      nextWeatherDays = nextWeather === 'rain' ? 1 + Math.floor(r * 4) : 3 + Math.floor(r * 4);
    }
  }

  let nextBuildings = settlement.buildings;
  const nextResources = { ...settlement.resources };
  let nextPlots = settlement.fieldPlots;
  let nextFloodBonusUntil = env.floodFertilityBonusUntilDay;
  let nextDisaster = env.activeDisaster;

  if (nextDisaster) {
    if (nextDisaster.id === 'wildfire' && WEATHER_CONFIG[nextWeather].extinguishesFire) {
      nextDisaster = null;
      logs.push({ id: `wildfire-rain-${dayNumber}`, day: dayNumber, kind: 'farm', text: 'Начался дождь и потушил лесной пожар.' });
    } else {
      if (nextDisaster.id === 'flood') {
        const floodedFields = new Set<string>();
        nextBuildings = nextBuildings.map((b) => {
          if (b.status !== 'completed' || !isBuildingFlooded(map, settlement, b)) return b;
          if (b.typeId === 'field') floodedFields.add(b.id);
          const maxHp = b.maxHp ?? 100;
          const curHp = b.hp ?? maxHp;
          return { ...b, maxHp, hp: Math.max(Math.round(maxHp * 0.25), curHp - DISASTER_RULES.floodDailyBuildingDamage) };
        });
        if (floodedFields.size > 0) {
          const updatedPlots = { ...nextPlots };
          let spoiled = 0;
          for (const fid of floodedFields) {
            const p = updatedPlots[fid];
            if (p && (p.stage === 'growing' || p.stage === 'ready')) {
              spoiled += 1;
              updatedPlots[fid] = {
                ...p,
                stage: 'growing',
                growthProgress: round2(Math.max(0.05, p.growthProgress * (1 - DISASTER_RULES.floodDailyCropDamage))),
                harvestProgress: 0,
              };
            }
          }
          nextPlots = updatedPlots;
          if (spoiled > 0) {
            logs.push({ id: `flood-crops-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Паводок подтопил посевы в низине (полей: ${spoiled}).` });
          }
        }
      }
      const rem = nextDisaster.daysRemaining - 1;
      if (rem <= 0) {
        if (nextDisaster.id === 'flood') {
          nextFloodBonusUntil = dayNumber + DISASTER_RULES.floodPostBonusDays;
          const boosted: Record<string, SettlementState['fieldPlots'][string]> = {};
          for (const [k, p] of Object.entries(nextPlots)) boosted[k] = { ...p, fertility: Math.min(100, p.fertility + 10) };
          nextPlots = boosted;
          logs.push({ id: `flood-end-${dayNumber}`, day: dayNumber, kind: 'farm', text: 'Паводок спал: речной ил удобрил земли (+20% к урожаю на сезон).' });
        } else if (nextDisaster.id === 'landslide') {
          nextResources.stone = round2(nextResources.stone + DISASTER_RULES.landslideRewardStoneKg);
          nextResources.iron = round2(nextResources.iron + DISASTER_RULES.landslideRewardIronKg);
          logs.push({ id: `landslide-end-${dayNumber}`, day: dayNumber, kind: 'craft', text: `Оползень расчищен: собрано +${DISASTER_RULES.landslideRewardStoneKg} кг камня и +${DISASTER_RULES.landslideRewardIronKg} кг руды.` });
        } else {
          logs.push({ id: `disaster-end-${nextDisaster.id}-${dayNumber}`, day: dayNumber, kind: 'farm', text: `Стихия «${DISASTERS_CONFIG[nextDisaster.id].label}» миновала.` });
        }
        nextDisaster = null;
      } else {
        nextDisaster = { ...nextDisaster, daysRemaining: rem };
      }
    }
  }

  let updated: SettlementState = {
    ...settlement,
    buildings: nextBuildings,
    resources: nextResources,
    fieldPlots: nextPlots,
    environment: { ...env, weather: nextWeather, weatherDaysLeft: nextWeatherDays, activeDisaster: nextDisaster, floodFertilityBonusUntilDay: nextFloodBonusUntil },
    eventLog: appendEventLogs(settlement.eventLog, logs),
  };

  const regionalDisaster = !updated.environment?.activeDisaster ? getCapitalRegionalDisasterCandidate(map, updated, season) : null;
  if (regionalDisaster) {
    updated = triggerDisasterState(map, updated, regionalDisaster, dayNumber, 7);
  } else if (!updated.environment?.activeDisaster && dayNumber >= env.nextDisasterCheckDay) {
    const eligible = DISASTER_ORDER.filter((id) => {
      const m = DISASTERS_CONFIG[id];
      return m.allowedSeasons.includes(season) && (m.allowedBiomes === 'all' || m.allowedBiomes.includes(map.biomeId)) && id !== env.lastDisasterId;
    });
    const roll = hash01(map.seed * 53 + dayNumber * 97);
    const chance = 0.22 * (eligible.includes('landslide') ? Math.max(1, BIOMES_CONFIG[map.biomeId].landslideRiskMult) : 1);
    if (eligible.length > 0 && roll < chance) {
      const chosen = eligible[Math.floor(hash01(map.seed * 13 + dayNumber * 71) * eligible.length)] ?? eligible[0];
      updated = triggerDisasterState(map, updated, chosen, dayNumber, 7);
    } else {
      updated = { ...updated, environment: { ...updated.environment!, nextDisasterCheckDay: dayNumber + 12 } };
    }
  } else if (updated.environment?.activeDisaster?.id === 'drought') {
    const fireRoll = hash01(map.seed * 89 + dayNumber * 29);
    if (fireRoll < DISASTERS_CONFIG.wildfire.baseChance * 0.15 * DISASTER_RULES.droughtWildfireRiskMult) {
      updated = triggerDisasterState(map, updated, 'wildfire', dayNumber, 19);
    }
  }

  return updated;
}
