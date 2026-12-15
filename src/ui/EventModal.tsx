import { useState } from 'react';
import { HISTORICAL_EVENTS_CONFIG } from '../data/eventsConfig';
import { SEASON_PALETTES } from '../data/worldConfig';
import { useGameStore } from '../store/gameStore';

export function EventModal() {
  const settlement = useGameStore((s) => s.settlement);
  const resolveHistoricalEvent = useGameStore((s) => s.resolveHistoricalEvent);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const active = settlement.activeEvent;
  if (!active || settlement.activeRaid) return null;

  const def = HISTORICAL_EVENTS_CONFIG[active.eventId];
  const seasonLabel = SEASON_PALETTES[active.season].label;
  const pfennigs = Math.round(settlement.resources.pfennigs);
  const aleLiters = Math.round(settlement.resources.ale);

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090604]/82 p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={def.title}
      data-testid="historical-event-modal"
    >
      <div className="w-full max-w-lg max-h-[90dvh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden shadow-[0_16px_42px_rgba(0,0,0,0.88)]">
        <div className="panel-wood-header px-4 py-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#d7ad5c]">
              Событие Саксонии · {seasonLabel}, день {active.triggeredDay}
            </span>
            <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-[2px] border border-[#7c5d2c] bg-[#241a0f] text-[#f0cf88]">
              Автопауза
            </span>
          </div>
          <h2 className="font-display text-sm sm:text-base font-bold text-[#f4e5c8] mt-1 leading-tight">
            {def.title}
          </h2>
          <p className="text-[11px] text-[#c89b4b]">{def.subtitle}</p>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-3.5 sm:p-4 space-y-3">
          <p className="inset-slot p-3 text-xs sm:text-[13px] text-[#e8dcc4] leading-relaxed">
            {def.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-[#baa98a] px-0.5">
            <span>Казна: {pfennigs} пф.</span>
            <span>Эль: {aleLiters} л</span>
            <span>Жителей: {settlement.villagers.length}</span>
          </div>

          {errorMsg && (
            <div
              className="inset-slot !border-[#9d4336] bg-[#2a1412] px-2.5 py-1.5 text-xs text-[#f0a497]"
              data-testid="event-error-msg"
            >
              {errorMsg}
            </div>
          )}

          <div className="space-y-2">
            {def.choices.map((choice) => {
              const needsMoney = choice.minPfennigs !== undefined && settlement.resources.pfennigs < choice.minPfennigs;
              const toneClass =
                choice.tone === 'crimson'
                  ? 'btn-iron-crimson'
                  : choice.tone === 'verdant'
                    ? 'btn-iron-verdant'
                    : choice.tone === 'gold'
                      ? 'btn-iron-active'
                      : '';

              return (
                <button
                  key={choice.id}
                  type="button"
                  tabIndex={-1}
                  disabled={needsMoney}
                  data-testid={`event-choice-${choice.id}`}
                  onClick={(e) => {
                    const res = resolveHistoricalEvent(choice.id);
                    if (!res.ok) setErrorMsg(res.reason ?? 'Невозможно выполнить выбор');
                    else setErrorMsg(null);
                    e.currentTarget.blur();
                  }}
                  className={`btn-iron w-full px-3 py-2.5 text-left flex flex-col gap-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${toneClass}`}
                >
                  <span className="font-display text-xs sm:text-[13px] font-bold text-[#f6ebd3]">
                    {choice.label}
                  </span>
                  <span className="text-[11px] text-[#d6c8ad] leading-snug">
                    {choice.effectSummary}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
