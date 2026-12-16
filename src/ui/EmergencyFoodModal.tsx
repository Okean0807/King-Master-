import { useState } from 'react';
import {
  EMERGENCY_FOOD_BUY_COST_PF,
  EMERGENCY_FOOD_BUY_GAIN_KG,
  getAvailableFoodKg,
  getEmergencyFoodBuyStatus,
  getFoodDaysRemaining,
} from '../sim/foodEmergency';
import { useGameStore } from '../store/gameStore';

export function EmergencyFoodModal() {
  const open = useGameStore((s) => s.emergencyFoodOpen);
  const close = useGameStore((s) => s.closeEmergencyFood);
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const toggleSeedReserve = useGameStore((s) => s.toggleSeedReserveLocked);
  const buyEmergencyFoodAction = useGameStore((s) => s.buyEmergencyFoodAction);
  const slaughterEmergencyLivestockAction = useGameStore((s) => s.slaughterEmergencyLivestockAction);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const day = calendar.totalDaysElapsed + 1;
  const availKg = getAvailableFoodKg(settlement);
  const daysLeft = getFoodDaysRemaining(settlement, calendar.season);
  const buyStatus = getEmergencyFoodBuyStatus(settlement, day);
  const totalLivestock = Object.values(settlement.livestock).reduce((sum, n) => sum + n, 0);

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090604]/82 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Аварийные меры при голоде"
      data-testid="emergency-food-modal"
      onClick={close}
    >
      <div
        className="w-full max-w-md panel-wood frame-iron frame-iron-rivets overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#f7c5be]">
              Аварийные меры при голоде
            </h2>
            <p className="text-[11px] text-[#cbb894] font-mono-num">
              Доступно еды: {Math.round(availKg)} кг (на ~{daysLeft} дн.)
            </p>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть окно аварийных мер"
            data-testid="emergency-food-close"
            onClick={close}
            className="btn-iron min-w-[34px] min-h-[34px] flex items-center justify-center text-base leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="p-3 space-y-2.5 text-xs text-[#e5d6b6]">
          {feedback && (
            <div className="inset-slot !border-[#8c6223] bg-[#241b11] px-2.5 py-1.5 text-[11px] text-[#f0d9a3]">
              {feedback}
            </div>
          )}

          {/* 1. Seed reserve */}
          <div className="inset-slot p-2.5 space-y-1.5">
            <div className="font-semibold text-[#f0e2c6]">1. Открыть семенной фонд</div>
            <p className="text-[11px] text-[#baa684] leading-snug">
              Разрешает съесть неприкосновенные {Math.round(settlement.seedReserveKg)} кг зерна (сейчас в амбаре {Math.round(settlement.resources.grain)} кг).{' '}
              <span className="text-[#e6846e]">Риск: весной может не хватить семян на посев!</span>
            </p>
            <button
              type="button"
              tabIndex={-1}
              data-testid="emergency-unlock-seeds-btn"
              onClick={() => {
                toggleSeedReserve();
                setFeedback(
                  settlement.seedReserveLocked
                    ? 'Семенной фонд открыт — зерно можно есть'
                    : 'Семенной фонд снова заблокирован',
                );
              }}
              className={`btn-iron min-h-[34px] px-3 text-[11px] font-semibold cursor-pointer ${
                settlement.seedReserveLocked ? 'btn-iron-crimson' : 'btn-iron-active'
              }`}
            >
              {settlement.seedReserveLocked ? 'Открыть семенной фонд' : 'Снова защитить семена'}
            </button>
          </div>

          {/* 2. Slaughter livestock */}
          <div className="inset-slot p-2.5 space-y-1.5">
            <div className="font-semibold text-[#f0e2c6]">2. Забить скот ({totalLivestock} гол.)</div>
            <p className="text-[11px] text-[#baa684] leading-snug">
              Мгновенный забой одной головы скота из хлева на свежее мясо и шкуры.
            </p>
            <button
              type="button"
              tabIndex={-1}
              data-testid="emergency-slaughter-btn"
              disabled={totalLivestock <= 0}
              onClick={() => {
                const res = slaughterEmergencyLivestockAction();
                setFeedback(res.ok ? 'Скот забит — свежее мясо добавлено в амбар' : (res.reason ?? 'Нет скота'));
              }}
              className="btn-iron min-h-[34px] px-3 text-[11px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Забить скот на мясо
            </button>
            {totalLivestock <= 0 && (
              <p className="text-[10px] text-[#a99878]">В хлеву нет скота для забоя</p>
            )}
          </div>

          {/* 3. Emergency buy */}
          <div className="inset-slot p-2.5 space-y-1.5">
            <div className="font-semibold text-[#f0e2c6]">3. Срочная закупка провизии у соседей</div>
            <p className="text-[11px] text-[#baa684] leading-snug">
              За {EMERGENCY_FOOD_BUY_COST_PF} пф. доставляет +{EMERGENCY_FOOD_BUY_GAIN_KG} кг еды (40 кг солёного мяса + 40 кг зерна). Перезарядка 15 дн.
            </p>
            <button
              type="button"
              tabIndex={-1}
              data-testid="emergency-buy-food-btn"
              disabled={!buyStatus.ok}
              onClick={() => {
                const res = buyEmergencyFoodAction();
                setFeedback(res.ok ? 'Закуплено +80 кг еды (40 кг солёного мяса + 40 кг зерна)' : (res.reason ?? 'Недоступно'));
              }}
              className="btn-iron btn-iron-verdant min-h-[34px] px-3 text-[11px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Купить +80 кг еды (−{EMERGENCY_FOOD_BUY_COST_PF} пф.)
            </button>
            {!buyStatus.ok && buyStatus.reason && (
              <p className="text-[10px] text-[#e6846e]">{buyStatus.reason}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
