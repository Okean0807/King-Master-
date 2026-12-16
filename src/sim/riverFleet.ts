import { BIOMES_CONFIG, type BiomeId } from '../data/biomesConfig';
import {
  FLEET_CAPACITY_BY_TIER,
  FLEET_RULES,
  FLEET_VESSELS_CONFIG,
  type FleetVesselId,
} from '../data/fleetConfig';
import type { SeasonId } from '../data/worldConfig';
import { appendEventLogs } from './economyHelpers';
import type { SettlementState } from './settlement';

export interface RiverVesselRecord {
  readonly id: string;
  readonly type: FleetVesselId;
  readonly name: string;
  readonly builtDay: number;
  readonly status: 'docked' | 'sailing' | 'wintering';
  readonly missionId?: string;
}

export interface RiverFleetState {
  readonly vessels: readonly RiverVesselRecord[];
  readonly nextSeq: number;
}

const VESSEL_NAMES: Record<FleetVesselId, readonly string[]> = {
  trade_barge: ['Везера', 'Эльба', 'Бременка', 'Ганза', 'Ладья Оттона'],
  war_longship: ['Саксонский Змей', 'Железный Щит', 'Волчий Нос', 'Гром Эльбы', 'Хорст'],
};

export function createInitialRiverFleetState(legacyBoatCount = 0): RiverFleetState {
  const vessels: RiverVesselRecord[] = [];
  for (let i = 0; i < Math.max(0, Math.floor(legacyBoatCount)); i += 1) {
    vessels.push({
      id: `vessel-${i + 1}`,
      type: 'trade_barge',
      name: VESSEL_NAMES.trade_barge[i % VESSEL_NAMES.trade_barge.length],
      builtDay: 1,
      status: 'docked',
    });
  }
  return {
    vessels,
    nextSeq: vessels.length + 1,
  };
}

export function getRiverFleet(settlement: SettlementState): RiverFleetState {
  return settlement.riverFleet ?? createInitialRiverFleetState(settlement.riverBoatsCount ?? 0);
}

export function biomeSupportsRiverFleet(biomeId: BiomeId | undefined): boolean {
  const cfg = BIOMES_CONFIG[biomeId ?? 'river_valley'];
  return cfg.hasRiver || cfg.hasCoast;
}

export function hasRiverPortBuilding(settlement: SettlementState): boolean {
  return settlement.buildings.some(
    (b) => b.status === 'completed' && (b.typeId === 'river_pier' || b.typeId === 'river_shipyard'),
  );
}

export function getMaxFleetCapacity(settlement: SettlementState): number {
  if (!biomeSupportsRiverFleet(settlement.biomeId) || !hasRiverPortBuilding(settlement)) {
    return 0;
  }
  const baseCap = FLEET_CAPACITY_BY_TIER[settlement.settlementTier];
  const hasShipyard = settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'river_shipyard');
  return hasShipyard ? Math.min(5, baseCap + 1) : baseCap;
}

export function countVesselsByType(settlement: SettlementState, vesselType: FleetVesselId): number {
  return getRiverFleet(settlement).vessels.filter((v) => v.type === vesselType).length;
}

export function getPortDefenseBonusFromFleet(settlement: SettlementState): number {
  const hasWarship = getRiverFleet(settlement).vessels.some((v) => v.type === 'war_longship');
  return hasWarship ? FLEET_VESSELS_CONFIG.war_longship.portDefenseBonus : 0;
}

export function canBuildFleetVessel(
  settlement: SettlementState,
  vesselId: FleetVesselId,
): { readonly ok: boolean; readonly reason?: string } {
  if (!biomeSupportsRiverFleet(settlement.biomeId)) {
    return { ok: false, reason: FLEET_RULES.noRiverReason };
  }
  if (!hasRiverPortBuilding(settlement)) {
    return { ok: false, reason: FLEET_RULES.noPierOrShipyardReason };
  }
  const fleet = getRiverFleet(settlement);
  const cap = getMaxFleetCapacity(settlement);
  if (fleet.vessels.length >= cap) {
    return { ok: false, reason: `Лимит флота для Тира ${settlement.settlementTier}: ${cap} судов` };
  }
  const cfg = FLEET_VESSELS_CONFIG[vesselId];
  if (settlement.settlementTier < cfg.minTier) {
    return { ok: false, reason: `Требуется Тир ${cfg.minTier}` };
  }
  const r = settlement.resources;
  if (r.logs < cfg.costLogs) return { ok: false, reason: `Нужно ${cfg.costLogs} брёвен` };
  if (r.iron < cfg.costIronKg) return { ok: false, reason: `Нужно ${cfg.costIronKg} кг железа` };
  if (r.cloth < cfg.costCloth) return { ok: false, reason: `Нужно ${cfg.costCloth} сукна` };
  if (r.pfennigs < cfg.costPfennigs) return { ok: false, reason: `Нужно ${cfg.costPfennigs} пф.` };
  return { ok: true };
}

