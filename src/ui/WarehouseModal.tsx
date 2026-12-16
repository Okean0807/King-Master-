import { EQUIPMENT_CONFIG, EQUIPMENT_ORDER } from '../data/equipmentConfig';
import {
  RESOURCE_META,
  RESOURCE_ORDER,
  type ResourceCategory,
} from '../data/resourcesConfig';
import { SEASON_PALETTES } from '../data/worldConfig';
import { getSettlementStats } from '../sim/buildingSystem';
import { getFoodDaysRemaining } from '../sim/foodEmergency';
import { calculateDailyDemand } from '../sim/settlement';
import { calculateWinterForecast } from '../sim/survival';
import { useGameStore } from '../store/gameStore';
import { TierStatusCard } from './TierStatusCard';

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
  const openEmergencyFood = useGameStore((s) => s.openEmergencyFood);

  if (!warehouseOpen) {
    return null;
  }

  const demand = calculateDailyDemand(settlement, calendar.season);
  const stats = getSettlementStats(settlement);
  const seasonLabel = SEASON_PALETTES[calendar.season].label;
  const forecast = calculateWinterForecast(settlement, calendar.dayOfYear);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#090604]/80 p-2 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Склад и баланс поселения"
      data-testid="warehouse-modal"
      onClick={closeWarehouse}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 shrink-0">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#f0e2c6]">
              Склад и баланс поселения
            </h2>
            <p className="text-[10px] sm:text-[11px] text-[#baa98a] font-mono-num">
              Жильё: {settlement.population}/{stats.housingCapacity} мест · Меры (кг / шт. / м / пф.)
            </p>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть окно склада"
            onClick={closeWarehouse}
            className="btn-iron min-w-[38px] min-h-[38px] flex items-center justify-center text-lg leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Daily seasonal balance & production flows */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 px-3 sm:px-4 py-2.5 bg-[#18120c] border-b border-[#3d3a37] text-xs shrink-0">
          <div className="inset-slot px-3 py-2 flex flex-col justify-between gap-1">
            <div>
              <div className="text-[11px] text-[#a99878]">Питание ({settlement.population} жит.)</div>
              <div className="font-mono-num text-sm font-semibold text-[#e5be75] mt-0.5">
                +{formatAmount(Math.max(0, settlement.dailyFlows.foodProducedKg))} / −{demand.foodKgPerDay} кг
              </div>
              <div className="text-[10px] text-[#958468] mt-0.5">
                Запас: {getFoodDaysRemaining(settlement, calendar.season)} дн. ·{' '}
                {stats.hasCellarSmokehouse
                  ? 'Погреб: мясо 3%/дн., молоко 10%, субпр. 20%'
                  : 'Без погреба: свежее мясо 8%/дн., субпр. 40%'}
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              data-testid="warehouse-emergency-food-btn"
              onClick={() => {
                closeWarehouse();
                openEmergencyFood();
              }}
              className="btn-iron btn-iron-crimson px-2 py-1 text-[10px] font-semibold cursor-pointer self-start"
            >
              Аварийные меры еды
            </button>
          </div>

          <div className="inset-slot px-3 py-2">
            <div className="text-[11px] text-[#a99878]">
              Дрова ({demand.heatedHouses} дома · {seasonLabel})
            </div>
            <div className="font-mono-num text-sm font-semibold text-[#df9c59] mt-0.5">
              +{formatAmount(Math.max(0, settlement.dailyFlows.firewoodProducedKg))} / −{demand.firewoodKgPerDay} кг
            </div>
            <div className="text-[10px] text-[#958468] mt-0.5">
              Запас: {demand.firewoodKgPerDay > 0 ? Math.floor(settlement.resources.firewood / demand.firewoodKgPerDay) : 99} дн. · Брёвна/день: {settlement.dailyFlows.logsDelta >= 0 ? '+' : ''}
              {formatAmount(settlement.dailyFlows.logsDelta)} шт.
            </div>
          </div>

          <div className="inset-slot px-3 py-2">
            <div className="text-[11px] text-[#a99878]">Семенной запас и добыча</div>
            <div
              className={`font-mono-num text-sm font-semibold mt-0.5 ${
                settlement.seedReserveLocked ? 'text-[#89be63]' : 'text-[#df6a58]'
              }`}
            >
              {settlement.seedReserveLocked
                ? `Защищён (${Math.min(settlement.seedReserveKg, Math.floor(settlement.resources.grain))} из ${settlement.seedReserveKg} кг)`
                : `Открыт (${Math.min(settlement.seedReserveKg, Math.floor(settlement.resources.grain))} кг)`}
            </div>
            <div className="text-[10px] text-[#958468] mt-0.5">
              Зерно: {settlement.dailyFlows.grainDeltaKg >= 0 ? '+' : ''}
              {formatAmount(settlement.dailyFlows.grainDeltaKg)} кг · Шкуры/мех: +
              {formatAmount(Math.max(0, settlement.dailyFlows.hidesAndFursDelta))}
            </div>
          </div>
        </div>

        {/* Winter survival forecast banner */}
        <div
          className="mx-3 sm:mx-4 mt-2.5 px-3 py-2 inset-slot !border-[#6e5632] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs shrink-0"
          data-testid="winter-forecast-banner"
        >
          <div className="min-w-0">
            <div className="font-display text-xs font-bold text-[#e6be76]">
              Прогноз до конца зимы (
              {forecast.isWinterNow
                ? `осталось ${forecast.winterDaysLeft} дн. морозов`
                : `зима через ${forecast.daysUntilWinterStart} дн., всего ${forecast.daysUntilWinterEnd} дн.`}
              )
            </div>
            <div className="text-[11px] text-[#d5c5a6] mt-0.5">
              До конца зимы нужно{' '}
              <span className="font-mono-num font-semibold text-[#f0e2c6]">
                ~{forecast.firewoodNeededKg} кг
              </span>{' '}
              дров и{' '}
              <span className="font-mono-num font-semibold text-[#f0e2c6]">
                ~{forecast.foodNeededKg} кг
              </span>{' '}
              еды (без учёта добычи).
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num shrink-0">
            <span
              className={`px-2 py-0.5 rounded-[2px] border font-semibold ${
                forecast.firewoodDeficitKg === 0
                  ? 'bg-[#1f2e17] border-[#6f9e4c] text-[#a9d888]'
                  : 'bg-[#361814] border-[#9e4436] text-[#f2b3a6]'
              }`}
            >
              Дрова: {forecast.firewoodDeficitKg === 0 ? 'хватает' : `−${forecast.firewoodDeficitKg} кг`}
            </span>
            <span
              className={`px-2 py-0.5 rounded-[2px] border font-semibold ${
                forecast.foodDeficitKg === 0
                  ? 'bg-[#1f2e17] border-[#6f9e4c] text-[#a9d888]'
                  : 'bg-[#361814] border-[#9e4436] text-[#f2b3a6]'
              }`}
            >
              Еда: {forecast.foodDeficitKg === 0 ? 'хватает' : `−${forecast.foodDeficitKg} кг`}
            </span>
          </div>
        </div>

        {/* Settlement Tier Status, Event log & All 21 resources */}
        <div className="flex-1 overflow-y-auto iron-scroll px-3 sm:px-4 py-2.5 space-y-3">
          <TierStatusCard />
          {settlement.eventLog.length > 0 && (
            <section data-testid="warehouse-event-log">
              <h3 className="font-display text-[11px] font-bold text-[#c89b4b] mb-1.5">
                Последние события поселения
              </h3>
              <div className="space-y-1 max-h-28 overflow-y-auto iron-scroll pr-1">
                {settlement.eventLog.slice(0, 8).map((ev) => (
                  <div
                    key={ev.id}
                    className="inset-slot flex items-baseline gap-2 text-[11px] px-2 py-1"
                  >
                    <span className="font-mono-num text-[10px] text-[#a59373] shrink-0">
                      Д.{ev.day}
                    </span>
                    <span className="text-[#e8dcc4] leading-snug">{ev.text}</span>
                  </div>
                ))}
              </div>
              <div className="divider-iron mt-3" />
            </section>
          )}

          {CATEGORY_SECTIONS.map((section, idx) => {
            const items = RESOURCE_ORDER.map((id) => RESOURCE_META[id]).filter(
              (meta) => meta.category === section.id,
            );
            return (
              <section key={section.id}>
                {idx > 0 && <div className="divider-iron mb-2.5" />}
                <h3 className="font-display text-[11px] font-bold text-[#c89b4b] mb-1.5">
                  {section.title}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {items.map((meta) => {
                    const amount = settlement.resources[meta.id];
                    const dynamicNote =
                      stats.hasCellarSmokehouse && meta.id === 'meatFresh'
                        ? 'Порча 6%/день (Погреб)'
                        : stats.hasCellarSmokehouse && meta.id === 'dairy'
                          ? 'Порча 10%/день (Погреб)'
                          : stats.hasCellarSmokehouse && meta.id === 'offal'
                            ? 'Порча 20%/день (Погреб)'
                            : meta.note;
                    return (
                      <div
                        key={meta.id}
                        className="inset-slot flex items-center justify-between gap-2 px-2.5 py-1.5"
                        data-testid={`warehouse-res-${meta.id}`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs text-[#f0e2c6] font-medium truncate">
                            {meta.label}
                          </div>
                          {dynamicNote && (
                            <div className="text-[10px] text-[#9b8a6c] truncate">{dynamicNote}</div>
                          )}
                        </div>
                        <div className="font-mono-num text-xs font-semibold text-[#e8dcc4] whitespace-nowrap shrink-0">
                          {meta.id === 'logs'
                            ? String(Math.floor(amount))
                            : meta.id === 'bones'
                              ? String(Math.round(amount))
                              : formatAmount(amount)}{' '}
                          <span className="text-[#a59373] font-normal">{meta.unit}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <section data-testid="warehouse-equipment-section">
            <div className="divider-iron mb-2.5" />
            <h3 className="font-display text-[11px] font-bold text-[#c89b4b] mb-1.5">
              Вооружение и броня (Оружейная)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {EQUIPMENT_ORDER.map((itemId) => {
                const cfg = EQUIPMENT_CONFIG[itemId];
                const qty = settlement.equipmentStock[itemId] ?? 0;
                return (
                  <div
                    key={itemId}
                    className="inset-slot flex items-center justify-between gap-2 px-2.5 py-1.5"
                    data-testid={`warehouse-eq-${itemId}`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-[#f0e2c6] font-medium truncate">{cfg.label}</div>
                      <div className="text-[10px] text-[#9b8a6c] truncate">{cfg.statSummary}</div>
                    </div>
                    <div className="font-mono-num text-xs font-semibold text-[#e8dcc4] whitespace-nowrap shrink-0">
                      {qty} <span className="text-[#a59373] font-normal">шт.</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <p className="text-[10px] text-[#8f7e60] pt-1">
            Сокращения: пф. — пфенниги, чел.-дн. — человеко-дни.
          </p>
        </div>
      </div>
    </div>
  );
}
