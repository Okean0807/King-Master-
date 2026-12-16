import { useGameStore } from '../store/gameStore';

export function DevIntrigueSection({
  onFeedback,
}: {
  readonly onFeedback: (msg: string) => void;
}) {
  const devAddDucalInfluence = useGameStore((s) => s.devAddDucalInfluence);
  const devTriggerCourtPlot = useGameStore((s) => s.devTriggerCourtPlot);
  const devFormAiAlliance = useGameStore((s) => s.devFormAiAlliance);

  return (
    <section className="space-y-1.5">
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#f3d18d]">
        Интриги и Сейм (v1.3.1)
      </h3>
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-add-influence"
          onClick={(e) => {
            devAddDucalInfluence(40);
            onFeedback('Добавлено +40 Влияния при дворе (Hoftag)');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          +40 Влияния при дворе
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-trigger-court-plot"
          onClick={(e) => {
            devTriggerCourtPlot();
            onFeedback('Запущен придворный заговор советника');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-crimson min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          Запустить заговор советника
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-form-ai-alliance"
          onClick={(e) => {
            devFormAiAlliance();
            onFeedback('Заключён брачный союз между ИИ-домами');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-verdant min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          Заключить брачный союз ИИ
        </button>
      </div>
    </section>
  );
}
