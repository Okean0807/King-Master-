import type { RareGoodId, TradeContractId } from '../data/deepTradeConfig';
import type { MerchantChannelId } from '../data/tradeConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { acceptCaravanEscort, createCaravanEscortOffer, declineCaravanEscort } from '../sim/caravanEscort';
import { devTriggerPriceSpikeState, executeBarterDeal, getDeepTradeState, type BarterGiveId, type BarterTakeId } from '../sim/deepTrade';
import { buyFairRareGood, buyMarktrechtCharter, launchJahrmarkt, toggleTradeContract } from '../sim/tradeFairs';
import type { SettlementState } from '../sim/settlement';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

type StoreSet = (
  partial: Partial<GameStoreState> | ((state: GameStoreState) => Partial<GameStoreState>),
) => void;
type StoreGet = () => GameStoreState;

export type DeepTradeStoreActions = Pick<
  GameStoreState,
  | 'executeBarter'
  | 'buyMarktrecht'
  | 'buyFairRareGood'
  | 'toggleTradeContract'
  | 'acceptCaravanEscort'
  | 'declineCaravanEscort'
  | 'devGrantMarktrecht'
  | 'devLaunchFairNow'
  | 'devSpawnEscortOffer'
  | 'devTriggerPriceSpike'
>;

export function createDeepTradeActions(set: StoreSet, get: StoreGet): DeepTradeStoreActions {
  const applyRes = (
    fn: (s: SettlementState, dayNum: number, year: number) => {
      readonly ok: boolean;
      readonly reason?: string;
      readonly summary?: string;
      readonly settlement: SettlementState;
    },
  ): ActionResult & { readonly summary?: string } => {
    const { engine } = get();
    const cal = engine.getCalendar();
    let result: { ok: boolean; reason?: string; summary?: string } = { ok: false };
    engine.applySettlementTransform((s) => {
      const res = fn(s, cal.totalDaysElapsed + 1, cal.year);
      result = { ok: res.ok, reason: res.reason, summary: res.summary };
      return res.ok ? res.settlement : s;
    });
    if (result.ok) {
      const next = engine.getSettlement();
      const savedAt = writeSaveToStorage(engine.exportSaveState()) ? Date.now() : get().lastSavedAt;
      set({
        settlement: next,
        lastSavedAt: savedAt,
        alerts: buildAllSettlementAlerts(next, cal.season, cal.dayOfYear),
      });
    }
    return result;
  };

  return {
    executeBarter: (channel: MerchantChannelId, giveLots: Readonly<Partial<Record<BarterGiveId, number>>>, takeLots: Readonly<Partial<Record<BarterTakeId, number>>>) =>
      applyRes((s, d) => executeBarterDeal(s, channel, get().engine.getCalendar().season, giveLots, takeLots, d)),
    buyMarktrecht: (grantor: 'duke' | 'bishop') => applyRes((s, d, y) => buyMarktrechtCharter(s, grantor, d, y)),
    buyFairRareGood: (goodId: RareGoodId) => applyRes((s, d) => buyFairRareGood(s, goodId, d)),
    toggleTradeContract: (contractId: TradeContractId) => applyRes((s, d) => toggleTradeContract(s, contractId, d)),
    acceptCaravanEscort: () => applyRes((s, d) => acceptCaravanEscort(s, d)),
    declineCaravanEscort: () => applyRes((s, d) => declineCaravanEscort(s, d)),

    devGrantMarktrecht: () => {
      get().engine.applySettlementTransform((s) => ({
        ...s,
        deepTrade: { ...getDeepTradeState(s), hasMarktrecht: true, marktrechtGrantedBy: 'duke' },
      }));
      set({ settlement: get().engine.getSettlement() });
    },
    devLaunchFairNow: () => {
      const { engine } = get();
      const cal = engine.getCalendar();
      engine.applySettlementTransform((s) => {
        const withCharter = { ...s, deepTrade: { ...getDeepTradeState(s), hasMarktrecht: true } };
        return launchJahrmarkt(withCharter, cal.season, cal.totalDaysElapsed + 1).settlement;
      });
      set({ settlement: engine.getSettlement() });
    },
    devSpawnEscortOffer: () => {
      const { engine, map } = get();
      const cal = engine.getCalendar();
      const dayNum = cal.totalDaysElapsed + 1;
      engine.applySettlementTransform((s) => ({
        ...s,
        deepTrade: { ...getDeepTradeState(s), activeEscortOffer: createCaravanEscortOffer(dayNum, map.seed) },
      }));
      set({ settlement: engine.getSettlement() });
    },
    devTriggerPriceSpike: (kind: 'salt' | 'grain' | 'iron') => {
      get().engine.applySettlementTransform((s) => devTriggerPriceSpikeState(s, kind));
      set({ settlement: get().engine.getSettlement() });
    },
  };
}
