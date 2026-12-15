import { useState } from 'react';
import { getDeepTradeState } from '../sim/deepTrade';
import { useGameStore } from '../store/gameStore';

export function TradeEscortTab() {
  const settlement = useGameStore((s) => s.settlement);
  const acceptCaravanEscort = useGameStore((s) => s.acceptCaravanEscort);
  const declineCaravanEscort = useGameStore((s) => s.declineCaravanEscort);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const dt = getDeepTradeState(settlement);
  const offer = dt.activeEscortOffer;
  const mission = dt.activeEscortMission;

  const run = (res: { ok: boolean; reason?: string; summary?: string }) => {
    setFeedback({ ok: res.ok, text: res.ok ? (res.summary ?? 'Готово') : (res.reason ?? 'Недоступно') });
  };

  return (
    <div className="p-2.5 space-y-2.5 text-xs" data-testid="trade-escort-tab">
      {feedback && (
        <div className={`inset-slot px-2 py-1 text-[11px] ${feedback.ok ? '!border-[#6f9e4c] text-[#c7e8ad]' : '!border-[#9c3e34] text-[#f4b9b1]'}`}>
          {feedback.text}
        </div>
      )}

      <div className="inset-slot p-2.5 flex items-center justify-between gap-2">
        <div>
          <div className="font-display font-bold text-[#f0cf88]">Торговая репутация</div>
          <div className="text-[10px] text-[#baa98a]">
            Тракты: {dt.roadUnsafe ? 'Опасны (−40% обозов, +20% наценка)' : 'Безопасны'}
          </div>
        </div>
        <span className="font-mono-num text-sm font-bold text-[#e6c16a]" data-testid="trade-reputation-value">
          {dt.tradeReputation}/100
        </span>
      </div>

      {mission && (
        <div className="inset-slot p-2.5 bg-[#1b2416] !border-[#5f8c46] space-y-1">
          <div className="font-semibold text-[#c7e8ad]">Конвой в пути → {mission.targetName}</div>
          <div className="text-[11px] text-[#b4cfa6] font-mono-num">
            Бойцов: {mission.fighterIds.length} · Осталось: {mission.daysRemaining} дн. · Награда: {mission.rewardPf} пф.
          </div>
        </div>
      )}

      {offer ? (
        <div className="inset-slot p-2.5 space-y-2">
          <div className="font-display font-bold text-[#f3dfb0]">Запрос Geleitrecht: караван в {offer.targetName}</div>
          <p className="text-[11px] text-[#cbb892]">
            Требуется {offer.requiredFighters} бойцов дружины/наёмников на {offer.durationDays} дн. Награда: <strong>{offer.rewardPf} пф.</strong> и +8 репутации.
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button" data-testid="escort-accept-btn"
              onClick={() => run(acceptCaravanEscort())}
              className="btn-iron btn-iron-verdant py-1.5 px-2 text-[11px] font-semibold cursor-pointer"
            >
              Выделить охрану
            </button>
            <button
              type="button" data-testid="escort-decline-btn"
              onClick={() => run(declineCaravanEscort())}
              className="btn-iron btn-iron-crimson py-1.5 px-2 text-[11px] font-semibold cursor-pointer"
            >
              Отказать (−10 реп.)
            </button>
          </div>
        </div>
      ) : (
        !mission && (
          <div className="inset-slot p-2.5 text-[11px] text-[#baa98a]">
            Активных запросов на конвой (Geleitrecht) нет. Караваны просят охрану раз в 12–18 дней.
          </div>
        )
      )}
    </div>
  );
}
