import { useState } from 'react';
import { DOGS_CONFIG, DOG_TYPE_ORDER } from '../data/dogsConfig';
import { getHuntingDogModifiers, getKennelCapacity } from '../sim/kennel';
import { useGameStore } from '../store/gameStore';
import { BreedingPanel } from './BreedingPanel';

export function KennelInspectorSection() {
  const settlement = useGameStore((s) => s.settlement);
  const buyDog = useGameStore((s) => s.buyDog);
  const releaseDog = useGameStore((s) => s.releaseDog);
  const assignWarDogToSquad = useGameStore((s) => s.assignWarDogToSquad);
  const [notice, setNotice] = useState<string | null>(null);

  const capacity = getKennelCapacity(settlement.buildings);
  const dogs = settlement.dogs;
  const huntMod = getHuntingDogModifiers(dogs);
  const dailyMeatKg =
    Math.round(dogs.reduce((sum, d) => sum + DOGS_CONFIG[d.type].meatPerDayKg, 0) * 10) / 10;

  return (
    <div className="space-y-2 text-xs" data-testid="kennel-inspector">
      <div className="inset-slot p-2 space-y-1 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Собаки в псарне</span>
          <span className="font-mono-num font-bold text-[#f0cf88]" data-testid="kennel-dog-count">
            {dogs.length} / {capacity} шт.
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Расход мяса/субпр.</span>
          <span className="font-mono-num text-[#e8dcc4]">{dailyMeatKg} кг/день</span>
        </div>
        {huntMod.huntingDogCount > 0 && (
          <div className="text-[10px] font-mono-num text-[#89be63]">
            Охота: +{Math.round((huntMod.speedMultiplier - 1) * 100)}% скорость · −50% риск травмы от кабана
          </div>
        )}
      </div>

      {notice && <div className="text-[11px] text-[#df6a58]">{notice}</div>}

      <div className="grid grid-cols-1 gap-1.5">
        {DOG_TYPE_ORDER.map((type) => {
          const cfg = DOGS_CONFIG[type];
          const canBuy = dogs.length < capacity && settlement.resources.pfennigs >= cfg.pricePfennigs;
          return (
            <button
              key={type}
              type="button"
              tabIndex={-1}
              disabled={!canBuy}
              data-testid={`buy-dog-${type}`}
              onClick={() => {
                const res = buyDog(type);
                setNotice(res.ok ? null : (res.reason ?? null));
              }}
              className={`btn-iron p-2 text-left flex items-center justify-between gap-2 ${
                canBuy ? 'btn-iron-active cursor-pointer' : 'opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#f0e2c6]">{cfg.name}</div>
                <div className="text-[10px] text-[#c2b294] leading-tight">
                  {cfg.meatPerDayKg} кг/д · {cfg.shortEffect}
                </div>
              </div>
              <span className="font-mono-num text-[11px] font-bold text-[#f0cf88] shrink-0">
                {cfg.pricePfennigs} пф.
              </span>
            </button>
          );
        })}
      </div>

      {dogs.length > 0 && (
        <div className="inset-slot p-2 space-y-1.5">
          <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
            Свора ({dogs.length})
          </div>
          <div className="space-y-1.5 max-h-[150px] overflow-y-auto iron-scroll">
            {dogs.map((dog) => (
              <div
                key={dog.id}
                data-testid={`dog-row-${dog.id}`}
                className="flex flex-wrap items-center justify-between gap-1.5 bg-[#140f0a] border border-[#322b24] px-2 py-1"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#f0e2c6]">
                    {dog.name}{' '}
                    <span className="text-[10px] text-[#baa684]">
                      ({dog.type === 'war' ? 'Волкодав' : 'Гончая'})
                    </span>
                  </div>
                  {dog.hungryDays > 0 && (
                    <div className="text-[10px] text-[#df6a58]">Голодает ({dog.hungryDays} дн.)</div>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {dog.type === 'war' && (
                    <select
                      aria-label={`Отряд для пса ${dog.name}`}
                      data-testid={`dog-squad-select-${dog.id}`}
                      value={dog.squadId ?? ''}
                      onChange={(e) => {
                        const val = e.target.value || null;
                        const res = assignWarDogToSquad(dog.id, val);
                        setNotice(res.ok ? null : (res.reason ?? null));
                      }}
                      className="bg-[#1b1510] border border-[#4a4238] text-[#f0e2c6] text-[10px] px-1.5 py-1 rounded-[2px]"
                    >
                      <option value="">В псарне</option>
                      {settlement.squads.map((sq) => (
                        <option key={sq.id} value={sq.id}>
                          {sq.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Отпустить пса ${dog.name}`}
                    onClick={() => releaseDog(dog.id)}
                    className="btn-iron btn-iron-crimson min-w-[24px] min-h-[24px] text-[11px] cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <BreedingPanel facility="kennel" />
    </div>
  );
}
