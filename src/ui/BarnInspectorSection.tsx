import { useState } from 'react';
import {
  LIVESTOCK_CONFIG,
  LIVESTOCK_ORDER,
  type LivestockSpeciesId,
} from '../data/livestockConfig';
import {
  computeDailyDairyEstimate,
  computeDraftBonuses,
  countManureProducers,
  estimateWinterFodder,
  getBarnCapacitySlots,
  getUsedLivestockSlots,
  hasActiveHerder,
} from '../sim/livestock';
import { useGameStore } from '../store/gameStore';
import { BreedingPanel } from './BreedingPanel';

function fmt1(v: number): string {
  const r = Math.round(v * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

export function BarnInspectorSection() {
  const settlement = useGameStore((s) => s.settlement);
  const slaughterLivestock = useGameStore((s) => s.slaughterLivestock);
  const [confirmSpecies, setConfirmSpecies] = useState<LivestockSpeciesId | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const capSlots = getBarnCapacitySlots(settlement.buildings);
  const usedSlots = getUsedLivestockSlots(settlement.livestock);
  const fillPct = capSlots > 0 ? Math.min(100, Math.round((usedSlots / capSlots) * 100)) : 0;
  const herder = hasActiveHerder(settlement);
  const dairyPerDay = computeDailyDairyEstimate(settlement.livestock, herder);
  const manureCap = countManureProducers(settlement.livestock);
  const fodder = estimateWinterFodder(settlement.livestock);
  const fieldsCount = settlement.buildings.filter(
    (b) => b.typeId === 'field' && b.status === 'completed',
  ).length;
  const woodcutters = settlement.villagers.filter((v) => v.role === 'woodcutter').length;
  const draft = computeDraftBonuses(settlement.livestock, fieldsCount, woodcutters);

  const ownedSpecies = LIVESTOCK_ORDER.filter((id) => (settlement.livestock[id] ?? 0) > 0);

  const handleConfirmSlaughter = (species: LivestockSpeciesId) => {
    const res = slaughterLivestock(species);
    setConfirmSpecies(null);
    if (res.ok) {
      const cfg = LIVESTOCK_CONFIG[species];
      setNotice(`Забой (${cfg.name}): +${cfg.slaughter.meatFreshKg} кг мяса`);
    } else if (res.reason) {
      setNotice(res.reason);
    }
  };

  return (
    <div className="space-y-2 text-xs" data-testid="barn-inspector">
      <div className="inset-slot p-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#a89677]">Занятость слотов</span>
          <span className="font-mono-num font-bold text-[#f0e2c6]" data-testid="barn-slots-value">
            {usedSlots} / {capSlots}
          </span>
        </div>
        <div className="w-full h-1.5 bg-[#120d09] border border-[#322b24] rounded-[1px] overflow-hidden">
          <div className="h-full bg-[#c89b4b]" style={{ width: `${Math.max(2, fillPct)}%` }} />
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-[#a89677]">Молоко / яйца в день</span>
          <span className="font-mono-num font-semibold text-[#89be63]">
            +{fmt1(dairyPerDay)} кг{herder ? ' (+25%)' : ''}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-[#a89677]">Удобряет полей навозом</span>
          <span className="font-mono-num font-semibold text-[#e5be75]">
            {manureCap} {manureCap === 1 ? 'поле' : 'пол.'}
          </span>
        </div>
        {(settlement.livestock.ox > 0 || settlement.livestock.horse > 0) && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[#a89677]">Тягловая сила</span>
            <span className="font-mono-num text-[#d9b879]">
              Пашня ×{draft.farmLaborMultiplier} · Лес ×{draft.logHaulMultiplier}
            </span>
          </div>
        )}
        <div
          className="pt-1 border-t border-[#2f251b] flex items-center justify-between gap-2 text-[11px]"
          data-testid="barn-winter-hay"
        >
          <span className="text-[#a89677] shrink-0">Сено на зиму (справка)</span>
          <span className="font-mono-num font-semibold text-[#df9c59] text-right leading-tight">
            {fodder.hayKg} кг{fodder.grainKg > 0 ? ` + ${fodder.grainKg} кг зерна` : ''}
          </span>
        </div>
      </div>

      {notice && (
        <div className="text-[11px] text-[#e6be76] px-1" data-testid="barn-notice">
          {notice}
        </div>
      )}

      {ownedSpecies.length === 0 ? (
        <div className="inset-slot p-2 text-[11px] text-[#a89677] leading-snug">
          Стойла пусты. Купите скот у сухопутного или речного купца во вкладке «Торговля → Скот».
        </div>
      ) : (
        <div className="space-y-1.5">
          {ownedSpecies.map((sp) => {
            const cfg = LIVESTOCK_CONFIG[sp];
            const count = settlement.livestock[sp];
            const isConfirming = confirmSpecies === sp;
            return (
              <div
                key={sp}
                className="inset-slot px-2 py-1.5 space-y-1"
                data-testid={`barn-row-${sp}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#f0e2c6] truncate">
                      {cfg.name}{' '}
                      <span className="font-mono-num text-[#c89b4b]">×{count}</span>
                    </div>
                    <div className="text-[10px] text-[#9b8a6c] font-mono-num">
                      {count * cfg.slots} сл. · Забой: +{cfg.slaughter.meatFreshKg} кг мяса
                      {cfg.slaughter.hides > 0 ? ', +1 шкура' : ''}
                    </div>
                  </div>
                  {!isConfirming && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid={`barn-slaughter-ask-${sp}`}
                      onClick={(e) => {
                        setConfirmSpecies(sp);
                        setNotice(null);
                        e.currentTarget.blur();
                      }}
                      className="btn-iron btn-iron-crimson min-h-[30px] px-2 text-[10px] font-semibold shrink-0 cursor-pointer"
                    >
                      Забить
                    </button>
                  )}
                </div>

                {isConfirming && (
                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#3b2720]">
                    <span className="text-[10px] text-[#f0b9ad] leading-tight">
                      Забить 1?
                      {cfg.slaughterMoodPenalty > 0 ? ` (−${cfg.slaughterMoodPenalty} Настроя)` : ''}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid={`barn-slaughter-confirm-${sp}`}
                        onClick={(e) => {
                          handleConfirmSlaughter(sp);
                          e.currentTarget.blur();
                        }}
                        className="btn-iron btn-iron-crimson min-h-[28px] px-2 text-[10px] font-bold cursor-pointer"
                      >
                        Да
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          setConfirmSpecies(null);
                          e.currentTarget.blur();
                        }}
                        className="btn-iron min-h-[28px] px-2 text-[10px] cursor-pointer"
                      >
                        Нет
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <BreedingPanel facility="barn" />
    </div>
  );
}
