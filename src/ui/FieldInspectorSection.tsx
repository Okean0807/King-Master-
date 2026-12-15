import { PRODUCTION_RULES } from '../data/recipesConfig';
import { getFieldScaleMetrics } from '../sim/buildingPlacement';
import { createEmptyFieldPlot } from '../sim/farming';
import { useGameStore } from '../store/gameStore';

interface FieldInspectorSectionProps {
  readonly buildingId: string;
}

export function FieldInspectorSection({ buildingId }: FieldInspectorSectionProps) {
  const settlement = useGameStore((s) => s.settlement);
  const toggleFieldFallow = useGameStore((s) => s.toggleFieldFallow);

  const building = settlement.buildings.find((b) => b.id === buildingId);
  const scale = getFieldScaleMetrics(building?.width ?? 4, building?.height ?? 4);
  const plot = settlement.fieldPlots[buildingId] ?? createEmptyFieldPlot(buildingId);
  const fertility = Math.round(plot.fertility);
  const fertilityColor =
    fertility >= 90 ? '#6f9e4c' : fertility >= 70 ? '#c89b4b' : '#c95443';
  const fertilityTextClass =
    fertility >= 90 ? 'text-[#89be63]' : fertility >= 70 ? 'text-[#d9ad5c]' : 'text-[#df6a58]';

  const stageLabel =
    plot.isFallow && plot.stage === 'fallow'
      ? 'Отдыхает под паром (без посева)'
      : plot.stage === 'fallow'
        ? `Готово к севу (${scale.seedCostGrainKg} кг зерна весной)`
        : plot.stage === 'sowing'
          ? `Идёт весенний сев (${Math.round(plot.sowProgress * 100)}%)`
          : plot.stage === 'growing'
            ? `Всходы и рост (${Math.round(plot.growthProgress * 100)}%)`
            : plot.stage === 'ready'
              ? `Готово к жатве (${Math.round(plot.harvestProgress * 100)}%)`
              : 'Урожай собран';

  return (
    <div className="space-y-2 text-xs">
      <div className="inset-slot p-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#a89677]">Размер пашни</span>
          <span className="font-mono-num font-bold text-[#f0cf88]" data-testid="field-inspector-size">
            {scale.width}×{scale.height} ({scale.area} тайл.)
          </span>
        </div>
        <div className="text-[10px] font-mono-num text-[#c5b596]" data-testid="field-inspector-scale">
          Семена: {scale.seedCostGrainKg} кг · Сев: {scale.sowLaborDays} чел.-дн. · Урожай:{' '}
          {scale.baseHarvestGrainKg}–{scale.skilledHarvestGrainKg} кг
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#a89677]">Состояние</span>
          <span className="font-semibold text-[#d9ad5c] text-right">{stageLabel}</span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[#a89677]">Плодородие почвы</span>
          <span
            className={`font-mono-num font-bold ${fertilityTextClass}`}
            data-testid="field-fertility-value"
          >
            {fertility}%
          </span>
        </div>
        <div className="w-full h-1.5 bg-[#120d09] border border-[#322b24] rounded-[1px] overflow-hidden">
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${Math.max(4, fertility)}%`, backgroundColor: fertilityColor }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] text-[#9b8a6c] font-mono-num">
          <span className="whitespace-nowrap">Урожаев подряд: {plot.harvestsCount}</span>
          <span className="whitespace-nowrap">
            {fertility < 100 ? 'Нужен отдых под паром' : 'Почва полна сил'}
          </span>
        </div>

        {plot.fertilizedByManure && (
          <div
            className="flex flex-col gap-0.5 px-2 py-1 rounded-[2px] bg-[#1f2c16] border border-[#6f9e4c]/70 text-[10px] text-[#a9d888]"
            data-testid="field-manure-badge"
          >
            <span className="font-semibold leading-tight">Удобрено навозом</span>
            <span className="font-mono-num text-[#c7e8ad] leading-tight">
              Урожай 108–115% · без истощения почвы
            </span>
          </div>
        )}

        {plot.frostDamaged && (
          <div className="text-[11px] text-[#9bd4f5]">
            Заморозки после 125-го дня: урожай снижен на 25%
          </div>
        )}
      </div>

      <button
        type="button"
        role="switch"
        tabIndex={-1}
        aria-checked={plot.isFallow}
        data-testid="field-fallow-toggle"
        onClick={(e) => {
          toggleFieldFallow(buildingId);
          e.currentTarget.blur();
        }}
        className={`btn-iron w-full min-h-[42px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
          plot.isFallow ? 'btn-iron-verdant' : ''
        }`}
      >
        <div className="min-w-0">
          <div className="text-[11px] font-semibold leading-tight text-[#f0e2c6]">
            Оставить под пар (отдых)
          </div>
          <div className="text-[10px] text-[#c2b294] leading-tight mt-0.5">
            Не сеять весной; за год восстановит до {PRODUCTION_RULES.farming.fallowRestoredFertility}%
          </div>
        </div>
        <span
          className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
            plot.isFallow
              ? 'bg-[#6f9e4c] border-[#96c473] text-[#11190c]'
              : 'bg-[#2c2724] border-[#4e4842] text-[#cbbba0]'
          }`}
        >
          {plot.isFallow ? 'ВКЛ' : 'ВЫКЛ'}
        </span>
      </button>
    </div>
  );
}
