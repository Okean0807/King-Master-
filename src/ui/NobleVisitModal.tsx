import { useState } from 'react';
import { NOBLE_VISIT_RULES } from '../data/courtConfig';
import { SAXONY_FACTIONS } from '../data/saxonyMapConfig';
import { useGameStore } from '../store/gameStore';

export function NobleVisitModal() {
  const visit = useGameStore((s) => s.settlement.nobleVisits?.pendingVisit);
  const resources = useGameStore((s) => s.settlement.resources);
  const resolveVisit = useGameStore((s) => s.resolveNobleVisitAction);
  const [includeGift, setIncludeGift] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!visit) return null;

  const faction = SAXONY_FACTIONS[visit.faction];
  const hasGift = resources.frisian_cloth >= NOBLE_VISIT_RULES.feastGiftCloth || resources.furs >= NOBLE_VISIT_RULES.feastGiftFurs;

  const handle = (choice: 'feast' | 'modest' | 'refuse') => {
    const r = resolveVisit(choice, includeGift);
    if (!r.ok) setErr(r.reason ?? 'Недостаточно припасов');
    else setErr(null);
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/80 p-3" data-testid="noble-visit-modal">
      <div className="panel-wood frame-iron w-full max-w-md rounded-md p-3.5 flex flex-col gap-3 text-xs text-[#efe2c4]">
        <div className="border-b border-[#5b442b] pb-2">
          <div className="font-serif font-bold text-base text-[#f5d98e]">Визит знатного гостя</div>
          <div className="text-[11px] text-[#c7b38e] mt-0.5">
            {visit.guestName} ({visit.guestTitle}) прибыл из {visit.sourceNodeName} ({faction.label}).
          </div>
        </div>

        {err && <div className="px-2 py-1 rounded bg-[#3b1c15] border border-[#b44337] text-[#ffb8ad]">{err}</div>}

        {hasGift && (
          <label className="flex items-center gap-2 bg-[#1b140d] border border-[#4a3723] rounded px-2.5 py-1.5 cursor-pointer">
            <input type="checkbox" checked={includeGift} onChange={(e) => setIncludeGift(e.target.checked)} />
            <span>Добавить дар (сукно/пушнина → +28 отн. вместо +20)</span>
          </label>
        )}

        <div className="flex flex-col gap-1.5">
          <button type="button" data-testid="nv-choice-feast" onClick={() => handle('feast')} className="btn-iron px-3 py-2 text-left cursor-pointer flex flex-col gap-0.5">
            <span className="font-semibold text-[#9de3ab]">Пышный пир (30 кг еды + 10 л эля/вина)</span>
            <span className="text-[10px] text-[#cbb892]">+{includeGift && hasGift ? 28 : 20} отношений, +12 Престижа, шанс торгового пакта</span>
          </button>
          <button type="button" data-testid="nv-choice-modest" onClick={() => handle('modest')} className="btn-iron px-3 py-2 text-left cursor-pointer flex flex-col gap-0.5">
            <span className="font-semibold text-[#f3d485]">Скромный приём (15 кг еды)</span>
            <span className="text-[10px] text-[#cbb892]">+6 отношений, +2 Престижа</span>
          </button>
          <button type="button" data-testid="nv-choice-refuse" onClick={() => handle('refuse')} className="btn-iron px-3 py-2 text-left cursor-pointer flex flex-col gap-0.5">
            <span className="font-semibold text-[#e6927f]">Отказать в приёме</span>
            <span className="text-[10px] text-[#cbb892]">−15 отношений с фракцией гостя</span>
          </button>
        </div>
      </div>
    </div>
  );
}
