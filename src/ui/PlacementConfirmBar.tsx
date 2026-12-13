import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import {
  hasEnoughResources,
  validateBuildingPlacement,
} from '../sim/buildingSystem';
import { useGameStore } from '../store/gameStore';

export function PlacementConfirmBar() {
  const map = useGameStore((s) => s.map);
  const settlement = useGameStore((s) => s.settlement);
  const buildPlacement = useGameStore((s) => s.buildPlacement);
  const confirmPlacement = useGameStore((s) => s.confirmPlacement);
  const cancelPlacement = useGameStore((s) => s.cancelPlacement);
  const jumpToValidPierSpot = useGameStore((s) => s.jumpToValidPierSpot);

  if (!buildPlacement.typeId) {
    return null;
  }

  const cfg = BUILDINGS_CONFIG[buildPlacement.typeId];
  const anchor = buildPlacement.anchorTile;
  const validation = anchor
    ? validateBuildingPlacement(map, settlement.buildings, cfg.id, anchor.x, anchor.y)
    : { valid: false, reason: 'Тапните по карте, чтобы выбрать место' };
  const resCheck = hasEnoughResources(settlement.resources, cfg.cost);
  const canConfirm = Boolean(buildPlacement.pinned && anchor && validation.valid && resCheck.ok);

  const statusText = !buildPlacement.pinned
    ? cfg.requiresAdjacentRiver
      ? 'Тапните по пологому берегу у реки'
      : 'Тапните по свободному лугу на карте'
    : !resCheck.ok
      ? 'Недостаточно материалов'
      : validation.valid
        ? 'Место подходит — подтвердите постройку'
        : validation.reason ?? 'Недопустимое место';

  return (
    <div
      className="fixed bottom-[64px] sm:bottom-16 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[calc(100vw-16px)] sm:w-auto max-w-md panel-wood frame-iron px-3 py-2 flex flex-wrap items-center justify-center gap-2"
      data-testid="placement-confirm-bar"
    >
      <div className="min-w-[160px]">
        <div className="flex items-center gap-2 text-xs font-display font-bold text-[#f0e2c6]">
          <span>{cfg.name}</span>
          <span className="font-mono-num text-[11px] font-semibold text-[#c89b4b]">
            {cfg.width}×{cfg.height}
          </span>
        </div>
        <div
          className={`text-[11px] leading-snug ${
            buildPlacement.pinned
              ? validation.valid && resCheck.ok
                ? 'text-[#89be63]'
                : 'text-[#df6a58]'
              : 'text-[#c4b494]'
          }`}
          data-testid="placement-status-text"
        >
          {statusText}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {cfg.requiresAdjacentRiver && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="jump-to-shore-btn"
            onClick={(e) => {
              jumpToValidPierSpot();
              e.currentTarget.blur();
            }}
            className="btn-iron min-h-[42px] px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            К берегу
          </button>
        )}

        {buildPlacement.pinned && (
          <button
            type="button"
            tabIndex={-1}
            disabled={!canConfirm}
            data-testid="confirm-build-btn"
            onClick={(e) => {
              confirmPlacement();
              e.currentTarget.blur();
            }}
            className={`btn-iron min-h-[42px] px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              canConfirm ? 'btn-iron-verdant' : ''
            }`}
          >
            ✓ Построить
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          data-testid="cancel-build-btn"
          onClick={(e) => {
            cancelPlacement();
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-crimson min-h-[42px] px-3 text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          ✕ Отмена
        </button>
      </div>
    </div>
  );
}
