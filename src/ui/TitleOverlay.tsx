import { useEffect, useMemo, useState } from 'react';
import { useAudioSettings } from '../audio/useAudioSettings';
import { APP_VERSION } from '../data/worldConfig';
import { formatShortDate } from '../sim/calendar';
import { deserializeSavePayload, SAVE_STORAGE_KEY } from '../sim/persistence';
import { SETTLEMENT_TIER_META } from '../sim/progression';
import { useGameStore } from '../store/gameStore';
import { AboutModal } from './AboutModal';
import { CodexModal } from './CodexModal';
import { HeraldicShieldSvgIcon, SoundSvgIcon } from './icons/MedievalNavIcons';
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
      className="fixed inset-0 z-30 flex flex-col justify-between px-4 py-4 sm:px-10 sm:py-6 overflow-y-auto"
      data-testid="title-overlay"
    >
      <TitleBackdropCanvas />
      <div className="fixed inset-0 bg-gradient-to-b from-black/45 via-black/25 to-black/75 pointer-events-none" />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-[0.2em] text-[#d9bc82]/90 font-display font-semibold">
          Хроника раннего Средневековья
        </span>
        <button
          type="button"
          onClick={toggleMuted}
          aria-label={muted ? 'Включить звук' : 'Выключить звук'}
          data-testid="title-sound-btn"
          className="btn-iron-carved min-w-[40px] min-h-[40px] flex items-center justify-center text-[#f0d89e] cursor-pointer"
        >
          <SoundSvgIcon muted={muted} className="w-4 h-4" />
        </button>
      </div>

      {/* Center Heraldic Focal Card */}
      <div className="relative z-10 my-auto mx-auto w-full max-w-lg flex flex-col items-center text-center gap-3.5 sm:gap-4 py-2">
        <div className="p-2.5 rounded-full bg-[#1b120b]/85 border border-[#b58b42]/60 shadow-[0_0_24px_rgba(200,155,75,0.28)]">
          <HeraldicShieldSvgIcon className="w-12 h-12 sm:w-14 sm:h-14" />
        </div>

        <div>
          <h1 className="font-unicase text-3xl sm:text-5xl font-bold tracking-[0.08em] bg-gradient-to-b from-[#fff2cc] via-[#e2b659] to-[#9b6c24] bg-clip-text text-transparent drop-shadow-[0_3px_6px_rgba(0,0,0,0.9)]">
            KING-MASTER
          </h1>
          <div className="flex items-center justify-center gap-3 my-1.5">
            <span className="h-[1px] w-14 bg-gradient-to-r from-transparent to-[#c89b4b]" />
            <span className="text-[#d4a652] text-xs">✦</span>
            <span className="h-[1px] w-14 bg-gradient-to-l from-transparent to-[#c89b4b]" />
          </div>
          <p className="font-display text-sm sm:text-base text-[#f0dec0] tracking-wide">
            Континентальная Саксония · IX–XI вв.
          </p>
        </div>

        {savedPreview && (
          <button
            type="button"
            onClick={startGame}
            data-testid="title-continue-btn"
            className="btn-heraldic w-full max-w-sm px-4 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div>
              <div className="font-display text-sm font-bold text-[#fff0cc]">Продолжить хронику</div>
              <div className="text-[11px] text-[#d8c49a]">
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
            className="btn-wax-seal min-h-[46px] px-4 py-2 font-display text-sm sm:text-base font-bold cursor-pointer"
          >
            Новая хроника
          </button>
          <button
            type="button"
            onClick={openNewSettlementModal}
            data-testid="title-configure-btn"
            className="btn-heraldic min-h-[46px] px-4 py-2 font-display text-sm font-semibold cursor-pointer"
          >
            Настроить кампанию
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setCodexOpen(true)}
            data-testid="title-codex-btn"
            className="btn-iron-carved px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Кодекс Саксонии
          </button>
          <button
            type="button"
            onClick={toggleSettings}
            data-testid="title-settings-btn"
            className="btn-iron-carved px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Настройки
          </button>
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            data-testid="title-about-btn"
            className="btn-iron-carved px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            О проекте
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#cbb691]/90">
        <span>
          {isTouchDevice
            ? '1 палец — карта · 2 пальца — масштаб · тап — выбор'
            : 'Перетаскивание — карта · Колесо — масштаб · Пробел — пауза'}
        </span>
        <span className="font-mono-num text-[#d4a652] font-semibold" data-testid="title-version">
          {APP_VERSION}
        </span>
      </div>

      <CodexModal open={codexOpen} onClose={() => setCodexOpen(false)} />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <SettingsModal />
    </div>
  );
}
