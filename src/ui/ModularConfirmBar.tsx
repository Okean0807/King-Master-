import { useState } from 'react';
import { BLUEPRINTS_CONFIG } from '../data/blueprintsConfig';
import { MODULAR_FLOORS, MODULAR_FURNITURE, MODULAR_ROOFS, MODULAR_WALLS } from '../data/modularBuildConfig';
import type { ModularToolMode } from '../sim/modularGrid';
import { useGameStore } from '../store/gameStore';

function getToolLabel(tool: ModularToolMode): string {
  if (tool.kind === 'wall') return MODULAR_WALLS[tool.id].name;
  if (tool.kind === 'floor') return MODULAR_FLOORS[tool.id].name;
  if (tool.kind === 'roof') return MODULAR_ROOFS[tool.id].name;
  if (tool.kind === 'furniture') return MODULAR_FURNITURE[tool.id].name;
  if (tool.kind === 'upgrade_stone') return 'Переложить в камень';
  if (tool.kind === 'demolish') return 'Разобрать тайлы';
  return `Чертёж: ${BLUEPRINTS_CONFIG[tool.blueprintId].name}`;
}

export function ModularConfirmBar() {
  const [notice, setNotice] = useState<string | null>(null);
  const activeModularTool = useGameStore((s) => s.activeModularTool);
  const previewTiles = useGameStore((s) => s.modularPreviewTiles);
  const confirmModularPlacement = useGameStore((s) => s.confirmModularPlacement);
  const selectModularTool = useGameStore((s) => s.selectModularTool);

  if (!activeModularTool) return null;

  const handleConfirm = () => {
    const res = confirmModularPlacement(previewTiles);
    if (!res.ok) {
      setNotice(res.reason ?? 'Не удалось применить');
    } else {
      setNotice(null);
    }
  };

  return (
    <div
      className="fixed bottom-16 left-1/2 -translate-x-1/2 z-30 pointer-events-auto surface-oak px-3 py-2 flex flex-wrap items-center gap-2 max-w-[95vw]"
      data-testid="modular-confirm-bar"
    >
      <div className="text-xs text-[#f2ddb0] font-semibold">
        {getToolLabel(activeModularTool)} · <span className="font-mono-num text-[#d4a652]">{previewTiles.length} тайл.</span>
      </div>
      {notice && <span className="text-[11px] text-[#f08b78]">{notice}</span>}
      <button
        type="button"
        disabled={previewTiles.length === 0}
        data-testid="modular-confirm-btn"
        onClick={handleConfirm}
        className="btn-heraldic px-3 py-1 text-xs font-bold cursor-pointer disabled:opacity-50"
      >
        Построить
      </button>
      <button
        type="button"
        data-testid="modular-cancel-btn"
        onClick={() => { setNotice(null); selectModularTool(null); }}
        className="btn-iron-carved px-2.5 py-1 text-xs font-semibold cursor-pointer"
      >
        Отмена
      </button>
    </div>
  );
}
