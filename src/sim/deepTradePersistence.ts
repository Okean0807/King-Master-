import { DEEP_TRADE_RULES, TRADE_CONTRACTS_CONFIG, type TradeContractId } from '../data/deepTradeConfig';
import type { SaxonyRegionId } from '../data/saxonyMapConfig';
import { createDefaultRegionalPrices, createInitialDeepTradeState, type DeepTradeState } from './deepTradeTypes';

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fb: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fb;
}

export function normalizeDeepTradeState(raw: unknown): DeepTradeState {
  const base = createInitialDeepTradeState();
  if (!isRec(raw)) return base;

  const regionalPrices = { ...createDefaultRegionalPrices() };
  if (isRec(raw.regionalPrices)) {
    for (const reg of Object.keys(regionalPrices) as SaxonyRegionId[]) {
      const r = raw.regionalPrices[reg];
      if (!isRec(r)) continue;
      const clampP = (x: unknown) => Math.max(DEEP_TRADE_RULES.priceMinMult, Math.min(DEEP_TRADE_RULES.priceMaxMult, num(x, 1)));
      regionalPrices[reg] = { salt: clampP(r.salt), grain: clampP(r.grain), iron: clampP(r.iron) };
    }
  }

  const activeContracts: TradeContractId[] = Array.isArray(raw.activeContracts)
    ? raw.activeContracts.filter((id): id is TradeContractId => typeof id === 'string' && Boolean(TRADE_CONTRACTS_CONFIG[id as TradeContractId])).slice(0, DEEP_TRADE_RULES.maxActiveContracts)
    : [];

  return {
    tradeReputation: Math.max(0, Math.min(100, Math.round(num(raw.tradeReputation, base.tradeReputation)))),
    hasMarktrecht: Boolean(raw.hasMarktrecht),
    marktrechtGrantedBy: raw.marktrechtGrantedBy === 'duke' || raw.marktrechtGrantedBy === 'bishop' ? raw.marktrechtGrantedBy : null,
    activeFair: isRec(raw.activeFair) && raw.activeFair.active ? (raw.activeFair as unknown as DeepTradeState['activeFair']) : null,
    lastFairStartDay: Math.max(0, Math.floor(num(raw.lastFairStartDay, 0))),
    activeEscortOffer: isRec(raw.activeEscortOffer) ? (raw.activeEscortOffer as unknown as DeepTradeState['activeEscortOffer']) : null,
    activeEscortMission: isRec(raw.activeEscortMission) ? (raw.activeEscortMission as unknown as DeepTradeState['activeEscortMission']) : null,
    nextEscortDay: Math.max(1, Math.floor(num(raw.nextEscortDay, base.nextEscortDay))),
    activeContracts,
    regionalPrices,
    roadUnsafe: Boolean(raw.roadUnsafe),
    lastContractSeason: Math.max(0, Math.floor(num(raw.lastContractSeason, 0))),
  };
}

export function normalizePrisoners(raw: unknown): readonly import('./prisonersDeep').PrisonerRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p): p is import('./prisonersDeep').PrisonerRecord => isRec(p) && typeof p.id === 'string' && typeof p.name === 'string')
    .slice(0, 24);
}
