import { getNonGrainFoodKg } from '../data/resourcesConfig';
import {
  APP_VERSION,
  CAMERA_CONFIG,
  DAYS_PER_SEASON,
  HUD_MENU_STUBS,
  SEASON_PALETTES,
  SPEED_OPTIONS,
  type ResourcePlaceholderItem,
  type SimSpeed,
} from '../data/worldConfig';
import { useGameStore } from '../store/gameStore';
import { AlertsColumn } from './AlertsColumn';
import { BuildMenuPanel } from './BuildMenuPanel';
import { MenuIcon, PauseGlyph, ResourceIcon, SeasonIcon } from './HudIcons';
import { PlacementConfirmBar } from './PlacementConfirmBar';
import { SelectionPanel } from './SelectionPanel';
import { TradePanel } from './TradePanel';
import { VillagersPanel } from './VillagersPanel';
import { WarehouseModal } from './WarehouseModal';

export function Hud() {
  const calendar = useGameStore((s) => s.calendar);
  const settlement = useGameStore((s) => s.settlement);
  const speed = useGameStore((s) => s.speed);
  const zoom = useGameStore((s) => s.zoom);
  const map = useGameStore((s) => s.map);
  const activeMenu = useGameStore((s) => s.activeMenu);
  const warehouseOpen = useGameStore((s) => s.warehouseOpen);

  const setSpeed = useGameStore((s) => s.setSpeed);
  const requestZoomStep = useGameStore((s) => s.requestZoomStep);
  const requestCenterOn = useGameStore((s) => s.requestCenterOn);
  const toggleMenu = useGameStore((s) => s.toggleMenu);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const toggleWarehouse = useGameStore((s) => s.toggleWarehouse);
  const setGenieOpen = useGameStore((s) => s.setGenieOpen);

  const seasonPalette = SEASON_PALETTES[calendar.season];
  const activeStub = activeMenu
    ? HUD_MENU_STUBS.find((item) => item.id === activeMenu) ?? null
    : null;

  const r = settlement.resources;
  const topResources: readonly ResourcePlaceholderItem[] = [
    { id: 'grain', label: 'Зерно', amount: Math.round(r.grain), unit: 'кг' },
    { id: 'food', label: 'Еда', amount: Math.round(getNonGrainFoodKg(r)), unit: 'кг' },
    { id: 'firewood', label: 'Дрова', amount: Math.round(r.firewood), unit: 'кг' },
    { id: 'logs', label: 'Брёвна', amount: Math.round(r.logs), unit: 'шт.' },
    { id: 'hides', label: 'Шкуры', amount: Math.round(r.hides), unit: 'шт.' },
    { id: 'salt', label: 'Соль', amount: Math.round(r.salt), unit: 'кг' },
    { id: 'iron', label: 'Железо', amount: Math.round(r.iron), unit: 'кг' },
    { id: 'treasury', label: 'Казна', amount: Math.round(r.pfennigs), unit: 'пф.' },
  ];

  const handleSpeedClick = (nextSpeed: SimSpeed, target: HTMLButtonElement) => {
    setSpeed(nextSpeed);
    target.blur();
  };

  return (
    <div
      className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between"
      data-testid="game-hud"
    >
      {/* Top thin horizontal bar: live resources left (clickable -> Warehouse), calendar & speed right */}
      <header className="pointer-events-auto w-full bg-[#1b1510]/95 border-b border-[#4c3e2d] shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between gap-2 px-2 min-h-[48px]">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Открыть склад и баланс поселения"
            aria-expanded={warehouseOpen}
            data-testid="resource-strip"
            onClick={(e) => {
              toggleWarehouse();
              e.currentTarget.blur();
            }}
            className={`flex items-center gap-3 overflow-x-auto hud-scroll-hide min-h-[44px] px-1.5 rounded transition-colors min-w-0 cursor-pointer ${
              warehouseOpen ? 'bg-[#31261b]' : 'hover:bg-[#271f17]'
            }`}
          >
            {topResources.map((res) => (
              <div
                key={res.id}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0"
                title={`${res.label}: ${res.amount} ${res.unit} (нажмите для открытия склада)`}
              >
                <ResourceIcon id={res.id} className="w-4 h-4 shrink-0" />
                <span className="text-[11px] text-[#baa98a] hidden xl:inline">
                  {res.label}
                </span>
                <span
                  className="font-mono-num text-xs font-semibold text-[#f3e8d2]"
                  data-testid={`hud-res-${res.id}`}
                >
                  {res.amount}
                </span>
                <span className="text-[11px] text-[#9b8a6c]">{res.unit}</span>
              </div>
            ))}
          </button>

          {/* Right: season, day/year, and 0x/1x/2x/3x/5x controls */}
          <div className="flex items-center gap-2 shrink-0 border-l border-[#3e3224] pl-2">
            <div
              className="flex flex-col justify-center pr-1 whitespace-nowrap"
              data-testid="calendar-readout"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f3e8d2]">
                <SeasonIcon season={calendar.season} className="w-4 h-4 shrink-0" />
                <span>{seasonPalette.label}</span>
                <span className="text-[#8e7d62]" aria-hidden="true">·</span>
                <span className="font-mono-num">
                  День {calendar.dayInSeason}/{DAYS_PER_SEASON}
                </span>
                <span className="text-[#8e7d62]" aria-hidden="true">/</span>
                <span className="font-mono-num text-[#d8b878]">
                  Год {calendar.year}
                </span>
              </div>
              <div className="w-full h-1 bg-[#2e241b] mt-1 overflow-hidden rounded-[1px]">
                <div
                  className="h-full transition-transform duration-150 origin-left"
                  style={{
                    backgroundColor: seasonPalette.accent,
                    transform: `scaleX(${Math.max(0.03, calendar.dayProgress)})`,
                  }}
                />
              </div>
            </div>

            <div
              className="flex items-center gap-1"
              role="group"
              aria-label="Скорость времени"
            >
              {SPEED_OPTIONS.map((opt) => {
                const isActive = speed === opt;
                const label = opt === 0 ? 'Пауза' : `${opt}×`;
                return (
                  <button
                    key={opt}
                    type="button"
                    tabIndex={-1}
                    aria-label={opt === 0 ? 'Пауза' : `Скорость ${opt}x`}
                    aria-pressed={isActive}
                    onClick={(e) => handleSpeedClick(opt, e.currentTarget)}
                    className={`min-w-[44px] min-h-[44px] px-2 flex items-center justify-center rounded text-xs font-mono-num font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#c79443] text-[#17110b] border-[#e6be76]'
                        : 'bg-[#261e17] text-[#dfd1b5] border-[#453829] hover:bg-[#33281f]'
                    }`}
                  >
                    {opt === 0 ? <PauseGlyph className="w-4 h-4" /> : label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Middle area: Left edge alert slot + Top-right version badge + Bottom row */}
      <div className="flex-1 flex flex-col justify-between p-2.5 min-h-0">
        <div className="flex items-start justify-between gap-2">
          <AlertsColumn />

          <span
            className="font-mono-num text-[11px] font-semibold tracking-wide text-[#cbbba0]/90 bg-[#1b1510]/85 border border-[#453829] rounded px-2 py-0.5 select-none"
            data-testid="app-version-badge"
          >
            {APP_VERSION}
          </span>
        </div>

        {/* Bottom zone: Left villager/building/tile inspector + Right menu drawer & controls */}
        <div className="flex items-end justify-between gap-3">
          <div className="shrink-0">
            <SelectionPanel />
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            {activeMenu === 'build' && <BuildMenuPanel />}
            {activeMenu === 'villagers' && <VillagersPanel />}
            {activeMenu === 'trade' && <TradePanel />}
            {activeStub &&
              activeStub.id !== 'build' &&
              activeStub.id !== 'villagers' &&
              activeStub.id !== 'trade' && (
              <section
                className="pointer-events-auto w-72 sm:w-80 bg-[#1c1611]/96 border border-[#5a4935] rounded p-3 shadow-[0_8px_24px_rgba(0,0,0,0.55)]"
                aria-label={`Раздел ${activeStub.label}`}
                data-testid="menu-stub-panel"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#f3e8d2]">
                      {activeStub.label}
                    </h2>
                    <p className="text-[11px] text-[#c79443]">
                      В разработке · {activeStub.plannedStep}
                    </p>
                  </div>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Закрыть меню"
                    onClick={closeMenu}
                    className="min-w-[44px] min-h-[44px] -mt-1 -mr-1 flex items-center justify-center rounded border border-[#453829] bg-[#261e17] text-[#e8dac0] hover:bg-[#34291f] cursor-pointer"
                  >
                    ×
                  </button>
                </div>
                <p className="text-xs text-[#cbbba0] leading-relaxed mt-2">
                  {activeStub.summary}
                </p>

                {activeStub.id === 'world' && (
                  <div className="mt-3 pt-2.5 border-t border-[#3b2f23] flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => requestCenterOn(map.landmarks.clearingCenter)}
                        className="min-h-[44px] px-2 rounded border border-[#4a3c2d] bg-[#271f18] hover:bg-[#352a20] text-xs text-[#efe4cd] cursor-pointer"
                      >
                        К поляне
                      </button>
                      <button
                        type="button"
                        onClick={() => requestCenterOn(map.landmarks.portSite)}
                        className="min-h-[44px] px-2 rounded border border-[#4a3c2d] bg-[#271f18] hover:bg-[#352a20] text-xs text-[#efe4cd] cursor-pointer"
                      >
                        К речному порту
                      </button>
                      <button
                        type="button"
                        onClick={() => requestCenterOn(map.landmarks.roadCenter)}
                        className="min-h-[44px] px-2 rounded border border-[#4a3c2d] bg-[#271f18] hover:bg-[#352a20] text-xs text-[#efe4cd] cursor-pointer"
                      >
                        К торговому тракту
                      </button>
                      <button
                        type="button"
                        onClick={() => requestCenterOn(map.landmarks.swampCenter)}
                        className="min-h-[44px] px-2 rounded border border-[#4a3c2d] bg-[#271f18] hover:bg-[#352a20] text-xs text-[#efe4cd] cursor-pointer"
                      >
                        К болоту
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGenieOpen(true)}
                      className="min-h-[44px] w-full px-3 rounded border border-[#c79443] bg-[#362716] hover:bg-[#46331c] text-xs font-semibold text-[#f5e3be] cursor-pointer"
                    >
                      Осмотр земель (Genie 4)
                    </button>
                  </div>
                )}
              </section>
            )}

            <div className="pointer-events-auto flex items-end gap-2">
              <div
                className="flex items-center gap-1 bg-[#1b1510]/95 border border-[#4c3e2d] rounded p-1 shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
                role="group"
                aria-label="Масштаб карты"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Уменьшить масштаб"
                  disabled={zoom <= CAMERA_CONFIG.minZoom + 0.01}
                  onClick={(e) => {
                    requestZoomStep('out');
                    e.currentTarget.blur();
                  }}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded bg-[#271f18] border border-[#453829] text-lg font-semibold text-[#efe4cd] hover:bg-[#362b21] disabled:opacity-40 cursor-pointer"
                >
                  −
                </button>
                <span
                  className="font-mono-num text-xs font-semibold text-[#d8c7a7] w-11 text-center select-none"
                  data-testid="zoom-readout"
                >
                  {zoom.toFixed(1)}×
                </span>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Увеличить масштаб"
                  disabled={zoom >= CAMERA_CONFIG.maxZoom - 0.01}
                  onClick={(e) => {
                    requestZoomStep('in');
                    e.currentTarget.blur();
                  }}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded bg-[#271f18] border border-[#453829] text-lg font-semibold text-[#efe4cd] hover:bg-[#362b21] disabled:opacity-40 cursor-pointer"
                >
                  +
                </button>
              </div>

              <nav
                className="flex items-center gap-1 bg-[#1b1510]/95 border border-[#4c3e2d] rounded p-1 shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
                aria-label="Основные разделы"
              >
                {HUD_MENU_STUBS.map((item) => {
                  const isOpen = activeMenu === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      tabIndex={-1}
                      aria-expanded={isOpen}
                      onClick={(e) => {
                        toggleMenu(item.id);
                        e.currentTarget.blur();
                      }}
                      className={`min-w-[48px] min-h-[48px] px-2.5 flex flex-col items-center justify-center gap-0.5 rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isOpen
                          ? 'bg-[#c79443] text-[#17110b] border-[#e6be76]'
                          : 'bg-[#261e17] text-[#efe4cd] border-[#453829] hover:bg-[#34291f]'
                      }`}
                    >
                      <MenuIcon id={item.id} className="w-4 h-4 shrink-0" />
                      <span className="text-[11px] font-semibold leading-none">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </div>

      <PlacementConfirmBar />
      <WarehouseModal />
    </div>
  );
}
