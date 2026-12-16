import { useAudioSettings } from '../audio/useAudioSettings';
import { getWeatherHudTooltip } from '../data/disastersConfig';
import { SPEED_OPTIONS, type SimSpeed } from '../data/worldConfig';
import { formatGameDate, formatShortDate } from '../sim/calendar';
import { getDayNightState } from '../sim/dayNight';
import { getWeather } from '../sim/disasterTypes';
import type { CalendarState } from '../sim/engine';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';
import { GearGlyph, PauseGlyph } from './HudIcons';
import { HudResourceCluster } from './HudResourceCluster';
import { MoonSvgIcon, SoundSvgIcon, SunSvgIcon, WeatherSvgIcon } from './icons/MedievalNavIcons';

export function HudTopBar({
  settlement,
  calendar,
  speed,
}: {
  readonly settlement: SettlementState;
  readonly calendar: CalendarState;
  readonly speed: SimSpeed;
}) {
  const setSpeed = useGameStore((s) => s.setSpeed);
  const startSkipToEvent = useGameStore((s) => s.startSkipToEvent);
  const cancelSkipToEvent = useGameStore((s) => s.cancelSkipToEvent);
  const skipToEventActive = useGameStore((s) => s.skipToEventActive);
  const toggleDynastyModal = useGameStore((s) => s.toggleDynastyModal);
  const toggleSettings = useGameStore((s) => s.toggleSettings);
  const { muted, toggleMuted } = useAudioSettings();

  const dayNight = getDayNightState(calendar.season, calendar.dayProgress);
  const weather = getWeather(settlement);
  const weatherTooltip = getWeatherHudTooltip(dayNight.label, weather);
  const arcX = Math.round(6 + calendar.dayProgress * 28);
  const arcY = Math.round(14 - Math.sin(calendar.dayProgress * Math.PI) * 10);

  return (
    <header className="pointer-events-auto w-full surface-oak px-1.5 sm:px-2.5 py-1">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
        {/* Left: Heraldic Shield + 4 Resource Clusters + Utility */}
        <div className="flex items-center justify-between sm:justify-start gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto sm:overflow-visible">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-crest-btn"
              title="Династия и Двор"
              onClick={(e) => { toggleDynastyModal(); e.currentTarget.blur(); }}
              className="w-8 h-9 flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110 active:translate-y-[1px] transition"
            >
              <img src="/ui/crest-emblem.png" alt="Герб рода" className="w-7 h-8 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]" />
            </button>
            <HudResourceCluster settlement={settlement} season={calendar.season} />
          </div>

          <div className="flex sm:hidden items-center gap-1 shrink-0">
            <button type="button" tabIndex={-1} onClick={toggleMuted} aria-label="Звук" className="btn-iron-carved min-w-[32px] min-h-[32px] flex items-center justify-center cursor-pointer">
              <SoundSvgIcon muted={muted} className="w-3.5 h-3.5" />
            </button>
            <button type="button" tabIndex={-1} data-testid="hud-settings-btn-mobile" onClick={toggleSettings} aria-label="Настройки" className="btn-iron-carved min-w-[32px] min-h-[32px] flex items-center justify-center cursor-pointer">
              <GearGlyph className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: SVG Day Dial + Speed Controls */}
        <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5" data-testid="calendar-readout" title={weatherTooltip}>
            {/* SVG Sun/Moon Dial */}
            <svg viewBox="0 0 40 18" className="w-7 sm:w-9 h-4 shrink-0" aria-hidden="true">
              <path d="M4 14 Q20 2 36 14" fill="none" stroke="#6e5a3b" strokeWidth="1.2" strokeDasharray="2 2" />
              <circle cx={arcX} cy={arcY} r="3.2" fill={dayNight.isNight ? '#c8d6f5' : '#f0c869'} />
            </svg>
            {dayNight.isNight ? <MoonSvgIcon className="w-3.5 h-3.5 shrink-0" /> : <SunSvgIcon className="w-3.5 h-3.5 shrink-0" />}
            <WeatherSvgIcon weather={weather} className="w-3.5 h-3.5 shrink-0" />
            <span className="font-display font-bold text-[10.5px] sm:text-xs text-[#f2ddb0] whitespace-nowrap">
              <span className="sm:hidden">{formatShortDate(calendar.totalDaysElapsed, settlement.startYear ?? 919)}</span>
              <span className="hidden sm:inline">{formatGameDate(calendar.totalDaysElapsed, settlement.startYear ?? 919)}</span>
            </span>
            <span
              data-testid="day-phase-label"
              className="text-[9.5px] sm:text-[11px] px-1 sm:px-1.5 py-0.5 bg-[#1b140e]/85 border border-[#5a4a37] rounded-[2px] text-[#e6c478] whitespace-nowrap"
            >
              <span className="sm:hidden">{dayNight.shortLabel}</span>
              <span className="hidden sm:inline">{dayNight.label}</span>
            </span>
          </div>

          <div className="flex items-center gap-[2px] bg-[#14100d] p-[2px] rounded-[2px] border border-[#4a3e31]" role="group" aria-label="Скорость">
            {SPEED_OPTIONS.map((opt) => {
              const active = speed === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  tabIndex={-1}
                  data-testid={`speed-btn-${opt}`}
                  aria-pressed={active}
                  onClick={(e) => { setSpeed(opt); e.currentTarget.blur(); }}
                  className={`btn-iron-carved min-w-[23px] sm:min-w-[28px] min-h-[26px] px-0.5 sm:px-1 flex items-center justify-center font-mono-num text-[10px] font-bold cursor-pointer ${
                    active ? 'btn-iron-carved-active' : ''
                  }`}
                >
                  {opt === 0 ? <PauseGlyph className="w-3 h-3" /> : `${opt}×`}
                </button>
              );
            })}
            <button
              type="button"
              tabIndex={-1}
              data-testid="speed-skip-event-btn"
              title="Ускорить до ближайшего события"
              onClick={(e) => {
                if (skipToEventActive) cancelSkipToEvent();
                else startSkipToEvent();
                e.currentTarget.blur();
              }}
              className={`btn-iron-carved min-w-[23px] sm:min-w-[26px] min-h-[26px] px-0.5 sm:px-1 flex items-center justify-center font-mono-num text-[10px] font-bold cursor-pointer ${
                skipToEventActive ? 'btn-iron-carved-active' : ''
              }`}
            >
              ⏭
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1">
            <button type="button" tabIndex={-1} onClick={toggleMuted} aria-label="Звук" className="btn-iron-carved min-w-[30px] min-h-[30px] flex items-center justify-center cursor-pointer">
              <SoundSvgIcon muted={muted} className="w-3.5 h-3.5" />
            </button>
            <button type="button" tabIndex={-1} data-testid="hud-settings-btn" onClick={toggleSettings} aria-label="Настройки" className="btn-iron-carved min-w-[30px] min-h-[30px] flex items-center justify-center cursor-pointer">
              <GearGlyph className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
