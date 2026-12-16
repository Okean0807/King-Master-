import { useEffect, useMemo, useState } from 'react';
import { APP_VERSION } from '../data/worldConfig';
import { formatShortDate } from '../sim/calendar';
import { deserializeSavePayload, SAVE_STORAGE_KEY } from '../sim/persistence';
import { useGameStore } from '../store/gameStore';

interface SavedCampaignPreview {
  readonly houseName: string;
  readonly dateLabel: string;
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
    return {
      houseName,
      dateLabel: formatShortDate(totalDays, startYear),
    };
  } catch {
    return null;
  }
}

export function TitleOverlay() {
  const startGame = useGameStore((s) => s.startGame);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const openNewSettlementModal = useGameStore((s) => s.openNewSettlementModal);

  const savedPreview = useMemo(() => readSavedCampaignPreview(), []);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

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
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        startGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startGame]);

  const handleQuickStart = () => {
    if (savedPreview) {
      startNewGame();
    }
    startGame();
  };

  const handleConfigureCampaign = () => {
    startGame();
    openNewSettlementModal();
  };

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#130d09]/95 via-[#16100b]/78 to-[#130d09]/35 px-5 py-5 sm:px-12 sm:py-8 overflow-y-auto"
      data-testid="title-overlay"
    >
      <div />

      <div className="max-w-lg flex flex-col items-start gap-4 sm:gap-5">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <svg viewBox="0 0 64 64" className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" aria-hidden="true">
            <path
              d="M32 4L56 14v18c0 15.5-9.8 24.5-24 28C17.8 56.5 8 47.5 8 32V14L32 4z"
              fill="#221912"
              stroke="#6b645c"
              strokeWidth="3"
            />
            <path
              d="M32 7L53 16v16c0 13.8-8.6 21.8-21 25C19.6 53.8 11 45.8 11 32V16L32 7z"
              fill="none"
              stroke="#c89b4b"
              strokeWidth="1.4"
            />
            <path
              d="M19 37l4-14 9 7 9-7 4 14H19z"
              fill="#c89b4b"
              stroke="#171009"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <rect x="20" y="39" width="24" height="4" rx="1" fill="#e5be75" />
          </svg>

          <div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-wider text-[#f0e2c6] leading-none">
              KING-MASTER
            </h1>
            <p className="text-xs sm:text-sm text-[#d4be96] font-semibold mt-1.5">
              Континентальная Саксония · IX–XI вв.
            </p>
          </div>
        </div>

        <p
          className="text-xs sm:text-sm text-[#cbb894] leading-relaxed max-w-md"
          data-testid="title-genre-desc"
        >
          Историческая стратегия выживания, хозяйства и династии · Проведите род от выселка до герцогского пфальца (Тир 1–5).
        </p>

        <div className="flex flex-wrap items-center gap-2.5 w-full">
          {savedPreview && (
            <button
              type="button"
              data-start="true"
              data-testid="continue-game-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                startGame();
              }}
              className="btn-iron btn-iron-verdant min-h-[48px] px-5 font-display font-bold text-xs sm:text-sm tracking-wide cursor-pointer flex flex-col items-start justify-center"
            >
              <span>Продолжить</span>
              <span className="text-[10px] font-sans font-normal text-[#d7ecc6]">
                {savedPreview.houseName} · {savedPreview.dateLabel}
              </span>
            </button>
          )}

          <button
            type="button"
            data-start={savedPreview ? undefined : 'true'}
            data-testid="start-game-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              handleQuickStart();
            }}
            className="btn-iron btn-iron-active min-h-[48px] px-6 font-display font-bold text-xs sm:text-sm tracking-wider cursor-pointer whitespace-nowrap"
          >
            Быстрый старт
          </button>

          <button
            type="button"
            data-testid="title-configure-campaign-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              handleConfigureCampaign();
            }}
            className="btn-iron min-h-[48px] px-5 font-display font-semibold text-xs sm:text-sm tracking-wide text-[#f0e2c6] cursor-pointer whitespace-nowrap"
          >
            Настроить кампанию
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#3b2f21]/70">
        <p className="text-[11px] sm:text-xs text-[#b5a486]" data-testid="title-controls-hint">
          {isTouchDevice
            ? '1 палец — карта · 2 пальца — масштаб · тап — выбор'
            : 'Перетаскивание — карта · колесо — масштаб · Пробел — пауза'}
        </p>
        <span
          className="font-mono-num text-[11px] text-[#9b8a6c]"
          data-testid="title-version-label"
        >
          {APP_VERSION}
        </span>
      </div>
    </div>
  );
}
