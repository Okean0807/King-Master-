import { useState } from 'react';
import {
  ANIMAL_SPECIES_CONFIG,
  ANIMAL_TRAITS_CONFIG,
  type AnimalFacility,
} from '../data/breedingConfig';
import {
  getAnimalWinterFodderNeed,
  getStableHorseCapacity,
  getStableHorseCount,
  type AnimalRecord,
} from '../sim/animalBreeding';
import { getAnimalSellValue } from '../sim/breedingActions';
import { useGameStore } from '../store/gameStore';

interface BreedingPanelProps {
  readonly facility: AnimalFacility;
}

const STAGE_LABEL: Record<AnimalRecord['stage'], string> = {
  young: 'Молодой',
  adult: 'Взрослый',
  old: 'Старый',
};

export function BreedingPanel({ facility }: BreedingPanelProps) {
  const settlement = useGameStore((s) => s.settlement);
  const buyStableHorse = useGameStore((s) => s.buyStableHorse);
  const startWarhorseTraining = useGameStore((s) => s.startWarhorseTraining);
  const setPuppyTrainingTarget = useGameStore((s) => s.setPuppyTrainingTarget);
  const sellBreedingAnimal = useGameStore((s) => s.sellBreedingAnimal);
  const slaughterAnimalById = useGameStore((s) => s.slaughterAnimalById);
  const [notice, setNotice] = useState<string | null>(null);

  const hasStable = getStableHorseCapacity(settlement.buildings) > 0;
  const stableCap = getStableHorseCapacity(settlement.buildings);
  const animals = (settlement.animals ?? []).filter((a) => {
    if (facility === 'kennel') return a.species === 'dog';
    if (facility === 'stable') return a.species === 'warhorse' || (a.species === 'work_horse' && hasStable);
    return a.species !== 'dog' && a.species !== 'warhorse' && (a.species !== 'work_horse' || !hasStable);
  });

  const fodderNeed = getAnimalWinterFodderNeed(settlement.animals, settlement.livestock);
  const hayShort = Math.max(0, Math.round(fodderNeed.hayKg - settlement.resources.hay));
  const freeGrain = Math.max(0, settlement.resources.grain - (settlement.seedReserveLocked ? settlement.seedReserveKg : 0));
  const grainShort = Math.max(0, Math.round(fodderNeed.grainKg - freeGrain));
  const hasMerchant = Boolean(settlement.merchants.overland || settlement.merchants.river);
  const activeChannel = settlement.merchants.overland ? 'overland' : settlement.merchants.river ? 'river' : null;
  const horseUsed = getStableHorseCount(settlement.animals ?? []);

  return (
    <div className="space-y-1.5 text-xs" data-testid={`breeding-panel-${facility}`}>
      {facility === 'stable' && (
        <div className="inset-slot p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#a89677]">Стойла Конюшни</span>
            <span className="font-mono-num font-bold text-[#f0cf88]" data-testid="stable-capacity-value">
              {horseUsed} / {stableCap} гол.
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button" tabIndex={-1} data-testid="buy-work-horse"
              onClick={(e) => { const r = buyStableHorse('work_horse'); setNotice(r.ok ? 'Куплена рабочая лошадь' : (r.reason ?? null)); e.currentTarget.blur(); }}
              className="btn-iron btn-iron-active min-h-[32px] px-1.5 text-[10px] font-semibold cursor-pointer"
            >
              Раб. лошадь (110 пф.)
            </button>
            <button
              type="button" tabIndex={-1} data-testid="buy-warhorse"
              onClick={(e) => { const r = buyStableHorse('warhorse'); setNotice(r.ok ? 'Куплен боевой конь' : (r.reason ?? null)); e.currentTarget.blur(); }}
              className="btn-iron btn-iron-active min-h-[32px] px-1.5 text-[10px] font-semibold cursor-pointer"
            >
              Боев. конь (280 пф.)
            </button>
          </div>
        </div>
      )}

      {facility !== 'kennel' && (
        <div className="inset-slot px-2 py-1.5 space-y-0.5 text-[10px]" data-testid="breeding-fodder-forecast">
          <div className="flex items-center justify-between">
            <span className="text-[#a89677]">Зимний корм (45 дн.)</span>
            <span className="font-mono-num text-[#e6be76]">
              {Math.round(fodderNeed.hayKg)} кг сена · {Math.round(fodderNeed.grainKg)} кг зерна
            </span>
          </div>
          {(hayShort > 0 || grainShort > 0) && (
            <div className="text-[#df6a58] font-semibold">
              Дефицит на зиму: {hayShort > 0 ? `${hayShort} кг сена` : ''}{hayShort > 0 && grainShort > 0 ? ', ' : ''}{grainShort > 0 ? `${grainShort} кг зерна` : ''}
            </div>
          )}
        </div>
      )}

      {notice && <div className="text-[11px] text-[#e6be76] px-1" data-testid="breeding-notice">{notice}</div>}

      <div className="inset-slot p-2 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
          <span>Поголовье и селекция ({animals.length})</span>
          <span className="text-[9px] text-[#9b8a6c] font-normal normal-case">Весна/Лето: приплод</span>
        </div>
        {animals.length === 0 ? (
          <div className="text-[11px] text-[#9b8a6c]">Животных пока нет.</div>
        ) : (
          <div className="space-y-1.5 max-h-[190px] overflow-y-auto iron-scroll">
            {animals.map((a) => {
              const cfg = ANIMAL_SPECIES_CONFIG[a.species];
              const title = a.stage === 'young' ? cfg.youngName : cfg.name;
              const sexIcon = a.sex === 'male' ? '♂' : '♀';
              const stars = '★'.repeat(a.pedigreeQuality);
              const sellVal = getAnimalSellValue(a);
              const canTrainWarhorse = a.species === 'work_horse' && a.stage !== 'young' && a.trainingTarget !== 'warhorse' && hasStable;
              const isTraining = a.trainingTarget === 'warhorse' || (a.species === 'dog' && a.stage === 'young' && a.trainingTarget !== null);
              return (
                <div key={a.id} data-testid={`animal-card-${a.id}`} className="bg-[#140f0a] border border-[#322b24] px-2 py-1.5 space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="min-w-0 truncate text-[11px] font-semibold text-[#f0e2c6]">
                      {a.name ?? title} <span className="text-[#d6ad67]">{sexIcon}</span>{' '}
                      <span className="text-[10px] text-[#e7be62]">{stars}</span>
                    </div>
                    <span className="text-[10px] text-[#a89677] shrink-0">
                      {STAGE_LABEL[a.stage]} ({a.ageDays}д)
                    </span>
                  </div>
                  {a.traits.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {a.traits.map((tid) => (
                        <span key={tid} title={ANIMAL_TRAITS_CONFIG[tid].shortEffect} className="px-1.5 py-0.5 bg-[#241b13] border border-[#4a3928] text-[9px] text-[#e0c387]">
                          {ANIMAL_TRAITS_CONFIG[tid].label}
                        </span>
                      ))}
                    </div>
                  )}
                  {isTraining && (
                    <div className="space-y-0.5">
                      <div className="flex justify-between text-[9px] text-[#9ec784]">
                        <span>{a.species === 'work_horse' ? 'Выездка боевого коня' : 'Обучение щенка'}</span>
                        <span className="font-mono-num">{Math.round(a.trainingProgress)}%</span>
                      </div>
                      <div className="w-full h-1 bg-[#120d09] border border-[#322b24]">
                        <div className="h-full bg-[#7db359]" style={{ width: `${Math.min(100, a.trainingProgress)}%` }} />
                      </div>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {canTrainWarhorse && (
                      <button
                        type="button" tabIndex={-1} data-testid={`train-warhorse-${a.id}`}
                        onClick={(e) => { const r = startWarhorseTraining(a.id); setNotice(r.ok ? 'Выездка начата (1 кожа/шкура)' : (r.reason ?? null)); e.currentTarget.blur(); }}
                        className="btn-iron btn-iron-active min-h-[26px] px-1.5 text-[10px] cursor-pointer"
                      >
                        Выездить в боевого
                      </button>
                    )}
                    {a.species === 'dog' && (
                      <button
                        type="button" tabIndex={-1} data-testid={`toggle-dog-target-${a.id}`}
                        onClick={(e) => {
                          const nextT = (a.dogRole ?? a.trainingTarget) === 'war' ? 'hunting' : 'war';
                          setPuppyTrainingTarget(a.id, nextT);
                          e.currentTarget.blur();
                        }}
                        className="btn-iron min-h-[26px] px-1.5 text-[10px] cursor-pointer"
                      >
                        {(a.dogRole ?? a.trainingTarget) === 'war' ? 'Цель: Боев.' : 'Цель: Охотн.'}
                      </button>
                    )}
                    {(a.species === 'warhorse' || hasMerchant) && (
                      <button
                        type="button" tabIndex={-1} data-testid={`sell-animal-${a.id}`}
                        onClick={(e) => { const r = sellBreedingAnimal(a.id, activeChannel); setNotice(r.ok ? `Продано за +${sellVal} пф.` : (r.reason ?? null)); e.currentTarget.blur(); }}
                        className="btn-iron btn-iron-verdant min-h-[26px] px-1.5 text-[10px] cursor-pointer"
                      >
                        Продать (+{sellVal} пф.)
                      </button>
                    )}
                    {a.species !== 'dog' && (
                      <button
                        type="button" tabIndex={-1} data-testid={`slaughter-animal-${a.id}`}
                        onClick={(e) => { const r = slaughterAnimalById(a.id); setNotice(r.ok ? 'Забой выполнен' : (r.reason ?? null)); e.currentTarget.blur(); }}
                        className="btn-iron btn-iron-crimson min-h-[26px] px-1.5 text-[10px] cursor-pointer"
                      >
                        Забить
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
