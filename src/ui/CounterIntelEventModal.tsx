import { SAXONY_FACTIONS } from '../data/saxonyMapConfig';
import { useGameStore } from '../store/gameStore';

export function CounterIntelEventModal() {
  const pending = useGameStore((s) => s.settlement.counterIntel?.pendingSpyEvent);
  const resolveChoice = useGameStore((s) => s.resolveCounterIntelChoiceAction);

  if (!pending) return null;

  const faction = SAXONY_FACTIONS[pending.faction];

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/80 p-3" data-testid="counter-intel-modal">
      <div className="panel-wood frame-iron w-full max-w-md rounded-md p-3.5 flex flex-col gap-3 text-xs text-[#efe2c4]">
        <div className="border-b border-[#5b442b] pb-2">
          <div className="font-serif font-bold text-base text-[#f5d98e]">Пойман вражеский лазутчик!</div>
          <div className="text-[11px] text-[#c7b38e] mt-0.5">
            Стража схватила соглядатая у ворот поселения.
          </div>
        </div>

        <div className="bg-[#1b140d]/85 border border-[#4a3723] rounded p-2.5 flex flex-col gap-1">
          <div><span className="text-[#baa684]">Имя:</span> <span className="font-semibold text-[#f3d485]">{pending.spyName}</span></div>
          <div><span className="text-[#baa684]">Наниматель:</span> {pending.sourceNodeName} ({faction.label})</div>
        </div>

        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            data-testid="ci-choice-interrogate"
            onClick={() => resolveChoice('interrogate')}
            className="btn-iron px-3 py-2 text-left cursor-pointer flex flex-col gap-0.5"
          >
            <span className="font-semibold text-[#9de3ab]">Допросить и узнать планы соседа</span>
            <span className="text-[10px] text-[#cbb892]">Раскрывает {pending.sourceNodeName} и окрестности до точных данных на 30 дн.</span>
          </button>

          <button
            type="button"
            data-testid="ci-choice-prisoner"
            onClick={() => resolveChoice('prisoner')}
            className="btn-iron px-3 py-2 text-left cursor-pointer flex flex-col gap-0.5"
          >
            <span className="font-semibold text-[#f3d485]">Бросить в темницу (в Пленные)</span>
            <span className="text-[10px] text-[#cbb892]">Шпион попадает во вкладку «Пленные» (выкуп, кнехт или вербовка).</span>
          </button>

          <button
            type="button"
            data-testid="ci-choice-execute"
            onClick={() => resolveChoice('execute')}
            className="btn-iron px-3 py-2 text-left cursor-pointer flex flex-col gap-0.5"
          >
            <span className="font-semibold text-[#e6927f]">Казнить у ворот</span>
            <span className="text-[10px] text-[#cbb892]">+10 Престижа, но отношения с {pending.sourceNodeName} упадут на −15.</span>
          </button>
        </div>
      </div>
    </div>
  );
}
