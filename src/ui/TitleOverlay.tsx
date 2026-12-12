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
      className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#140f0b]/92 via-[#140f0b]/68 to-transparent px-6 py-6 sm:px-12 sm:py-9"
      data-testid="title-overlay"
    >
      <div />

      <div className="max-w-md flex flex-col items-start gap-5">
        <div className="flex items-center gap-4">
          <svg
            viewBox="0 0 64 64"
            className="w-14 h-14 shrink-0"
            aria-hidden="true"
          >
            <path
              d="M32 4L56 14v18c0 15.5-9.8 24.5-24 28C17.8 56.5 8 47.5 8 32V14L32 4z"
              fill="#241c14"
              stroke="#c79443"
              strokeWidth="2.5"
            />
            <path
              d="M19 37l4-14 9 7 9-7 4 14H19z"
              fill="#c79443"
              stroke="#17110b"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <rect x="20" y="39" width="24" height="4" rx="1" fill="#e5be75" />
          </svg>

          <div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-wide text-[#f4ead6] leading-none">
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
          onClick={(e) => {
            e.currentTarget.blur();
            startGame();
          }}
          className="min-h-[48px] px-7 rounded bg-[#c79443] hover:bg-[#d7a452] active:scale-[0.98] text-[#17110b] font-semibold text-sm tracking-wide border border-[#ecd091] shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-all cursor-pointer whitespace-nowrap"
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
