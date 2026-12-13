import {
  RESOURCE_META,
  RESOURCE_ORDER,
  type ResourceCategory,
} from '../data/resourcesConfig';
import { SEASON_PALETTES } from '../data/worldConfig';
import { getSettlementStats } from '../sim/buildingSystem';
import { calculateDailyDemand } from '../sim/settlement';
import { calculateWinterForecast } from '../sim/survival';
import { useGameStore } from '../store/gameStore';

const CATEGORY_SECTIONS: ReadonlyArray<{
  readonly id: ResourceCategory;
  readonly title: string;
}> = [
  { id: 'food', title: 'Продовольствие и соль' },
  { id: 'materials', title: 'Сырьё и топливо' },
  { id: 'goods', title: 'Ремесло и снаряжение' },
  { id: 'currency', title: 'Казна' },
];

function formatAmount(value: number): string {
  if (Number.isInteger(value) || value >= 100) {
    return String(Math.round(value));
  }
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function WarehouseModal() {
  const warehouseOpen = useGameStore((s) => s.warehouseOpen);
  const closeWarehouse = useGameStore((s) => s.closeWarehouse);
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);

  if (!warehouseOpen) {
    return null;
  }

  const demand = calculateDailyDemand(settlement, calendar.season);
  const stats = getSettlementStats(settlement);
  const seasonLabel = SEASON_PALETTES[calendar.season].label;
  const forecast = calculateWinterForecast(settlement, calendar.dayOfYear);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#0d0a07]/75 p-2 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Склад и баланс поселения"
      data-testid="warehouse-modal"
      onClick={closeWarehouse}
    >
      <div
        className="w-full max-w-2xl max-h-[84vh] flex flex-col bg-[#1b1510] border border-[#5c4a35] rounded-md shadow-[0_14px_40px_rgba(0,0,0,0.7)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5 border-b border-[#3f3224] bg-[#221a13]">
          <div>
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#f3e8d2]">
              Склад и баланс поселения
            </h2>
            <p className="text-[10px] sm:text-[11px] text-[#baa98a]">
              Жильё: {settlement.population}/{stats.housingCapacity} мест · Реальные меры (кг / шт. / пф.)
            </p>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть окно склада"
            onClick={closeWarehouse}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded border border-[#4c3d2d] bg-[#2a2119] text-[#efe4cd] hover:bg-[#382c21] text-lg cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Daily seasonal balance & production flows */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 px-4 py-2.5 bg-[#17120e] border-b border-[#3a2e22] text-xs">
          <div className="bg-[#211a14] border border-[#3e3124] rounded px-3 py-2">
            <div className="text-[11px] text-[#9f8d70]">Питание ({settlement.population} жит.)</div>
            <div className="font-mono-num text-sm font-semibold text-[#e6be76] mt-0.5">
              +{formatAmount(Math.max(0, settlement.dailyFlows.foodProducedKg))} / −{demand.foodKgPerDay} кг
            </div>
            <div className="text-[10px] text-[#8d7c60] mt-0.5">
              {stats.hasCellarSmokehouse
                ? 'Погреб: мясо 6%, субпр. 20%, автозасолка'
                : 'Субпр. → свежее → солёное → зерно'}
            </div>
          </div>

          <div className="bg-[#211a14] border border-[#3e3124] rounded px-3 py-2">
            <div className="text-[11px] text-[#9f8d70]">
              Дрова ({demand.heatedHouses} д. · {seasonLabel})
            </div>
            <div className="font-mono-num text-sm font-semibold text-[#df9c59] mt-0.5">
              +{formatAmount(Math.max(0, settlement.dailyFlows.firewoodProducedKg))} / −{demand.firewoodKgPerDay} кг
            </div>
            <div className="text-[10px] text-[#8d7c60] mt-0.5">
              Брёвна/день: {settlement.dailyFlows.logsDelta >= 0 ? '+' : ''}
              {formatAmount(settlement.dailyFlows.logsDelta)} шт.
            </div>
          </div>

          <div className="bg-[#211a14] border border-[#3e3124] rounded px-3 py-2">
            <div className="text-[11px] text-[#9f8d70]">Семенной запас и добыча</div>
            <div
              className={`font-mono-num text-sm font-semibold mt-0.5 ${
                settlement.seedReserveLocked ? 'text-[#9ac67b]' : 'text-[#d98562]'
              }`}
            >
              {settlement.seedReserveLocked
                ? `Защищён (${settlement.seedReserveKg} кг)`
                : `Открыт (${settlement.seedReserveKg} кг)`}
            </div>
            <div className="text-[10px] text-[#8d7c60] mt-0.5">
              Зерно: {settlement.dailyFlows.grainDeltaKg >= 0 ? '+' : ''}
              {formatAmount(settlement.dailyFlows.grainDeltaKg)} кг · Шкуры/мех: +
              {formatAmount(Math.max(0, settlement.dailyFlows.hidesAndFursDelta))}
            </div>
          </div>
        </div>

        {/* Winter survival forecast banner */}
        <div
          className="mx-3 sm:mx-4 mt-2.5 px-3 py-2 rounded border border-[#4f3f2d] bg-[#221a13] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs"
          data-testid="winter-forecast-banner"
        >
          <div className="min-w-0">
            <div className="font-semibold text-[#e6be76]">
              Прогноз до конца зимы ({forecast.isWinterNow
                ? `осталось ${forecast.winterDaysLeft} дн. морозов`
                : `зима через ${forecast.daysUntilWinterStart} дн., всего ${forecast.daysUntilWinterEnd} дн.`})
            </div>
            <div className="text-[11px] text-[#d8c7a7] mt-0.5">
              До конца зимы нужно <span className="font-mono-num font-semibold text-[#f3e8d2]">~{forecast.firewoodNeededKg} кг</span> дров и{' '}
              <span className="font-mono-num font-semibold text-[#f3e8d2]">~{forecast.foodNeededKg} кг</span> еды.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num shrink-0">
            <span
              className={`px-2 py-0.5 rounded border ${
                forecast.firewoodDeficitKg === 0
                  ? 'bg-[#1f2e18] border-[#4c6b3d] text-[#a8d88e]'
                  : 'bg-[#331e18] border-[#784336] text-[#f0b4a6]'
              }`}
            >
              Дрова: {forecast.firewoodDeficitKg === 0 ? 'хватает' : `−${forecast.firewoodDeficitKg} кг`}
            </span>
            <span
              className={`px-2 py-0.5 rounded border ${
                forecast.foodDeficitKg === 0
                  ? 'bg-[#1f2e18] border-[#4c6b3d] text-[#a8d88e]'
                  : 'bg-[#331e18] border-[#784336] text-[#f0b4a6]'
              }`}
            >
              Еда: {forecast.foodDeficitKg === 0 ? 'хватает' : `−${forecast.foodDeficitKg} кг`}
            </span>
          </div>
        </div>

        {/* All 17 resources list + Event log */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-2.5 space-y-3">
          {settlement.eventLog.length > 0 && (
            <section data-testid="warehouse-event-log">
              <h3 className="text-[11px] uppercase tracking-wider text-[#b69c72] font-semibold mb-1.5">
                Последние события поселения
              </h3>
              <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                {settlement.eventLog.slice(0, 8).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-baseline gap-2 text-[11px] px-2 py-1 rounded bg-[#211a13] border border-[#362b20]"
                  >
                    <span className="font-mono-num text-[10px] text-[#a59373] shrink-0">
                      Д.{ev.day}
                    </span>
                    <span className="text-[#e7dac1] leading-snug">{ev.text}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {CATEGORY_SECTIONS.map((section) => {
            const items = RESOURCE_ORDER.map((id) => RESOURCE_META[id]).filter(
              (meta) => meta.category === section.id,
            );
            return (
              <section key={section.id}>
                <h3 className="text-[11px] uppercase tracking-wider text-[#b69c72] font-semibold mb-1.5">
                  {section.title}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {items.map((meta) => {
                    const amount = settlement.resources[meta.id];
                    const dynamicNote =
                      stats.hasCellarSmokehouse && meta.id === 'meatFresh'
                        ? 'Порча 6%/день (Погреб)'
                        : stats.hasCellarSmokehouse && meta.id === 'offal'
                          ? 'Порча 20%/день (Погреб)'
                          : meta.note;
                    return (
                      <div
                        key={meta.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#231c15] border border-[#392e22]"
                        data-testid={`warehouse-res-${meta.id}`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs text-[#efe4cd] font-medium truncate">
                            {meta.label}
                          </div>
                          {dynamicNote && (
                            <div className="text-[10px] text-[#968568] truncate">
                              {dynamicNote}
                            </div>
                          )}
                        </div>
                        <div className="font-mono-num text-xs font-semibold text-[#f5ebd6] whitespace-nowrap shrink-0">
                          {formatAmount(amount)}{' '}
                          <span className="text-[#a59373] font-normal">{meta.unit}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
