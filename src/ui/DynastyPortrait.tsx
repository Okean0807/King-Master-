import { useEffect, useRef } from 'react';
import { getAgeStageMeta, type DynastyMember } from '../sim/dynasty';

interface DynastyPortraitProps {
  readonly member: DynastyMember;
  readonly size: number;
  readonly className?: string;
}

export function DynastyPortrait({ member, size, className }: DynastyPortraitProps) {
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

    const stage = getAgeStageMeta(member.age);
    const isChild = member.age < 16;
    const hair = stage.hasGrayHair ? (member.age >= 60 ? '#cfd3d6' : '#a8a59e') : member.hairColor;

    // Medallion backdrop
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.4, size * 0.08, size * 0.5, size * 0.5, size * 0.58);
    grad.addColorStop(0, member.relation === 'ruler' ? '#4a3520' : '#35291e');
    grad.addColorStop(1, '#19120c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const cx = size * 0.5;
    const cy = size * (isChild ? 0.54 : 0.48);
    const r = size * (isChild ? 0.19 : 0.22);

    // Cloak & shoulders
    ctx.fillStyle = member.cloakColor;
    ctx.beginPath();
    ctx.ellipse(cx, size * 0.9, size * 0.38, size * 0.28, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18110b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Tunic collar & noble brooch
    ctx.fillStyle = member.tunicColor;
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.16, size * 0.72);
    ctx.lineTo(cx + size * 0.16, size * 0.72);
    ctx.lineTo(cx + size * 0.1, size * 0.98);
    ctx.lineTo(cx - size * 0.1, size * 0.98);
    ctx.closePath();
    ctx.fill();

    if (member.estate === 'edeling') {
      ctx.fillStyle = '#d7ad5c';
      ctx.beginPath();
      ctx.arc(cx, size * 0.76, Math.max(2, size * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }

    // Back hair for female members
    if (member.gender === 'female') {
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.35, r * 1.15, r * 1.25, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    ctx.fillStyle = '#e5be97';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1e14';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Hair cap / gray temples
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.12, r * 1.03, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#24180f';
    ctx.beginPath();
    ctx.arc(cx - r * 0.34, cy + r * 0.02, Math.max(1.1, r * 0.11), 0, Math.PI * 2);
    ctx.arc(cx + r * 0.34, cy + r * 0.02, Math.max(1.1, r * 0.11), 0, Math.PI * 2);
    ctx.fill();

    // Beard for adult men
    if (member.gender === 'male' && member.hasBeard && member.age >= 18) {
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.25, r * 0.84, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.fill();
    }

    // Noble circlet / coronet for ruler or regent
    if (member.relation === 'ruler' || member.relation === 'regent') {
      ctx.fillStyle = member.relation === 'ruler' ? '#d7ad5c' : '#9ca5ad';
      ctx.fillRect(cx - r * 0.92, cy - r * 0.88, r * 1.84, Math.max(2.5, r * 0.28));
      ctx.fillStyle = '#f6dfa4';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.22);
      ctx.lineTo(cx - r * 0.22, cy - r * 0.86);
      ctx.lineTo(cx + r * 0.22, cy - r * 0.86);
      ctx.closePath();
      ctx.fill();
    }
  }, [member, size]);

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
