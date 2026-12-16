import type { WorldMap } from './mapGen';
import { adjustDucalInfluence } from './ducalInfluence';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs } from './economyHelpers';
import type { ModularRoom, ModularTile } from './modularGrid';
import type { SettlementState } from './settlement';

export interface PfalzSeatState {
  readonly seatRoomId: string | null;
  readonly isOnCastleHill: boolean;
  readonly hasMovedToHillBefore: boolean;
}

export function createInitialPfalzSeatState(): PfalzSeatState {
  return {
    seatRoomId: null,
    isOnCastleHill: false,
    hasMovedToHillBefore: false,
  };
}

export function isRoomSuitableForSeat(room: ModularRoom): boolean {
  return (room.roomType === 'mead_hall' || room.roomType === 'noble_chambers')
    && (room.furnitureCounts.throne_hochsitz ?? 0) > 0;
}

export function isRoomOnCastleHill(room: ModularRoom, map: WorldMap): boolean {
  const hill = map.castleHillBounds;
  if (!hill) return false;
  const cx = (room.bounds.minX + room.bounds.maxX) / 2;
  const cy = (room.bounds.minY + room.bounds.maxY) / 2;
  return cx >= hill.x && cx <= hill.x + hill.width && cy >= hill.y && cy <= hill.y + hill.height;
}

export function isRoomStoneBuilt(
  room: ModularRoom,
  modularTiles: Readonly<Record<string, ModularTile>> | undefined,
): boolean {
  if (room.quality === 'stone_manor' || room.quality === 'noble_chambers') return true;
  if (!modularTiles) return false;
  let stoneWalls = 0;
  let totalWalls = 0;
  for (let y = room.bounds.minY - 1; y <= room.bounds.maxY + 1; y += 1) {
    for (let x = room.bounds.minX - 1; x <= room.bounds.maxX + 1; x += 1) {
      const t = modularTiles[`${x},${y}`];
      if (!t?.wall || t.buildProgress < 1) continue;
      totalWalls += 1;
      if (t.wall === 'stone' || t.wall === 'door_iron' || t.wall === 'gate') stoneWalls += 1;
    }
  }
  return totalWalls > 0 && stoneWalls / totalWalls >= 0.5;
}

export function syncPfalzSeatWithRooms(settlement: SettlementState, map: WorldMap): PfalzSeatState {
  const prev = settlement.pfalzSeat ?? createInitialPfalzSeatState();
  if (!prev.seatRoomId) return prev;
  const room = settlement.modularRooms?.find((r) => r.id === prev.seatRoomId);
  if (!room || !isRoomSuitableForSeat(room)) {
    return { ...prev, seatRoomId: null, isOnCastleHill: false };
  }
  return { ...prev, isOnCastleHill: isRoomOnCastleHill(room, map) };
}

export function getPfalzDefenseBonus(settlement: SettlementState): number {
  const seat = settlement.pfalzSeat;
  if (!seat?.seatRoomId || !seat.isOnCastleHill) return 0;
  const exists = settlement.modularRooms?.some((r) => r.id === seat.seatRoomId);
  return exists ? 0.15 : 0;
}

export function relocateSeatOfPower(
  settlement: SettlementState,
  map: WorldMap,
  roomId: string,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const room = settlement.modularRooms?.find((r) => r.id === roomId);
  if (!room) return { ok: false, reason: 'Комната не найдена', settlement };
  if (!isRoomSuitableForSeat(room)) {
    return { ok: false, reason: 'В зале должен стоять трон Hochsitz', settlement };
  }

  const prev = settlement.pfalzSeat ?? createInitialPfalzSeatState();
  const onHill = isRoomOnCastleHill(room, map);
  const stoneBuilt = isRoomStoneBuilt(room, settlement.modularTiles);
  const firstHillStoneBonus = onHill && stoneBuilt && !prev.hasMovedToHillBefore;

  let next: SettlementState = {
    ...settlement,
    pfalzSeat: {
      seatRoomId: room.id,
      isOnCastleHill: onHill,
      hasMovedToHillBefore: prev.hasMovedToHillBefore || firstHillStoneBonus,
    },
  };

  if (firstHillStoneBonus) {
    next = adjustDucalInfluence(next, 10);
    if (next.dynasty) {
      const nextPrestige = Math.max(0, next.dynasty.prestige + 15);
      next = {
        ...next,
        dynasty: {
          ...next.dynasty,
          prestige: nextPrestige,
          peakPrestige: Math.max(next.dynasty.peakPrestige, nextPrestige),
          chronicle: appendDynastyChronicle(next.dynasty.chronicle, {
            id: `chr-pfalz-hill-${dayNumber}`,
            year: Math.floor((dayNumber - 1) / 180) + 1,
            day: dayNumber,
            kind: 'event',
            text: `Резиденция рода торжественно перенесена в каменный Пфальц на Замковом холме (+15 Престижа, +10 Влияния).`,
          }),
        },
      };
    }
  }

  const msg = onHill
    ? `Резиденция правителя перенесена в ${room.name} на Замковом холме (+15% обороны столицы).`
    : `Резиденция правителя перенесена в зал «${room.name}».`;
  next = {
    ...next,
    eventLog: appendEventLogs(next.eventLog, [{ id: `pfalz-seat-${dayNumber}-${room.id}`, day: dayNumber, kind: 'feast', text: msg }]),
  };

  return { ok: true, settlement: next };
}
