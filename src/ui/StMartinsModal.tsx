import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { estimateWinterFodder } from '../sim/livestock';

export function StMartinsModal() {
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const slaughter = useGameStore((s) => s.slaughterLivestock);

  // Trigger only in Autumn, days 35 to 45, if there is livestock and deficit > 0
  const isAutumn = calendar.season === 'autumn';
  const isSlaughterWindow = isAutumn && calendar.dayInSeason >= 35 && calendar.dayInSeason <= 45;
  const totalLivestock = Object.values(settlement.livestock).reduce((a, b) => a + b, 0);

  const [dismissed, setDismissed] = useState(false);

  if (!isSlaughterWindow || totalLivestock === 0 || dismissed) {
    return null;
  }

  const fodder = estimateWinterFodder(settlement.livestock);
  const hayStock = settlement.resources.hay;
  const deficit = Math.max(0, fodder.hayKg - hayStock);

  if (deficit <= 0) {
    return null; // plenty of hay, no St. Martin emergency
  }

  const livestockEntries = [
    { id: 'chickens', name: 'Куры / Гуси', count: settlement.livestock.chickens ?? 0 },
    { id: 'sheep', name: 'Овца', count: settlement.livestock.sheep ?? 0 },
    { id: 'pig', name: 'Свинья', count: settlement.livestock.pig ?? 0 },
    { id: 'cow', name: 'Корова', count: settlement.livestock.cow ?? 0 },
    { id: 'ox', name: 'Вол', count: settlement.livestock.ox ?? 0 },
    { id: 'horse', name: 'Лошадь', count: settlement.livestock.horse ?? 0 },
  ].filter((e) => e.count > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      data-testid="st-martins-modal"
    >
      <div className="w-full max-w-lg panel-wood frame-iron frame-iron-rivets p-5 space-y-4 max-h-[90vh] overflow-y-auto iron-scroll">
        <div className="flex items-center justify-between border-b border-[#3d3a37] pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0e2c6]">
              Мартыновский забой (Осень)
            </h2>
            <p className="text-xs text-[#cbbba0] mt-0.5">
              Приближается зима — баланс кормов для стада в дефиците!
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="btn-iron w-8 h-8 flex items-center justify-center text-sm font-bold cursor-pointer"
            aria-label="Закрыть"
          >
            ✕
          </button>
        </div>

        <div className="inset-slot p-3 space-y-2 text-xs text-[#dfd3bc]">
          <div className="flex justify-between">
            <span className="text-[#a69882]">Заготовлено сена на складе:</span>
            <span className="font-mono-num font-bold text-[#f0e2c6]">{Math.round(hayStock)} кг</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#a69882]">Нужно стаду на 45 дней зимы:</span>
            <span className="font-mono-num font-bold text-[#f0e2c6]">{fodder.hayKg} кг</span>
          </div>
          <div className="flex justify-between border-t border-[#3d3a37] pt-1.5">
            <span className="text-[#e67342] font-semibold">Дефицит сена:</span>
            <span className="font-mono-num font-bold text-[#e67342]">{deficit} кг</span>
          </div>
        </div>

        <p className="text-xs text-[#c9b796] leading-relaxed">
          Чтобы скот не погиб от голода в глухую зиму, вы можете совершить традиционный осенний забой части животных, получив мясо и шкуры, или попытаться докупить сено у купцов.
        </p>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#f0e2c6]">Ваше стадо в хлеву:</div>
          {livestockEntries.map((item) => (
            <div key={item.id} className="inset-slot p-2 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-[#f0e2c6]">{item.name}</span>
                <span className="text-[#a69882] ml-2">({item.count} гол.)</span>
              </div>
              <button
                type="button"
                data-testid={`st-martin-slaughter-${item.id}`}
                onClick={() => slaughter(item.id as any)}
                className="btn-iron btn-iron-crimson px-3 py-1 text-xs font-bold cursor-pointer"
              >
                Забить 1 гол.
              </button>
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            data-testid="st-martin-close-btn"
            onClick={() => setDismissed(true)}
            className="btn-iron btn-iron-active px-5 py-2 text-xs font-bold cursor-pointer"
          >
            Продолжить подготовку к зиме
          </button>
        </div>
      </div>
    </div>
  );
}
