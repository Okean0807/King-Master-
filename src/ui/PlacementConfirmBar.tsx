import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import {
  canRotateBuilding,
  FIELD_SIZE_BOUNDS,
  getEffectiveFootprint,
  getFieldScaleMetrics,
} from '../sim/buildingPlacement';
import { hasEnoughResources, validateBuildingPlacement } from '../sim/buildingSystem';
import { useGameStore } from '../store/gameStore';

export function PlacementConfirmBar() {
  const map = useGameStore((s) => s.map);
  const settlement = useGameStore((s) => s.settlement);
  const bp = useGameStore((s) => s.buildPlacement);
  const confirmPlacement = useGameStore((s) => s.confirmPlacement);
  const cancelPlacement = useGameStore((s) => s.cancelPlacement);
  const rotatePlacement = useGameStore((s) => s.rotatePlacement);
  const setPlacementFieldSize = useGameStore((s) => s.setPlacementFieldSize);
  const jumpToValidPierSpot = useGameStore((s) => s.jumpToValidPierSpot);

  if (!bp.typeId) return null;

  const cfg = BUILDINGS_CONFIG[bp.typeId];
  const isField = cfg.id === 'field';
  const fieldSize = isField ? { width: bp.fieldWidth, height: bp.fieldHeight } : undefined;
  const fp = getEffectiveFootprint(cfg.id, bp.orientation, fieldSize);
  const rotatable = canRotateBuilding(cfg.id, fieldSize);
  const fieldMetrics = isField ? getFieldScaleMetrics(bp.fieldWidth, bp.fieldHeight) : null;

  const anchor = bp.anchorTile;
  const validation = anchor
    ? validateBuildingPlacement(map, settlement.buildings, cfg.id, anchor.x, anchor.y, {
        orientation: bp.orientation,
        fieldSize,
      })
    : { valid: false, reason: 'Тапните по карте, чтобы выбрать место' };
  const resCheck = hasEnoughResources(settlement.resources, cfg.cost);
  const canConfirm = Boolean(bp.pinned && anchor && validation.valid && resCheck.ok);

  const statusText = !bp.pinned
    ? cfg.requiresAdjacentRiver
      ? 'Тапните по пологому берегу у реки'
      : cfg.requiresNearRoadOrRiver
        ? 'Тапните рядом с торговым трактом или рекой'
        : 'Тапните по свободному лугу на карте'
    : !resCheck.ok
      ? 'Недостаточно материалов'
      : validation.valid
        ? 'Место подходит — подтвердите постройку'
        : validation.reason ?? 'Недопустимое место';

  return (
    <div
      className="fixed bottom-[64px] sm:bottom-16 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[calc(100vw-16px)] sm:w-auto max-w-lg panel-wood frame-iron px-3 py-2 flex flex-col gap-2"
      data-testid="placement-confirm-bar"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-[140px]">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#f0e2c6]">
            <span>{cfg.name}</span>
            <span
              className="font-mono-num text-[11px] font-semibold text-[#c89b4b]"
              data-testid="placement-dimensions"
            >
              {fp.width}×{fp.height}
            </span>
          </div>
          <div
            className={`text-[11px] leading-snug ${
              bp.pinned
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

        <div className="flex flex-wrap items-center gap-1.5">
          {rotatable && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="rotate-build-btn"
              title="Повернуть постройку (клавиша R)"
              onClick={(e) => {
                rotatePlacement();
                e.currentTarget.blur();
              }}
              className="btn-iron btn-iron-active min-h-[38px] px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Повернуть (↻)
            </button>
          )}

          {cfg.requiresAdjacentRiver && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="jump-to-shore-btn"
              onClick={(e) => {
                jumpToValidPierSpot();
                e.currentTarget.blur();
              }}
              className="btn-iron min-h-[38px] px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              К берегу
            </button>
          )}

          {bp.pinned && (
            <button
              type="button"
              tabIndex={-1}
              disabled={!canConfirm}
              data-testid="confirm-build-btn"
              onClick={(e) => {
                confirmPlacement();
                e.currentTarget.blur();
              }}
              className={`btn-iron min-h-[38px] px-3 text-xs font-semibold whitespace-nowrap cursor-pointer ${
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
            className="btn-iron btn-iron-crimson min-h-[38px] px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            ✕ Отмена
          </button>
        </div>
      </div>

      {isField && fieldMetrics && (
        <div
          className="inset-slot px-2 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
          data-testid="field-size-controls"
        >
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <span className="text-[#baa684]">Ширина:</span>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Уменьшить ширину поля"
                data-testid="field-width-dec"
                disabled={bp.fieldWidth <= FIELD_SIZE_BOUNDS.min}
                onClick={(e) => {
                  setPlacementFieldSize(bp.fieldWidth - 1, bp.fieldHeight);
                  e.currentTarget.blur();
                }}
                className="btn-iron min-w-[26px] min-h-[26px] text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                −
              </button>
              <span className="font-mono-num font-bold text-[#f0e2c6] w-4 text-center" data-testid="field-width-val">
                {bp.fieldWidth}
              </span>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Увеличить ширину поля"
                data-testid="field-width-inc"
                disabled={bp.fieldWidth >= FIELD_SIZE_BOUNDS.max}
                onClick={(e) => {
                  setPlacementFieldSize(bp.fieldWidth + 1, bp.fieldHeight);
                  e.currentTarget.blur();
                }}
                className="btn-iron min-w-[26px] min-h-[26px] text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                +
              </button>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[#baa684]">Высота:</span>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Уменьшить высоту поля"
                data-testid="field-height-dec"
                disabled={bp.fieldHeight <= FIELD_SIZE_BOUNDS.min}
                onClick={(e) => {
                  setPlacementFieldSize(bp.fieldWidth, bp.fieldHeight - 1);
                  e.currentTarget.blur();
                }}
                className="btn-iron min-w-[26px] min-h-[26px] text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                −
              </button>
              <span className="font-mono-num font-bold text-[#f0e2c6] w-4 text-center" data-testid="field-height-val">
                {bp.fieldHeight}
              </span>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Увеличить высоту поля"
                data-testid="field-height-inc"
                disabled={bp.fieldHeight >= FIELD_SIZE_BOUNDS.max}
                onClick={(e) => {
                  setPlacementFieldSize(bp.fieldWidth, bp.fieldHeight + 1);
                  e.currentTarget.blur();
                }}
                className="btn-iron min-w-[26px] min-h-[26px] text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>

          <div className="font-mono-num text-[10px] text-[#d9c7a1]" data-testid="field-scale-summary">
            Семена {fieldMetrics.seedCostGrainKg} кг · Сев {fieldMetrics.sowLaborDays} чел.-дн. · Урожай{' '}
            {fieldMetrics.baseHarvestGrainKg}–{fieldMetrics.skilledHarvestGrainKg} кг
          </div>
        </div>
      )}
    </div>
  );
}
