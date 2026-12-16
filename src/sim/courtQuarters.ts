import { COURT_OFFICES, COURT_OFFICE_ORDER, type CourtOfficeId } from '../data/courtConfig';
import type { ModularRoom, ModularTile } from './modularGrid';
import type { SettlementState } from './settlement';

export type AdvisorQuartersStatusId =
  | 'common_hall'
  | 'decent_chambers'
  | 'stone_rug_chambers'
  | 'humiliating_quarters';

export interface AdvisorQuartersReport {
  readonly officeId: CourtOfficeId;
  readonly officeLabel: string;
  readonly advisorName: string | null;
  readonly roomId: string | null;
  readonly roomName: string | null;
  readonly status: AdvisorQuartersStatusId;
  readonly statusLabel: string;
  readonly dailyLoyaltyDelta: number;
  readonly efficiencyBonus: number;
  readonly plotRiskMultiplier: number;
}

export type AdvisorRoomsMap = Readonly<Partial<Record<CourtOfficeId, string>>>;

function hasRugFloorInRoom(
  room: ModularRoom,
  modularTiles: Readonly<Record<string, ModularTile>> | undefined,
): boolean {
  if (!modularTiles) return false;
  return room.tileKeys.some((k) => modularTiles[k]?.floor === 'rug');
}

export function cleanAdvisorRooms(settlement: SettlementState): AdvisorRoomsMap {
  const prev = settlement.advisorRooms ?? {};
  const roomsById = new Set((settlement.modularRooms ?? []).map((r) => r.id));
  const next: Partial<Record<CourtOfficeId, string>> = {};
  for (const oid of COURT_OFFICE_ORDER) {
    const rid = prev[oid];
    if (rid && roomsById.has(rid)) next[oid] = rid;
  }
  return next;
}

export function autoAssignAdvisorRooms(settlement: SettlementState): SettlementState {
  const court = settlement.court?.advisors ?? {};
  const rooms = settlement.modularRooms ?? [];
  const nextMap: Partial<Record<CourtOfficeId, string>> = { ...cleanAdvisorRooms(settlement) };
  const takenRoomIds = new Set(Object.values(nextMap).filter((x): x is string => Boolean(x)));
  let changed = false;

  for (const oid of COURT_OFFICE_ORDER) {
    if (!court[oid] || nextMap[oid]) continue;
    const candidate = rooms.find((r) => r.roomType === 'noble_chambers' && !takenRoomIds.has(r.id));
    if (candidate) {
      nextMap[oid] = candidate.id;
      takenRoomIds.add(candidate.id);
      changed = true;
    }
  }

  if (!changed && Object.keys(nextMap).length === Object.keys(settlement.advisorRooms ?? {}).length) {
    return settlement;
  }
  return { ...settlement, advisorRooms: nextMap };
}

export function assignAdvisorToRoom(
  settlement: SettlementState,
  officeId: CourtOfficeId,
  roomId: string | null,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const nextMap: Partial<Record<CourtOfficeId, string>> = { ...cleanAdvisorRooms(settlement) };
  if (roomId === null) {
    delete nextMap[officeId];
    return { ok: true, settlement: { ...settlement, advisorRooms: nextMap } };
  }

  const room = settlement.modularRooms?.find((r) => r.id === roomId);
  if (!room) return { ok: false, reason: 'Комната не найдена', settlement };
  if (room.roomType !== 'noble_chambers' && room.roomType !== 'mead_hall') {
    return { ok: false, reason: 'Для покоев нужны Личные покои или Медовый зал', settlement };
  }

  for (const oid of COURT_OFFICE_ORDER) {
    if (nextMap[oid] === roomId) delete nextMap[oid];
  }
  nextMap[officeId] = roomId;
  return { ok: true, settlement: { ...settlement, advisorRooms: nextMap } };
}

