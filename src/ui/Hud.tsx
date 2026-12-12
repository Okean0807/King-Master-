import {
  CAMERA_CONFIG,
  DAYS_PER_SEASON,
  HUD_MENU_STUBS,
  HUD_RESOURCE_PLACEHOLDERS,
  SEASON_PALETTES,
  SPEED_OPTIONS,
  TERRAIN_META,
  type SimSpeed,
} from '../data/worldConfig';
import { getTerrainAt } from '../sim/mapGen';
import { useGameStore } from '../store/gameStore';
import { MenuIcon, PauseGlyph, ResourceIcon, SeasonIcon } from './HudIcons';

export function Hud() {
  const calendar = useGameStore((s) => s.calendar);
  const speed = useGameStore((s) => s.speed);
  const zoom = useGameStore((s) => s.zoom);
  const map = useGameStore((s) => s.map);
  const alerts = useGameStore((s) => s.alerts);
  const activeMenu = useGameStore((s) => s.activeMenu);
  const selectedTile = useGameStore((s) => s.selectedTile);

  const setSpeed = useGameStore((s) => s.setSpeed);
  const requestZoomStep = useGameStore((s) => s.requestZoomStep);
  const requestCenterOn = useGameStore((s) => s.requestCenterOn);
  const toggleMenu = useGameStore((s) => s.toggleMenu);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const setGenieOpen = useGameStore((s) => s.setGenieOpen);
  const selectTile = useGameStore((s) => s.selectTile);

  const seasonPalette = SEASON_PALETTES[calendar.season];
  const activeStub = activeMenu
    ? HUD_MENU_STUBS.find((item) => item.id === activeMenu) ?? null
    : null;
  const selectedTerrain = selectedTile
    ? TERRAIN_META[getTerrainAt(map, selectedTile.x, selectedTile.y)]
    : null;

  const handleSpeedClick = (nextSpeed: SimSpeed, target: HTMLButtonElement) => {
    setSpeed(nextSpeed);
    target.blur();
  };

  return (
    <div
      className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between"
      data-testid="game-hud"
    >
      {/* Top thin horizontal bar: resources left, calendar & speed controls right */}
      <header className="pointer-events-auto w-full bg-[#1b1510]/95 border-b border-[#4c3e2d] shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between gap-2 px-2 min-h-[48px]">
          {/* Left: resource placeholders in real units (kg / pcs / pf.) */}
          <div
            className="flex items-center gap-3 overflow-x-auto hud-scroll-hide py-1 pr-2 min-w-0"
            aria-label="Запасы поселения"
            data-testid="resource-strip"
          >
            {HUD_RESOURCE_PLACEHOLDERS.map((res) => (
              <div
                key={res.id}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0"
                title={`${res.label}: ${res.amount} ${res.unit}`}
              >
                <ResourceIcon id={res.id} className="w-4 h-4 shrink-0" />
                <span className="text-[11px] text-[#baa98a] hidden xl:inline">
                  {res.label}
                </span>
                <span className="font-mono-num text-xs font-semibold text-[#f3e8d2]">
                  {res.amount}
                </span>
                <span className="text-[11px] text-[#9b8a6c]">{res.unit}</span>
              </div>
            ))}
          </div>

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

      {/* Middle area: Left edge alert slot + Bottom row */}
      <div className="flex-1 flex flex-col justify-between p-2.5 min-h-0">
        {/* Left edge: dedicated slot for future alerts */}
        <aside
          className="w-56 flex flex-col gap-1.5"
          aria-label="Слот оповещений"
          data-testid="alerts-slot"
        >
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="pointer-events-auto bg-[#1e1712]/95 border border-[#564532] px-3 py-2 rounded text-xs text-[#efe4cd]"
            >
              {alert.message}
            </div>
          ))}
        </aside>

        {/* Bottom zone: Left tile inspector + Right menu drawer & controls */}
        <div className="flex items-end justify-between gap-3">
          {/* Selected tile plaque (only visible when player clicks a tile) */}
          <div className="shrink-0">
            {selectedTile && selectedTerrain && (
              <div
                className="pointer-events-auto min-w-[200px] max-w-[260px] bg-[#1c1611]/95 border border-[#524331] rounded px-3 py-2 shadow-[0_4px_16px_rgba(0,0,0,0.5)]"
                data-testid="tile-inspector"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#f3e8d2]">
                    <span>{selectedTerrain.label}</span>
                    <span className="font-mono-num text-[#a89677]">
                      ({selectedTile.x}, {selectedTile.y})
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Закрыть инспектор тайла"
                    onClick={() => selectTile(null)}
                    className="min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center text-[#baa98a] hover:text-[#f3e8d2] cursor-pointer"
                  >
                    ×
                  </button>
                </div>
                <p className="text-[11px] text-[#c5b596] leading-snug mt-0.5">
                  {selectedTerrain.description}
                </p>
                <div className="flex items-center gap-2 text-[11px] text-[#9b8a6c] mt-1">
                  <span>{selectedTerrain.buildable ? 'Пригодно для стройки' : 'Стройка запрещена'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedTerrain.passable ? 'Проходимо' : 'Непроходимо'}</span>
                </div>
              </div>
            )}
          </div>

          {/* Bottom-right: optional stub panel + zoom controls + 4 large menu buttons */}
          <div className="flex flex-col items-end gap-2 shrink-0">
            {activeStub && (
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
              {/* Zoom +/- controls */}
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

              {/* 4 main bottom-right menu buttons (>= 44x44px) */}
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
    </div>
  );
}
