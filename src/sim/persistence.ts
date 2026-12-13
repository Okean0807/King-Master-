import { RESOURCE_ORDER, STARTING_RESOURCES, type ResourceInventory } from '../data/resourcesConfig';
import { SPEED_OPTIONS, type SimSpeed } from '../data/worldConfig';
import type { SettlementState } from './settlement';
import { INITIAL_OUTCOME, INITIAL_YEAR_STATS } from './survival';
import { createInitialTradeChannels } from './trade';

export const SAVE_STORAGE_KEY = 'king-master-save-v1';
export const SAVE_SCHEMA_VERSION = 1;

export interface SavePayload {
  readonly version: number;
  readonly savedAtIso: string;
  readonly mapSeed: number;
  readonly totalTicks: number;
  readonly lastProcessedDay: number;
  readonly lastMealSlot: number;
  readonly speed: SimSpeed;
  readonly settlement: SettlementState;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function validateResources(raw: unknown): ResourceInventory | null {
  if (!isRecord(raw)) return null;
  const out: ResourceInventory = { ...STARTING_RESOURCES };
  for (const key of RESOURCE_ORDER) {
    const val = raw[key];
    if (!isFiniteNum(val) || val < 0) return null;
    out[key] = val;
  }
  return out;
}

function isValidBuilding(b: unknown): boolean {
  if (!isRecord(b)) return false;
  return (
    typeof b.id === 'string' &&
    typeof b.typeId === 'string' &&
    isFiniteNum(b.x) &&
    isFiniteNum(b.y) &&
    isFiniteNum(b.width) &&
    isFiniteNum(b.height) &&
    (b.status === 'completed' || b.status === 'under_construction') &&
    isFiniteNum(b.progress)
  );
}

function normalizeVillager(raw: unknown): SettlementState['villagers'][number] | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.name !== 'string' ||
    typeof raw.role !== 'string' ||
    !isFiniteNum(raw.x) ||
    !isFiniteNum(raw.y) ||
    !isRecord(raw.needs) ||
    !isRecord(raw.skills) ||
    !isRecord(raw.appearance)
  ) {
    return null;
  }
  const n = raw.needs;
  if (
    !isFiniteNum(n.hunger) ||
    !isFiniteNum(n.warmth) ||
    !isFiniteNum(n.energy) ||
    !isFiniteNum(n.mood)
  ) {
    return null;
  }
  const health = isFiniteNum(raw.health) ? Math.max(0, Math.min(100, raw.health)) : 100;
  return {
    ...(raw as unknown as SettlementState['villagers'][number]),
    health,
  };
}

export function serializeSavePayload(payload: SavePayload): string {
  return JSON.stringify(payload);
}

export function deserializeSavePayload(raw: string | null): SavePayload | null {
  if (!raw || typeof raw !== 'string') return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed) || parsed.version !== SAVE_SCHEMA_VERSION) return null;
  if (
    !isFiniteNum(parsed.mapSeed) ||
    !isFiniteNum(parsed.totalTicks) ||
    parsed.totalTicks < 0 ||
    !isFiniteNum(parsed.lastProcessedDay) ||
    parsed.lastProcessedDay < 0 ||
    !isFiniteNum(parsed.lastMealSlot)
  ) {
    return null;
  }

  const speedRaw = parsed.speed;
  const speed: SimSpeed = SPEED_OPTIONS.includes(speedRaw as SimSpeed)
    ? (speedRaw as SimSpeed)
    : 1;

  if (!isRecord(parsed.settlement)) return null;
  const s = parsed.settlement;

  const resources = validateResources(s.resources);
  if (!resources) return null;
  if (!Array.isArray(s.buildings) || !s.buildings.every(isValidBuilding)) return null;
  if (!Array.isArray(s.villagers)) return null;

  const villagers: SettlementState['villagers'][number][] = [];
  for (const item of s.villagers) {
    const v = normalizeVillager(item);
    if (!v) return null;
    villagers.push(v);
  }

  const merchants = isRecord(s.merchants)
    ? (s.merchants as unknown as SettlementState['merchants'])
    : createInitialTradeChannels();

  const stats = isRecord(s.stats)
    ? {
        totalGrainHarvestedKg: isFiniteNum(s.stats.totalGrainHarvestedKg)
          ? s.stats.totalGrainHarvestedKg
          : 0,
        totalCarcassesHunted: isFiniteNum(s.stats.totalCarcassesHunted)
          ? s.stats.totalCarcassesHunted
          : 0,
        deathsCount: isFiniteNum(s.stats.deathsCount) ? s.stats.deathsCount : 0,
        buildingsBuiltCount: isFiniteNum(s.stats.buildingsBuiltCount)
          ? s.stats.buildingsBuiltCount
          : 0,
        lastDeathCause:
          s.stats.lastDeathCause === 'starvation'
            ? ('starvation' as const)
            : s.stats.lastDeathCause === 'freezing'
              ? ('freezing' as const)
              : null,
      }
    : INITIAL_YEAR_STATS;

  const outcome =
    isRecord(s.outcome) &&
    (s.outcome.status === 'playing' ||
      s.outcome.status === 'victory' ||
      s.outcome.status === 'defeat')
      ? (s.outcome as unknown as SettlementState['outcome'])
      : INITIAL_OUTCOME;

  const settlement: SettlementState = {
    ...(s as unknown as SettlementState),
    population: villagers.length,
    resources,
    villagers,
    merchants,
    fieldPlots: isRecord(s.fieldPlots)
      ? (s.fieldPlots as unknown as SettlementState['fieldPlots'])
      : {},
    eventLog: Array.isArray(s.eventLog)
      ? (s.eventLog as unknown as SettlementState['eventLog'])
      : [],
    stats,
    outcome,
  };

  return {
    version: SAVE_SCHEMA_VERSION,
    savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : new Date(0).toISOString(),
    mapSeed: Math.floor(parsed.mapSeed),
    totalTicks: Math.floor(parsed.totalTicks),
    lastProcessedDay: Math.floor(parsed.lastProcessedDay),
    lastMealSlot: Math.floor(parsed.lastMealSlot),
    speed,
    settlement,
  };
}
