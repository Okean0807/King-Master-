import { useGameStore } from '../store/gameStore';

export function DevCourtSection({ onFeedback }: { readonly onFeedback: (t: string) => void }) {
  const devStartAiWarAction = useGameStore((s) => s.devStartAiWarAction);
  const devTriggerNobleVisitAction = useGameStore((s) => s.devTriggerNobleVisitAction);
  const devTriggerBendKneeAction = useGameStore((s) => s.devTriggerBendKneeAction);
  const closeDevPanel = useGameStore((s) => s.toggleDevPanel);

  return (
    <div className="bg-[#18120c] border border-[#4a3723] rounded p-2 flex flex-col gap-1.5">
      <div className="text-[11px] font-semibold text-[#d7ba78]">Двор, Войны ИИ и Вассалитет (v0.9.3)</div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-testid="dev-start-ai-war"
          onClick={() => {
            devStartAiWarAction();
            onFeedback('Запущена война между ИИ-соседями');
          }}
          className="btn-iron px-2 py-1 text-[11px] cursor-pointer"
        >
          Начать войну ИИ-соседей
        </button>
        <button
          type="button"
          data-testid="dev-trigger-noble-visit"
          onClick={() => {
            devTriggerNobleVisitAction();
            closeDevPanel();
          }}
          className="btn-iron px-2 py-1 text-[11px] cursor-pointer"
        >
          Вызвать визит знати
        </button>
        <button
          type="button"
          data-testid="dev-trigger-bend-knee"
          onClick={() => {
            devTriggerBendKneeAction();
            closeDevPanel();
          }}
          className="btn-iron btn-iron-crimson px-2 py-1 text-[11px] cursor-pointer"
        >
          Тест: «Склонить голову» (вассализация)
        </button>
      </div>
    </div>
  );
}
