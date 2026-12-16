import { useState } from 'react';
import { useGameStore } from '../store/gameStore';

export function OnboardingGuideBanner() {
  const visible = useGameStore((s) => s.onboardingVisible);
  const activeMenu = useGameStore((s) => s.activeMenu);
  const warehouseOpen = useGameStore((s) => s.warehouseOpen);
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const newSettlementOpen = useGameStore((s) => s.newSettlementOpen);
  const dynastyOpen = useGameStore((s) => s.dynastyOpen);
  const religionOpen = useGameStore((s) => s.religionOpen);
  const worldMapOpen = useGameStore((s) => s.worldMapOpen);
  const chronicleOpen = useGameStore((s) => s.chronicleOpen);
  const emergencyFoodOpen = useGameStore((s) => s.emergencyFoodOpen);
  const disasterModalOpen = useGameStore((s) => s.disasterModalOpen);
  const placingBuilding = useGameStore((s) => s.buildPlacement.typeId !== null);
  const placingBanner = useGameStore((s) => s.bannerPlacementSquadId !== null);
  const speed = useGameStore((s) => s.speed);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const openBuildMenuForBuilding = useGameStore((s) => s.openBuildMenuForBuilding);
  const openTradePanel = useGameStore((s) => s.openTradePanel);
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const selectedBuildingId = useGameStore((s) => s.selectedBuildingId !== null);
  const selectedVillagerId = useGameStore((s) => s.selectedVillagerId !== null);
  const [collapsed, setCollapsed] = useState(() => calendar.totalDaysElapsed > 0);

  const day = calendar.totalDaysElapsed + 1;
  const anyOverlayOpen =
    Boolean(activeMenu) ||
    warehouseOpen ||
    settingsOpen ||
    newSettlementOpen ||
    dynastyOpen ||
    religionOpen ||
    worldMapOpen ||
    chronicleOpen ||
    emergencyFoodOpen ||
    disasterModalOpen ||
    placingBuilding ||
    placingBanner ||
    selectedBuildingId ||
    selectedVillagerId;
  if (!visible || day > 180 || anyOverlayOpen) return null;

  const built = settlement.buildings.filter((b) => b.status === 'completed');
  const hasHuntingCamp = built.some((b) => b.typeId === 'hunter_camp');
  const hasCellar = built.some((b) => b.typeId === 'cellar_smokehouse');
  const hasSownField = Object.values(settlement.fieldPlots).some(
    (p) => p.wasSownThisYear || p.stage !== 'fallow',
  );
  const hasWell = built.some((b) => b.typeId === 'well');
  const hasFieldAndWell = hasSownField && hasWell;
  const hasWoodAndSalt =
    settlement.resources.firewood >= 400 &&
    (settlement.resources.salt >= 10 ||
      settlement.resources.hides >= 4 ||
      settlement.villagers.filter((v) => v.hasWarmClothes).length >= 8);
  const hasDefense =
    built.some(
      (b) => b.typeId === 'palisade' || b.typeId === 'stone_wall' || b.typeId === 'watchtower',
    ) || settlement.villagers.some((v) => v.role === 'retainer');
  const hasDefenseAndWinter = hasDefense && day >= 180;

  const steps = [
    {
      id: 'hunt',
      label: 'Построить Охотничий стан (мясо и шкуры)',
      done: hasHuntingCamp,
      action: () => {
        setCollapsed(true);
        openBuildMenuForBuilding('hunter_camp');
      },
    },
    {
      id: 'cellar',
      label: 'Построить Погреб / Коптильню (меньше порчи)',
      done: hasCellar,
      action: () => {
        setCollapsed(true);
        openBuildMenuForBuilding('cellar_smokehouse');
      },
    },
    {
      id: 'field',
      label: 'Засеять Поле и построить Колодец',
      done: hasFieldAndWell,
      action: () => {
        setCollapsed(true);
        openBuildMenuForBuilding(hasSownField ? 'well' : 'field');
      },
    },
    {
      id: 'wood',
      label: 'Заготовить ≥400 кг дров и (≥10 кг соли или ≥4 шкур)',
      done: hasWoodAndSalt,
      action: () => {
        setCollapsed(true);
        if (settlement.resources.firewood < 400) {
          openBuildMenuForBuilding('woodchopper');
        } else {
          openTradePanel();
        }
      },
    },
    {
      id: 'def',
      label: 'Построить Частокол/дружину и пережить зиму',
      done: hasDefenseAndWinter,
      action: () => {
        setCollapsed(true);
        openBuildMenuForBuilding('palisade');
      },
    },
  ] as const;

  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div
      className="pointer-events-auto fixed bottom-36 sm:bottom-16 left-2 z-25 max-w-[272px] sm:max-w-xs"
      data-testid="onboarding-guide"
    >
      {collapsed ? (
        <button
          type="button"
          data-testid="onboarding-expand-btn"
          onClick={() => setCollapsed(false)}
          className="panel-wood frame-iron px-2.5 py-1 rounded text-[11px] text-[#f0d89e] font-semibold shadow-lg cursor-pointer flex items-center gap-1.5"
        >
          <span>🧭 Первая зима</span>
          <span className="font-mono-num text-[#9de3ab]">{doneCount}/5</span>
        </button>
      ) : (
        <div className="panel-wood frame-iron rounded p-2.5 text-[11px] text-[#efe2c4] shadow-2xl space-y-1.5">
          <div className="flex items-center justify-between gap-2 border-b border-[#523d26] pb-1">
            <span className="font-display font-bold text-xs text-[#f5d98e]">
              Путеводитель 1-й зимы ({doneCount}/5)
            </span>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="btn-iron px-1.5 py-0.5 text-[10px] cursor-pointer"
              data-testid="onboarding-collapse-btn"
            >
              −
            </button>
          </div>

          {speed === 0 && day <= 1 && (
            <div
              className="inset-slot !border-[#8c6223] bg-[#241b11] px-2 py-1 flex items-center justify-between gap-1.5 text-[10px] text-[#f2ddb0]"
              data-testid="onboarding-pause-hint"
            >
              <span>Игра на паузе — осмотритесь перед стартом.</span>
              <button
                type="button"
                data-testid="onboarding-start-1x-btn"
                onClick={() => {
                  setSpeed(1);
                  setCollapsed(true);
                }}
                className="btn-iron btn-iron-active px-2 py-0.5 text-[10px] font-bold shrink-0 cursor-pointer"
              >
                Пуск 1×
              </button>
            </div>
          )}

          <ul className="space-y-1">
            {steps.map((st, idx) => (
              <li key={st.id}>
                <button
                  type="button"
                  data-testid={`onboarding-step-${st.id}`}
                  onClick={st.action}
                  className={`w-full text-left flex items-start gap-1.5 rounded px-1 py-0.5 transition-colors cursor-pointer hover:bg-[#2b2015] ${
                    st.done ? 'text-[#9de3ab] line-through opacity-80' : 'text-[#e8d9b8]'
                  }`}
                >
                  <span className="shrink-0">{st.done ? '✓' : `${idx + 1}.`}</span>
                  <span className="leading-snug">{st.label}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="pt-1 border-t border-[#43311e] flex items-center justify-between gap-2">
            <span className="text-[10px] text-[#9b8d72]">Тап по шагу откроет нужное меню</span>
            <button
              type="button"
              data-testid="onboarding-hide-btn"
              onClick={() => setCollapsed(true)}
              className="text-[10px] text-[#baa684] hover:text-[#f0d89e] underline cursor-pointer shrink-0"
            >
              Свернуть
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
