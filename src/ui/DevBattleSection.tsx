import { useGameStore } from '../store/gameStore';

interface DevBattleSectionProps {
  readonly onFeedback: (text: string) => void;
}

export function DevBattleSection({ onFeedback }: DevBattleSectionProps) {
  const devStartTestExpeditionBattle = useGameStore((s) => s.devStartTestExpeditionBattle);
  const devAddTestPrisoners = useGameStore((s) => s.devAddTestPrisoners);

  return (
    <section className="space-y-1.5">
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#e57e6a]">
        Тактические бои и пленные (v0.9.1)
      </h3>
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button" tabIndex={-1} data-testid="dev-test-expedition-battle"
          onClick={(e) => {
            devStartTestExpeditionBattle();
            onFeedback('Запущен тактический бой в походе (лагерь разбойников)');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-crimson min-h-[34px] px-2 text-[10px] font-semibold cursor-pointer"
        >
          Тест: тактический бой в походе (лагерь разбойников)
        </button>
        <button
          type="button" tabIndex={-1} data-testid="dev-add-prisoners"
          onClick={(e) => {
            devAddTestPrisoners();
            onFeedback('Добавлено +3 пленника (включая знатного)');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-active min-h-[34px] px-2 text-[10px] font-semibold cursor-pointer"
        >
          +3 пленника (включая знатного)
        </button>
      </div>
    </section>
  );
}
