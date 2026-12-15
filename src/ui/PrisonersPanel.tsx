import { useState } from 'react';
import { FACTION_LABELS_SHORT, PRISONER_RULES } from '../data/expeditionBattleConfig';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';

interface PrisonersPanelProps {
  readonly settlement: SettlementState;
  readonly onNotice: (msg: string | null) => void;
}

export function PrisonersPanel({ settlement, onNotice }: PrisonersPanelProps) {
  const calendar = useGameStore((s) => s.calendar);
  const ransomPrisoner = useGameStore((s) => s.ransomPrisoner);
  const enslavePrisoner = useGameStore((s) => s.enslavePrisoner);
  const recruitPrisoner = useGameStore((s) => s.recruitPrisoner);
  const releaseOrSellPrisoner = useGameStore((s) => s.releaseOrSellPrisoner);
  const [lastMsg, setLastMsg] = useState<string | null>(null);

  const prisoners = settlement.prisoners ?? [];
  const dayNum = calendar.totalDaysElapsed + 1;

  const act = (res: { ok: boolean; reason?: string; summary?: string }) => {
    const msg = res.ok ? (res.summary ?? 'Выполнено') : (res.reason ?? 'Действие недоступно');
    setLastMsg(msg);
    onNotice(msg);
  };

  if (prisoners.length === 0) {
    return (
      <div className="inset-slot p-3 text-xs text-[#baa98a]" data-testid="prisoners-empty">
        Пленных пока нет. Захватывайте врагов в тактических боях дома или в походах.
      </div>
    );
  }

  return (
    <div className="space-y-2 text-xs" data-testid="prisoners-panel">
      {lastMsg && (
        <div className="inset-slot px-2 py-1 text-[11px] text-[#f0d9a3] bg-[#241b11]">{lastMsg}</div>
      )}
      {prisoners.map((p) => {
        const daysHeld = Math.max(0, dayNum - p.capturedDay);
        const freeRecruit =
          (settlement.dynasty?.prestige ?? 0) >= PRISONER_RULES.recruitPrestigeFreeThreshold ||
          daysHeld >= PRISONER_RULES.recruitDaysFreeThreshold;
        const recruitCost = freeRecruit ? 0 : p.isNoble ? PRISONER_RULES.recruitCostNoblePf : PRISONER_RULES.recruitCostCommonPf;
        return (
          <div key={p.id} className="inset-slot p-2 space-y-1.5" data-testid={`prisoner-card-${p.id}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-display font-bold text-[#f0e2c6]">{p.name}</span>
                {p.isNoble && (
                  <span className="ml-1.5 px-1 py-0.5 rounded-[2px] bg-[#4b3518] border border-[#c89b4b] text-[9px] text-[#f5d98e]">
                    Знатный
                  </span>
                )}
                <div className="text-[10px] text-[#baa98a]">
                  {FACTION_LABELS_SHORT[p.faction]} · Бой {p.combatSkill} · Плен {daysHeld} дн. ({p.sourceNodeName})
                </div>
              </div>
              <span className="font-mono-num text-[11px] text-[#d7ad5c] shrink-0">Выкуп ~{p.estimatedRansomPf} пф.</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
              <button
                type="button" data-testid={`pris-ransom-${p.id}`}
                onClick={() => act(ransomPrisoner(p.id))}
                className="btn-iron btn-iron-active py-1 px-1.5 text-[10px] font-semibold cursor-pointer"
              >
                Выкуп (+{p.estimatedRansomPf}п)
              </button>
              <button
                type="button" data-testid={`pris-knecht-${p.id}`}
                onClick={() => act(enslavePrisoner(p.id))}
                className="btn-iron py-1 px-1.5 text-[10px] font-semibold cursor-pointer"
              >
                В кнехты
              </button>
              <button
                type="button" data-testid={`pris-recruit-${p.id}`}
                onClick={() => act(recruitPrisoner(p.id))}
                className="btn-iron btn-iron-verdant py-1 px-1.5 text-[10px] font-semibold cursor-pointer"
              >
                В дружину ({recruitCost > 0 ? `${recruitCost}п` : 'беспл.'})
              </button>
              <button
                type="button" data-testid={`pris-mercy-${p.id}`}
                onClick={() => act(releaseOrSellPrisoner(p.id, 'mercy'))}
                className="btn-iron py-1 px-1.5 text-[10px] font-semibold cursor-pointer"
              >
                Отпустить (+Благоч.)
              </button>
              <button
                type="button" data-testid={`pris-market-${p.id}`}
                onClick={() => act(releaseOrSellPrisoner(p.id, 'market'))}
                className="col-span-2 sm:col-span-4 btn-iron btn-iron-crimson py-1 px-1.5 text-[10px] font-semibold cursor-pointer"
              >
                Продать на торге (+{p.isNoble ? PRISONER_RULES.marketSaleNoblePf : PRISONER_RULES.marketSaleCommonPf} пф.)
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
