import { useGameStore } from '../store/gameStore';

export function DevEspionageSection() {
  const devToggleFogAction = useGameStore((s) => s.devToggleFogAction);
  const devFinishSpiesAction = useGameStore((s) => s.devFinishSpiesAction);
  const devCatchEnemySpyAction = useGameStore((s) => s.devCatchEnemySpyAction);
  const closeDevPanel = useGameStore((s) => s.toggleDevPanel);

  return (
    <div className="bg-[#18120c] border border-[#4a3723] rounded p-2 flex flex-col gap-1.5">
      <div className="text-[11px] font-semibold text-[#d7ba78]">Разведка и Туман (v0.9.2)</div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-testid="dev-toggle-fog"
          onClick={devToggleFogAction}
          className="btn-iron px-2 py-1 text-[11px] cursor-pointer"
        >
          Открыть/вернуть Туман войны
        </button>
        <button
          type="button"
          data-testid="dev-finish-spies"
          onClick={devFinishSpiesAction}
          className="btn-iron px-2 py-1 text-[11px] cursor-pointer"
        >
          Завершить активную разведку мгновенно
        </button>
        <button
          type="button"
          data-testid="dev-catch-enemy-spy"
          onClick={() => {
            devCatchEnemySpyAction();
            closeDevPanel();
          }}
          className="btn-iron px-2 py-1 text-[11px] cursor-pointer"
        >
          Тест: поймать вражеского шпиона
        </button>
      </div>
    </div>
  );
}
