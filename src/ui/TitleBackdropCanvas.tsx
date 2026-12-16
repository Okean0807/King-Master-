import { useEffect, useRef } from 'react';

interface EmberParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
}

export function TitleBackdropCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    const embers: EmberParticle[] = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      r: 1.1 + (i % 3) * 0.7,
      vy: 0.012 + (i % 5) * 0.004,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.003 + (i % 4) * 0.0015)),
      phase: i * 0.7,
      alpha: 0.25 + (i % 4) * 0.14,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Gentle drifting mist bands near the horizon
      for (let i = 0; i < 3; i += 1) {
        const mx = ((t * (8 + i * 3) + i * w * 0.35) % (w + 320)) - 160;
        const my = h * (0.56 + i * 0.12);
        const mist = ctx.createRadialGradient(mx, my, 12, mx, my, 190);
        mist.addColorStop(0, 'rgba(232, 212, 178, 0.07)');
        mist.addColorStop(1, 'rgba(232, 212, 178, 0)');
        ctx.fillStyle = mist;
        ctx.fillRect(mx - 190, my - 90, 380, 180);
      }

      // Soft golden embers / pollen
      for (const p of embers) {
        const py = ((p.y - t * p.vy) % 1 + 1) % 1;
        const px = ((p.x + Math.sin(t * 0.8 + p.phase) * 0.02 + t * p.vx) % 1 + 1) % 1;
        const pulse = 0.55 + 0.45 * Math.sin(t * 2.1 + p.phase);
        ctx.fillStyle = `rgba(246, 206, 120, ${(p.alpha * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px * w, py * h, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="fixed inset-0 w-full h-full pointer-events-none" aria-hidden="true" />;
}
