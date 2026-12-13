import {
  LIVESTOCK_CONFIG,
  LIVESTOCK_ORDER,
  getLivestockSellPrice,
  type LivestockSpeciesId,
} from '../data/livestockConfig';
import type { MerchantChannelId } from '../data/tradeConfig';
import {
  getBarnCapacitySlots,
  getFreeLivestockSlots,
  getUsedLivestockSlots,
} from '../sim/livestock';
import { useGameStore } from '../store/gameStore';

interface TradeLivestockListProps {
  readonly channel: MerchantChannelId;
  readonly onNotice: (msg: string | null) => void;
}

export function TradeLivestockList({ channel, onNotice }: TradeLivestockListProps) {
  const settlement = useGameStore((s) => s.settlement);
  const tradeLivestock = useGameStore((s) => s.tradeLivestock);

  const activeVisit = settlement.merchants[channel];
  const capSlots = getBarnCapacitySlots(settlement.buildings);
  const usedSlots = getUsedLivestockSlots(settlement.livestock);
  const freeSlots = getFreeLivestockSlots(settlement.buildings, settlement.livestock);

  const handleDeal = (species: LivestockSpeciesId, side: 'buy' | 'sell') => {
    const res = tradeLivestock(channel, species, side);
    onNotice(!res.ok && res.reason ? res.reason : null);
  };

  return (
    <div className="px-2.5 py-2 space-y-1.5" data-testid="trade-livestock-list">
      <div className="inset-slot px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
        {capSlots > 0 ? (
          <>
            <span className="text-[#b5a486]">Места в хлевах (слоты)</span>
            <span className="font-mono-num font-bold text-[#e5be75]">
              {usedSlots} / {capSlots} (свободно {freeSlots})
            </span>
          </>
        ) : (
          <span className="text-[#df9c59]">
            Постройте «Хлев и Сенник» (Тир 2), чтобы покупать скот
          </span>
        )}
      </div>

      {LIVESTOCK_ORDER.map((sp) => {
        const cfg = LIVESTOCK_CONFIG[sp];
        const owned = settlement.livestock[sp] ?? 0;
        const sellPrice = getLivestockSellPrice(sp);
        const canBuy =
          activeVisit !== null &&
          capSlots > 0 &&
          freeSlots >= cfg.slots &&
          settlement.resources.pfennigs >= cfg.buyPfennigs;
        const canSell =
          activeVisit !== null && owned >= 1 && activeVisit.pfennigs >= sellPrice;

        return (
          <div
            key={sp}
            className="inset-slot flex items-center justify-between gap-2 px-2 py-1.5"
            data-testid={`trade-livestock-row-${sp}`}
          >
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#f0e2c6] truncate">
                {cfg.name}{' '}
                <span className="text-[10px] font-normal text-[#a59373]">
                  ({cfg.slots} сл. · {cfg.unitLabel})
                </span>
              </div>
              <div className="text-[10px] text-[#b4a386] leading-tight truncate">
                {cfg.shortEffect}
              </div>
              <div className="text-[10px] text-[#9b8a6c] font-mono-num mt-0.5">
                В хлеву: <span className="text-[#e8dcc4]">{owned}</span>
                {cfg.winterHayKg > 0 ? ` · Сено/зима: ${cfg.winterHayKg} кг` : ''}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                tabIndex={-1}
                disabled={!canSell}
                data-testid={`trade-livestock-sell-${sp}`}
                onClick={(e) => {
                  handleDeal(sp, 'sell');
                  e.currentTarget.blur();
                }}
                className="btn-iron btn-iron-verdant min-h-[34px] px-2 text-[11px] font-mono-num font-semibold cursor-pointer whitespace-nowrap"
              >
                +{sellPrice} пф.
              </button>
              <button
                type="button"
                tabIndex={-1}
                disabled={!canBuy}
                data-testid={`trade-livestock-buy-${sp}`}
                onClick={(e) => {
                  handleDeal(sp, 'buy');
                  e.currentTarget.blur();
                }}
                className="btn-iron btn-iron-active min-h-[34px] px-2 text-[11px] font-mono-num font-bold cursor-pointer whitespace-nowrap"
              >
                −{cfg.buyPfennigs} пф.
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
