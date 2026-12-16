import { useState } from 'react';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { PRODUCTION_RULES } from '../data/recipesConfig';
import { ECONOMY_RULES } from '../data/resourcesConfig';
import { SEASON_PALETTES, TERRAIN_META } from '../data/worldConfig';
import { getSettlementStats } from '../sim/buildingSystem';
import { getTerrainAt } from '../sim/mapGen';
import { countBuildersAtSite } from '../sim/villagers';
import { useGameStore } from '../store/gameStore';
import { ArmoryInspectorSection } from './ArmoryInspectorSection';
import { BarnInspectorSection } from './BarnInspectorSection';
import { BreedingPanel } from './BreedingPanel';
import { GarrisonInspectorSection, MeadHallInspectorSection } from './CivicTier3InspectorSection';
import { FieldInspectorSection } from './FieldInspectorSection';
import { KennelInspectorSection } from './KennelInspectorSection';
import { Tier4BuildingInspector } from './Tier3UpgradeSection';
import { Tier5BuildingInspector } from './Tier5UpgradeCard';
import { VillagerInspectorCard } from './VillagerInspectorCard';
import { WatchtowerInspectorSection } from './WatchtowerInspectorSection';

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
          className="pointer-events-auto w-full sm:w-auto sm:min-w-[240px] sm:max-w-[300px] max-w-md max-h-[48vh] sm:max-h-[55vh] overflow-y-auto iron-scroll panel-wood frame-iron frame-iron-rivets px-3 py-2.5"
          data-testid="building-inspector"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold text-[#f0e2c6] leading-tight">
                {selectedBuilding.label}
              </div>
              <div className="text-[11px] text-[#c89b4b]">
                Стройплощадка · {selectedBuilding.width}×{selectedBuilding.height}
              </div>
            </div>
            <button
              type="button" tabIndex={-1} aria-label="Закрыть карточку стройплощадки"
              onClick={() => selectBuilding(null)}
              className="btn-iron min-w-[30px] min-h-[30px] flex items-center justify-center text-sm leading-none cursor-pointer"
            >
              ×
            </button>
          </div>
          <div className="divider-iron my-2" />
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#b4a386]">Готовность</span>
              <span className="font-mono-num font-semibold text-[#e8dcc4]" data-testid="construction-progress-pct">
                {pct}%
              </span>
            </div>
            <div className="w-full h-2 inset-slot overflow-hidden">
              <div className="h-full bg-[#c89b4b] transition-all duration-150" style={{ width: `${Math.max(4, pct)}%` }} />
            </div>
            <div className="text-[11px] text-[#a59478] font-mono-num">
              На стройке: {countBuildersAtSite(settlement.villagers, selectedBuilding)} раб. · ~{daysLeft.toFixed(1)} дн.
            </div>
          </div>
          <button
            type="button" tabIndex={-1} data-testid="cancel-construction-btn"
            onClick={(e) => { cancelConstruction(selectedBuilding.id); e.currentTarget.blur(); }}
            className="btn-iron btn-iron-crimson mt-2.5 w-full min-h-[40px] px-3 text-xs font-semibold cursor-pointer"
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
        className="pointer-events-auto w-full sm:w-auto sm:min-w-[240px] sm:max-w-[300px] max-w-md max-h-[48vh] sm:max-h-[55vh] overflow-y-auto iron-scroll panel-wood frame-iron frame-iron-rivets px-3 py-2.5"
        data-testid="building-inspector"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display text-xs sm:text-sm font-bold text-[#f0e2c6] leading-tight">
              {selectedBuilding.label || cfg.name}
            </div>
            <div className="text-[11px] text-[#c89b4b]">
              {cfg.historicalName} · {selectedBuilding.width}×{selectedBuilding.height}
            </div>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть карточку здания"
            onClick={() => selectBuilding(null)}
            className="btn-iron min-w-[30px] min-h-[30px] flex items-center justify-center text-sm leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        <p className="text-[11px] text-[#c5b596] leading-snug mt-1.5">{cfg.description}</p>
        <div className="divider-iron my-2" />

        {selectedBuilding.typeId === 'langhaus' && (
          <div className="inset-slot p-2 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Мест в доме</span>
              <span className="font-mono-num font-semibold text-[#e8dcc4]">
                {selectedBuilding.occupants} / {cfg.housingCapacity} жит.
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Жильё в деревне</span>
              <span className="font-mono-num font-semibold text-[#e8dcc4]">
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
          <div className="space-y-2 text-xs">
            <div className="inset-slot p-2">
              <div className="flex items-center justify-between">
                <span className="text-[#a89677]">Зерно в амбарах</span>
                <span className="font-mono-num font-semibold text-[#e8dcc4]">
                  {Math.round(settlement.resources.grain)} / {totalGrainCap} кг
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#120d09] border border-[#322b24] rounded-[1px] overflow-hidden mt-1">
                <div
                  className="h-full bg-[#c89b4b]"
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
              className={`btn-iron w-full min-h-[42px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
                settlement.seedReserveLocked ? 'btn-iron-verdant' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-semibold leading-tight text-[#f0e2c6]">
                  Неприкосновенный семенной запас
                </div>
                <div className="text-[10px] text-[#c2b294] leading-tight mt-0.5">
                  {Math.min(settlement.seedReserveKg, Math.floor(settlement.resources.grain))} из {settlement.seedReserveKg} кг на {ECONOMY_RULES.seedReserveFieldsCount} поля
                </div>
              </div>
              <span
                className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
                  settlement.seedReserveLocked
                    ? 'bg-[#6f9e4c] border-[#96c473] text-[#11190c]'
                    : 'bg-[#2c2724] border-[#4e4842] text-[#cbbba0]'
                }`}
              >
                {settlement.seedReserveLocked ? 'ВКЛ' : 'ВЫКЛ'}
              </span>
            </button>
          </div>
        )}

        {selectedBuilding.typeId === 'cellar_smokehouse' && (
          <div className="inset-slot p-2 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Свежее мясо/рыба</span>
              <span className="font-mono-num font-semibold text-[#89be63]">15% → 6%/день</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Субпродукты</span>
              <span className="font-mono-num font-semibold text-[#89be63]">40% → 20%/день</span>
            </div>
          </div>
        )}

        {selectedBuilding.typeId === 'field' && (
          <FieldInspectorSection buildingId={selectedBuilding.id} />
        )}

        {selectedBuilding.typeId === 'barn' && <BarnInspectorSection />}

        {selectedBuilding.typeId === 'charcoal_pit' && (
          <div className="inset-slot p-2 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#a89677]">Выжигание угля</span>
              <span className="font-mono-num font-semibold text-[#df9c59]">
                {settlement.charcoalPitProgress > 0
                  ? `День ${settlement.charcoalPitProgress} из ${PRODUCTION_RULES.charcoalPit.cycleDays}`
                  : 'Ожидает запас дров (≥580 кг)'}
              </span>
            </div>
            <div className="text-[10px] text-[#9b8a6c]">
              {PRODUCTION_RULES.charcoalPit.firewoodInKg} кг дров →{' '}
              {PRODUCTION_RULES.charcoalPit.charcoalOutKg} кг угля
            </div>
          </div>
        )}

        {selectedBuilding.typeId === 'hearth_shrine' && (() => {
          const curDay = calendar.totalDaysElapsed + 1;
          const cd = PRODUCTION_RULES.feast.cooldownDays;
          const waitDays =
            settlement.lastFeastDay !== null
              ? Math.max(0, cd - (curDay - settlement.lastFeastDay))
              : 0;
          return (
            <div className="space-y-1.5 text-xs">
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
                className="btn-iron btn-iron-active w-full min-h-[42px] px-3 text-xs font-bold cursor-pointer"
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

        {(selectedBuilding.typeId === 'watchtower' || selectedBuilding.typeId === 'bergfried') && (
          <WatchtowerInspectorSection buildingId={selectedBuilding.id} />
        )}
        {selectedBuilding.typeId === 'kennel' && <KennelInspectorSection />}
        {selectedBuilding.typeId === 'stable' && <BreedingPanel facility="stable" />}
        {selectedBuilding.typeId === 'armory' && <ArmoryInspectorSection />}
        {selectedBuilding.typeId === 'garrison_house' && <GarrisonInspectorSection building={selectedBuilding} />}
        {selectedBuilding.typeId === 'mead_hall' && <MeadHallInspectorSection />}
        {['brewery_tavern', 'church', 'customs_post', 'river_shipyard'].includes(selectedBuilding.typeId) && <Tier4BuildingInspector building={selectedBuilding} />}
        {['pfalz', 'cathedral', 'mint', 'guild_port'].includes(selectedBuilding.typeId) && <Tier5BuildingInspector building={selectedBuilding} />}
        {![
          'langhaus', 'speicher', 'cellar_smokehouse', 'field', 'barn', 'charcoal_pit', 'hearth_shrine', 'watchtower', 'bergfried',
          'kennel', 'stable', 'armory', 'garrison_house', 'mead_hall', 'brewery_tavern', 'church', 'customs_post', 'river_shipyard',
          'pfalz', 'cathedral', 'mint', 'guild_port',
        ].includes(selectedBuilding.typeId) && (
          <div className="inset-slot p-2 text-[11px] text-[#e8dcc4]">{cfg.shortEffect}</div>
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
      className="pointer-events-auto w-full sm:w-auto sm:min-w-[210px] sm:max-w-[270px] max-w-md panel-wood frame-iron frame-iron-rivets px-3 py-2"
      data-testid="tile-inspector"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-display font-bold text-[#f0e2c6]">{selectedTerrain.label}</span>
          <span className="font-mono-num text-[#a89677]">
            ({selectedTile.x}, {selectedTile.y})
          </span>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть инспектор тайла"
          onClick={() => selectTile(null)}
          className="btn-iron min-w-[28px] min-h-[28px] flex items-center justify-center text-sm leading-none cursor-pointer"
        >
          ×
        </button>
      </div>
      <p className="text-[11px] text-[#c5b596] leading-snug mt-1">{selectedTerrain.description}</p>
      <div className="flex items-center gap-2 text-[11px] text-[#a59478] mt-1">
        <span>{selectedTerrain.buildable ? 'Пригодно для стройки' : 'Стройка запрещена'}</span>
        <span aria-hidden="true">·</span>
        <span>{selectedTerrain.passable ? 'Проходимо' : 'Непроходимо'}</span>
      </div>
    </div>
  );
}
