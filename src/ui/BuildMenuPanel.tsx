import { useState } from 'react';
import {
  BUILDING_CATEGORIES,
  BUILDINGS_CONFIG,
  TIER1_BUILDING_ORDER,
  type BuildingCategory,
} from '../data/buildingsConfig';
import { hasEnoughResources } from '../sim/buildingSystem';
import { useGameStore } from '../store/gameStore';

export function BuildMenuPanel() {
  const [filter, setFilter] = useState<BuildingCategory | 'all'>('all');
  const settlement = useGameStore((s) => s.settlement);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const startBuildingPlacement = useGameStore((s) => s.startBuildingPlacement);

  const visibleIds = TIER1_BUILDING_ORDER.filter((id) =>
    filter === 'all' ? true : BUILDINGS_CONFIG[id].category === filter,
  );

  return (
    <section
      className="pointer-events-auto w-full sm:w-[400px] max-w-md max-h-[52vh] sm:max-h-[55vh] flex flex-col bg-[#1b1510]/96 border border-[#5c4a35] rounded shadow-[0_10px_28px_rgba(0,0,0,0.62)] overflow-hidden"
      aria-label="Строительство Тира 1"
      data-testid="build-menu-panel"
    >
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-[#3f3224] bg-[#221a13]">
        <div>
          <h2 className="font-display text-xs sm:text-sm font-semibold text-[#f3e8d2] leading-tight">
            Строительство · Тир 1
          </h2>
          <p className="text-[10px] sm:text-[11px] text-[#baa98a]">
            Выберите постройку и тапните по карте
          </p>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть меню стройки"
          onClick={closeMenu}
          className="min-w-[36px] min-h-[36px] -my-0.5 -mr-0.5 flex items-center justify-center rounded border border-[#453829] bg-[#261e17] text-[#e8dac0] hover:bg-[#34291f] cursor-pointer"
        >
          ×
        </button>
      </div>

      {/* Compact category filter bar */}
      <div className="flex items-center gap-1 px-2.5 py-1.5 border-b border-[#34291e] bg-[#18130e] overflow-x-auto hud-scroll-hide">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setFilter('all')}
          className={`min-h-[32px] px-2.5 rounded text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
            filter === 'all'
              ? 'bg-[#c79443] text-[#17110b] border-[#e6be76]'
              : 'bg-[#261e17] text-[#cbbba0] border-[#423527] hover:bg-[#32271e]'
          }`}
        >
          Все ({TIER1_BUILDING_ORDER.length})
        </button>
        {BUILDING_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            tabIndex={-1}
            onClick={() => setFilter(cat.id)}
            className={`min-h-[32px] px-2.5 rounded text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
              filter === cat.id
                ? 'bg-[#c79443] text-[#17110b] border-[#e6be76]'
                : 'bg-[#261e17] text-[#cbbba0] border-[#423527] hover:bg-[#32271e]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Scrollable grid of Tier-1 buildings */}
      <div className="flex-1 overflow-y-auto p-2 grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">
        {visibleIds.map((id) => {
          const cfg = BUILDINGS_CONFIG[id];
          const resCheck = hasEnoughResources(settlement.resources, cfg.cost);
          const canAfford = resCheck.ok;

          return (
            <button
              key={cfg.id}
              type="button"
              tabIndex={-1}
              disabled={!canAfford}
              data-testid={`build-card-${cfg.id}`}
              onClick={(e) => {
                startBuildingPlacement(cfg.id);
                e.currentTarget.blur();
              }}
              className={`text-left p-2 rounded border flex flex-col gap-1 transition-colors ${
                canAfford
                  ? 'bg-[#251d16] border-[#4d3e2e] hover:bg-[#32271e] hover:border-[#c79443] cursor-pointer'
                  : 'bg-[#1f1813] border-[#3a2e23] opacity-60 cursor-not-allowed'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5 w-full">
                <span className="text-xs font-semibold text-[#f3e8d2] leading-tight">
                  {cfg.name}
                </span>
                <span className="font-mono-num text-[10px] text-[#c79443] shrink-0">
                  {cfg.width}×{cfg.height}
                </span>
              </div>

              <p className="text-[10px] text-[#b9a88a] leading-snug">
                {cfg.shortEffect}
              </p>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono-num pt-0.5 border-t border-[#362b20]">
                {cfg.cost.logs > 0 && (
                  <span
                    className={
                      resCheck.missing.logs > 0 ? 'text-[#e3786a] font-semibold' : 'text-[#d8c7a7]'
                    }
                  >
                    Брёвна: {cfg.cost.logs} шт.
                  </span>
                )}
                {cfg.cost.stone > 0 && (
                  <span
                    className={
                      resCheck.missing.stone > 0 ? 'text-[#e3786a] font-semibold' : 'text-[#d8c7a7]'
                    }
                  >
                    Камень: {cfg.cost.stone} кг
                  </span>
                )}
                {cfg.cost.clay > 0 && (
                  <span
                    className={
                      resCheck.missing.clay > 0 ? 'text-[#e3786a] font-semibold' : 'text-[#d8c7a7]'
                    }
                  >
                    Глина: {cfg.cost.clay} кг
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
