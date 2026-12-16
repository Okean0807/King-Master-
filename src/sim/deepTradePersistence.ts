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

export function normalizeCapturedSpies(raw: unknown): readonly import('./espionage').CapturedSpyRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is import('./espionage').CapturedSpyRecord => isRec(c) && typeof c.id === 'string' && typeof c.villagerId === 'string')
    .slice(0, 12);
}

export function normalizeIntelByNode(
  raw: unknown,
  fallback: Readonly<Record<string, import('./espionage').NodeIntelState>>,
): Record<string, import('./espionage').NodeIntelState> {
  const result: Record<string, import('./espionage').NodeIntelState> = { ...fallback };
  if (!isRec(raw)) return result;
  for (const [nodeId, fb] of Object.entries(fallback)) {
    const r = raw[nodeId];
    if (!isRec(r)) continue;
    const lvl = r.level === 'unknown' || r.level === 'rumors' || r.level === 'scouted' ? r.level : fb.level;
    result[nodeId] = {
      level: lvl,
      lastUpdatedDay: Math.max(0, Math.floor(num(r.lastUpdatedDay, fb.lastUpdatedDay))),
      scoutedUntilDay: Math.max(0, Math.floor(num(r.scoutedUntilDay, fb.scoutedUntilDay))),
      infiltratedUntilDay: Math.max(0, Math.floor(num(r.infiltratedUntilDay, 0))),
      sabotageBonusUntilDay: Math.max(0, Math.floor(num(r.sabotageBonusUntilDay, 0))),
    };
  }
  return result;
}

export function normalizeCounterIntelState(raw: unknown): import('./counterIntel').CounterIntelState {
  if (!isRec(raw)) {
    return {
      vigilanceBonusUntilDay: 0,
      nextEnemySpyDay: 18,
      pendingSpyEvent: null,
      totalCaught: 0,
      totalSabotages: 0,
    };
  }
  return {
    vigilanceBonusUntilDay: Math.max(0, Math.floor(num(raw.vigilanceBonusUntilDay, 0))),
    nextEnemySpyDay: Math.max(1, Math.floor(num(raw.nextEnemySpyDay, 18))),
    pendingSpyEvent: null,
    totalCaught: Math.max(0, Math.floor(num(raw.totalCaught, 0))),
    totalSabotages: Math.max(0, Math.floor(num(raw.totalSabotages, 0))),
  };
}

export function normalizeCourtState(raw: unknown): import('./court').CourtState {
  if (!isRec(raw) || !isRec(raw.advisors)) return { advisors: {} };
  const advisors: Record<string, import('./court').CourtAdvisorEntry> = {};
  for (const oid of ['marshal', 'steward', 'spymaster', 'chaplain'] as const) {
    const a = raw.advisors[oid];
    if (!isRec(a) || typeof a.villagerId !== 'string' || typeof a.name !== 'string') continue;
    advisors[oid] = {
      officeId: oid,
      villagerId: a.villagerId,
      name: a.name,
      loyalty: Math.max(0, Math.min(100, Math.round(num(a.loyalty, 65)))),
      appointedDay: Math.max(1, Math.floor(num(a.appointedDay, 1))),
    };
  }
  return { advisors };
}

export function normalizeNobleVisitsState(raw: unknown): import('./nobleVisits').NobleVisitsState {
  if (!isRec(raw)) return { nextVisitDay: 30, pendingVisit: null };
  return { nextVisitDay: Math.max(1, Math.floor(num(raw.nextVisitDay, 30))), pendingVisit: null };
}

export function normalizePlayerVassalState(raw: unknown): import('./vassalPlayer').PlayerVassalState {
  if (!isRec(raw)) return { overlordNodeId: null, overlordName: null, vassalSinceDay: 0, lastTributeDay: 0, pendingBendKnee: null, rebellionActive: false };
  return {
    overlordNodeId: typeof raw.overlordNodeId === 'string' ? raw.overlordNodeId : null,
    overlordName: typeof raw.overlordName === 'string' ? raw.overlordName : null,
    vassalSinceDay: Math.max(0, Math.floor(num(raw.vassalSinceDay, 0))),
    lastTributeDay: Math.max(0, Math.floor(num(raw.lastTributeDay, 0))),
    pendingBendKnee: null,
    rebellionActive: Boolean(raw.rebellionActive),
  };
}

export function normalizeAiWars(raw: unknown): readonly import('./aiWars').AiWarRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((w): w is import('./aiWars').AiWarRecord => isRec(w) && typeof w.id === 'string' && typeof w.attackerNodeId === 'string' && typeof w.defenderNodeId === 'string')
    .slice(0, 4);
}

export function normalizeAchievementsState(raw: unknown): import('./achievements').AchievementsState {
  if (!isRec(raw)) {
    return { unlocked: {}, recentToastId: null, triumphOffered: false, triumphDismissed: false };
  }
  const unlocked: Record<string, number> = {};
  if (isRec(raw.unlocked)) {
    for (const [k, v] of Object.entries(raw.unlocked)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 1) unlocked[k] = Math.floor(v);
    }
  }
  return {
    unlocked,
    recentToastId: null,
    triumphOffered: false,
    triumphDismissed: Boolean(raw.triumphDismissed),
  };
}

export function normalizeDecreesState(raw: unknown): import('./decrees').DecreesState {
  if (!isRec(raw)) return { activeDecreeId: null, activeUntilDay: 0, lastEnactedDay: 0 };
  const id = raw.activeDecreeId;
  const validId = id === 'all_to_harvest' || id === 'lower_dues' || id === 'heightened_watch' ? id : null;
  return {
    activeDecreeId: validId,
    activeUntilDay: Math.max(0, Math.floor(num(raw.activeUntilDay, 0))),
    lastEnactedDay: Math.max(0, Math.floor(num(raw.lastEnactedDay, 0))),
  };
}
