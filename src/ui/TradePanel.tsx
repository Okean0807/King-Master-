import { useState } from 'react';
import {
  MERCHANT_CHANNELS,
  TRADE_GOODS,
  TRADE_GOOD_ORDER,
  getChannelMarkup,
  getMerchantLotPrices,
  type MerchantChannelId,
  type TradeGoodId,
} from '../data/tradeConfig';
import { getNextMerchantSchedule } from '../sim/trade';
import { useGameStore } from '../store/gameStore';

function formatNum(v: number): string {
  return Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toFixed(1);
}

export function TradePanel() {
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const executeTrade = useGameStore((s) => s.executeTrade);
  const focusMerchant = useGameStore((s) => s.focusMerchant);

  const defaultChannel: MerchantChannelId =
    settlement.merchants.river && !settlement.merchants.overland ? 'river' : 'overland';
  const [selectedChannel, setSelectedChannel] = useState<MerchantChannelId>(defaultChannel);
  const [notice, setNotice] = useState<string | null>(null);

  const activeVisit = settlement.merchants[selectedChannel];
  const channelCfg = MERCHANT_CHANNELS[selectedChannel];
  const nextSchedule = getNextMerchantSchedule(
    selectedChannel,
    settlement.buildings,
    calendar.season,
    calendar.dayOfYear,
  );
  const markupPct = Math.round(getChannelMarkup(selectedChannel, calendar.season) * 100);

  const handleDeal = (goodId: TradeGoodId, side: 'sell' | 'buy') => {
    const res = executeTrade(selectedChannel, goodId, side);
    if (!res.ok && res.reason) {
      setNotice(res.reason);
    } else {
      setNotice(null);
    }
  };

  return (
    <section
      className="pointer-events-auto w-full sm:w-[410px] max-w-md max-h-[52vh] sm:max-h-[55vh] flex flex-col bg-[#1b1510]/97 border border-[#614e38] rounded shadow-[0_10px_28px_rgba(0,0,0,0.62)] overflow-hidden"
      aria-label="Торговля поселения"
      data-testid="trade-panel"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-[#3f3224] bg-[#221a13]">
        <div className="min-w-0">
          <h2 className="font-display text-xs sm:text-sm font-semibold text-[#f3e8d2] leading-tight">
            Торговля и купцы
          </h2>
          <p className="text-[10px] sm:text-[11px] text-[#baa98a] font-mono-num">
            Казна: {Math.round(settlement.resources.pfennigs)} пф. · День {calendar.dayOfYear}/180
          </p>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть панель торговли"
          onClick={closeMenu}
          className="min-w-[36px] min-h-[36px] -my-0.5 -mr-0.5 flex items-center justify-center rounded border border-[#453829] bg-[#261e17] text-[#e8dac0] hover:bg-[#34291f] cursor-pointer"
        >
          ×
        </button>
      </div>

      {/* Two channel status tabs */}
      <div className="grid grid-cols-2 gap-1.5 px-2.5 py-1.5 bg-[#16110d] border-b border-[#382d22]">
        {(['overland', 'river'] as const).map((ch) => {
          const visit = settlement.merchants[ch];
          const isSelected = selectedChannel === ch;
          const sched = getNextMerchantSchedule(
            ch,
            settlement.buildings,
            calendar.season,
            calendar.dayOfYear,
          );
          const title =
            ch === 'overland'
              ? calendar.season === 'winter'
                ? 'Зимние сани'
                : 'Сухопутный обоз'
              : 'Речная ладья';
          return (
            <button
              key={ch}
              type="button"
              tabIndex={-1}
              data-testid={`trade-tab-${ch}`}
              onClick={(e) => {
                setSelectedChannel(ch);
                setNotice(null);
                e.currentTarget.blur();
              }}
              className={`min-h-[42px] px-2 py-1 rounded border text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#33271a] border-[#c79443] text-[#f5e7c9]'
                  : 'bg-[#221b14] border-[#403427] text-[#cbbba0] hover:bg-[#2b2219]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold truncate">{title}</span>
                <span
                  className={`text-[10px] font-mono-num font-bold ${
                    visit ? 'text-[#96cc6f]' : 'text-[#9d8b6c]'
                  }`}
                >
                  {visit ? `${visit.daysRemaining} дн.` : 'Нет'}
                </span>
              </div>
              <div className="text-[10px] text-[#a79578] truncate mt-0.5">
                {visit
                  ? `В деревне · ${Math.round(visit.cargoCapacityKg - visit.cargoUsedKg)}/${visit.cargoCapacityKg} кг`
                  : sched.daysUntilArrival !== null
                    ? `Через ${sched.daysUntilArrival} дн. (День ${sched.nextDayOfYear})`
                    : sched.reason ?? 'Ожидание'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected channel details */}
      <div className="px-3 py-2 bg-[#1c1610] border-b border-[#352a1f] flex items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0">
          {activeVisit ? (
            <>
              <div className="text-[#e6be76] font-semibold">
                {selectedChannel === 'river'
                  ? 'Оптовые цены · Трюм 1500 кг'
                  : `Наценка +${markupPct}% · Обоз ${channelCfg.cargoCapacityKg} кг`}
              </div>
              <div className="text-[#a89677] font-mono-num">
                Кошель купца: {activeVisit.pfennigs} пф. · Загрузка: {Math.round(activeVisit.cargoUsedKg)}/{activeVisit.cargoCapacityKg} кг
              </div>
            </>
          ) : (
            <div className="text-[#c5b596]">
              {nextSchedule.reason
                ? nextSchedule.reason
                : `Следующий визит: День ${nextSchedule.nextDayOfYear} (через ${nextSchedule.daysUntilArrival} дн.)`}
            </div>
          )}
        </div>
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            focusMerchant(selectedChannel);
            e.currentTarget.blur();
          }}
          className="min-h-[36px] px-2.5 rounded border border-[#524130] bg-[#2a2118] hover:bg-[#382c20] text-[11px] font-semibold text-[#e8d5b3] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {selectedChannel === 'river' ? 'К пристани' : 'К тракту'}
        </button>
      </div>

      {notice && (
        <div
          className="px-3 py-1.5 bg-[#381d18] border-b border-[#723b31] text-[11px] text-[#f5d0c8]"
          data-testid="trade-notice"
        >
          {notice}
        </div>
      )}

      {/* Goods trade table */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1.5">
        {TRADE_GOOD_ORDER.map((goodId) => {
          const good = TRADE_GOODS[goodId];
          const prices = getMerchantLotPrices(goodId, selectedChannel, calendar.season);
          const playerStock = settlement.resources[good.resourceId];
          const availPlayer =
            good.resourceId === 'grain' && settlement.seedReserveLocked
              ? Math.max(0, playerStock - settlement.seedReserveKg)
              : playerStock;
          const merchantLots = activeVisit ? activeVisit.stockLots[goodId] ?? 0 : 0;

          const canSell =
            activeVisit !== null &&
            availPlayer >= good.lotSize &&
            activeVisit.pfennigs >= prices.sellPfennigs &&
            activeVisit.cargoUsedKg + good.unitWeightKg <= activeVisit.cargoCapacityKg;
          const canBuy =
            activeVisit !== null &&
            merchantLots >= 1 &&
            settlement.resources.pfennigs >= prices.buyPfennigs;

          return (
            <div
              key={goodId}
              className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-[#221b14] border border-[#3a2f23]"
              data-testid={`trade-row-${goodId}`}
            >
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#f3e8d2] truncate">
                  {good.label}{' '}
                  <span className="text-[10px] font-normal text-[#a59373]">({good.lotLabel})</span>
                </div>
                <div className="text-[10px] text-[#a59373] font-mono-num">
                  Склад: {formatNum(playerStock)} · У купца: {activeVisit ? merchantLots : '—'}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  tabIndex={-1}
                  disabled={!canSell}
                  data-testid={`trade-sell-${goodId}`}
                  onClick={(e) => {
                    handleDeal(goodId, 'sell');
                    e.currentTarget.blur();
                  }}
                  className="min-h-[34px] px-2 rounded border border-[#4c6b3d] bg-[#22331c] hover:bg-[#2c4224] disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono-num font-semibold text-[#cde7b8] cursor-pointer whitespace-nowrap"
                >
                  +{prices.sellPfennigs} пф.
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  disabled={!canBuy}
                  data-testid={`trade-buy-${goodId}`}
                  onClick={(e) => {
                    handleDeal(goodId, 'buy');
                    e.currentTarget.blur();
                  }}
                  className="min-h-[34px] px-2 rounded border border-[#7c5d32] bg-[#362815] hover:bg-[#47341b] disabled:opacity-35 disabled:cursor-not-allowed text-[11px] font-mono-num font-semibold text-[#f3d49b] cursor-pointer whitespace-nowrap"
                >
                  −{prices.buyPfennigs} пф.
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
