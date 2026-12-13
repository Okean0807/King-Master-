import { useEffect } from 'react';
import { useGameStore } from '../store/gameStore';

export function TitleOverlay() {
  const startGame = useGameStore((s) => s.startGame);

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

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#130d09]/94 via-[#16100b]/72 to-transparent px-6 py-6 sm:px-12 sm:py-9"
      data-testid="title-overlay"
    >
      <div />

      <div className="max-w-md flex flex-col items-start gap-5">
        <div className="flex items-center gap-4">
          <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0" aria-hidden="true">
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
            <p className="text-xs sm:text-sm text-[#c9b796] mt-1.5">
              Континентальная Саксония · IX–XI вв.
            </p>
          </div>
        </div>

        <button
          type="button"
          data-start="true"
          data-testid="start-game-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            startGame();
          }}
          className="btn-iron btn-iron-active min-h-[48px] px-8 font-display font-bold text-sm tracking-wider cursor-pointer whitespace-nowrap"
        >
          Начать игру
        </button>
      </div>

      <p className="text-xs text-[#b5a486]">
        Перетаскивание — карта · Колесо / + − — масштаб · Пробел — пауза
      </p>
    </div>
  );
}
