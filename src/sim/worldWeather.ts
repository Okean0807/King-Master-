import { DISASTERS_CONFIG, type WeatherId } from '../data/disastersConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID, SAXONY_WORLD_SIZE, type SaxonyNodeConfig } from '../data/saxonyMapConfig';
import { getCapitalNodeCoords } from '../data/saxonyStartSites';
import type { SeasonId } from '../data/worldConfig';
import type { WorldMap } from './mapGen';
import type { SettlementState } from './settlement';
import type { WorldMapState, WorldNodeRuntimeState } from './worldTick';

export type WeatherFrontType = 'rain' | 'storm' | 'dry_heat' | 'snowstorm';

export interface WeatherFront {
  readonly id: string;
  readonly type: WeatherFrontType;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly vx: number;
  readonly vy: number;
  readonly intensity: number;
}

export interface NodeWeatherSummary {
  readonly icon: string;
  readonly text: string;
  readonly tone: 'clear' | 'rain' | 'flood' | 'drought' | 'snow' | 'fire';
  readonly foodPriceMult: number;
}

export interface RouteWeatherImpact {
  readonly speedMult: number;
  readonly foodSpoilageRate: number;
  readonly hazardLabel: string | null;
}

export const WORLD_WEATHER_RULES = {
  defaultMoisture: 50,
  floodThreshold: 82,
  floodClearThreshold: 72,
  droughtThreshold: 18,
  droughtClearThreshold: 28,
  hazardSpeedMult: 0.6,
  hazardSpoilageRate: 0.15,
  hazardExpeditionFoodMult: 1.25,
  baseGrainSellPricePer10Kg: 10,
} as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hash01(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt, 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function pickFrontTypeForSeason(season: SeasonId, roll: number, slot: number): WeatherFrontType {
  if (season === 'winter') return 'snowstorm';
  if (season === 'summer') {
    if (slot === 0) return roll < 0.72 ? 'dry_heat' : 'storm';
    return roll < 0.52 ? 'dry_heat' : roll < 0.8 ? 'rain' : 'storm';
  }
  return roll < (season === 'spring' ? 0.42 : 0.48) ? 'storm' : 'rain';
}

function isFrontValidForSeason(type: WeatherFrontType, season: SeasonId): boolean {
  if (season === 'winter') return type === 'snowstorm';
  if (season === 'summer') return type === 'dry_heat' || type === 'rain' || type === 'storm';
  return type === 'rain' || type === 'storm';
}

export function createInitialWeatherFronts(seed: number, season: SeasonId = 'spring'): readonly WeatherFront[] {
  const fronts: WeatherFront[] = [];
  for (let i = 0; i < 3; i += 1) {
    const r1 = hash01(seed, 301 + i * 19);
    const r2 = hash01(seed, 419 + i * 23);
    const r3 = hash01(seed, 521 + i * 29);
    fronts.push({
      id: `wf-${i + 1}`,
      type: pickFrontTypeForSeason(season, r1, i),
      x: clamp(Math.round(180 + i * 520 + (r2 - 0.5) * 180), 80, SAXONY_WORLD_SIZE - 80),
      y: clamp(Math.round(280 + ((i * 440 + Math.round(r3 * 360)) % 1060)), 140, SAXONY_WORLD_SIZE - 140),
      radius: Math.round(330 + r1 * 145),
      vx: Math.round(72 + r2 * 56),
      vy: Math.round((r3 - 0.5) * 44),
      intensity: Math.round((0.68 + r3 * 0.32) * 100) / 100,
    });
  }
  return fronts;
}

export function normalizeWeatherFronts(raw: unknown, seed: number): readonly WeatherFront[] {
  if (!Array.isArray(raw) || raw.length === 0) return createInitialWeatherFronts(seed, 'spring');
  const out: WeatherFront[] = [];
  for (let i = 0; i < raw.length && out.length < 4; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const r = item as Record<string, unknown>;
    const type = r.type;
    if (type !== 'rain' && type !== 'storm' && type !== 'dry_heat' && type !== 'snowstorm') continue;
    const num = (v: unknown, fb: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fb);
    out.push({
      id: typeof r.id === 'string' ? r.id : `wf-${out.length + 1}`,
      type,
      x: clamp(num(r.x, 400 + i * 380), -500, SAXONY_WORLD_SIZE + 500),
      y: clamp(num(r.y, 600), 80, SAXONY_WORLD_SIZE - 80),
      radius: clamp(Math.round(num(r.radius, 380)), 320, 480),
      vx: clamp(num(r.vx, 90), 30, 180),
      vy: clamp(num(r.vy, 0), -50, 50),
      intensity: clamp(num(r.intensity, 0.8), 0.5, 1),
    });
  }
  return out.length > 0 ? out : createInitialWeatherFronts(seed, 'spring');
}

export function getFrontAtPoint(fronts: readonly WeatherFront[] | undefined, x: number, y: number): WeatherFront | null {
  if (!fronts || fronts.length === 0) return null;
  let best: WeatherFront | null = null;
  let bestScore = -1;
  for (const f of fronts) {
    const d = Math.hypot(x - f.x, y - f.y);
    if (d <= f.radius) {
      const score = (1 - d / f.radius) * f.intensity + (f.type === 'storm' || f.type === 'snowstorm' ? 0.15 : 0);
      if (score > bestScore) { bestScore = score; best = f; }
    }
  }
  return best;
}

export function stepWeatherFrontsDaily(
  fronts: readonly WeatherFront[],
  season: SeasonId,
  dayNumber: number,
  seed: number,
): readonly WeatherFront[] {
  return fronts.map((f, idx) => {
    let nx = f.x + f.vx;
    let ny = f.y + f.vy;
    let vy = f.vy;
    let type = isFrontValidForSeason(f.type, season) ? f.type : pickFrontTypeForSeason(season, hash01(seed + dayNumber, idx + 41), idx);
    let radius = f.radius;
    let intensity = f.intensity;
    if (ny < 140 || ny > SAXONY_WORLD_SIZE - 140) { vy = -vy; ny = clamp(ny, 140, SAXONY_WORLD_SIZE - 140); }
    if (nx > SAXONY_WORLD_SIZE + radius * 0.72) {
      const r1 = hash01(seed + dayNumber * 17, idx + 71);
      const r2 = hash01(seed + dayNumber * 29, idx + 97);
      nx = -radius * 0.65;
      ny = Math.round(200 + r1 * (SAXONY_WORLD_SIZE - 400));
      radius = Math.round(325 + r2 * 150);
      type = pickFrontTypeForSeason(season, r1, idx);
      intensity = Math.round((0.68 + r2 * 0.32) * 100) / 100;
    }
    return { ...f, type, x: Math.round(nx), y: Math.round(ny), vy, radius, intensity };
  });
}

export function stepNodeWeatherDaily(
  cfg: SaxonyNodeConfig,
  node: WorldNodeRuntimeState,
  fronts: readonly WeatherFront[],
  season: SeasonId,
  dayNumber: number,
  seed: number,
  overrideCoords?: { readonly x: number; readonly y: number },
): WorldNodeRuntimeState {
  const front = getFrontAtPoint(fronts, overrideCoords?.x ?? cfg.x, overrideCoords?.y ?? cfg.y);
  let moisture = node.soilMoisture ?? WORLD_WEATHER_RULES.defaultMoisture;
  let snow = node.snowDepth ?? 0;

  if (front) {
    if (front.type === 'rain') moisture += Math.round(12 + front.intensity * 3);
    else if (front.type === 'storm') moisture += Math.round(15 + front.intensity * 3);
    else if (front.type === 'snowstorm') { snow += Math.round(16 + front.intensity * 6); moisture += 2; }
    else if (front.type === 'dry_heat') { moisture -= 12; snow = Math.max(0, snow - 20); }
  } else {
    const base = season === 'summer' ? 42 : season === 'winter' ? 52 : 50;
    moisture = moisture > base ? Math.max(base, moisture - 3) : Math.min(base, moisture + 2);
  }

  if (season === 'spring' && snow > 0) {
    const melted = Math.min(snow, 18);
    snow -= melted;
    moisture += Math.round(melted * 0.72);
  } else if (season !== 'winter' && snow > 0) {
    snow = Math.max(0, snow - 25);
  }

  moisture = clamp(Math.round(moisture), 0, 100);
  snow = clamp(Math.round(snow), 0, 100);

  const flooded =
    cfg.hasRiver &&
    season !== 'winter' &&
    (moisture >= WORLD_WEATHER_RULES.floodThreshold || (Boolean(node.flooded) && moisture >= WORLD_WEATHER_RULES.floodClearThreshold));
  const drought =
    season !== 'winter' &&
    (moisture <= WORLD_WEATHER_RULES.droughtThreshold || (Boolean(node.drought) && moisture <= WORLD_WEATHER_RULES.droughtClearThreshold));
  const wetFront = front?.type === 'rain' || front?.type === 'storm' || front?.type === 'snowstorm';
  const wildfire = drought && !wetFront && (Boolean(node.wildfire) || hash01(seed + dayNumber * 37, cfg.x + cfg.y) < 0.24);

  return { ...node, soilMoisture: moisture, snowDepth: snow, flooded, drought, wildfire, activeFront: front ? front.type : null };
}

export function getNodeFoodPriceMultiplier(node: WorldNodeRuntimeState | undefined): number {
  if (!node) return 1;
  const moisture = node.soilMoisture ?? WORLD_WEATHER_RULES.defaultMoisture;
  if (node.drought) {
    const sev = clamp((WORLD_WEATHER_RULES.droughtThreshold - moisture) / 18, 0, 1);
    return Math.round(clamp(1.6 + sev * 0.45 + (node.wildfire ? 0.15 : 0), 1.6, 2.2) * 100) / 100;
  }
  if (node.flooded) {
    const sev = clamp((moisture - WORLD_WEATHER_RULES.floodThreshold) / 18, 0, 1);
    return Math.round(clamp(1.6 + sev * 0.45, 1.6, 2.2) * 100) / 100;
  }
  return 1;
}

export function getRouteWeatherImpact(
  worldMap: WorldMapState | undefined,
  targetNodeId: string,
  progressRatio = 0.5,
): RouteWeatherImpact {
  if (!worldMap) return { speedMult: 1, foodSpoilageRate: 0, hazardLabel: null };
  const cap = getCapitalNodeCoords(worldMap);
  const targetCfg = SAXONY_NODE_BY_ID[targetNodeId];
  if (!targetCfg) return { speedMult: 1, foodSpoilageRate: 0, hazardLabel: null };

  const t = clamp(progressRatio, 0, 1);
  const mx = cap.x + (targetCfg.x - cap.x) * t;
  const my = cap.y + (targetCfg.y - cap.y) * t;
  const front = getFrontAtPoint(worldMap.weatherFronts, mx, my);
  const capNode = worldMap.nodes.player_capital;
  const tgtNode = worldMap.nodes[targetNodeId];

  const floodHazard =
    Boolean(capNode?.flooded || tgtNode?.flooded) ||
    SAXONY_NODES.some((n) => {
      if (!worldMap.nodes[n.id]?.flooded) return false;
      const nx = n.id === 'player_capital' ? cap.x : n.x;
      const ny = n.id === 'player_capital' ? cap.y : n.y;
      return Math.hypot(mx - nx, my - ny) <= 180;
    });
  const snowHazard = front?.type === 'snowstorm' || capNode?.activeFront === 'snowstorm' || tgtNode?.activeFront === 'snowstorm';
  if (floodHazard || snowHazard) {
    return {
      speedMult: WORLD_WEATHER_RULES.hazardSpeedMult,
      foodSpoilageRate: WORLD_WEATHER_RULES.hazardSpoilageRate,
      hazardLabel: floodHazard ? 'Паводок' : 'Метель',
    };
  }
  return { speedMult: 1, foodSpoilageRate: 0, hazardLabel: null };
}

export function mapFrontToLocalWeather(front: WeatherFront | null, season: SeasonId): WeatherId {
  if (!front) return 'clear';
  if (front.type === 'snowstorm' || front.type === 'rain' || front.type === 'storm') {
    return season === 'winter' ? 'snowstorm' : 'rain';
  }
  return 'clear';
}

export function formatNodeWeatherSummary(node: WorldNodeRuntimeState, season: SeasonId): NodeWeatherSummary {
  const moisture = node.soilMoisture ?? WORLD_WEATHER_RULES.defaultMoisture;
  const snow = node.snowDepth ?? 0;
  const priceMult = getNodeFoodPriceMultiplier(node);
  const front = node.activeFront ?? null;
  const label =
    front === 'storm' ? 'Ливень'
      : front === 'rain' ? 'Дождь'
        : front === 'snowstorm' ? 'Метель'
          : front === 'dry_heat' ? 'Зной'
            : season === 'winter' ? 'Мороз' : 'Ясно';

  if (node.flooded) return { icon: '🌊', text: `${label} · Влажность ${moisture}% (Паводок · еда ×${priceMult.toFixed(1)})`, tone: 'flood', foodPriceMult: priceMult };
  if (node.wildfire) return { icon: '🔥', text: `${label} · Засуха и пожар (еда ×${priceMult.toFixed(1)})`, tone: 'fire', foodPriceMult: priceMult };
  if (node.drought) return { icon: '☀', text: `${label} · Засуха (цены на еду ×${priceMult.toFixed(1)})`, tone: 'drought', foodPriceMult: priceMult };
  if (front === 'snowstorm' || (season === 'winter' && snow >= 35)) {
    return { icon: '❄', text: `${label} · Снег ${snow}%${front === 'snowstorm' ? ' (дороги −40%)' : ''}`, tone: 'snow', foodPriceMult: 1 };
  }
  if (front === 'rain' || front === 'storm') return { icon: '🌧', text: `${label} · Влажность ${moisture}%`, tone: 'rain', foodPriceMult: 1 };
  return { icon: '⛅', text: `${label} · Влажность ${moisture}%`, tone: 'clear', foodPriceMult: 1 };
}

export function getCapitalRegionalDisasterCandidate(
  map: WorldMap,
  settlement: SettlementState,
  season: SeasonId,
): 'flood' | 'wildfire' | 'drought' | null {
  const cap = settlement.worldMap?.nodes.player_capital;
  if (!cap || season === 'winter') return null;
  const floodAllowed = DISASTERS_CONFIG.flood.allowedBiomes === 'all' || DISASTERS_CONFIG.flood.allowedBiomes.includes(map.biomeId);
  if (cap.flooded && floodAllowed) return 'flood';
  if (cap.wildfire) return 'wildfire';
  if (cap.drought) return 'drought';
  return null;
}

export function shiftWeatherFrontToCapitalState(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  seed: number,
): SettlementState {
  const wm = settlement.worldMap;
  if (!wm) return settlement;
  const cap = getCapitalNodeCoords(wm);
  const fronts = wm.weatherFronts && wm.weatherFronts.length > 0 ? [...wm.weatherFronts] : [...createInitialWeatherFronts(seed, season)];
  const targetType: WeatherFrontType = season === 'winter' ? 'snowstorm' : season === 'summer' ? 'dry_heat' : 'storm';
  fronts[0] = { ...fronts[0], type: targetType, x: cap.x, y: cap.y, radius: Math.max(380, fronts[0].radius), intensity: 0.95 };
  const nextNodes: Record<string, WorldNodeRuntimeState> = {};
  for (const cfg of SAXONY_NODES) {
    const existing = wm.nodes[cfg.id];
    if (!existing) continue;
    const primed =
      cfg.id === 'player_capital'
        ? {
            ...existing,
            soilMoisture: targetType === 'storm' ? 76 : targetType === 'dry_heat' ? 24 : existing.soilMoisture ?? 50,
            snowDepth: targetType === 'snowstorm' ? 50 : existing.snowDepth ?? 0,
          }
        : existing;
    nextNodes[cfg.id] = stepNodeWeatherDaily(cfg, primed, fronts, season, dayNumber, seed, cfg.id === 'player_capital' ? cap : undefined);
  }
  return {
    ...settlement,
    worldMap: { ...wm, weatherFronts: fronts, nodes: nextNodes, lastReport: `[DEV] Погодный фронт (${targetType}) сдвинут на удел игрока.` },
  };
}
