import { useGameStore } from '../store/gameStore';

export function BannerPlacementBar() {
  const squadId = useGameStore((s) => s.bannerPlacementSquadId);
  const error = useGameStore((s) => s.bannerPlacementError);
  const squads = useGameStore((s) => s.settlement.squads);
  const cancelBannerPlacement = useGameStore((s) => s.cancelBannerPlacement);

  if (!squadId) return null;
  const squad = squads.find((s) => s.id === squadId);
  if (!squad) return null;

  return (
    <div
      className="pointer-events-auto fixed top-[104px] sm:top-[60px] left-1/2 -translate-x-1/2 z-30 w-[min(calc(100vw-1rem),420px)]"
      data-testid="banner-placement-bar"
    >
      <div className="panel-wood frame-iron px-3 py-2 flex items-center justify-between gap-2 shadow-[0_8px_22px_rgba(0,0,0,0.8)]">
        <div className="min-w-0 flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full border border-[#1a140e] shrink-0"
            style={{ backgroundColor: squad.color }}
          />
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-semibold text-[#f0e2c6] leading-tight">
              Тапните по карте, чтобы поставить знамя отряда «{squad.name}»
            </p>
            {error && (
              <p className="text-[10px] text-[#f08b7d] font-medium leading-tight mt-0.5">
                {error}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          tabIndex={-1}
          data-testid="banner-placement-cancel"
          onClick={cancelBannerPlacement}
          className="btn-iron btn-iron-crimson min-h-[34px] px-2.5 text-xs font-semibold cursor-pointer shrink-0"
        >
          Отмена
        </button>
      </div>
    </div>
  );
}
