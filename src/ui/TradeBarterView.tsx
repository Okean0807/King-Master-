import { useState } from 'react';
import { BARTER_GIVE_GOODS, BARTER_TAKE_GOODS } from '../data/deepTradeConfig';
import type { MerchantChannelId } from '../data/tradeConfig';
import type { SeasonId } from '../data/worldConfig';
import {
  getBarterUnitPrices,
  getDynamicPriceMult,
  previewBarterDeal,
  type BarterGiveId,
  type BarterTakeId,
} from '../sim/deepTrade';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';

interface TradeBarterViewProps {
  readonly settlement: SettlementState;
  readonly channel: MerchantChannelId;
  readonly season: SeasonId;
  readonly onNotice: (msg: string | null) => void;
}

export function TradeBarterView({ settlement, channel, season, onNotice }: TradeBarterViewProps) {
  const executeBarter = useGameStore((s) => s.executeBarter);
  const [giveLots, setGiveLots] = useState<Partial<Record<BarterGiveId, number>>>({});
  const [takeLots, setTakeLots] = useState<Partial<Record<BarterTakeId, number>>>({});

  const visit = settlement.merchants[channel];
  const preview = previewBarterDeal(settlement, channel, season, giveLots, takeLots);

  const adjustGive = (id: BarterGiveId, delta: number) => {
    setGiveLots((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] ?? 0) + delta) }));
    onNotice(null);
  };
  const adjustTake = (id: BarterTakeId, delta: number) => {
    setTakeLots((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] ?? 0) + delta) }));
    onNotice(null);
  };

  const handleConfirm = () => {
    const res = executeBarter(channel, giveLots, takeLots);
    if (!res.ok) onNotice(res.reason ?? 'Обмен невозможен');
    else {
      setGiveLots({});
      setTakeLots({});
      onNotice(null);
    }
  };

  const priceBadge = (goodId: string) => {
    const m = getDynamicPriceMult(settlement, 'engern', goodId);
    if (m >= 1.25) return <span className="text-[#e77b6a] font-mono-num text-[10px]">↑×{m.toFixed(1)}</span>;
    if (m <= 0.85) return <span className="text-[#88c76f] font-mono-num text-[10px]">↓×{m.toFixed(1)}</span>;
    return null;
  };

  return (
    <div className="p-2.5 space-y-2.5 text-xs" data-testid="trade-barter-view">
      {!visit && (
        <div className="inset-slot px-2.5 py-2 text-[11px] text-[#baa98a]">
          Дождитесь прибытия купца ({channel === 'river' ? 'ладьи' : 'обоза'}) для прямого бартера.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="inset-slot p-2 space-y-1">
          <div className="text-[10px] font-display font-bold uppercase text-[#c89b4b]">Отдаём купцу</div>
          {BARTER_GIVE_GOODS.map((id) => {
            const p = getBarterUnitPrices(settlement, channel, season, id);
            const qty = giveLots[id] ?? 0;
            return (
              <div key={id} className="flex items-center justify-between gap-1 text-[11px]">
                <span className="truncate">{p.label} {priceBadge(id)}</span>
                <div className="flex items-center gap-1 shrink-0 font-mono-num">
                  <span className="text-[10px] text-[#cbb892]">{p.givePf}п</span>
                  <button type="button" onClick={() => adjustGive(id, -1)} className="btn-iron w-5 h-5 text-[11px] cursor-pointer">−</button>
                  <span className="w-4 text-center">{qty}</span>
                  <button type="button" data-testid={`barter-give-${id}`} onClick={() => adjustGive(id, 1)} className="btn-iron w-5 h-5 text-[11px] cursor-pointer">+</button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="inset-slot p-2 space-y-1">
          <div className="text-[10px] font-display font-bold uppercase text-[#88c76f]">Берём у купца</div>
          {BARTER_TAKE_GOODS.map((id) => {
            const p = getBarterUnitPrices(settlement, channel, season, id);
            const qty = takeLots[id] ?? 0;
            return (
              <div key={id} className="flex items-center justify-between gap-1 text-[11px]">
                <span className="truncate">{p.label} {priceBadge(id)}</span>
                <div className="flex items-center gap-1 shrink-0 font-mono-num">
                  <span className="text-[10px] text-[#cbb892]">{p.takePf}п</span>
                  <button type="button" onClick={() => adjustTake(id, -1)} className="btn-iron w-5 h-5 text-[11px] cursor-pointer">−</button>
                  <span className="w-4 text-center">{qty}</span>
                  <button type="button" data-testid={`barter-take-${id}`} onClick={() => adjustTake(id, 1)} className="btn-iron w-5 h-5 text-[11px] cursor-pointer">+</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="inset-slot p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#16100a]">
        <div className="text-[11px] font-mono-num">
          Отдача: <strong className="text-[#f0cf88]">{preview.giveValuePf} пф.</strong> · Получение: <strong className="text-[#9de089]">{preview.takeValuePf} пф.</strong> · Итог:{' '}
          <strong className={preview.netPf > 0 ? 'text-[#e57e6a]' : 'text-[#9de089]'}>
            {preview.netPf > 0 ? `−${preview.netPf} пф.` : `+${-preview.netPf} пф.`}
          </strong>
        </div>
        <button
          type="button"
          data-testid="barter-confirm-btn"
          disabled={!visit || (preview.giveValuePf === 0 && preview.takeValuePf === 0)}
          onClick={handleConfirm}
          className="btn-iron btn-iron-verdant px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-45"
        >
          Обменять
        </button>
      </div>
    </div>
  );
}
