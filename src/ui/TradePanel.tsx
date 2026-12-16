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
import { RiverFleetPanel } from './RiverFleetPanel';
import { TradeBarterView } from './TradeBarterView';
import { TradeEquipmentList } from './TradeEquipmentList';
import { TradeEscortTab } from './TradeEscortTab';
import { TradeFairsTab } from './TradeFairsTab';
import { TradeLivestockList } from './TradeLivestockList';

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
  const [subTab, setSubTab] = useState<'goods' | 'barter' | 'fairs' | 'escort' | 'livestock' | 'equipment' | 'fleet'>('goods');
  const [notice, setNotice] = useState<string | null>(null);

  const activeVisit = settlement.merchants[selectedChannel];
  const channelCfg = MERCHANT_CHANNELS[selectedChannel];
  const nextSchedule = getNextMerchantSchedule(
    selectedChannel,
    settlement.buildings,
    calendar.season,
    calendar.dayOfYear,
    settlement.biomeId,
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
      className="pointer-events-auto w-full sm:w-[412px] max-w-md max-h-[68dvh] sm:max-h-[calc(100dvh-7.25rem)] lg:max-h-[60vh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden"
      aria-label="Торговля поселения"
      data-testid="trade-panel"
    >
      {/* Header */}
      <div className="panel-wood-header flex items-center justify-between gap-2 px-3 py-1.5 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-xs sm:text-sm font-bold text-[#f0e2c6] leading-tight">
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
          className="btn-iron min-w-[34px] min-h-[34px] flex items-center justify-center text-base leading-none cursor-pointer"
        >
          ×
        </button>
      </div>

      {/* Unified scrollable content so compact landscape viewports never clip the list */}
      <div className="flex-1 min-h-0 overflow-y-auto iron-scroll">
      {/* Two channel status forged tabs */}
      <div className="grid grid-cols-2 gap-1.5 px-2.5 py-1.5 bg-[#17110c] border-b border-[#3d3a37]">
        {(['overland', 'river'] as const).map((ch) => {
          const visit = settlement.merchants[ch];
          const isSelected = selectedChannel === ch;
          const sched = getNextMerchantSchedule(
            ch,
            settlement.buildings,
            calendar.season,
            calendar.dayOfYear,
            settlement.biomeId,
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
              className={`btn-iron min-h-[42px] px-2 py-1 text-left cursor-pointer ${
                isSelected
                  ? '!border-[#c89b4b] !border-t-[#e6c47e] shadow-[inset_0_0_12px_rgba(200,155,75,0.22),0_0_8px_rgba(200,155,75,0.18)]'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-display text-xs font-bold text-[#f0e2c6] truncate">
                  {title}
                </span>
                <span
                  className={`text-[10px] font-mono-num font-bold ${
                    visit ? 'text-[#89be63]' : 'text-[#9d8e72]'
                  }`}
                >
                  {visit ? `${visit.daysRemaining} дн.` : 'Нет'}
                </span>
              </div>
              <div className="text-[10px] text-[#b4a386] truncate mt-0.5">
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
      <div className="px-3 py-1.5 bg-[#1c150f] border-b border-[#3d3a37] flex items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0">
          {activeVisit ? (
            <>
              <div className="text-[#d9ad5c] font-semibold">
                {selectedChannel === 'river'
                  ? 'Оптовые цены · Трюм 1500 кг'
                  : `Наценка +${markupPct}% · Обоз ${channelCfg.cargoCapacityKg} кг`}
              </div>
              <div className="text-[#b5a486] font-mono-num">
                Кошель купца: {activeVisit.pfennigs} пф. · Загрузка:{' '}
                {Math.round(activeVisit.cargoUsedKg)}/{activeVisit.cargoCapacityKg} кг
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
          className="btn-iron min-h-[34px] px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          {selectedChannel === 'river' ? 'К пристани' : 'К тракту'}
        </button>
      </div>

      {/* Sub-tab toggle */}
      <div className="grid grid-cols-4 gap-1 px-2.5 py-1.5 bg-[#150f0a] border-b border-[#3d3a37]">
        {([
          { id: 'goods', label: 'Товары' },
          { id: 'barter', label: 'Бартер' },
          { id: 'fairs', label: 'Ярмарка' },
          { id: 'escort', label: 'Конвои' },
          { id: 'fleet', label: 'Флот' },
          { id: 'livestock', label: 'Скот' },
          { id: 'equipment', label: 'Снаряж.' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            tabIndex={-1}
            data-testid={`trade-subtab-${tab.id}`}
            onClick={(e) => {
              setSubTab(tab.id);
              setNotice(null);
              e.currentTarget.blur();
            }}
            className={`btn-iron min-h-[30px] px-1.5 text-[10px] font-semibold cursor-pointer truncate ${
              subTab === tab.id ? 'btn-iron-active' : ''
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className="px-3 py-1.5 bg-[#381b16] border-b border-[#8f3f33] text-[11px] text-[#f5d0c8]"
          data-testid="trade-notice"
        >
          {notice}
        </div>
      )}

      {subTab === 'barter' ? (
        <TradeBarterView settlement={settlement} channel={selectedChannel} season={calendar.season} onNotice={setNotice} />
      ) : subTab === 'fairs' ? (
        <TradeFairsTab />
      ) : subTab === 'escort' ? (
        <TradeEscortTab />
      ) : subTab === 'fleet' ? (
        <div className="p-2.5">
          <RiverFleetPanel settlement={settlement} season={calendar.season} onNotice={setNotice} />
        </div>
      ) : subTab === 'livestock' ? (
        <TradeLivestockList channel={selectedChannel} onNotice={setNotice} />
      ) : subTab === 'equipment' ? (
        <TradeEquipmentList channel={selectedChannel} onNotice={setNotice} />
      ) : (
      <div className="px-2.5 py-2 space-y-1.5">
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
              className="inset-slot flex items-center justify-between gap-2 px-2 py-1.5"
              data-testid={`trade-row-${goodId}`}
            >
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#f0e2c6] truncate">
                  {good.label}{' '}
                  <span className="text-[10px] font-normal text-[#a59373]">({good.lotLabel})</span>
                </div>
                <div className="text-[10px] text-[#a59373] font-mono-num">
                  Склад: <span className="text-[#e8dcc4]">{formatNum(playerStock)}</span> · У купца:{' '}
                  <span className="text-[#e8dcc4]">{activeVisit ? merchantLots : '—'}</span>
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
                  className="btn-iron btn-iron-verdant min-h-[34px] px-2 text-[11px] font-mono-num font-semibold cursor-pointer whitespace-nowrap"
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
                  className="btn-iron btn-iron-active min-h-[34px] px-2 text-[11px] font-mono-num font-bold cursor-pointer whitespace-nowrap"
                >
                  −{prices.buyPfennigs} пф.
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}
      </div>
    </section>
  );
}
