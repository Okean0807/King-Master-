import { useState } from 'react';
import { BLUEPRINTS_CONFIG, BLUEPRINT_ORDER, computeBlueprintCost } from '../data/blueprintsConfig';
import {
  MODULAR_FLOORS,
  MODULAR_FURNITURE,
  MODULAR_ROOFS,
  MODULAR_WALLS,
  type ModularCost,
} from '../data/modularBuildConfig';
import { useGameStore } from '../store/gameStore';

type FreeSubTab = 'walls' | 'floors' | 'furniture' | 'tools';

function formatCostLine(c: ModularCost): string {
  const parts: string[] = [];
  if (c.logs) parts.push(`${c.logs} брёв.`);
  if (c.stone) parts.push(`${c.stone} кг кам.`);
  if (c.clay) parts.push(`${c.clay} кг гл.`);
  if (c.iron) parts.push(`${c.iron} кг жел.`);
  if (c.hides) parts.push(`${c.hides} шк.`);
  if (c.pfennigs) parts.push(`${c.pfennigs} пф.`);
  return parts.join(' · ') || 'Бесплатно';
}

export function ModularBuildTab({ mode }: { readonly mode: 'free' | 'blueprints' }) {
  const [subTab, setSubTab] = useState<FreeSubTab>('walls');
  const settlement = useGameStore((s) => s.settlement);
  const selectModularTool = useGameStore((s) => s.selectModularTool);

  if (mode === 'blueprints') {
    return (
      <div className="space-y-2" data-testid="blueprints-panel">
        <p className="text-[11px] text-[#cbb691]">
          Готовые исторические чертежи раскладываются на карте как редактируемые стены, полы, крыши и мебель:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {BLUEPRINT_ORDER.map((id) => {
            const bp = BLUEPRINTS_CONFIG[id];
            const cost = computeBlueprintCost(bp);
            const canAfford =
              settlement.resources.logs >= cost.logs &&
              settlement.resources.stone >= cost.stone &&
              settlement.resources.clay >= cost.clay &&
              settlement.resources.iron >= cost.iron &&
              settlement.resources.hides >= cost.hides &&
              settlement.resources.pfennigs >= cost.pfennigs;
            const locked = Boolean(bp.minTier && settlement.settlementTier < bp.minTier);
            return (
              <button
                key={id}
                type="button"
                disabled={locked}
                data-testid={`blueprint-card-${id}`}
                onClick={() => selectModularTool({ kind: 'blueprint', blueprintId: id })}
                className={`surface-oak p-2.5 text-left flex flex-col gap-1 ${
                  locked ? 'opacity-45 cursor-not-allowed' : canAfford ? 'cursor-pointer hover:brightness-110' : 'cursor-pointer opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs sm:text-sm font-bold text-[#f4dfb6]">{bp.name}</span>
                  <span className="font-mono-num text-[10px] text-[#d4a652] shrink-0">
                    {locked ? `Тир ${bp.minTier}+` : `${bp.width}×${bp.height}`}
                  </span>
                </div>
                <p className="text-[10.5px] text-[#cbb893] leading-snug">{bp.description}</p>
                <div className="font-mono-num text-[10px] text-[#a9c487] pt-0.5">{formatCostLine(cost)}</div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5" data-testid="modular-free-panel">
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'walls', label: 'Стены и двери' },
            { id: 'floors', label: 'Полы и крыши' },
            { id: 'furniture', label: 'Интерьер' },
            { id: 'tools', label: 'Камень / Снос' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`modular-subtab-${t.id}`}
            onClick={() => setSubTab(t.id)}
            className={`btn-iron-carved px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
              subTab === t.id ? 'btn-iron-carved-active' : ''
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'walls' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {Object.values(MODULAR_WALLS).map((item) => {
            const locked = item.minTier > settlement.settlementTier;
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                data-testid={`modular-wall-${item.id}`}
                onClick={() => selectModularTool({ kind: 'wall', id: item.id })}
                className={`inset-slot p-2 text-left cursor-pointer ${locked ? 'opacity-50 cursor-not-allowed' : 'hover:border-[#c89b4b]'}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-xs font-bold text-[#f0dec0]">{item.name}</span>
                  {locked && <span className="text-[10px] text-[#df8f6b]">Тир {item.minTier}</span>}
                </div>
                <div className="text-[10px] text-[#bfb094] mt-0.5">{item.shortEffect}</div>
                <div className="font-mono-num text-[10px] text-[#d9ba79] mt-0.5">{formatCostLine(item.cost)}</div>
              </button>
            );
          })}
        </div>
      )}

      {subTab === 'floors' && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {Object.values(MODULAR_FLOORS).map((item) => {
              const locked = item.minTier > settlement.settlementTier;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={locked}
                  onClick={() => selectModularTool({ kind: 'floor', id: item.id })}
                  className={`inset-slot p-2 text-left cursor-pointer ${locked ? 'opacity-50 cursor-not-allowed' : 'hover:border-[#c89b4b]'}`}
                >
                  <div className="font-display text-xs font-bold text-[#f0dec0]">{item.name}</div>
                  <div className="text-[10px] text-[#bfb094] mt-0.5">{item.shortEffect}</div>
                  <div className="font-mono-num text-[10px] text-[#d9ba79] mt-0.5">{formatCostLine(item.cost)}</div>
                </button>
              );
            })}
          </div>
          <div className="text-[10px] font-display uppercase tracking-wider text-[#c89b4b]">Кровля</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {Object.values(MODULAR_ROOFS).map((item) => {
              const locked = item.minTier > settlement.settlementTier;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={locked}
                  onClick={() => selectModularTool({ kind: 'roof', id: item.id })}
                  className={`inset-slot p-2 text-left cursor-pointer ${locked ? 'opacity-50 cursor-not-allowed' : 'hover:border-[#c89b4b]'}`}
                >
                  <div className="font-display text-xs font-bold text-[#f0dec0]">{item.name}</div>
                  <div className="font-mono-num text-[10px] text-[#d9ba79] mt-0.5">{formatCostLine(item.cost)}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'furniture' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {Object.values(MODULAR_FURNITURE).map((item) => {
            const locked = item.minTier > settlement.settlementTier;
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                onClick={() => selectModularTool({ kind: 'furniture', id: item.id })}
                className={`inset-slot p-2 text-left cursor-pointer ${locked ? 'opacity-50 cursor-not-allowed' : 'hover:border-[#c89b4b]'}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-xs font-bold text-[#f0dec0]">{item.name}</span>
                  {locked && <span className="text-[10px] text-[#df8f6b]">Тир {item.minTier}</span>}
                </div>
                <div className="text-[10px] text-[#bfb094] mt-0.5">{item.shortEffect}</div>
                <div className="font-mono-num text-[10px] text-[#d9ba79] mt-0.5">{formatCostLine(item.cost)}</div>
              </button>
            );
          })}
        </div>
      )}

      {subTab === 'tools' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="modular-tool-upgrade-stone"
            onClick={() => selectModularTool({ kind: 'upgrade_stone' })}
            className="surface-oak p-2.5 text-left hover:brightness-110 cursor-pointer"
          >
            <div className="font-display text-xs sm:text-sm font-bold text-[#f4dfb6]">Переложить в камень</div>
            <p className="text-[10.5px] text-[#cbb893] mt-0.5">
              Заменяет деревянные/плетнёвые стены → камень, полы → плиты, крыши → черепица без сноса мебели.
            </p>
          </button>
          <button
            type="button"
            data-testid="modular-tool-demolish"
            onClick={() => selectModularTool({ kind: 'demolish' })}
            className="surface-oak p-2.5 text-left hover:brightness-110 cursor-pointer"
          >
            <div className="font-display text-xs sm:text-sm font-bold text-[#e69a88]">Разобрать тайлы (50% возврат)</div>
            <p className="text-[10.5px] text-[#cbb893] mt-0.5">
              Сносит выбранный прямоугольник модульных стен, полов или мебели и возвращает половину ресурсов.
            </p>
          </button>
        </div>
      )}
    </div>
  );
}