export function evaluateAdvisorQuarters(
  settlement: SettlementState,
  officeId: CourtOfficeId,
): AdvisorQuartersReport {
  const adv = settlement.court?.advisors[officeId];
  const officeLabel = COURT_OFFICES[officeId].label;
  const assignedId = settlement.advisorRooms?.[officeId] ?? null;
  const room = assignedId ? (settlement.modularRooms?.find((r) => r.id === assignedId) ?? null) : null;

  if (settlement.settlementTier <= 1) {
    return {
      officeId,
      officeLabel,
      advisorName: adv?.name ?? null,
      roomId: room?.id ?? null,
      roomName: room?.name ?? null,
      status: 'common_hall',
      statusLabel: 'Общая усадьба (Тир 1)',
      dailyLoyaltyDelta: 0,
      efficiencyBonus: 0,
      plotRiskMultiplier: 1,
    };
  }

  if (room && room.roomType === 'noble_chambers') {
    const stoneWithRug = (room.quality === 'stone_manor' || room.quality === 'noble_chambers') && hasRugFloorInRoom(room, settlement.modularTiles);
    return {
      officeId,
      officeLabel,
      advisorName: adv?.name ?? null,
      roomId: room.id,
      roomName: room.name,
      status: stoneWithRug ? 'stone_rug_chambers' : 'decent_chambers',
      statusLabel: stoneWithRug ? 'Каменные покои со шкурами' : 'Достойные покои',
      dailyLoyaltyDelta: stoneWithRug ? 2.5 : 1.5,
      efficiencyBonus: stoneWithRug ? 0.15 : 0.10,
      plotRiskMultiplier: 1,
    };
  }

  if (room && room.roomType === 'mead_hall') {
    return {
      officeId,
      officeLabel,
      advisorName: adv?.name ?? null,
      roomId: room.id,
      roomName: room.name,
      status: 'decent_chambers',
      statusLabel: 'Палата при зале',
      dailyLoyaltyDelta: 1.0,
      efficiencyBonus: 0.08,
      plotRiskMultiplier: 1,
    };
  }

  return {
    officeId,
    officeLabel,
    advisorName: adv?.name ?? null,
    roomId: null,
    roomName: null,
    status: 'humiliating_quarters',
    statusLabel: 'Унизительное жильё',
    dailyLoyaltyDelta: settlement.settlementTier >= 3 ? -2.5 : -1.5,
    efficiencyBonus: 0,
    plotRiskMultiplier: 2,
  };
}

export function evaluateAllAdvisorQuarters(settlement: SettlementState): readonly AdvisorQuartersReport[] {
  return COURT_OFFICE_ORDER.map((oid) => evaluateAdvisorQuarters(settlement, oid));
}

export function applyCourtQuartersDailyLoyalty(settlement: SettlementState): SettlementState {
  const synced = autoAssignAdvisorRooms(settlement);
  const court = synced.court;
  if (!court) return synced;
  const nextAdvisors = { ...court.advisors };
  let changed = false;

  for (const oid of COURT_OFFICE_ORDER) {
    const adv = nextAdvisors[oid];
    if (!adv) continue;
    const report = evaluateAdvisorQuarters(synced, oid);
    if (report.dailyLoyaltyDelta === 0) continue;
    const nextLoy = Math.max(0, Math.min(100, Math.round((adv.loyalty + report.dailyLoyaltyDelta) * 10) / 10));
    if (nextLoy !== adv.loyalty) {
      nextAdvisors[oid] = { ...adv, loyalty: nextLoy };
      changed = true;
    }
  }

  return changed ? { ...synced, court: { advisors: nextAdvisors } } : synced;
}

export function findGuestNobleRoom(settlement: SettlementState): ModularRoom | null {
  const rooms = settlement.modularRooms ?? [];
  const taken = new Set(Object.values(settlement.advisorRooms ?? {}).filter((x): x is string => Boolean(x)));
  return (
    rooms.find((r) => r.roomType === 'noble_chambers' && !taken.has(r.id))
    ?? rooms.find((r) => r.roomType === 'mead_hall')
    ?? null
  );
}
