import { useEffect, useRef, useState } from 'react';
import { syncWorldAudioState, useAudioSettings } from '../audio/useAudioSettings';
import { WEATHER_CONFIG, getWeatherHudTooltip } from '../data/disastersConfig';
import { getNonGrainFoodKg } from '../data/resourcesConfig';
import { RELIGIONS_CONFIG } from '../data/religionConfig';
import { APP_VERSION, HUD_MENU_STUBS, SEASON_PALETTES, SPEED_OPTIONS, type ResourcePlaceholderItem, type SimSpeed } from '../data/worldConfig';
import { formatGameDate, formatShortDate, getHistoricalDateInfo } from '../sim/calendar';
import { getDayNightState } from '../sim/dayNight';
import { getWeather } from '../sim/disasterTypes';
import { getFoodDaysRemaining } from '../sim/foodEmergency';
import { SETTLEMENT_TIER_META, getTier2UpgradeStatus, getTier3UpgradeStatus, getTier4UpgradeStatus } from '../sim/progression';
import { getSettlementReligion } from '../sim/religion';
import { useGameStore } from '../store/gameStore';
import { AlertsColumn } from './AlertsColumn';
import { ArmyPanel } from './ArmyPanel';
import { BuildMenuPanel } from './BuildMenuPanel';
import { CommandDock, type CommandHubId } from './CommandDock';
import { GearGlyph, PauseGlyph, ResourceIcon, SeasonIcon } from './HudIcons';
import { HudCameraControls } from './HudCameraControls';
import { HudModalsLayer } from './HudModalsLayer';
import { SelectionPanel } from './SelectionPanel';
import { TradePanel } from './TradePanel';
import { VillagersPanel } from './VillagersPanel';
import { WorldStubPanel } from './WorldStubPanel';

