import { useState } from 'react';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { PRODUCTION_RULES } from '../data/recipesConfig';
import { ECONOMY_RULES } from '../data/resourcesConfig';
import { SEASON_PALETTES } from '../data/worldConfig';
import type { BuildingInstance } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';

export function GarrisonInspectorSection({ building }: { readonly building: BuildingInstance }) {
  const calendar = useGameStore((s) => s.calendar);
  const cfg = BUILDINGS_CONFIG.garrison_house;
  const seasonLabel = SEASON_PALETTES[calendar.season].label;
  const perHouseFirewood = ECONOMY_RULES.firewoodPerHouseKgPerDay[calendar.season];

  return (
    <div className="inset-slot p-2 space-y-1 text-xs" data-testid="garrison-inspector">
      <div className="flex items-center justify-between">
        <span className="text-[#a89677]">Мест в казарме</span>
        <span className="font-mono-num font-semibold text-[#e8dcc4]">
          {building.occupants} / {cfg.housingCapacity} жит.
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-[#a89677]">Безопасность</span>
        <span className="font-mono-num font-semibold text-[#89be63]">+10 Настроя всем</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-[#a89677]">Очаг ({seasonLabel})</span>
        <span className="font-mono-num font-semibold text-[#df9c59]">−{perHouseFirewood} кг дров/день</span>
      </div>
    </div>
  );
}

export function MeadHallInspectorSection() {
  const calendar = useGameStore((s) => s.calendar);
  const settlement = useGameStore((s) => s.settlement);
  const holdGreatFeast = useGameStore((s) => s.holdGreatFeast);
  const [feastNote, setFeastNote] = useState<string | null>(null);

  const seasonLabel = SEASON_PALETTES[calendar.season].label;
  const perHouseFirewood = ECONOMY_RULES.firewoodPerHouseKgPerDay[calendar.season];
  const curDay = calendar.totalDaysElapsed + 1;
  const cd = PRODUCTION_RULES.greatFeast.cooldownDays;
  const waitDays =
    settlement.lastGreatFeastDay !== null ? Math.max(0, cd - (curDay - settlement.lastGreatFeastDay)) : 0;

  return (
    <div className="space-y-1.5 text-xs" data-testid="mead-hall-inspector">
      <div className="inset-slot p-2 space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Престиж бурга</span>
          <span className="font-mono-num font-semibold text-[#89be63]">+15 Настроя всем</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Очаг ({seasonLabel})</span>
          <span className="font-mono-num font-semibold text-[#df9c59]">−{perHouseFirewood} кг дров/день</span>
        </div>
      </div>
      <button
        type="button"
        tabIndex={-1}
        disabled={waitDays > 0}
        data-testid="mead-hall-feast-btn"
        onClick={(e) => {
          const res = holdGreatFeast();
          setFeastNote(res.ok ? 'Великий пир удался! +35 Настроя всем' : res.reason ?? null);
          e.currentTarget.blur();
        }}
        className="btn-iron btn-iron-active w-full min-h-[42px] px-3 text-xs font-bold cursor-pointer"
      >
        {waitDays > 0
          ? `Великий пир через ${waitDays} дн.`
          : `Устроить Великий пир (−${PRODUCTION_RULES.greatFeast.foodCostKg} кг еды, +${PRODUCTION_RULES.greatFeast.moodBonus} Настроя)`}
      </button>
      {feastNote && (
        <div className="text-[11px] text-[#d9b879]" data-testid="great-feast-feedback">
          {feastNote}
        </div>
      )}
    </div>
  );
}
