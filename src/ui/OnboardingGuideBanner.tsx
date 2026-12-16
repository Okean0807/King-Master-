import { useState } from 'react';
import { useGameStore } from '../store/gameStore';

export function OnboardingGuideBanner() {
  const visible = useGameStore((s) => s.onboardingVisible);
  const activeMenu = useGameStore((s) => s.activeMenu);
  const setVisible = useGameStore((s) => s.setOnboardingVisible);
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const [collapsed, setCollapsed] = useState(true);

  const day = calendar.totalDaysElapsed + 1;
  if (!visible || day > 180 || activeMenu) return null;

  const built = settlement.buildings.filter((b) => b.status === 'completed');
  const hasSownField = Object.values(settlement.fieldPlots).some((p) => p.wasSownThisYear || p.stage !== 'fallow');
  const hasWoodAndWell =
    settlement.resources.firewood >= 400 && built.some((b) => b.typeId === 'well');
  const hasSaltAndHides =
    settlement.resources.salt >= 10 && (settlement.resources.hides >= 4 || settlement.villagers.filter((v) => v.hasWarmClothes).length >= 8);
  const hasDefense =
    built.some((b) => b.typeId === 'palisade' || b.typeId === 'stone_wall' || b.typeId === 'watchtower') ||
    settlement.villagers.some((v) => v.role === 'retainer');
  const survivedWinter = day >= 180;

  const steps = [
    { id: 'sow', label: 'Засеять поля весной', done: hasSownField },
    { id: 'wood', label: 'Заготовить дрова (≥400 кг) и колодец', done: hasWoodAndWell },
    { id: 'salt', label: 'Добыть/купить соль и шкуры', done: hasSaltAndHides },
    { id: 'def', label: 'Построить частокол или дружину', done: hasDefense },
    { id: 'win', label: 'Пережить 45 дней зимы', done: survivedWinter },
  ] as const;

  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="pointer-events-auto fixed bottom-36 sm:bottom-16 left-2 z-25 max-w-[260px] sm:max-w-xs" data-testid="onboarding-guide">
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
            <span className="font-display font-bold text-xs text-[#f5d98e]">Путеводитель 1-й зимы ({doneCount}/5)</span>
            <button type="button" onClick={() => setCollapsed(true)} className="btn-iron px-1.5 py-0.5 text-[10px] cursor-pointer" data-testid="onboarding-collapse-btn">
              −
            </button>
          </div>
          <ul className="space-y-1">
            {steps.map((st) => (
              <li key={st.id} className={`flex items-center gap-1.5 ${st.done ? 'text-[#9de3ab] line-through opacity-80' : 'text-[#e8d9b8]'}`}>
                <span>{st.done ? '✓' : '○'}</span>
                <span>{st.label}</span>
              </li>
            ))}
          </ul>
          <div className="pt-1 border-t border-[#43311e] flex justify-end">
            <button
              type="button"
              data-testid="onboarding-hide-btn"
              onClick={() => setVisible(false)}
              className="text-[10px] text-[#baa684] hover:text-[#f0d89e] underline cursor-pointer"
            >
              Скрыть подсказки
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
