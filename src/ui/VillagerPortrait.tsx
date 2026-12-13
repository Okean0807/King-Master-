import { useEffect, useRef } from 'react';
import { drawBattleBrothersFigure } from '../render/villagerSpritePainter';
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

    // Subtle warm medieval medallion backdrop
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.42,
      size * 0.08,
      size * 0.5,
      size * 0.5,
      size * 0.55,
    );
    grad.addColorStop(0, '#3a2d21');
    grad.addColorStop(1, '#1d1610');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(size * 0.48, size * 0.64);
    drawBattleBrothersFigure(ctx, villager, {
      scale: size / 40,
      showShadow: false,
      bobOffset: 0,
      toolSwing: 0,
      isPortrait: true,
    });
    ctx.restore();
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
