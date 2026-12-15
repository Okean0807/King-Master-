import { useState } from 'react';
import {
  DEEP_TRADE_RULES,
  RARE_GOODS_CONFIG,
  RARE_GOOD_ORDER,
  TRADE_CONTRACTS_CONFIG,
  TRADE_CONTRACT_ORDER,
} from '../data/deepTradeConfig';
import { getDeepTradeState } from '../sim/deepTrade';
import { useGameStore } from '../store/gameStore';

export function TradeFairsTab() {
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const buyMarktrecht = useGameStore((s) => s.buyMarktrecht);
  const buyFairRareGood = useGameStore((s) => s.buyFairRareGood);
  const toggleTradeContract = useGameStore((s) => s.toggleTradeContract);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const dt = getDeepTradeState(settlement);
  const fair = dt.activeFair;
  const nextFairDay =
    calendar.dayOfYear <= DEEP_TRADE_RULES.fairSummerStartDay
      ? DEEP_TRADE_RULES.fairSummerStartDay
      : calendar.dayOfYear <= DEEP_TRADE_RULES.fairAutumnStartDay
        ? DEEP_TRADE_RULES.fairAutumnStartDay
        : DEEP_TRADE_RULES.fairSummerStartDay + 180;
  const daysToFair = Math.max(0, nextFairDay - calendar.dayOfYear);

  const run = (res: { ok: boolean; reason?: string; summary?: string }) => {
    setFeedback({ ok: res.ok, text: res.ok ? (res.summary ?? 'Выполнено') : (res.reason ?? 'Недоступно') });
  };

  return (
    <div className="p-2.5 space-y-2.5 text-xs" data-testid="trade-fairs-tab">
      {feedback && (
        <div className={`inset-slot px-2 py-1 text-[11px] ${feedback.ok ? '!border-[#6f9e4c] text-[#c7e8ad]' : '!border-[#9c3e34] text-[#f4b9b1]'}`}>
          {feedback.text}
        </div>
      )}

      {/* 1. Marktrecht Charter */}
      <div className="inset-slot p-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold text-[#f0cf88]">Право рынка (Marktrecht)</span>
          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px] ${dt.hasMarktrecht ? 'bg-[#1e351a] text-[#a9e89a]' : 'bg-[#2a2118] text-[#baa98a]'}`}>
            {dt.hasMarktrecht ? 'Грамота выдана' : 'Нет грамоты'}
          </span>
        </div>
        {!dt.hasMarktrecht ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <button
              type="button" data-testid="buy-marktrecht-duke"
              onClick={() => run(buyMarktrecht('duke'))}
              className="btn-iron p-1.5 text-left cursor-pointer"
            >
              <div className="font-semibold">У герцога ({DEEP_TRADE_RULES.marktrechtDukeCostPf} пф.)</div>
              <div className="text-[10px] text-[#baa98a]">Тир ≥ 2, Престиж ≥ {DEEP_TRADE_RULES.marktrechtDukeMinPrestige}</div>
            </button>
            <button
              type="button" data-testid="buy-marktrecht-bishop"
              onClick={() => run(buyMarktrecht('bishop'))}
              className="btn-iron p-1.5 text-left cursor-pointer"
            >
              <div className="font-semibold">У епископа ({DEEP_TRADE_RULES.marktrechtBishopCostPf} пф.)</div>
              <div className="text-[10px] text-[#baa98a]">Тир ≥ 2, Благочестие ≥ {DEEP_TRADE_RULES.marktrechtBishopMinPiety}</div>
            </button>
          </div>
        ) : (
          <p className="text-[11px] text-[#cbb892]">
            {fair?.active
              ? `${fair.seasonLabel} (Jahrmarkt) идёт! Осталось ${fair.daysRemaining} дн. · Пошлина +${fair.tollCollectedPf} пф.`
              : `Следующая ярмарка (Jahrmarkt) через ${daysToFair} дн. (середина Лета/Осени, груз ×3, пошлина 25–80 пф.).`}
          </p>
        )}
      </div>

      {/* 2. Rare Goods at Active Fair */}
      {fair?.active && (
        <div className="inset-slot p-2.5 space-y-1.5">
          <div className="text-[10px] font-display font-bold uppercase text-[#e6c16a]">
            Редкие товары ярмарки (Jahrmarkt)
          </div>
          {RARE_GOOD_ORDER.map((id) => {
            const cfg = RARE_GOODS_CONFIG[id];
            const left = fair.rareStock[id] ?? 0;
            return (
              <div key={id} className="flex items-center justify-between gap-2 bg-black/25 px-2 py-1 rounded-[2px]">
                <div className="min-w-0">
                  <div className="font-semibold text-[#f3e3bd] truncate">{cfg.label} ({left} {cfg.unit})</div>
                  <div className="text-[10px] text-[#a99878] truncate">{cfg.effectSummary}</div>
                </div>
                <button
                  type="button" data-testid={`fair-buy-${id}`}
                  disabled={left <= 0}
                  onClick={() => run(buyFairRareGood(id))}
                  className="btn-iron btn-iron-active px-2 py-1 text-[10px] font-mono-num shrink-0 cursor-pointer disabled:opacity-45"
                >
                  {cfg.basePricePf} пф.
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Tier 4-5 Long-Term Contracts */}
      <div className="inset-slot p-2.5 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-display font-bold uppercase text-[#c89b4b]">
            Сезонные контракты (Тир 4–5)
          </span>
          <span className="text-[10px] font-mono-num text-[#baa98a]">
            {dt.activeContracts.length}/{DEEP_TRADE_RULES.maxActiveContracts} актив.
          </span>
        </div>
        {TRADE_CONTRACT_ORDER.map((id) => {
          const cfg = TRADE_CONTRACTS_CONFIG[id];
          const active = dt.activeContracts.includes(id);
          return (
            <div key={id} className="flex items-center justify-between gap-2 bg-black/20 px-2 py-1 rounded-[2px]">
              <div className="min-w-0">
                <div className="font-semibold text-[#e8dcc4] truncate">{cfg.title}</div>
                <div className="text-[10px] text-[#a99878] truncate">{cfg.summary}</div>
              </div>
              <button
                type="button" data-testid={`contract-toggle-${id}`}
                onClick={() => run(toggleTradeContract(id))}
                className={`btn-iron px-2 py-1 text-[10px] shrink-0 cursor-pointer ${active ? 'btn-iron-verdant' : ''}`}
              >
                {active ? 'Активен' : 'Заключить'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
