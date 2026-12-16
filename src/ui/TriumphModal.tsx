import { useGameStore } from '../store/gameStore';

export function TriumphModal() {
  const offered = useGameStore((s) => s.settlement.achievements?.triumphOffered);
  const houseName = useGameStore((s) => s.settlement.dynasty?.houseName ?? 'Саксонский');
  const continueAfterTriumph = useGameStore((s) => s.continueAfterTriumphAction);
  const openChronicle = useGameStore((s) => s.openChronicleModal);

  if (!offered) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/82 p-3" data-testid="triumph-modal">
      <div className="panel-wood frame-iron frame-iron-rivets w-full max-w-md rounded-md p-4 flex flex-col gap-3 text-xs text-[#efe2c4]">
        <div className="border-b border-[#6e5232] pb-2 text-center">
          <div className="text-2xl mb-1" aria-hidden="true">🏆</div>
          <h2 className="font-display text-lg font-bold text-[#f5d98e]">Триумф рода {houseName}!</h2>
          <p className="text-[11px] text-[#d6c299] mt-1">
            Ваш удел достиг Тира 5 и возвёл величайший памятник Саксонии. Ваше имя вписано в хроники Империи!
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            data-testid="triumph-continue-btn"
            onClick={continueAfterTriumph}
            className="flex-1 btn-iron btn-iron-verdant py-2 px-3 text-xs font-semibold cursor-pointer"
          >
            Продолжить править
          </button>
          <button
            type="button"
            data-testid="triumph-chronicle-btn"
            onClick={() => {
              continueAfterTriumph();
              openChronicle();
            }}
            className="flex-1 btn-iron btn-iron-active py-2 px-3 text-xs font-semibold cursor-pointer"
          >
            Открыть Итоги
          </button>
        </div>
      </div>
    </div>
  );
}
