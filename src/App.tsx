import { useEffect, useRef } from 'react';
import { CanvasRenderer } from './render/CanvasRenderer';
import { useGameStore } from './store/gameStore';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { GenieScoutModal } from './ui/GenieScoutModal';
import { Hud } from './ui/Hud';
import { StMartinsSlaughterModal } from './ui/StMartinsSlaughterModal';
import { TitleOverlay } from './ui/TitleOverlay';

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
      <StMartinsSlaughterModal />
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameShell />
    </ErrorBoundary>
  );
}
