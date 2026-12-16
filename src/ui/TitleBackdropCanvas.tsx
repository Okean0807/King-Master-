import { useEffect, useRef } from 'react';

export function TitleBackdropCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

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

      // Dawn/dusk sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      sky.addColorStop(0, '#120d12');
      sky.addColorStop(0.42, '#2a1b18');
      sky.addColorStop(0.75, '#6a3c22');
      sky.addColorStop(1, '#c07a3b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Low sun glow
      const sunX = w * 0.68 + Math.sin(t * 0.08) * 18;
      const sunY = h * 0.48;
      const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, Math.max(w, h) * 0.35);
      glow.addColorStop(0, 'rgba(255, 220, 138, 0.55)');
      glow.addColorStop(0.4, 'rgba(218, 129, 54, 0.22)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Distant hills
      ctx.fillStyle = '#1f1713';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      for (let x = 0; x <= w + 40; x += 40) {
        ctx.lineTo(x, h * 0.58 + Math.sin(x * 0.008 + t * 0.04) * 14);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // River strip with gentle shimmer
      const riverY = h * 0.68;
      const riverGrad = ctx.createLinearGradient(0, riverY, 0, h * 0.8);
      riverGrad.addColorStop(0, '#3a2b25');
      riverGrad.addColorStop(0.5, '#614734');
      riverGrad.addColorStop(1, '#1d1510');
      ctx.fillStyle = riverGrad;
      ctx.fillRect(0, riverY, w, h * 0.14);

      ctx.strokeStyle = 'rgba(246, 200, 118, 0.28)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 14; i += 1) {
        const rx = ((i * 137 + t * 18) % (w + 80)) - 40;
        const ry = riverY + 8 + ((i * 23) % Math.max(20, Math.floor(h * 0.09)));
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 26 + (i % 3) * 12, ry);
        ctx.stroke();
      }

      // Foreground ground & Saxon village silhouettes
      const groundY = h * 0.76;
      ctx.fillStyle = '#120d09';
      ctx.fillRect(0, groundY, w, h - groundY);

      const houses = [
        { x: w * 0.16, y: groundY - 26, bw: 76, bh: 28 },
        { x: w * 0.34, y: groundY - 34, bw: 96, bh: 36 },
        { x: w * 0.76, y: groundY - 30, bw: 84, bh: 32 },
      ];
      for (let idx = 0; idx < houses.length; idx += 1) {
        const hs = houses[idx];
        // Rising hearth smoke
        for (let p = 0; p < 5; p += 1) {
          const phase = (t * 0.32 + p * 0.2 + idx * 0.17) % 1;
          const sx = hs.x + hs.bw * 0.5 + Math.sin(phase * 5 + idx) * 9 + phase * 14;
          const sy = hs.y - 16 - phase * 68;
          ctx.fillStyle = `rgba(210, 192, 168, ${(1 - phase) * 0.18})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 4 + phase * 10, 0, Math.PI * 2);
          ctx.fill();
        }
        // Longhouse body + pitched roof
        ctx.fillStyle = '#17100b';
        ctx.fillRect(hs.x, hs.y, hs.bw, hs.bh);
        ctx.beginPath();
        ctx.moveTo(hs.x - 8, hs.y + 4);
        ctx.lineTo(hs.x + hs.bw * 0.5, hs.y - 20);
        ctx.lineTo(hs.x + hs.bw + 8, hs.y + 4);
        ctx.closePath();
        ctx.fill();

        // Warm flickering hearth windows
        const flicker = 0.7 + Math.sin(t * 6 + idx * 2.3) * 0.25;
        ctx.fillStyle = `rgba(244, 168, 66, ${flicker})`;
        ctx.fillRect(hs.x + hs.bw * 0.28, hs.y + hs.bh * 0.38, 7, 7);
        ctx.fillRect(hs.x + hs.bw * 0.62, hs.y + hs.bh * 0.38, 7, 7);
      }

      // Swaying banner pole on right hill
      const bx = w * 0.88;
      const by = groundY - 54;
      ctx.strokeStyle = '#3c2a1a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx, groundY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.fillStyle = '#8c211d';
      ctx.beginPath();
      ctx.moveTo(bx, by + 2);
      ctx.quadraticCurveTo(bx + 16, by + 6 + Math.sin(t * 3.5) * 4, bx + 32, by + 8 + Math.cos(t * 3.1) * 5);
      ctx.lineTo(bx + 26, by + 18 + Math.cos(t * 3.1) * 4);
      ctx.quadraticCurveTo(bx + 14, by + 16 + Math.sin(t * 3.5) * 3, bx, by + 18);
      ctx.closePath();
      ctx.fill();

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
