import { useState } from 'react';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { PRODUCTION_RULES } from '../data/recipesConfig';
import { ECONOMY_RULES } from '../data/resourcesConfig';
import { SEASON_PALETTES, TERRAIN_META } from '../data/worldConfig';
import { getSettlementStats } from '../sim/buildingSystem';
import { getTerrainAt } from '../sim/mapGen';
import { countBuildersAtSite } from '../sim/villagers';
import { useGameStore } from '../store/gameStore';
import { VillagerInspectorCard } from './VillagerInspectorCard';

export function SelectionPanel() {
  const map = useGameStore((s) => s.map);
  const calendar = useGameStore((s) => s.calendar);
  const settlement = useGameStore((s) => s.settlement);
  const selectedTile = useGameStore((s) => s.selectedTile);
  const selectedBuildingId = useGameStore((s) => s.selectedBuildingId);
  const selectedVillagerId = useGameStore((s) => s.selectedVillagerId);
  const selectTile = useGameStore((s) => s.selectTile);
  const selectBuilding = useGameStore((s) => s.selectBuilding);
  const toggleSeedReserveLocked = useGameStore((s) => s.toggleSeedReserveLocked);
  const cancelConstruction = useGameStore((s) => s.cancelConstruction);
  const holdFeast = useGameStore((s) => s.holdFeast);
  const [feastNote, setFeastNote] = useState<string | null>(null);

  const selectedVillager = selectedVillagerId
    ? settlement.villagers.find((v) => v.id === selectedVillagerId) ?? null
    : null;

  if (selectedVillager) {
    return <VillagerInspectorCard villager={selectedVillager} />;
  }

  const selectedBuilding = selectedBuildingId
    ? settlement.buildings.find((b) => b.id === selectedBuildingId) ?? null
    : null;

  if (selectedBuilding) {
    const cfg = BUILDINGS_CONFIG[selectedBuilding.typeId];
    const stats = getSettlementStats(settlement);
    const seasonLabel = SEASON_PALETTES[calendar.season].label;
    const perHouseFirewood = ECONOMY_RULES.firewoodPerHouseKgPerDay[calendar.season];

    if (selectedBuilding.status === 'under_construction') {
      const pct = Math.min(99, Math.round(selectedBuilding.progress * 100));
      const daysLeft = Math.max(0.1, cfg.laborDays * (1 - selectedBuilding.progress));
      return (
        <div
          className="pointer-events-auto w-full sm:w-auto sm:min-w-[230px] sm:max-w-[290px] max-w-md max-h-[48vh] sm:max-h-[55vh] overflow-y-auto bg-[#1c1611]/96 border border-[#735c3f] rounded px-2.5 py-2 shadow-[0_6px_18px_rgba(0,0,0,0.55)]"
          data-testid="building-inspector"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#f3e8d2] leading-tight">
                {selectedBuilding.label}
              </div>
              <div className="text-[11px] text-[#d9a448]">
                Стройплощадка · {selectedBuilding.width}×{selectedBuilding.height}
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Закрыть карточку стройплощадки"
              onClick={() => selectBuilding(null)}
              className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center text-[#baa98a] hover:text-[#f3e8d2] cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="mt-2 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Готовность</span>
              <span className="font-mono-num font-semibold text-[#f3e8d2]" data-testid="construction-progress-pct">
                {pct}%
              </span>
            </div>
            <div className="w-full h-2 bg-[#2d231a] rounded-[1px] overflow-hidden">
              <div
                className="h-full bg-[#d9a448] transition-all duration-150"
                style={{ width: `${Math.max(4, pct)}%` }}
              />
            </div>
            <div className="text-[11px] text-[#9b8a6c]">
              На стройке: {countBuildersAtSite(settlement.villagers, selectedBuilding)} раб. · осталось ~{daysLeft.toFixed(1)} дн.
            </div>
          </div>

          <button
            type="button"
            tabIndex={-1}
            data-testid="cancel-construction-btn"
            onClick={(e) => {
              cancelConstruction(selectedBuilding.id);
              e.currentTarget.blur();
            }}
            className="mt-2.5 w-full min-h-[44px] px-3 rounded border border-[#6e3d35] bg-[#361e1a] hover:bg-[#492822] text-xs font-semibold text-[#f2d6d0] cursor-pointer"
          >
            Отменить стройку (возврат 100%)
          </button>
        </div>
      );
    }

    const totalGrainCap = Math.max(cfg.grainCapacityKg, stats.grainCapacityKg);
    const grainPct =
      totalGrainCap > 0
        ? Math.min(100, Math.round((settlement.resources.grain / totalGrainCap) * 100))
        : 0;

    return (
      <div
        className="pointer-events-auto w-full sm:w-auto sm:min-w-[230px] sm:max-w-[290px] max-w-md max-h-[48vh] sm:max-h-[55vh] overflow-y-auto bg-[#1c1611]/96 border border-[#614e38] rounded px-2.5 py-2 shadow-[0_6px_18px_rgba(0,0,0,0.55)]"
        data-testid="building-inspector"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#f3e8d2] leading-tight">
              {selectedBuilding.label}
            </div>
            <div className="text-[11px] text-[#c79443]">
              {cfg.historicalName} · {selectedBuilding.width}×{selectedBuilding.height}
            </div>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть карточку здания"
            onClick={() => selectBuilding(null)}
            className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center text-[#baa98a] hover:text-[#f3e8d2] cursor-pointer"
          >
            ×
          </button>
        </div>

        <p className="text-[11px] text-[#c5b596] leading-snug mt-1">
          {cfg.description}
        </p>

        {selectedBuilding.typeId === 'langhaus' && (
          <div className="mt-2 pt-2 border-t border-[#3b2f23] space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Мест в доме</span>
              <span className="font-mono-num font-semibold text-[#f3e8d2]">
                {selectedBuilding.occupants} / {cfg.housingCapacity} жит.
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Жильё в деревне</span>
              <span className="font-mono-num font-semibold text-[#d8c7a7]">
                {settlement.population} / {stats.housingCapacity} мест
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Очаг ({seasonLabel})</span>
              <span className="font-mono-num font-semibold text-[#df9c59]">
                −{perHouseFirewood} кг дров/день
              </span>
            </div>
          </div>
        )}

        {selectedBuilding.typeId === 'speicher' && (
          <div className="mt-2 pt-2 border-t border-[#3b2f23] space-y-2 text-xs">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[#a89677]">Зерно в амбарах</span>
                <span className="font-mono-num font-semibold text-[#f3e8d2]">
                  {Math.round(settlement.resources.grain)} / {totalGrainCap} кг
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#2d231a] rounded-[1px] overflow-hidden mt-1">
                <div
                  className="h-full bg-[#c79443]"
                  style={{ width: `${Math.max(2, grainPct)}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              role="switch"
              tabIndex={-1}
              aria-checked={settlement.seedReserveLocked}
              data-testid="seed-reserve-toggle"
              onClick={(e) => {
                toggleSeedReserveLocked();
                e.currentTarget.blur();
              }}
              className={`w-full min-h-[44px] px-2.5 py-1.5 rounded border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                settlement.seedReserveLocked
                  ? 'bg-[#2a2719] border-[#968346] text-[#f3e8d2]'
                  : 'bg-[#261d17] border-[#4e3f2f] text-[#cbbba0]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-semibold leading-tight">
                  Неприкосновенный семенной запас
                </div>
                <div className="text-[10px] text-[#a99878] leading-tight mt-0.5">
                  {settlement.seedReserveKg} кг на {ECONOMY_RULES.seedReserveFieldsCount} поля
                </div>
              </div>
              <span
                className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                  settlement.seedReserveLocked
                    ? 'bg-[#82b366] text-[#141a10]'
                    : 'bg-[#46382b] text-[#cbbba0]'
                }`}
              >
                {settlement.seedReserveLocked ? 'ВКЛ' : 'ВЫКЛ'}
              </span>
            </button>
          </div>
        )}

        {selectedBuilding.typeId === 'cellar_smokehouse' && (
          <div className="mt-2 pt-2 border-t border-[#3b2f23] space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Свежее мясо/рыба</span>
              <span className="font-mono-num font-semibold text-[#95c476]">15% → 6%/день</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Субпродукты</span>
              <span className="font-mono-num font-semibold text-[#95c476]">40% → 20%/день</span>
            </div>
          </div>
        )}

        {selectedBuilding.typeId === 'field' && (() => {
          const plot = settlement.fieldPlots[selectedBuilding.id];
          const stageLabel =
            !plot || plot.stage === 'fallow'
              ? 'Под паром (сев весной — 60 кг зерна)'
              : plot.stage === 'sowing'
                ? `Идёт весенний сев (${Math.round(plot.sowProgress * 100)}%)`
                : plot.stage === 'growing'
                  ? `Всходы и рост (${Math.round(plot.growthProgress * 100)}%)`
                  : plot.stage === 'ready'
                    ? `Готово к жатве (${Math.round(plot.harvestProgress * 100)}%)`
                    : 'Урожай собран';
          return (
            <div className="mt-2 pt-2 border-t border-[#3b2f23] space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#a89677]">Состояние</span>
                <span className="font-semibold text-[#e6be76] text-right">{stageLabel}</span>
              </div>
              {plot?.frostDamaged && (
                <div className="text-[11px] text-[#9bd4f5]">
                  Заморозки после 125-го дня: урожай снижен на 25%
                </div>
              )}
            </div>
          );
        })()}

        {selectedBuilding.typeId === 'hearth_shrine' && (() => {
          const curDay = calendar.totalDaysElapsed + 1;
          const cd = PRODUCTION_RULES.feast.cooldownDays;
          const waitDays =
            settlement.lastFeastDay !== null
              ? Math.max(0, cd - (curDay - settlement.lastFeastDay))
              : 0;
          return (
            <div className="mt-2 pt-2 border-t border-[#3b2f23] space-y-1.5 text-xs">
              <button
                type="button"
                tabIndex={-1}
                disabled={waitDays > 0}
                data-testid="hearth-feast-btn"
                onClick={(e) => {
                  const res = holdFeast();
                  setFeastNote(res.ok ? 'Пир состоялся! +25 Настроя всем' : res.reason ?? null);
                  e.currentTarget.blur();
                }}
                className="w-full min-h-[44px] px-3 rounded border border-[#b5873d] bg-[#362614] hover:bg-[#49331a] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-[#f5e3be] cursor-pointer"
              >
                {waitDays > 0
                  ? `Пир доступен через ${waitDays} дн.`
                  : `Устроить пир (−${PRODUCTION_RULES.feast.foodCostKg} кг еды, +${PRODUCTION_RULES.feast.moodBonus} Настроя)`}
              </button>
              {feastNote && (
                <div className="text-[11px] text-[#d9b879]" data-testid="feast-feedback">
                  {feastNote}
                </div>
              )}
            </div>
          );
        })()}

        {selectedBuilding.typeId !== 'langhaus' &&
          selectedBuilding.typeId !== 'speicher' &&
          selectedBuilding.typeId !== 'cellar_smokehouse' &&
          selectedBuilding.typeId !== 'field' &&
          selectedBuilding.typeId !== 'hearth_shrine' && (
            <div className="mt-2 pt-2 border-t border-[#3b2f23] text-[11px] text-[#d8c7a7]">
              {cfg.shortEffect}
            </div>
          )}
      </div>
    );
  }

  if (!selectedTile) {
    return null;
  }

  const selectedTerrain = TERRAIN_META[getTerrainAt(map, selectedTile.x, selectedTile.y)];
  return (
    <div
      className="pointer-events-auto w-full sm:w-auto sm:min-w-[200px] sm:max-w-[260px] max-w-md bg-[#1c1611]/95 border border-[#524331] rounded px-2.5 py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.5)]"
      data-testid="tile-inspector"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#f3e8d2]">
          <span>{selectedTerrain.label}</span>
          <span className="font-mono-num text-[#a89677]">
            ({selectedTile.x}, {selectedTile.y})
          </span>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть инспектор тайла"
          onClick={() => selectTile(null)}
          className="min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center text-[#baa98a] hover:text-[#f3e8d2] cursor-pointer"
        >
          ×
        </button>
      </div>
      <p className="text-[11px] text-[#c5b596] leading-snug mt-0.5">
        {selectedTerrain.description}
      </p>
      <div className="flex items-center gap-2 text-[11px] text-[#9b8a6c] mt-1">
        <span>{selectedTerrain.buildable ? 'Пригодно для стройки' : 'Стройка запрещена'}</span>
        <span aria-hidden="true">·</span>
        <span>{selectedTerrain.passable ? 'Проходимо' : 'Непроходимо'}</span>
      </div>
    </div>
  );
}
