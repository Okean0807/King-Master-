import { useGameStore } from '../store/gameStore';

export function HudCameraControls() {
  const mapWidth = useGameStore((s) => s.map.width);
  const mapHeight = useGameStore((s) => s.map.height);
  const requestCenterOn = useGameStore((s) => s.requestCenterOn);
  const requestZoomStep = useGameStore((s) => s.requestZoomStep);

  return (
    <div className="pointer-events-auto flex items-center gap-1" role="group" aria-label="Управление камерой">
      <button
        type="button"
        tabIndex={-1}
        data-testid="hud-center-capital-btn"
        title="К поселению"
        aria-label="Центрировать камеру на поселении"
        onClick={(e) => {
          requestCenterOn({ x: Math.floor(mapWidth / 2), y: Math.floor(mapHeight / 2), resetZoom: true } as Parameters<typeof requestCenterOn>[0]);
          e.currentTarget.blur();
        }}
        className="btn-iron min-w-[28px] h-[26px] px-1.5 flex items-center justify-center text-xs font-bold text-[#e8dcc4] cursor-pointer"
      >
        ⌂
      </button>
      <button
        type="button"
        tabIndex={-1}
        data-testid="hud-zoom-in-btn"
        title="Приблизить камеру"
        aria-label="Приблизить камеру"
        onClick={(e) => {
          requestZoomStep('in');
          e.currentTarget.blur();
        }}
        className="btn-iron min-w-[26px] h-[26px] flex items-center justify-center text-xs font-mono-num font-bold text-[#e8dcc4] cursor-pointer"
      >
        +
      </button>
      <button
        type="button"
        tabIndex={-1}
        data-testid="hud-zoom-out-btn"
        title="Отдалить камеру"
        aria-label="Отдалить камеру"
        onClick={(e) => {
          requestZoomStep('out');
          e.currentTarget.blur();
        }}
        className="btn-iron min-w-[26px] h-[26px] flex items-center justify-center text-xs font-mono-num font-bold text-[#e8dcc4] cursor-pointer"
      >
        −
      </button>
    </div>
  );
}
