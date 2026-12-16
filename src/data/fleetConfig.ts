export type FleetVesselId = 'trade_barge' | 'war_longship';

export const FLEET_VESSEL_ORDER: readonly FleetVesselId[] = [
  'trade_barge',
  'war_longship',
];

export interface FleetVesselConfig {
  readonly id: FleetVesselId;
  readonly name: string;
  readonly historicalName: string;
  readonly minTier: 1 | 2 | 3 | 4 | 5;
  readonly costLogs: number;
  readonly costIronKg: number;
  readonly costCloth: number;
  readonly costPfennigs: number;
  readonly cargoCapacityKg: number;
  readonly speedMultiplier: number;
  readonly troopCapacity: number;
  readonly portDefenseBonus: number;
  readonly shortEffect: string;
}

export const FLEET_VESSELS_CONFIG: Record<FleetVesselId, FleetVesselConfig> = {
  trade_barge: {
    id: 'trade_barge',
    name: 'Речная торговая ладья',
    historicalName: 'Flusskahn',
    minTier: 1,
    costLogs: 30,
    costIronKg: 4,
    costCloth: 4,
    costPfennigs: 90,
    cargoCapacityKg: 1500,
    speedMultiplier: 1.8,
    troopCapacity: 0,
    portDefenseBonus: 0,
    shortEffect: 'Трюм до 1 500 кг, скорость ×1.8, оптовые цены без наценки обозов',
  },
  war_longship: {
    id: 'war_longship',
    name: 'Боевой драккар',
    historicalName: 'Kriegsschiff / Langboot',
    minTier: 3,
    costLogs: 36,
    costIronKg: 10,
    costCloth: 6,
    costPfennigs: 140,
    cargoCapacityKg: 400,
    speedMultiplier: 1.8,
    troopCapacity: 20,
    portDefenseBonus: 0.2,
    shortEffect: 'Перевозит до 20 бойцов для быстрых речных походов, +20% к обороне порта',
  },
};

export const FLEET_CAPACITY_BY_TIER: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 2,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
};

export const FLEET_RULES = {
  winterIceReason: 'Река скована льдом до весны',
  noRiverReason: 'В этом крае нет судоходной реки или выхода к морю',
  noPierOrShipyardReason: 'Постройте Речную пристань (Тир 1) или Речную верфь (Тир 4)',
  maxLongshipTroops: 20,
  riverSpeedMult: 1.8,
  tradeHoldKg: 1500,
} as const;
