import { useState } from 'react';
import { CODEX_ENTRIES } from '../data/codexConfig';
import { formatGameDate } from '../sim/calendar';
import { useGameStore } from '../store/gameStore';
import { AchievementsTab } from './AchievementsTab';

export function ChronicleHubModal({
  open,
  onClose,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const [tab, setTab] = useState<'chronicle' | 'achievements' | 'codex'>('chronicle');
  const [codexId, setCodexId] = useState<string>(CODEX_ENTRIES[0].id);

  if (!open) return null;

  const chronicle = settlement.dynasty?.chronicle ?? [];
  const codexEntry = CODEX_ENTRIES.find((c) => c.id === codexId) ?? CODEX_ENTRIES[0];

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/80 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      data-testid="chronicle-hub-modal"
    >
      <div className="surface-parchment w-full max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#8a6a42]/40 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-[#2a1c12]">Хроника и Кодекс Саксонии</h2>
            <p className="text-[11px] text-[#5d4327]">
              {formatGameDate(calendar.totalDaysElapsed, settlement.startYear ?? 919)} · {settlement.dynasty?.houseName ?? 'Ваш род'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="chronicle-hub-close"
            className="btn-wax-seal min-w-[34px] min-h-[34px] px-2.5 text-sm font-bold cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-[#8a6a42]/35 bg-[#d5c199]/60 shrink-0">
          <button
            type="button"
            data-testid="chronicle-tab-log"
            onClick={() => setTab('chronicle')}
            className={`px-2.5 py-1 text-xs rounded-[2px] cursor-pointer ${tab === 'chronicle' ? 'bg-[#6b4d2b] text-[#f9edd4] font-semibold' : 'text-[#3b2817] hover:bg-[#6b4d2b]/15'}`}
          >
            Летопись ({chronicle.length})
          </button>
          <button
            type="button"
            data-testid="chronicle-tab-achievements"
            onClick={() => setTab('achievements')}
            className={`px-2.5 py-1 text-xs rounded-[2px] cursor-pointer ${tab === 'achievements' ? 'bg-[#6b4d2b] text-[#f9edd4] font-semibold' : 'text-[#3b2817] hover:bg-[#6b4d2b]/15'}`}
          >
            Вехи и Достижения
          </button>
          <button
            type="button"
            data-testid="chronicle-tab-codex"
            onClick={() => setTab('codex')}
            className={`px-2.5 py-1 text-xs rounded-[2px] cursor-pointer ${tab === 'codex' ? 'bg-[#6b4d2b] text-[#f9edd4] font-semibold' : 'text-[#3b2817] hover:bg-[#6b4d2b]/15'}`}
          >
            Кодекс Саксонии
          </button>
        </div>

        <div className="p-3.5 overflow-y-auto flex-1 font-prose text-xs sm:text-sm text-[#2a1c12]">
          {tab === 'chronicle' && (
            <div className="space-y-1.5">
              {chronicle.length === 0 ? (
                <p className="text-[#5d4327] italic">Летопись рода ещё чиста.</p>
              ) : (
                chronicle.slice(0, 40).map((entry) => (
                  <div key={entry.id} className="parchment-slot px-2.5 py-1.5">
                    <div className="text-[10px] font-semibold text-[#7b281e]">
                      Год {entry.year}, день {entry.day}
                    </div>
                    <div>{entry.text}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="bg-[#231911] text-[#efe2c4] rounded p-2">
              <AchievementsTab settlement={settlement} />
            </div>
          )}

          {tab === 'codex' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1">
                {CODEX_ENTRIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCodexId(c.id)}
                    className={`px-2 py-1 text-[11px] rounded-[2px] cursor-pointer ${
                      c.id === codexEntry.id ? 'bg-[#6b4d2b] text-[#f9edd4] font-semibold' : 'parchment-slot text-[#3b2817]'
                    }`}
                  >
                    {c.title}
                  </button>
                ))}
              </div>
              <div className="parchment-slot p-3 space-y-2">
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[#7b281e]">
                  {codexEntry.eraNote} · {codexEntry.historicalTerm}
                </div>
                <h3 className="font-display text-lg font-bold text-[#2a1c12]">{codexEntry.title}</h3>
                {codexEntry.paragraphs.map((p, i) => (
                  <p key={i} className="leading-relaxed">{p}</p>
                ))}
                <div className="text-xs text-[#5d4327] border-t border-[#8a6a42]/30 pt-1.5">
                  <strong>Совет:</strong> {codexEntry.gameplayTip}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
