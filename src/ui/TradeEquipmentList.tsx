import {
  EQUIPMENT_CONFIG,
  EQUIPMENT_ORDER,
  getEquipmentTradePrices,
  type EquipmentItemId,
} from '../data/equipmentConfig';
import type { MerchantChannelId } from '../data/tradeConfig';
import { useGameStore } from '../store/gameStore';

interface TradeEquipmentListProps {
  readonly channel: MerchantChannelId;
  readonly onNotice: (msg: string | null) => void;
}

export function TradeEquipmentList({ channel, onNotice }: TradeEquipmentListProps) {
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const tradeEquipment = useGameStore((s) => s.tradeEquipment);

  const activeVisit = settlement.merchants[channel];

  const handleDeal = (itemId: EquipmentItemId, side: 'sell' | 'buy') => {
    const res = tradeEquipment(channel, itemId, side);
    onNotice(!res.ok && res.reason ? res.reason : null);
  };

  return (
    <div className="px-2.5 py-2 space-y-1.5" data-testid="trade-equipment-list">
      {EQUIPMENT_ORDER.map((itemId) => {
        const cfg = EQUIPMENT_CONFIG[itemId];
        const prices = getEquipmentTradePrices(itemId, channel, calendar.season);
        const playerStock = settlement.equipmentStock[itemId] ?? 0;
        const merchantStock = activeVisit ? activeVisit.equipmentStock?.[itemId] ?? 0 : 0;

        const canSell =
          activeVisit !== null &&
          playerStock >= 1 &&
          activeVisit.pfennigs >= prices.sellPfennigs &&
          activeVisit.cargoUsedKg + cfg.weightKg <= activeVisit.cargoCapacityKg;
        const canBuy =
          activeVisit !== null &&
          merchantStock >= 1 &&
          settlement.resources.pfennigs >= prices.buyPfennigs;

        return (
          <div
            key={itemId}
            className="inset-slot flex items-center justify-between gap-2 px-2 py-1.5"
            data-testid={`trade-eq-row-${itemId}`}
          >
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#f0e2c6] truncate">
                {cfg.label}{' '}
                <span className="text-[10px] font-normal text-[#a59373]">({cfg.weightKg} кг)</span>
              </div>
              <div className="text-[10px] text-[#b4a386] truncate">{cfg.statSummary}</div>
              <div className="text-[10px] text-[#9b8a6c] font-mono-num">
                Склад: <span className="text-[#e8dcc4]">{playerStock}</span> · У купца:{' '}
                <span className="text-[#e8dcc4]">{activeVisit ? merchantStock : '—'}</span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                tabIndex={-1}
                disabled={!canSell}
                data-testid={`trade-eq-sell-${itemId}`}
                onClick={(e) => {
                  handleDeal(itemId, 'sell');
                  e.currentTarget.blur();
                }}
                className="btn-iron btn-iron-verdant min-h-[34px] px-2 text-[11px] font-mono-num font-semibold cursor-pointer whitespace-nowrap"
              >
                +{prices.sellPfennigs} пф.
              </button>
              <button
                type="button"
                tabIndex={-1}
                disabled={!canBuy}
                data-testid={`trade-eq-buy-${itemId}`}
                onClick={(e) => {
                  handleDeal(itemId, 'buy');
                  e.currentTarget.blur();
                }}
                className="btn-iron btn-iron-active min-h-[34px] px-2 text-[11px] font-mono-num font-bold cursor-pointer whitespace-nowrap"
              >
                −{prices.buyPfennigs} пф.
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
