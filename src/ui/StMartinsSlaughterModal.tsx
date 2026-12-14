import { useState } from 'react';
import { LIVESTOCK_CONFIG, LIVESTOCK_ORDER, type LivestockSpeciesId } from '../data/livestockConfig';
import { computeWinterGrainRequired, computeWinterHayRequired } from '../sim/haymaking';
import { useGameStore } from '../store/gameStore';

export function StMartinsSlaughterModal() {
  const settlement = useGameStore((s) => s.settlement);
  const stMartinsSlaughterOpen = useGameStore((s) => s.stMartinsSlaughterOpen);
  const closeStMartinsSlaughter = useGameStore((s) => s.closeStMartinsSlaughter);
  const slaughterLivestock = useGameStore((s) => s.slaughterLivestock);

  const [notice, setNotice] = useState<string | null>(null);

  if (!stMartinsSlaughterOpen) return null;

  const hayReq = computeWinterHayRequired(settlement.livestock);
  const grainReq = computeWinterGrainRequired(settlement.livestock);
  const hayAvailable = settlement.resources.hay;
  const grainAvailable = settlement.seedReserveLocked
    ? Math.max(0, settlement.resources.grain - settlement.seedReserveKg)
    : settlement.resources.grain;

  const hayDeficit = Math.max(0, hayReq - hayAvailable);
  const grainDeficit = Math.max(0, grainReq - grainAvailable);

  const ownedSpecies = LIVESTOCK_ORDER.filter((id) => (settlement.livestock[id] ?? 0) > 0);

  const handleSlaughter = (species: LivestockSpeciesId) => {
    const res = slaughterLivestock(species);
    if (res.ok) {
      const cfg = LIVESTOCK_CONFIG[species];
      setNotice(`Забой (${cfg.name}): +${cfg.slaughter.meatFreshKg} кг мяса к зиме`);
    } else if (res.reason) {
      setNotice(res.reason);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-[2px]"
      data-testid="st-martins-modal"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.9)] animate-in fade-in zoom-in-95 duration-200">
        <div className="panel-wood-header flex items-center justify-between px-4 py-2.5 shrink-0">
          <div>
            <h2 className="font-display text-base font-bold text-[#f0cf88] leading-tight">
              Мартынов день (Забой скота на зиму)
            </h2>
            <p className="text-[11px] text-[#baa98a] font-mono-num">
              Осень, День 35 — Подготовка зимних кормов
            </p>
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={closeStMartinsSlaughter}
            className="btn-iron min-w-[34px] min-h-[34px] flex items-center justify-center text-lg font-bold cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-4 space-y-3.5 text-xs">
          <div className="inset-slot p-3 space-y-2 text-[#d9c3a0] leading-relaxed">
            <p>
              Приближается суровая саксонская зима. По традиции на Мартынов день община проверяет
              запасы кормов в амбаре и хлеву. Если сена или зерна недостаточно до весны, скот может
              начать голодать. Зарежьте часть животных сейчас, чтобы получить мясо и снизить расход корма.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className={`inset-slot p-2.5 space-y-1 ${hayDeficit > 0 ? 'border-[#b85c41] bg-[#2d1712]' : ''}`}>
              <div className="text-[11px] font-display font-bold text-[#c89b4b]">Баланс сена (hay)</div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-[#a89677]">В наличии:</span>
                <span className="font-mono-num font-bold text-[#f0e2c6]">{hayAvailable} кг</span>
              </div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-[#a89677]">Требуется на зиму:</span>
                <span className="font-mono-num font-semibold text-[#df9c59]">{hayReq} кг</span>
              </div>
              <div className="flex justify-between items-center text-[11px] pt-1 border-t border-[#3b2d24]">
                <span className="text-[#a89677]">Дефицит сена:</span>
                <span className={`font-mono-num font-bold ${hayDeficit > 0 ? 'text-[#ff7b65]' : 'text-[#89be63]'}`}>
                  {hayDeficit > 0 ? `−${hayDeficit} кг` : '0 кг (Хватит)'}
                </span>
              </div>
            </div>

            <div className={`inset-slot p-2.5 space-y-1 ${grainDeficit > 0 ? 'border-[#b85c41] bg-[#2d1712]' : ''}`}>
              <div className="text-[11px] font-display font-bold text-[#c89b4b]">Баланс зерна / корма</div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-[#a89677]">Доступно зерна:</span>
                <span className="font-mono-num font-bold text-[#f0e2c6]">{grainAvailable} кг</span>
              </div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-[#a89677]">Требуется (свиньи/кони):</span>
                <span className="font-mono-num font-semibold text-[#df9c59]">{grainReq} кг</span>
              </div>
              <div className="flex justify-between items-center text-[11px] pt-1 border-t border-[#3b2d24]">
                <span className="text-[#a89677]">Дефицит зерна:</span>
                <span className={`font-mono-num font-bold ${grainDeficit > 0 ? 'text-[#ff7b65]' : 'text-[#89be63]'}`}>
                  {grainDeficit > 0 ? `−${grainDeficit} кг` : '0 кг (Хватит)'}
                </span>
              </div>
            </div>
          </div>

          {notice && (
            <div className="inset-slot bg-[#2a2117] px-3 py-1.5 text-[11px] text-[#f0cf88] font-mono-num">
              {notice}
            </div>
          )}

          <div className="space-y-1.5">
            <h3 className="text-[11px] font-display font-bold text-[#c89b4b] uppercase tracking-wider">
              Поголовье в хлеву (нажмите «Забить», чтобы сократить стадо)
            </h3>
            {ownedSpecies.length === 0 ? (
              <div className="inset-slot p-3 text-center text-[#9b8a6c] text-[11px]">
                В хлеву нет скота.
              </div>
            ) : (
              <div className="space-y-1.5">
                {ownedSpecies.map((sp) => {
                  const cfg = LIVESTOCK_CONFIG[sp];
                  const count = settlement.livestock[sp];
                  return (
                    <div key={sp} className="inset-slot px-3 py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-[#f0e2c6]">
                          {cfg.name} <span className="font-mono-num text-[#c89b4b]">×{count}</span>
                        </div>
                        <div className="text-[10px] text-[#9b8a6c] font-mono-num">
                          Требует корма: {sp === 'sheep' ? '1.5 кг сена/д' : sp === 'cow' ? '6 кг сена/д' : sp === 'ox' ? '7 кг сена/д' : sp === 'horse' ? '6 кг сена + 1.5 кг зерна' : '1 кг зерна'} · Забой: +{cfg.slaughter.meatFreshKg} кг мяса
                        </div>
                      </div>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => handleSlaughter(sp)}
                        className="btn-iron btn-iron-crimson min-h-[32px] px-3 text-[11px] font-semibold shrink-0 cursor-pointer"
                      >
                        Забить 1
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="panel-wood-header p-3 flex justify-end shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={closeStMartinsSlaughter}
            className="btn-iron btn-iron-verdant min-h-[38px] px-5 text-xs font-bold cursor-pointer"
          >
            Встретить зиму (Продолжить)
          </button>
        </div>
      </div>
    </div>
  );
}
