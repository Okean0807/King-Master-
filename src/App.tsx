import { Component, useEffect, useRef, type ReactNode } from 'react';
import { CanvasRenderer } from './render/CanvasRenderer';
import { clearSaveFromStorage } from './store/saveStorage';
import { useGameStore } from './store/gameStore';
import { GenieScoutModal } from './ui/GenieScoutModal';
import { Hud } from './ui/Hud';
import { TitleOverlay } from './ui/TitleOverlay';

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

class AppErrorBoundary extends Component<{ readonly children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#16100b] p-4 text-[#e8dcc4]">
          <div className="w-full max-w-sm panel-wood frame-iron frame-iron-rivets p-4 text-center space-y-3">
            <h1 className="font-display text-base font-bold text-[#f0e2c6]">
              Ошибка отображения интерфейса
            </h1>
            <p className="text-xs text-[#cbbba0] leading-relaxed">
              Попробуйте сбросить локальное сохранение и перезапустить деревню.
            </p>
            <button
              type="button"
              onClick={() => {
                clearSaveFromStorage();
                window.location.reload();
              }}
              className="btn-iron btn-iron-active min-h-[42px] px-4 text-xs font-bold cursor-pointer"
            >
              Сбросить и перезапустить
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function GameShell() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phase = useGameStore((s) => s.phase);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new CanvasRenderer(canvas);
    return () => {
      renderer.destroy();
    };
  }, []);

  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#16100b]">
      <canvas
        ref={canvasRef}
        data-testid="world-canvas"
        aria-label="Карта Континентальной Саксонии 96 на 96 тайлов"
        className="fixed inset-0 w-full h-full block cursor-grab active:cursor-grabbing"
      />
      {phase === 'title' ? <TitleOverlay /> : <Hud />}
      <GenieScoutModal />
    </main>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <GameShell />
    </AppErrorBoundary>
  );
}
