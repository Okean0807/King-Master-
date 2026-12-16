import { useState } from 'react';
import { DECREES_CONFIG, DECREE_ORDER } from '../sim/decrees';
import { getActiveDecree } from '../sim/decrees';
import { SOCIAL_ESTATE_LABELS, type SocialEstateId } from '../data/villagersConfig';
import { useGameStore } from '../store/gameStore';
import { CourtTab } from './CourtTab';

interface InternalPoliticsModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function InternalPoliticsModal({ open, onClose }: InternalPoliticsModalProps) {
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const enactDecree = useGameStore((s) => s.enactSeasonalDecreeAction);
  const toggleDynastyModal = useGameStore((s) => s.toggleDynastyModal);
  const toggleReligionModal = useGameStore((s) => s.toggleReligionModal);
  const [tab, setTab] = useState<'court' | 'estates'>('court');
  const [msg, setMsg] = useState<string | null>(null);

  if (!open) return null;

  const day = calendar.totalDaysElapsed + 1;
  const activeDecree = getActiveDecree(settlement, day);
  const estateCounts: Record<SocialEstateId, number> = {
    edeling: 0,
    ministerial: 0,
    friling: 0,
    lat: 0,
    knecht: 0,
  };
  for (const v of settlement.villagers) estateCounts[v.estate] += 1;

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/75 p-2 sm:p-4" data-testid="politics-modal">
      <div className="surface-parchment w-full max-w-2xl max-h-[88dvh] rounded-md flex flex-col overflow-hidden text-[#2a1c12] text-xs">
        <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#8a6a42]/40 shrink-0">
          <div>
            <h2 className="font-display font-bold text-sm sm:text-base text-[#2a1c12]">Внутренняя политика</h2>
            <p className="text-[11px] text-[#5d4327]">Ближний круг, сословия и сезонные указы</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => { onClose(); toggleReligionModal(); }} className="btn-iron px-2 py-1 text-[11px] cursor-pointer">Вера</button>
            <button type="button" onClick={() => { onClose(); toggleDynastyModal(); }} className="btn-iron px-2 py-1 text-[11px] cursor-pointer">Род и Древо</button>
            <button type="button" onClick={onClose} className="btn-iron px-2.5 py-1 text-xs cursor-pointer" data-testid="politics-close-btn">×</button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#19120c] border-b border-[#4a3723] shrink-0">
          <button type="button" data-testid="politics-tab-court" onClick={() => setTab('court')} className={`btn-iron px-2.5 py-1 text-xs cursor-pointer ${tab === 'court' ? 'btn-iron-active' : ''}`}>Ближний круг (Двор)</button>
          <button type="button" data-testid="politics-tab-estates" onClick={() => setTab('estates')} className={`btn-iron px-2.5 py-1 text-xs cursor-pointer ${tab === 'estates' ? 'btn-iron-active' : ''}`}>Сословия и Указы</button>
        </div>

        <div className="p-3 overflow-y-auto space-y-2.5">
          {msg && <div className="inset-slot px-2.5 py-1.5 text-[#f3d485]">{msg}</div>}

          {tab === 'court' ? (
            <CourtTab settlement={settlement} onFeedback={setMsg} />
          ) : (
            <div className="space-y-3" data-testid="politics-estates-tab">
              <div className="inset-slot p-2.5 space-y-1.5">
                <div className="font-semibold text-[#f0d89e]">Сословный состав удела</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
                  {(Object.keys(estateCounts) as SocialEstateId[]).map((eid) => (
                    <div key={eid} className="bg-[#1b140d] border border-[#453421] rounded px-2 py-1 flex justify-between">
                      <span>{SOCIAL_ESTATE_LABELS[eid]}</span>
                      <span className="font-mono-num text-[#f5d98e]">{estateCounts[eid]}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="inset-slot p-2.5 space-y-2">
                <div className="font-semibold text-[#f0d89e]">Сезонные указы правителя</div>
                {activeDecree && (
                  <div className="px-2 py-1 rounded bg-[#233d28] border border-[#3e6b46] text-[#9de3ab]" data-testid="active-decree-badge">
                    Действует указ: «{DECREES_CONFIG[activeDecree].label}» (до дн. {settlement.decrees?.activeUntilDay})
                  </div>
                )}
                <div className="grid grid-cols-1 gap-1.5">
                  {DECREE_ORDER.map((did) => {
                    const cfg = DECREES_CONFIG[did];
                    return (
                      <div key={did} className="bg-[#1b140d] border border-[#453421] rounded p-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#f3e3bd]">{cfg.label}</div>
                          <div className="text-[10px] text-[#cbb892]">{cfg.desc}</div>
                        </div>
                        <button
                          type="button"
                          disabled={activeDecree !== null}
                          data-testid={`enact-decree-${did}`}
                          onClick={() => {
                            const r = enactDecree(did);
                            setMsg(r.ok ? `Указ «${cfg.label}» издан!` : (r.reason ?? 'Недоступно'));
                          }}
                          className="btn-iron px-2.5 py-1 text-[11px] disabled:opacity-45 cursor-pointer shrink-0"
                        >
                          Издать
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
