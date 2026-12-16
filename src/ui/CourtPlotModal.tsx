import { COURT_PLOT_DECISIONS, INTRIGUE_RULES } from '../data/intrigueConfig';
import { useGameStore } from '../store/gameStore';

export function CourtPlotModal() {
  const settlement = useGameStore((s) => s.settlement);
  const resolveCourtPlotAction = useGameStore((s) => s.resolveCourtPlotAction);

  const plot = settlement.courtIntrigue?.activePlot;
  if (!plot) return null;

  const pf = settlement.resources.pfennigs;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090604]/85 p-3"
      role="dialog"
      aria-modal="true"
      data-testid="court-plot-modal"
    >
      <div className="w-full max-w-md panel-wood frame-iron frame-iron-rivets p-4 space-y-3 text-xs text-[#e8dcc4]">
        <div className="border-b border-[#5b442b] pb-2">
          <div className="text-[10px] uppercase tracking-wider font-bold text-[#f28b78]">
            {plot.discovered ? 'Тайная стража раскрыла заговор' : 'Придворный заговор'}
          </div>
          <h2 className="font-display text-base font-bold text-[#f5d98e] mt-0.5">
            {plot.title} — {plot.plotterName}
          </h2>
        </div>

        <p className="text-[#d9c8a3] leading-relaxed">{plot.description}</p>

        <div className="space-y-1.5 pt-1">
          {COURT_PLOT_DECISIONS.map((d) => {
            const disabled = d.id === 'hush_bribe' && pf < INTRIGUE_RULES.hushCostPf;
            return (
              <button
                key={d.id}
                type="button"
                data-testid={`court-plot-decision-${d.id}`}
                disabled={disabled}
                onClick={() => resolveCourtPlotAction(d.id)}
                className="btn-iron w-full text-left px-3 py-2 flex flex-col gap-0.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span className="font-semibold text-[#f5e3b8]">{d.label}</span>
                <span className="text-[10px] text-[#baa684]">{d.summary}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
