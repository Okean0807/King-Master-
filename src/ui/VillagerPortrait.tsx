import { useEffect, useRef } from 'react';
import { drawEarlyMedievalPortrait } from '../render/villagerPortraitPainter';
import type { Villager } from '../sim/villagers';

interface VillagerPortraitProps {
  readonly villager: Villager;
  readonly size: number;
  readonly className?: string;
}

export function VillagerPortrait({ villager, size, className }: VillagerPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawEarlyMedievalPortrait(ctx, villager, size);
  }, [villager, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={className}
      aria-hidden="true"
    />
  );
}