export function Hud() {
  const calendar = useGameStore((s) => s.calendar);
  const settlement = useGameStore((s) => s.settlement);
  const speed = useGameStore((s) => s.speed);
  const activeMenu = useGameStore((s) => s.activeMenu);
  const warehouseOpen = useGameStore((s) => s.warehouseOpen);
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const devModeEnabled = useGameStore((s) => s.devModeEnabled);
  const devPanelOpen = useGameStore((s) => s.devPanelOpen);
  const dynastyOpen = useGameStore((s) => s.dynastyOpen);
  const religionOpen = useGameStore((s) => s.religionOpen);
  const worldMapOpen = useGameStore((s) => s.worldMapOpen);
  const lastSavedAt = useGameStore((s) => s.lastSavedAt);
  const skipToEventActive = useGameStore((s) => s.skipToEventActive);
  const skipToEventNotice = useGameStore((s) => s.skipToEventNotice);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const startSkipToEvent = useGameStore((s) => s.startSkipToEvent);
  const cancelSkipToEvent = useGameStore((s) => s.cancelSkipToEvent);
  const clearSkipToEventNotice = useGameStore((s) => s.clearSkipToEventNotice);
  const toggleMenu = useGameStore((s) => s.toggleMenu);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const toggleWarehouse = useGameStore((s) => s.toggleWarehouse);
  const closeWarehouse = useGameStore((s) => s.closeWarehouse);
  const toggleSettings = useGameStore((s) => s.toggleSettings);
  const closeSettings = useGameStore((s) => s.closeSettings);
  const toggleDynastyModal = useGameStore((s) => s.toggleDynastyModal);
  const closeDynastyModal = useGameStore((s) => s.closeDynastyModal);
  const toggleReligionModal = useGameStore((s) => s.toggleReligionModal);
  const closeReligionModal = useGameStore((s) => s.closeReligionModal);
  const toggleWorldMap = useGameStore((s) => s.toggleWorldMap);
  const closeWorldMap = useGameStore((s) => s.closeWorldMap);
  const openNewSettlementModal = useGameStore((s) => s.openNewSettlementModal);
  const toggleDevMode = useGameStore((s) => s.toggleDevMode);
  const toggleDevPanel = useGameStore((s) => s.toggleDevPanel);
  const openChronicleModal = useGameStore((s) => s.openChronicleModal);
  const { muted: audioMuted, toggleMuted: toggleAudioMuted } = useAudioSettings();

  const [showSavedToast, setShowSavedToast] = useState(false);
  const [activeHub, setActiveHub] = useState<CommandHubId | null>(null);
  const [economySubOpen, setEconomySubOpen] = useState(false);
  const versionTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const histDate = getHistoricalDateInfo(calendar.totalDaysElapsed, settlement.startYear ?? 919);

  const closeAllOverlays = () => {
    closeMenu();
    closeWarehouse();
    closeSettings();
    closeDynastyModal();
    closeReligionModal();
    closeWorldMap();
  };

  const handleSelectHub = (hub: CommandHubId) => {
    if (hub === 'economy') {
      const next = activeHub === 'economy' && economySubOpen ? null : 'economy';
      if (next) closeAllOverlays();
      setActiveHub(next);
      setEconomySubOpen(next === 'economy');
    } else if (hub === 'trade') {
      const wasOpen = activeMenu === 'trade';
      closeAllOverlays();
      setEconomySubOpen(false);
      setActiveHub(wasOpen ? null : 'trade');
      if (!wasOpen) toggleMenu('trade');
    } else if (hub === 'army') {
      const wasOpen = activeMenu === 'world';
      closeAllOverlays();
      setEconomySubOpen(false);
      setActiveHub(wasOpen ? null : 'army');
      if (!wasOpen) toggleMenu('world');
    } else {
      const wasOpen = activeHub === hub;
      closeAllOverlays();
      setEconomySubOpen(false);
      setActiveHub(wasOpen ? null : hub);
    }
  };

  useEffect(() => {
    if (!lastSavedAt) return;
    setShowSavedToast(true);
    const timer = window.setTimeout(() => setShowSavedToast(false), 2600);
    return () => window.clearTimeout(timer);
  }, [lastSavedAt]);

  useEffect(() => {
    syncWorldAudioState(calendar, settlement);
  }, [calendar, settlement]);

  const handleVersionBadgeTap = (target: HTMLButtonElement) => {
    const now = Date.now();
    const prev = versionTapRef.current;
    const nextCount = now - prev.lastAt <= 700 ? prev.count + 1 : 1;
    if (nextCount >= 3) {
      versionTapRef.current = { count: 0, lastAt: 0 };
      toggleDevMode();
    } else {
      versionTapRef.current = { count: nextCount, lastAt: now };
    }
    target.blur();
  };

  const seasonPalette = SEASON_PALETTES[calendar.season];
  const dayNight = getDayNightState(calendar.season, calendar.dayProgress);
  const weather = getWeather(settlement);
  const weatherMeta = WEATHER_CONFIG[weather];
  const weatherTooltip = getWeatherHudTooltip(dayNight.label, weather);
  const relMeta = RELIGIONS_CONFIG[getSettlementReligion(settlement)];
  const isExcomm = Boolean(settlement.dynasty?.excommunicated);
  const piety = settlement.dynasty?.piety ?? 0;
  const activeStub = activeMenu ? HUD_MENU_STUBS.find((item) => item.id === activeMenu) ?? null : null;
  const r = settlement.resources;
  const topResources: readonly ResourcePlaceholderItem[] = [
    { id: 'grain', label: 'Зерно', amount: Math.round(r.grain), unit: 'кг' },
    { id: 'food', label: 'Еда', amount: Math.round(getNonGrainFoodKg(r)), unit: 'кг' },
    { id: 'firewood', label: 'Дрова', amount: Math.round(r.firewood), unit: 'кг' },
    { id: 'logs', label: 'Брёвна', amount: Math.round(r.logs), unit: 'шт.' },
    { id: 'treasury', label: 'Казна', amount: Math.round(r.pfennigs), unit: 'пф.' },
    { id: 'hides', label: 'Шкуры', amount: Math.round(r.hides), unit: 'шт.' },
    { id: 'salt', label: 'Соль', amount: Math.round(r.salt), unit: 'кг' },
    { id: 'iron', label: 'Железо', amount: Math.round(r.iron), unit: 'кг' },
  ];
  const foodDays = getFoodDaysRemaining(settlement, calendar.season);
  const handleSpeedClick = (nextSpeed: SimSpeed, target: HTMLButtonElement) => { setSpeed(nextSpeed); target.blur(); };

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between overflow-hidden" data-testid="game-hud">
      {/* Top oak beam with iron lower rim and forged speed plates */}
      <header className="pointer-events-auto w-full panel-wood-beam">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-2 sm:min-h-[44px]">
          <div className="order-1 sm:order-2 flex items-center justify-between sm:justify-end gap-1 sm:gap-2 px-1.5 py-1 sm:p-0 sm:border-l sm:border-[#3d3a37] sm:pl-2 shrink-0 min-w-0">
            <div className="flex flex-col justify-center min-w-0 pr-0.5 whitespace-nowrap" data-testid="calendar-readout" title={histDate.milestoneLabel ?? undefined}>
              <div className="flex items-center gap-0.5 sm:gap-1.5 text-[10px] sm:text-xs font-semibold text-[#f0e2c6]">
                <SeasonIcon season={calendar.season} className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                <span data-testid="hud-day-phase" title={weatherTooltip} className="text-[11px] sm:text-xs leading-none select-none">
                  {dayNight.icon}{weather !== 'clear' ? weatherMeta.icon : ''}
                </span>
                <span className="font-display font-bold text-[#f2ddb0]">
                  <span className="sm:hidden">{formatShortDate(calendar.totalDaysElapsed, settlement.startYear ?? 919)}</span>
                  <span className="hidden sm:inline">{formatGameDate(calendar.totalDaysElapsed, settlement.startYear ?? 919)}</span>
                </span>
                {histDate.milestoneLabel && <span className="hidden md:inline text-[10px] text-[#9de3ab]">· {histDate.milestoneLabel}</span>}
              </div>
              <div className="w-full h-1.5 inset-slot mt-0.5 sm:mt-1 overflow-hidden">
                <div className="h-full transition-transform duration-150 origin-left" style={{ backgroundColor: seasonPalette.accent, transform: `scaleX(${Math.max(0.03, calendar.dayProgress)})` }} />
              </div>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0" role="group" aria-label="Скорость времени">
                {SPEED_OPTIONS.map((opt) => {
                  const isActive = speed === opt && !skipToEventActive;
                  return (
                    <button key={opt} type="button" tabIndex={-1} data-testid={`speed-${opt}`} aria-label={opt === 0 ? 'Пауза' : `Скорость ${opt}x`} aria-pressed={isActive} onClick={(e) => handleSpeedClick(opt, e.currentTarget)} className={`btn-iron min-w-[24px] h-[30px] sm:min-w-[32px] sm:h-[36px] px-0.5 sm:px-1 flex items-center justify-center text-[10px] sm:text-xs font-mono-num font-bold whitespace-nowrap shrink-0 cursor-pointer ${isActive ? 'btn-iron-active' : ''}`}>
                      {opt === 0 ? <PauseGlyph className="w-3 h-3 sm:w-4 sm:h-4" /> : `${opt}×`}
                    </button>
                  );
                })}
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="speed-skip-event"
                  aria-label="Промотать до ближайшего события"
                  aria-pressed={skipToEventActive}
                  title={skipToEventActive ? 'Отменить перемотку до события' : 'До события (10× до важного события)'}
                  onClick={(e) => {
                    if (skipToEventActive) cancelSkipToEvent();
                    else startSkipToEvent();
                    e.currentTarget.blur();
                  }}
                  className={`btn-iron min-w-[26px] h-[30px] sm:min-w-[34px] sm:h-[36px] px-1 flex items-center justify-center text-[10px] sm:text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${skipToEventActive ? 'btn-iron-active text-[#f5cb5c]' : ''}`}
                >
                  ⏭
                </button>
              </div>

              <button type="button" tabIndex={-1} aria-label="Новое поселение: выбор биома и карты" title="Новая карта / Биом" data-testid="hud-new-settlement-btn" onClick={(e) => { openNewSettlementModal(); e.currentTarget.blur(); }} className="btn-iron min-w-[26px] h-[30px] sm:h-[36px] px-1 sm:px-2 flex items-center justify-center text-[11px] font-semibold shrink-0 cursor-pointer">
                <span className="hidden md:inline">Карта</span><span className="md:hidden" aria-hidden="true">🗺</span>
              </button>
              <button type="button" tabIndex={-1} data-no-click-sfx="1" aria-label={audioMuted ? 'Включить звук' : 'Выключить звук'} aria-pressed={audioMuted} title={audioMuted ? 'Звук выкл.' : 'Звук вкл.'} data-testid="hud-mute-btn" onClick={(e) => { toggleAudioMuted(); e.currentTarget.blur(); }} className={`btn-iron min-w-[26px] h-[30px] sm:min-w-[34px] sm:h-[36px] flex items-center justify-center text-[11px] sm:text-xs shrink-0 cursor-pointer ${audioMuted ? 'opacity-70' : ''}`}>
                <span aria-hidden="true">{audioMuted ? '🔇' : '🔊'}</span>
              </button>
              <button type="button" tabIndex={-1} aria-label="Настройки и сохранение" aria-expanded={settingsOpen} data-testid="settings-btn" onClick={(e) => { toggleSettings(); e.currentTarget.blur(); }} className={`btn-iron min-w-[28px] h-[30px] sm:min-w-[36px] sm:h-[36px] flex items-center justify-center shrink-0 cursor-pointer ${settingsOpen ? 'btn-iron-active' : ''}`}>
                <GearGlyph className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>

          {/* Resource summary strip: wraps cleanly on narrow phones so Salt & Iron stay visible */}
          <button type="button" tabIndex={-1} aria-label="Открыть склад и баланс поселения" aria-expanded={warehouseOpen} data-testid="resource-strip" onClick={(e) => { toggleWarehouse(); e.currentTarget.blur(); }} className={`order-2 sm:order-1 flex flex-wrap sm:flex-nowrap items-center gap-x-2.5 gap-y-1 sm:gap-3 sm:overflow-x-auto hud-scroll-hide min-h-[34px] sm:min-h-[38px] w-full sm:w-auto sm:flex-1 px-2 py-1 sm:py-0 border-t border-[#3d3a37] sm:border-t-0 sm:rounded-[2px] transition-colors min-w-0 cursor-pointer ${warehouseOpen ? 'bg-[#16100b]/85 shadow-[inset_0_1px_5px_rgba(0,0,0,0.75)]' : 'bg-[#16100b]/45 sm:bg-transparent hover:bg-[#16100b]/60'}`}>
            <span
              data-testid="hud-food-days"
              title="Оценка запаса доступной еды в днях"
              className={`font-mono-num text-[10px] sm:text-[11px] font-bold px-1.5 py-0.5 rounded-[2px] border whitespace-nowrap shrink-0 ${
                foodDays < 5
                  ? 'bg-[#4a1814] border-[#b44337] text-[#ffb8ad]'
                  : 'bg-[#1f2918] border-[#4e6d39] text-[#bde3a6]'
              }`}
            >
              Еда: {foodDays} дн.
            </span>
            {topResources.map((res) => (
              <div key={res.id} className="flex items-center gap-1 whitespace-nowrap shrink-0" title={`${res.label}: ${res.amount} ${res.unit} (нажмите для открытия склада)`}>
                <ResourceIcon id={res.id} className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="text-[11px] text-[#b9aa8d] hidden xl:inline">{res.label}</span>
                <span className="font-mono-num text-[11px] sm:text-xs font-semibold text-[#e8dcc4]" data-testid={`hud-res-${res.id}`}>{res.amount}</span>
                <span className="text-[10px] sm:text-[11px] text-[#9b8d72]">{res.unit}</span>
              </div>
            ))}
            <div className="flex items-center gap-1 whitespace-nowrap shrink-0" title={`Камень: ${Math.round(r.stone)} кг`}>
              <span className="text-[11px]" aria-hidden="true">🪨</span>
              <span className="font-mono-num text-[11px] sm:text-xs font-semibold text-[#e8dcc4]" data-testid="hud-res-stone">{Math.round(r.stone)}</span>
              <span className="text-[10px] sm:text-[11px] text-[#9b8d72]">кг</span>
            </div>
            <div className="flex items-center gap-1 whitespace-nowrap shrink-0" title={`Глина: ${Math.round(r.clay)} кг`}>
              <span className="text-[11px]" aria-hidden="true">🧱</span>
              <span className="font-mono-num text-[11px] sm:text-xs font-semibold text-[#e8dcc4]" data-testid="hud-res-clay">{Math.round(r.clay)}</span>
              <span className="text-[10px] sm:text-[11px] text-[#9b8d72]">кг</span>
            </div>
          </button>
        </div>
      </header>

      {/* Middle & Bottom area */}
      <div className="flex-1 flex flex-col justify-between p-1.5 sm:p-2 min-h-0">
        <div className="flex items-start justify-between gap-2">
          <AlertsColumn />
          <div className="flex flex-col items-end gap-1 min-w-0">
            <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-wrap justify-end">
              {showSavedToast && (
                <span className="pointer-events-none text-[10px] font-semibold text-[#d7ecc6] bg-[#1e2d16]/95 border border-[#6f9e4c] rounded-[2px] px-2 py-0.5 shadow-[0_2px_8px_rgba(0,0,0,0.65)] select-none" data-testid="saved-toast">
                  Сохранено
                </span>
              )}
              {skipToEventNotice && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={clearSkipToEventNotice}
                  data-testid="skip-event-notice"
                  className="pointer-events-auto text-[10px] font-semibold text-[#f5cb5c] bg-[#2a2113]/95 border border-[#8c6223] rounded-[2px] px-2 py-0.5 shadow-[0_2px_8px_rgba(0,0,0,0.65)] cursor-pointer"
                >
                  ⏭ {skipToEventNotice}
                </button>
              )}
              <button type="button" tabIndex={-1} data-testid="hud-chronicle-btn" aria-label="Летопись и Вехи рода" onClick={(e) => { openChronicleModal(); e.currentTarget.blur(); }} className="pointer-events-auto btn-iron px-2 py-0.5 min-h-[24px] flex items-center gap-1 text-[10px] font-semibold text-[#f0d89e] cursor-pointer">
                <span aria-hidden="true">📜</span><span className="hidden sm:inline">Вехи</span>
              </button>
              <button type="button" tabIndex={-1} data-testid="hud-world-map-btn" aria-label="Глобальная карта Саксонии, дипломатия и походы" aria-expanded={worldMapOpen} onClick={(e) => { toggleWorldMap(); e.currentTarget.blur(); }} className={`pointer-events-auto btn-iron px-2 py-0.5 min-h-[24px] flex items-center gap-1 text-[10px] font-semibold cursor-pointer ${worldMapOpen ? 'btn-iron-active' : 'text-[#e9d5a3]'}`}>
                <span aria-hidden="true">🧭</span>
                <span>Карта мира</span>
                {(settlement.worldMap?.agents.length ?? 0) > 0 && <span className="font-mono-num text-[#f5cb5c]">·{settlement.worldMap?.agents.length}</span>}
              </button>
              {settlement.dynasty && (
                <button type="button" tabIndex={-1} data-testid="hud-dynasty-btn" aria-label="Династия: правитель, брак и наследование" aria-expanded={dynastyOpen} onClick={(e) => { toggleDynastyModal(); e.currentTarget.blur(); }} className={`pointer-events-auto btn-iron px-2 py-0.5 min-h-[24px] flex items-center gap-1 text-[10px] font-semibold cursor-pointer ${dynastyOpen ? 'btn-iron-active' : 'text-[#f2ddb0]'}`}>
                  <span aria-hidden="true">⚜</span>
                  <span>Род</span>
                  <span className="font-mono-num text-[#d7ad5c]">{settlement.dynasty.ruler.age}л·★{settlement.dynasty.prestige}</span>
                </button>
              )}
              <button type="button" tabIndex={-1} data-testid="hud-religion-btn" aria-label="Вера, десятина, благочестие и епископы" aria-expanded={religionOpen} onClick={(e) => { toggleReligionModal(); e.currentTarget.blur(); }} className={`pointer-events-auto btn-iron px-2 py-0.5 min-h-[24px] flex items-center gap-1 text-[10px] font-semibold cursor-pointer ${isExcomm ? 'btn-iron-crimson text-[#ffc7bd]' : religionOpen ? 'btn-iron-active' : 'text-[#efe1bc]'}`}>
                <span aria-hidden="true">{relMeta.icon}</span>
                <span>Вера</span>
                <span className="font-mono-num text-[#d7ad5c]">{isExcomm ? 'Отлучён!' : `🕊${piety}`}</span>
              </button>
              <button type="button" tabIndex={-1} data-testid="settlement-tier-badge" aria-label="Статус поселения и повышение Тира" onClick={(e) => { toggleWarehouse(); e.currentTarget.blur(); }} className={`pointer-events-auto btn-iron px-2 py-0.5 min-h-[24px] text-[10px] font-semibold tracking-wide cursor-pointer ${getTier2UpgradeStatus(settlement).canUpgrade || getTier3UpgradeStatus(settlement).canUpgrade || getTier4UpgradeStatus(settlement).canUpgrade ? 'btn-iron-active' : ''}`}>
                {SETTLEMENT_TIER_META[settlement.settlementTier].shortLabel}
              </button>
              {devModeEnabled && (
                <button type="button" tabIndex={-1} data-testid="hud-dev-btn" aria-label="Открыть панель разработчика" aria-expanded={devPanelOpen} onClick={(e) => { toggleDevPanel(); e.currentTarget.blur(); }} className={`pointer-events-auto btn-iron px-2 py-0.5 min-h-[24px] text-[10px] font-mono-num font-bold tracking-wider cursor-pointer ${devPanelOpen ? 'btn-iron-active' : 'text-[#f0cf88]'}`}>
                  DEV
                </button>
              )}
              <button type="button" tabIndex={-1} aria-label={`Версия ${APP_VERSION} (тройной тап — режим разработчика)`} onClick={(e) => handleVersionBadgeTap(e.currentTarget)} className="pointer-events-auto plate-version font-mono-num text-[10px] font-semibold tracking-wider text-[#cfc0a2] select-none cursor-pointer" data-testid="app-version-badge">
                {APP_VERSION}
              </button>
            </div>
            <HudCameraControls />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1.5 sm:gap-2.5 min-h-0">
          <div className={activeMenu ? 'hidden sm:block shrink-0' : 'w-full sm:w-auto shrink-0'}><SelectionPanel /></div>
          <div className="flex flex-col items-stretch sm:items-end gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
            {activeMenu === 'build' && <BuildMenuPanel />}
            {activeMenu === 'villagers' && <VillagersPanel />}
            {activeMenu === 'trade' && <TradePanel />}
            {activeMenu === 'world' && <ArmyPanel />}
            {activeStub && activeStub.id !== 'build' && activeStub.id !== 'villagers' && activeStub.id !== 'trade' && activeStub.id !== 'world' && <WorldStubPanel stub={activeStub} />}

            {economySubOpen && (
              <div className="pointer-events-auto panel-wood frame-iron p-1 flex flex-wrap gap-1 justify-end" data-testid="economy-submenu">
                <button type="button" data-testid="econ-sub-build" onClick={() => { toggleMenu('build'); setEconomySubOpen(false); }} className="btn-iron px-2.5 py-1 text-[11px] font-semibold cursor-pointer">🔨 Стройка</button>
                <button type="button" data-testid="econ-sub-villagers" onClick={() => { toggleMenu('villagers'); setEconomySubOpen(false); }} className="btn-iron px-2.5 py-1 text-[11px] font-semibold cursor-pointer">👥 Жители и ИИ</button>
                <button type="button" data-testid="econ-sub-warehouse" onClick={() => { toggleWarehouse(); setEconomySubOpen(false); }} className="btn-iron px-2.5 py-1 text-[11px] font-semibold cursor-pointer">📦 Склад и Скот</button>
              </div>
            )}

            <CommandDock activeHub={activeHub} onSelectHub={handleSelectHub} />
          </div>
        </div>
      </div>

      <HudModalsLayer activeHub={activeHub} onCloseHub={() => setActiveHub(null)} />
    </div>
  );
}
