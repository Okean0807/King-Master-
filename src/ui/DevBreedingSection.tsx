import { useGameStore } from '../store/gameStore';

interface DevBreedingSectionProps {
  readonly onFeedback: (msg: string) => void;
}

export function DevBreedingSection({ onFeedback }: DevBreedingSectionProps) {
  const devAddBreedingPairs = useGameStore((s) => s.devAddBreedingPairs);
  const devBreedAndTrainSeason = useGameStore((s) => s.devBreedAndTrainSeason);

  return (
    <section className="space-y-1.5">
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#9ec784]">
        Разведение животных (v0.8.1)
      </h3>
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-add-breeding-pairs"
          onClick={(e) => {
            const r = devAddBreedingPairs();
            onFeedback(r.ok ? `Добавлено +${r.added} племенных лошадей/собак` : (r.reason ?? 'Нет мест'));
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-verdant min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          +Пара племенных лошадей и собак
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-breed-season"
          onClick={(e) => {
            devBreedAndTrainSeason();
            onFeedback('Промотан 1 сезон роста, приплода и выездки');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-active min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          Тест: приплод и выездка (+1 сезон роста)
        </button>
      </div>
    </section>
  );
}
