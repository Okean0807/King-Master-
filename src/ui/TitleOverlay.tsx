import { useEffect, useMemo, useState } from 'react';
import { useAudioSettings } from '../audio/useAudioSettings';
import { APP_VERSION } from '../data/worldConfig';
import { formatShortDate } from '../sim/calendar';
import { deserializeSavePayload, SAVE_STORAGE_KEY } from '../sim/persistence';
import { SETTLEMENT_TIER_META } from '../sim/progression';
import { useGameStore } from '../store/gameStore';
import { AboutModal } from './AboutModal';
import { CodexModal } from './CodexModal';
import { SoundSvgIcon } from './icons/MedievalNavIcons';
import { SettingsModal } from './SettingsModal';
import { TitleBackdropCanvas } from './TitleBackdropCanvas';

interface SavedCampaignPreview {
  readonly houseName: string;
  readonly dateLabel: string;
  readonly tierLabel: string;
  readonly population: number;
}

function readSavedCampaignPreview(): SavedCampaignPreview | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    const payload = deserializeSavePayload(raw);
    if (!payload) return null;
    const totalDays = payload.lastProcessedDay ?? 0;
    const startYear = payload.settlement.startYear ?? 919;
    const houseName = payload.settlement.dynasty?.houseName ?? 'Саксонский род';
    const tier = payload.settlement.settlementTier ?? 1;
    return {
      houseName,
      dateLabel: formatShortDate(totalDays, startYear),
      tierLabel: SETTLEMENT_TIER_META[tier].shortLabel,
      population: payload.settlement.villagers.length,
    };
  } catch {
    return null;
  }
}

export function TitleOverlay() {
  const startGame = useGameStore((s) => s.startGame);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const openNewSettlementModal = useGameStore((s) => s.openNewSettlementModal);
  const toggleSettings = useGameStore((s) => s.toggleSettings);
  const { muted, toggleMuted } = useAudioSettings();

  const savedPreview = useMemo(() => readSavedCampaignPreview(), []);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    setIsTouchDevice(mq.matches);
    const onChange = (ev: MediaQueryListEvent) => setIsTouchDevice(ev.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (codexOpen || aboutOpen) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        startGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startGame, codexOpen, aboutOpen]);

  const handleQuickStart = () => {
    startNewGame();
    startGame();
  };

  return (
    <div
      className="fixed inset-0 z-30 min-h-[100dvh] h-[100dvh] flex flex-col justify-between px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-10 sm:py-5 overflow-y-auto overflow-x-hidden"
      data-testid="title-overlay"
    >
      {/* Responsive Portrait / Landscape Title Illustration with Ken Burns */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none bg-[#120d0a]" aria-hidden="true">
        <picture className="block w-full h-full">
          <source media="(orientation: landscape)" srcSet="/ui/title-bg-landscape.webp" />
          <img
            src="/ui/title-bg-portrait.webp"
            alt=""
            className="w-full h-full object-cover object-center animate-ken-burns"
          />
        </picture>
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(14,10,7,0.48) 0%, rgba(14,10,7,0.18) 38%, rgba(14,10,7,0.58) 72%, rgba(10,7,5,0.88) 100%)',
          }}
        />
      </div>

      <TitleBackdropCanvas />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between shrink-0">
        <span className="text-[11px] uppercase tracking-[0.2em] text-[#e5ca91] font-display font-semibold drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
          Хроника раннего Средневековья
        </span>
        <button
          type="button"
          onClick={toggleMuted}
          aria-label={muted ? 'Включить звук' : 'Выключить звук'}
          data-testid="title-sound-btn"
          className="btn-iron-carved min-w-[40px] min-h-[38px] flex items-center justify-center text-[#f0d89e] cursor-pointer"
        >
          <SoundSvgIcon muted={muted} className="w-4 h-4" />
        </button>
      </div>

      {/* Center Heraldic Focal Card */}
      <div className="relative z-10 my-auto mx-auto w-full max-w-lg flex flex-col items-center text-center gap-2.5 sm:gap-3.5 py-1">
        <img
          src="/ui/crest-emblem.png"
          alt="Герб Саксонии"
          className="w-14 h-16 sm:w-20 sm:h-24 [@media(max-height:460px)]:w-11 [@media(max-height:460px)]:h-14 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.9)]"
        />

        <div>
          <h1 className="font-unicase text-3xl sm:text-5xl [@media(max-height:460px)]:text-2xl font-bold tracking-[0.08em] bg-gradient-to-b from-[#fff2cc] via-[#e2b659] to-[#9b6c24] bg-clip-text text-transparent drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)]">
            KING-MASTER
          </h1>
          <div className="flex items-center justify-center gap-3 my-1">
            <span className="h-[1px] w-14 bg-gradient-to-r from-transparent to-[#c89b4b]" />
            <span className="text-[#d4a652] text-xs">✦</span>
            <span className="h-[1px] w-14 bg-gradient-to-l from-transparent to-[#c89b4b]" />
          </div>
          <p className="font-display text-sm sm:text-base text-[#f5e6c8] tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
            Континентальная Саксония · IX–XI вв.
          </p>
        </div>

        {savedPreview && (
          <button
            type="button"
            onClick={startGame}
            data-testid="title-continue-btn"
            className="btn-heraldic w-full max-w-sm px-5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div>
              <div className="font-display text-sm font-bold text-[#fff0cc]">Продолжить хронику</div>
              <div className="text-[11px] text-[#e7d4aa]">
                {savedPreview.houseName} · {savedPreview.tierLabel} · {savedPreview.population} жит.
              </div>
            </div>
            <span className="font-mono-num text-xs text-[#f2cf78] shrink-0">{savedPreview.dateLabel}</span>
          </button>
        )}

        <div className="w-full max-w-sm grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleQuickStart}
            data-testid="title-start-btn"
            className="btn-heraldic min-h-[46px] [@media(max-height:460px)]:min-h-[40px] px-5 py-2 font-display text-sm sm:text-base font-bold cursor-pointer"
          >
            Новая хроника
          </button>
          <button
            type="button"
            onClick={openNewSettlementModal}
            data-testid="title-configure-btn"
            className="btn-iron-carved min-h-[46px] [@media(max-height:460px)]:min-h-[40px] px-5 py-2 font-display text-sm font-semibold cursor-pointer"
          >
            Настроить кампанию
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setCodexOpen(true)}
            data-testid="title-codex-btn"
            className="btn-iron-carved px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Кодекс Саксонии
          </button>
          <button
            type="button"
            onClick={toggleSettings}
            data-testid="title-settings-btn"
            className="btn-iron-carved px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Настройки
          </button>
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            data-testid="title-about-btn"
            className="btn-iron-carved px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            О проекте
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#dfcca6] shrink-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
        <span>
          {isTouchDevice
            ? '1 палец — карта · 2 пальца — масштаб · тап — выбор'
            : 'Перетаскивание — карта · Колесо — масштаб · Пробел — пауза'}
        </span>
        <span className="font-mono-num text-[#e8be68] font-semibold" data-testid="title-version">
          {APP_VERSION}
        </span>
      </div>

      <CodexModal open={codexOpen} onClose={() => setCodexOpen(false)} />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <SettingsModal />
    </div>
  );
}
