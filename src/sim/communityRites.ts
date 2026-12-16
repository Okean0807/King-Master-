import type { ReligionId } from '../data/culturesConfig';
import type { WorldMap } from './mapGen';
import { getVillagerReligion } from './religion';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';

export interface Gravestone {
  readonly id: string;
  readonly villagerName: string;
  readonly bornYear: number;
  readonly diedYear: number;
  readonly cause: string;
  readonly religion: ReligionId;
  readonly x: number;
  readonly y: number;
}

export type MapRiteKind = 'wedding_feast' | 'fair_tents' | 'thing_assembly';

export interface ActiveMapRite {
  readonly id: string;
  readonly kind: MapRiteKind;
  readonly title: string;
  readonly x: number;
  readonly y: number;
  readonly expiresOnDay: number;
}

export function addGravestoneForDeath(
  settlement: SettlementState,
  villager: Villager,
  map: WorldMap,
  currentYear: number,
  cause: string,
): SettlementState {
  const existing = settlement.gravestones ?? [];
  const c = map.landmarks.clearingCenter;
  const idx = existing.length;
  const gx = Math.max(4, Math.min(map.width - 5, c.x - 14 + (idx % 6) * 2));
  const gy = Math.max(4, Math.min(map.height - 5, c.y + 10 + Math.floor(idx / 6) * 2));
  const stone: Gravestone = {
    id: `grave-${villager.id}-${currentYear}`,
    villagerName: villager.name,
    bornYear: Math.max(800, currentYear - Math.max(1, villager.age)),
    diedYear: currentYear,
    cause,
    religion: getVillagerReligion(settlement, villager),
    x: gx,
    y: gy,
  };
  return { ...settlement, gravestones: [...existing, stone].slice(-36) };
}

export function startMapRite(
  settlement: SettlementState,
  kind: MapRiteKind,
  title: string,
  x: number,
  y: number,
  expiresOnDay: number,
): SettlementState {
  const existing = (settlement.activeRites ?? []).filter((r) => r.kind !== kind);
  const rite: ActiveMapRite = {
    id: `rite-${kind}-${expiresOnDay}`,
    kind,
    title,
    x,
    y,
    expiresOnDay,
  };
  return { ...settlement, activeRites: [...existing, rite] };
}

export function stepCommunityRitesDaily(
  settlement: SettlementState,
  dayNumber: number,
): SettlementState {
  const prev = settlement.activeRites ?? [];
  const next = prev.filter((r) => r.expiresOnDay >= dayNumber);
  if (next.length === prev.length) return settlement;
  return { ...settlement, activeRites: next };
}
