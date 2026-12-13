import type { HudMenuStub } from '../data/worldConfig';
import { useGameStore } from '../store/gameStore';

interface WorldStubPanelProps {
  readonly stub: HudMenuStub;
}

export function WorldStubPanel({ stub }: WorldStubPanelProps) {
  const map = useGameStore((s) => s.map);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const requestCenterOn = useGameStore((s) => s.requestCenterOn);
  const setGenieOpen = useGameStore((s) => s.setGenieOpen);

  return (
    <section
      className="pointer-events-auto w-full sm:w-80 max-w-md max-h-[52vh] sm:max-h-[55vh] overflow-y-auto iron-scroll panel-wood frame-iron frame-iron-rivets p-2.5"
      aria-label={`Раздел ${stub.label}`}
      data-testid="menu-stub-panel"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold text-[#f0e2c6]">{stub.label}</h2>
          <p className="text-[11px] text-[#c89b4b]">В разработке · {stub.plannedStep}</p>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть меню"
          onClick={closeMenu}
          className="btn-iron min-w-[34px] min-h-[34px] flex items-center justify-center text-base leading-none cursor-pointer"
        >
          ×
        </button>
      </div>
      <p className="text-xs text-[#cbbba0] leading-relaxed mt-1.5">{stub.summary}</p>

      {stub.id === 'world' && (
        <div className="mt-2.5 space-y-2">
          <div className="divider-iron" />
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => requestCenterOn(map.landmarks.clearingCenter)}
              className="btn-iron min-h-[36px] px-2 text-xs font-medium cursor-pointer"
            >
              К поляне
            </button>
            <button
              type="button"
              onClick={() => requestCenterOn(map.landmarks.portSite)}
              className="btn-iron min-h-[36px] px-2 text-xs font-medium cursor-pointer"
            >
              К речному порту
            </button>
            <button
              type="button"
              onClick={() => requestCenterOn(map.landmarks.roadCenter)}
              className="btn-iron min-h-[36px] px-2 text-xs font-medium cursor-pointer"
            >
              К торговому тракту
            </button>
            <button
              type="button"
              onClick={() => requestCenterOn(map.landmarks.swampCenter)}
              className="btn-iron min-h-[36px] px-2 text-xs font-medium cursor-pointer"
            >
              К болоту
            </button>
          </div>
          <button
            type="button"
            onClick={() => setGenieOpen(true)}
            className="btn-iron btn-iron-active min-h-[38px] w-full px-3 text-xs font-bold cursor-pointer"
          >
            Осмотр земель (Genie 4)
          </button>
        </div>
      )}
    </section>
  );
}