export function buildFleetVessel(
  settlement: SettlementState,
  vesselId: FleetVesselId,
  dayNumber: number,
  instant = false,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  if (!instant) {
    const check = canBuildFleetVessel(settlement, vesselId);
    if (!check.ok) return { ok: false, reason: check.reason, settlement };
  } else if (!biomeSupportsRiverFleet(settlement.biomeId)) {
    return { ok: false, reason: FLEET_RULES.noRiverReason, settlement };
  }
  const cfg = FLEET_VESSELS_CONFIG[vesselId];
  const fleet = getRiverFleet(settlement);
  const seq = fleet.nextSeq;
  const names = VESSEL_NAMES[vesselId];
  const vessel: RiverVesselRecord = {
    id: `vessel-${seq}`,
    type: vesselId,
    name: names[(seq - 1) % names.length],
    builtDay: dayNumber,
    status: 'docked',
  };
  const nextVessels = [...fleet.vessels, vessel];
  const res = instant
    ? settlement.resources
    : {
        ...settlement.resources,
        logs: Math.round((settlement.resources.logs - cfg.costLogs) * 100) / 100,
        iron: Math.round((settlement.resources.iron - cfg.costIronKg) * 100) / 100,
        cloth: Math.round((settlement.resources.cloth - cfg.costCloth) * 100) / 100,
        pfennigs: Math.round((settlement.resources.pfennigs - cfg.costPfennigs) * 100) / 100,
      };
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: res,
      riverBoatsCount: nextVessels.length,
      riverFleet: {
        vessels: nextVessels,
        nextSeq: seq + 1,
      },
      eventLog: appendEventLogs(settlement.eventLog, [
        {
          id: `fleet-build-${vessel.id}-${dayNumber}`,
          day: dayNumber,
          kind: 'craft',
          text: `Спущено на воду судно: ${cfg.name} «${vessel.name}».`,
        },
      ]),
    },
  };
}

export function stepRiverFleetWinterIce(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
): SettlementState {
  const fleet = getRiverFleet(settlement);
  if (fleet.vessels.length === 0 && !(settlement.worldMap?.agents.some((a) => a.viaRiver))) {
    return settlement;
  }

  const isWinter = season === 'winter';
  let changed = false;

  const nextVessels = fleet.vessels.map((v) => {
    if (isWinter && v.status !== 'wintering') {
      changed = true;
      return { ...v, status: 'wintering' as const };
    }
    if (!isWinter && v.status === 'wintering') {
      changed = true;
      return { ...v, status: 'docked' as const };
    }
    return v;
  });

  let nextWorldMap = settlement.worldMap;
  if (isWinter && nextWorldMap) {
    const returningRiver = nextWorldMap.agents.map((a) => {
      if (a.viaRiver && a.phase === 'outbound') {
        changed = true;
        return {
          ...a,
          phase: 'returning' as const,
          progressDays: Math.max(0, a.oneWayDays - a.progressDays),
          summary: `${a.summary} (ледостав: возврат в порт)`,
        };
      }
      return a;
    });
    if (changed) {
      nextWorldMap = { ...nextWorldMap, agents: returningRiver };
    }
  }

  if (!changed) return settlement;

  return {
    ...settlement,
    riverFleet: { ...fleet, vessels: nextVessels },
    worldMap: nextWorldMap,
    eventLog: isWinter
      ? appendEventLogs(settlement.eventLog, [
          {
            id: `fleet-ice-${dayNumber}`,
            day: dayNumber,
            kind: 'warning',
            text: 'Ледостав: реки скованы льдом, флот встал на зимовку, суда в пути возвращаются в порт.',
          },
        ])
      : settlement.eventLog,
  };
}

export function normalizeRiverFleetState(raw: unknown, legacyBoatCount = 0): RiverFleetState {
  if (!raw || typeof raw !== 'object') {
    return createInitialRiverFleetState(legacyBoatCount);
  }
  const r = raw as Record<string, unknown>;
  const vessels: RiverVesselRecord[] = [];
  if (Array.isArray(r.vessels)) {
    for (const item of r.vessels) {
      if (!item || typeof item !== 'object') continue;
      const v = item as Record<string, unknown>;
      const type = v.type === 'war_longship' ? 'war_longship' : 'trade_barge';
      const status = v.status === 'sailing' || v.status === 'wintering' ? v.status : 'docked';
      vessels.push({
        id: typeof v.id === 'string' ? v.id : `vessel-${vessels.length + 1}`,
        type,
        name: typeof v.name === 'string' ? v.name : VESSEL_NAMES[type][vessels.length % VESSEL_NAMES[type].length],
        builtDay: typeof v.builtDay === 'number' && Number.isFinite(v.builtDay) ? Math.max(1, Math.floor(v.builtDay)) : 1,
        status,
        ...(typeof v.missionId === 'string' ? { missionId: v.missionId } : {}),
      });
    }
  }
  const nextSeq =
    typeof r.nextSeq === 'number' && Number.isFinite(r.nextSeq)
      ? Math.max(vessels.length + 1, Math.floor(r.nextSeq))
      : vessels.length + 1;
  return { vessels, nextSeq };
}
