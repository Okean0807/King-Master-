import { useGameStore } from '../store/gameStore';

export function DevLivingWorldSection({
  onFeedback,
}: {
  readonly onFeedback: (msg: string) => void;
}) {
  const devTriggerStoryArc = useGameStore((s) => s.devTriggerStoryArc);
  const devTriggerMapRite = useGameStore((s) => s.devTriggerMapRite);
  const devAddGravestone = useGameStore((s) => s.devAddGravestone);
  const devFulfillRandomDream = useGameStore((s) => s.devFulfillRandomDream);

  return (
    <section className="space-y-1.5">
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#f3d18d]">
        Душа города и арки (v2.4.0)
      </h3>
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-trigger-story-arc"
          onClick={(e) => {
            devTriggerStoryArc();
            onFeedback('Запущена 3-шаговая сюжетная арка с жителями');
            e.currentTarget.blur();
          }}
          className="btn-heraldic min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          Запустить сюжетную арку
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-trigger-map-rite"
          onClick={(e) => {
            devTriggerMapRite();
            onFeedback('На карте развёрнуты ярмарочные шатры и свадебный стол');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-verdant min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          Устроить ярмарку / свадебный пир
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-add-gravestone"
          onClick={(e) => {
            devAddGravestone();
            onFeedback('Добавлен памятник на кладбище у околицы');
            e.currentTarget.blur();
          }}
          className="btn-iron min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          Добавить памятник на кладбище
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-fulfill-dream"
          onClick={(e) => {
            devFulfillRandomDream();
            onFeedback('Мечта жителя исполнена (+15 Настроя и навык)');
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-active min-h-[34px] px-2 text-[11px] font-semibold cursor-pointer"
        >
          Исполнить мечту случайного жителя
        </button>
      </div>
    </section>
  );
}
