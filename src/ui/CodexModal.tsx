import { useState } from 'react';
import { CODEX_ENTRIES, INITIAL_UNLOCKED_CODEX_IDS } from '../data/codexConfig';
import { useGameStore } from '../store/gameStore';

export function CodexModal({
  open,
  onClose,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(CODEX_ENTRIES[0].id);
  const phase = useGameStore((s) => s.phase);
  const unlockedIds = useGameStore((s) => s.settlement.unlockedCodexIds);

  if (!open) return null;

  const unlockedSet = new Set(
    phase === 'playing' ? (unlockedIds ?? INITIAL_UNLOCKED_CODEX_IDS) : CODEX_ENTRIES.map((e) => e.id),
  );
  const entry = CODEX_ENTRIES.find((e) => e.id === selectedId) ?? CODEX_ENTRIES[0];

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/80 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      data-testid="codex-modal"
    >
      <div className="surface-parchment w-full max-w-3xl max-h-[88dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#8a6a42]/40 shrink-0">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#2a1c12]">
              Кодекс Саксонии
            </h2>
            <p className="text-[11px] sm:text-xs text-[#5d4327]">
              Историческая энциклопедия быта, права и войны IX–XI вв. ({unlockedSet.size}/{CODEX_ENTRIES.length})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="codex-close-btn"
            className="btn-wax-seal min-w-[34px] min-h-[34px] px-2.5 text-sm font-bold cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          <nav
            className="sm:w-56 border-b sm:border-b-0 sm:border-r border-[#8a6a42]/35 p-2 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-y-auto shrink-0"
            aria-label="Главы Кодекса"
          >
            {CODEX_ENTRIES.map((item, idx) => {
              const isUnlocked = unlockedSet.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`codex-entry-${item.id}`}
                  onClick={() => setSelectedId(item.id)}
                  className={`text-left px-2.5 py-1.5 rounded-[2px] text-xs whitespace-nowrap sm:whitespace-normal cursor-pointer transition-colors ${
                    item.id === entry.id
                      ? 'bg-[#6b4d2b] text-[#f9edd4] font-semibold'
                      : 'hover:bg-[#6b4d2b]/15 text-[#3b2817]'
                  } ${isUnlocked ? '' : 'opacity-65'}`}
                >
                  {idx + 1}. {isUnlocked ? '' : '🔒 '}{item.title}
                </button>
              );
            })}
          </nav>

          <article className="flex-1 p-4 overflow-y-auto space-y-3 text-sm leading-relaxed text-[#2a1c12] font-prose">
            <div className="border-b border-[#8a6a42]/35 pb-2">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[#7b281e]">
                {entry.eraNote} · {entry.historicalTerm}
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#2a1c12] mt-0.5">
                {entry.title}
              </h3>
            </div>

            {entry.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}

            <div className="parchment-slot p-2.5 text-xs text-[#3b2817]">
              <strong className="text-[#7b281e]">Совет правителю:</strong> {entry.gameplayTip}
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
