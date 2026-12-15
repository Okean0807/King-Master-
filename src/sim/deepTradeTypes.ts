import { DEEP_TRADE_RULES, type RareGoodId, type TradeContractId } from '../data/deepTradeConfig';
import type { SaxonyRegionId } from '../data/saxonyMapConfig';

export interface RegionalPriceMultipliers {
  readonly salt: number;
  readonly grain: number;
  readonly iron: number;
}

export interface JahrmarktState {
  readonly active: boolean;
  readonly seasonLabel: string;
  readonly startDay: number;
  readonly daysRemaining: number;
  readonly tollCollectedPf: number;
  readonly rareStock: Readonly<Record<RareGoodId, number>>;
  readonly horseAvailable: boolean;
}

export interface CaravanEscortOffer {
  readonly id: string;
  readonly targetNodeId: string;
  readonly targetName: string;
  readonly requiredFighters: number;
  readonly durationDays: number;
  readonly rewardPf: number;
  readonly expiresOnDay: number;
}

export interface CaravanEscortMission {
  readonly id: string;
  readonly targetNodeId: string;
  readonly targetName: string;
  readonly fighterIds: readonly string[];
  readonly daysRemaining: number;
  readonly rewardPf: number;
  readonly riskFactor: number;
}

export interface DeepTradeState {
  readonly tradeReputation: number;
  readonly hasMarktrecht: boolean;
  readonly marktrechtGrantedBy: 'duke' | 'bishop' | null;
  readonly activeFair: JahrmarktState | null;
  readonly lastFairStartDay: number;
  readonly activeEscortOffer: CaravanEscortOffer | null;
  readonly activeEscortMission: CaravanEscortMission | null;
  readonly nextEscortDay: number;
  readonly activeContracts: readonly TradeContractId[];
  readonly regionalPrices: Readonly<Record<SaxonyRegionId, RegionalPriceMultipliers>>;
  readonly roadUnsafe: boolean;
  readonly lastContractSeason: number;
}

export function createDefaultRegionalPrices(): Readonly<Record<SaxonyRegionId, RegionalPriceMultipliers>> {
  const base: RegionalPriceMultipliers = { salt: 1, grain: 1, iron: 1 };
  return {
    westphalia: { ...base },
    engern: { ...base },
    ostphalia: { ...base },
    nordalbingia: { ...base },
    borderlands: { ...base },
  };
}

export function createInitialDeepTradeState(): DeepTradeState {
  return {
    tradeReputation: DEEP_TRADE_RULES.defaultReputation,
    hasMarktrecht: false,
    marktrechtGrantedBy: null,
    activeFair: null,
    lastFairStartDay: 0,
    activeEscortOffer: null,
    activeEscortMission: null,
    nextEscortDay: 14,
    activeContracts: [],
    regionalPrices: createDefaultRegionalPrices(),
    roadUnsafe: false,
    lastContractSeason: 0,
  };
}
