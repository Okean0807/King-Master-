import { useEffect, useRef } from 'react';
import { playSound, soundEngine } from './audio/soundEngine';
import { CanvasRenderer } from './render/CanvasRenderer';
import { spriteAtlas } from './render/spriteLoader';
import { useGameStore } from './store/gameStore';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { GenieScoutModal } from './ui/GenieScoutModal';
import { Hud } from './ui/Hud';
import { NewSettlementModal } from './ui/NewSettlementModal';
import { StMartinsSlaughterModal } from './ui/StMartinsSlaughterModal';
import { TitleOverlay } from './ui/TitleOverlay';

function GameShell() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phase = useGameStore((s) => s.phase);

  useEffect(() => {
    void spriteAtlas.loadManifest();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new CanvasRenderer(canvas);
    return () => {
      renderer.destroy();
    };
  }, []);

  useEffect(() => {
    const onUnlock = () => {
      soundEngine.unlock();
    };
    const onClick = (e: MouseEvent) => {
      soundEngine.unlock();
      const target = e.target instanceof Element ? e.target.closest('button') : null;
      if (!target || (target as HTMLButtonElement).disabled) return;
      if (target.getAttribute('data-no-click-sfx') === '1') return;
      playSound('uiClick');
    };
    window.addEventListener('pointerdown', onUnlock, { passive: true });
    window.addEventListener('keydown', onUnlock, { passive: true });
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('pointerdown', onUnlock);
      window.removeEventListener('keydown', onUnlock);
      document.removeEventListener('click', onClick, true);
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
      <NewSettlementModal />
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
