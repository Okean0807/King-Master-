import { useGameStore } from '../store/gameStore';

export function BendKneeModal() {
  const offer = useGameStore((s) => s.settlement.playerVassal?.pendingBendKnee);
  const resolveBendKnee = useGameStore((s) => s.resolveBendKneeAction);

  if (!offer) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/85 p-3" data-testid="bend-knee-modal">
      <div className="panel-wood frame-iron w-full max-w-md rounded-md p-3.5 flex flex-col gap-3 text-xs text-[#efe2c4]">
        <div className="border-b border-[#5b442b] pb-2">
          <div className="font-serif font-bold text-base text-[#f5b09a]">Оборона сломлена — Склонить голову?</div>
          <div className="text-[11px] text-[#cbb892] mt-0.5">
            Войско <span className="text-[#f3d485] font-semibold">{offer.overlordName}</span> требует покорности. Вы можете спасти род, принеся вассальную присягу.
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-testid="bk-choice-bend"
            onClick={() => resolveBendKnee('bend')}
            className="btn-iron px-3 py-2 text-left cursor-pointer flex flex-col gap-0.5"
          >
            <span className="font-semibold text-[#f3d485]">Принести присягу (Стать вассалом)</span>
            <span className="text-[10px] text-[#cbb892]">
              Династия и поселение сохраняются, набег прекращается (−25 Престижа, сезонная дань 20% казны, защита сюзерена). Позже можно восстать во вкладке «Двор».
            </span>
          </button>

          <button
            type="button"
            data-testid="bk-choice-fight"
            onClick={() => resolveBendKnee('fight_to_end')}
            className="btn-iron btn-iron-crimson px-3 py-2 text-left cursor-pointer flex flex-col gap-0.5"
          >
            <span className="font-semibold text-[#ffb8ad]">Не склонять голову (Пасть в бою)</span>
            <span className="text-[10px] text-[#e0b8ad]">Завершить кампанию и перейти к Летописи и Итогам рода.</span>
          </button>
        </div>
      </div>
    </div>
  );
}
