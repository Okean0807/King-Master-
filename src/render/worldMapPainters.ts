import {
  SAXONY_FACTIONS,
  SAXONY_HIGHWAYS,
  SAXONY_LOCAL_PATHS,
  SAXONY_NODE_BY_ID,
  SAXONY_RIVERS,
  SAXONY_SEA_ROUTES,
  type SaxonyNodeConfig,
  type WorldNodeTier,
} from '../data/saxonyMapConfig';
import type { WorldAgentMission } from '../sim/worldTick';
import { drawPropLongboat } from './worldArtInteriorHelper';

export interface SmartLabelItem {
  readonly text: string;
  readonly subtext?: string;
  readonly x: number;
  readonly y: number;
  readonly priority: number;
  readonly style: 'region' | 'river' | 'featured' | 'settlement';
  readonly accentColor?: string;
}

function quadCtrlPoint(ax: number, ay: number, bx: number, by: number): readonly [number, number] {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const sign = (Math.round(ax + ay) % 2 === 0 ? 1 : -1) * Math.min(26, len * 0.12);
  return [(ax + bx) * 0.5 - (dy / len) * sign, (ay + by) * 0.5 + (dx / len) * sign];
}

function segIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): readonly [number, number] | null {
  const rX = bx - ax; const rY = by - ay;
  const sX = dx - cx; const sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-4) return null;
  const t = ((cx - ax) * sY - (cy - ay) * sX) / denom;
  const u = ((cx - ax) * rY - (cy - ay) * rX) / denom;
  return t > 0.08 && t < 0.92 && u > 0.02 && u < 0.98 ? [ax + t * rX, ay + t * rY] : null;
}

function fillStrokeTri(
  ctx: CanvasRenderingContext2D,
  x1: number, y1: number, x2: number, y2: number, x3: number, y3: number,
  fill: string,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawSaxonyRivers(ctx: CanvasRenderingContext2D, isWinter: boolean): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const river of SAXONY_RIVERS) {
    const trace = () => {
      const pts = river.points;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i += 1) {
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) * 0.5, (pts[i][1] + pts[i + 1][1]) * 0.5);
      }
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    };
    trace(); ctx.strokeStyle = isWinter ? 'rgba(66, 88, 102, 0.55)' : 'rgba(54, 42, 26, 0.42)'; ctx.lineWidth = river.width + 4.5; ctx.stroke();
    trace(); ctx.strokeStyle = isWinter ? '#cfe4f2' : '#3d7396'; ctx.lineWidth = river.width; ctx.stroke();
    trace(); ctx.save(); ctx.setLineDash(isWinter ? [8, 10] : [14, 18]);
    ctx.strokeStyle = isWinter ? 'rgba(255, 255, 255, 0.85)' : 'rgba(176, 218, 238, 0.45)';
    ctx.lineWidth = Math.max(1.2, river.width * 0.28); ctx.stroke(); ctx.restore();
  }
}

export function drawRoadsAndBridges(
  ctx: CanvasRenderingContext2D,
  zoom: number,
  capitalCoords?: { readonly x: number; readonly y: number },
): void {
  const posOf = (id: string) => (id === 'player_capital' && capitalCoords ? capitalCoords : SAXONY_NODE_BY_ID[id]);
  ctx.lineCap = 'round';
  const strokeEdges = (edges: readonly (readonly [string, string])[], color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (const [aId, bId] of edges) {
      const a = posOf(aId); const b = posOf(bId);
      if (!a || !b) continue;
      const [cx, cy] = quadCtrlPoint(a.x, a.y, b.x, b.y);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(cx, cy, b.x, b.y); ctx.stroke();
    }
  };
  const localAlpha = Math.max(0, Math.min(1, (zoom - 1.05) / 0.35));
  if (localAlpha > 0.02) {
    ctx.save(); ctx.globalAlpha = localAlpha * 0.72; ctx.setLineDash([7, 6]);
    strokeEdges(SAXONY_LOCAL_PATHS, '#6c4d2d', 2.1); ctx.restore();
  }
  ctx.save();
  ctx.setLineDash([8, 7]);
  ctx.globalAlpha = 0.75;
  strokeEdges(SAXONY_SEA_ROUTES, '#2b6182', 2.4);
  ctx.restore();
  strokeEdges(SAXONY_HIGHWAYS, 'rgba(68, 44, 22, 0.76)', 5.2);
  strokeEdges(SAXONY_HIGHWAYS, '#d5bc8a', 2.6);

  for (const [aId, bId] of SAXONY_HIGHWAYS) {
    const a = posOf(aId); const b = posOf(bId);
    if (!a || !b) continue;
    for (const river of SAXONY_RIVERS) {
      for (let i = 0; i < river.points.length - 1; i += 1) {
        const hit = segIntersect(a.x, a.y, b.x, b.y, river.points[i][0], river.points[i][1], river.points[i + 1][0], river.points[i + 1][1]);
        if (!hit) continue;
        ctx.save(); ctx.translate(hit[0], hit[1]); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        ctx.fillStyle = '#c8ab77'; ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 1.4;
        ctx.fillRect(-7, -3.5, 14, 7); ctx.strokeRect(-7, -3.5, 14, 7); ctx.restore();
      }
    }
  }
}

export function drawSettlementTierIcon(
  ctx: CanvasRenderingContext2D,
  cfg: SaxonyNodeConfig,
  tier: WorldNodeTier,
  isCleared: boolean,
  isSelected: boolean,
  hasIntel: boolean,
  vassalized: boolean,
  scaleFactor: number,
  overridePos?: { readonly x: number; readonly y: number },
): void {
  const isCapital = cfg.id === 'player_capital';
  const factionColor = isCleared ? '#787166' : SAXONY_FACTIONS[cfg.faction].color;
  ctx.save();
  ctx.translate(overridePos?.x ?? cfg.x, overridePos?.y ?? cfg.y);
  ctx.scale(scaleFactor, scaleFactor);

  if (isSelected) {
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(248, 214, 112, 0.28)';
    ctx.fill();
    ctx.strokeStyle = '#f8d878';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 2, isCapital ? 15 : tier >= 4 ? 13.5 : tier === 3 ? 11.5 : 9.5, 0, Math.PI * 2);
  ctx.fillStyle = isCapital ? 'rgba(230, 184, 76, 0.34)' : `${factionColor}40`;
  ctx.fill();
  ctx.strokeStyle = isCapital ? '#f5d276' : factionColor;
  ctx.lineWidth = isCapital ? 2 : 1.3;
  ctx.stroke();

  ctx.strokeStyle = '#22150c';
  ctx.lineWidth = 1.3;

  if (cfg.kind === 'bandit_camp') {
    const col = isCleared ? '#7a736b' : '#5e231c';
    fillStrokeTri(ctx, -11, 5, -5, -5, 1, 5, col);
    fillStrokeTri(ctx, -1, 6, 5, -4, 11, 6, col);
    if (!isCleared) {
      ctx.fillStyle = '#f48b2a';
      ctx.beginPath(); ctx.arc(0, 6, 2.8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (cfg.kind === 'salt_mines') {
    fillStrokeTri(ctx, -10, 6, -4, -3, 2, 6, '#f2f0ea');
    ctx.strokeStyle = '#3c2512'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(2, 6); ctx.lineTo(6, -9); ctx.lineTo(10, 6); ctx.moveTo(3, -1); ctx.lineTo(9, -1); ctx.stroke();
  } else if (cfg.kind === 'harz_mines') {
    fillStrokeTri(ctx, -11, 7, -2, -9, 11, 7, '#6c6258');
    ctx.fillStyle = '#1b1410';
    ctx.beginPath(); ctx.arc(0, 7, 4.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#b98d4b'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 7, 4.8, Math.PI, 0); ctx.stroke();
  } else if (tier === 1) {
    fillStrokeTri(ctx, -9, 4.5, -4.5, -1.2, 0, 4.5, '#b8894d');
    fillStrokeTri(ctx, 0, 4.5, 4.5, -1.2, 9, 4.5, '#b8894d');
    fillStrokeTri(ctx, -4.5, -0.5, 0, -6.2, 4.5, -0.5, '#c99858');
  } else if (tier === 2) {
    ctx.strokeStyle = '#6b4724'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 1, 9.2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#a86b3a'; ctx.strokeStyle = '#22150c'; ctx.lineWidth = 1.2;
    ctx.fillRect(-5.5, -2.5, 11, 6); ctx.strokeRect(-5.5, -2.5, 11, 6);
    fillStrokeTri(ctx, -6.5, -2.5, 0, -6.5, 6.5, -2.5, '#c99352');
  } else if (tier === 3) {
    ctx.fillStyle = '#7b522c'; ctx.fillRect(-9, -1, 18, 8); ctx.strokeRect(-9, -1, 18, 8);
    ctx.fillStyle = '#996a3a'; ctx.fillRect(-3.8, -8.5, 7.6, 12); ctx.strokeRect(-3.8, -8.5, 7.6, 12);
    fillStrokeTri(ctx, -5.2, -8.5, 0, -13.5, 5.2, -8.5, factionColor);
  } else if (tier === 4) {
    ctx.fillStyle = '#b4ab9c'; ctx.fillRect(-10.5, 0, 21, 7.5); ctx.strokeRect(-10.5, 0, 21, 7.5);
    ctx.fillRect(-10.5, -3, 3.5, 3); ctx.fillRect(-1.7, -3, 3.4, 3); ctx.fillRect(7, -3, 3.5, 3);
    ctx.fillStyle = '#cfc7b8'; ctx.fillRect(-3.5, -9, 7, 9); ctx.strokeRect(-3.5, -9, 7, 9);
    fillStrokeTri(ctx, -4.5, -9, 0, -16, 4.5, -9, factionColor);
    ctx.strokeStyle = '#f8e39a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(0, -15); ctx.moveTo(-2, -17.5); ctx.lineTo(2, -17.5); ctx.stroke();
  } else {
    ctx.fillStyle = '#bfb6a5';
    ctx.fillRect(-12, -2, 24, 9.5); ctx.strokeRect(-12, -2, 24, 9.5);
    ctx.fillRect(-12, -11, 5.5, 11); ctx.strokeRect(-12, -11, 5.5, 11);
    ctx.fillRect(6.5, -11, 5.5, 11); ctx.strokeRect(6.5, -11, 5.5, 11);
    ctx.fillStyle = '#d8d0c0'; ctx.fillRect(-4.5, -13, 9, 13); ctx.strokeRect(-4.5, -13, 9, 13);
    ctx.fillStyle = '#382618'; ctx.beginPath(); ctx.arc(0, 7.5, 3, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#22150c'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, -21); ctx.stroke();
    fillStrokeTri(ctx, 0, -21, 9, -18.5, 0, -16, factionColor);
  }

  if (vassalized) {
    ctx.fillStyle = '#f5cb5c';
    ctx.font = 'bold 12px serif';
    ctx.textAlign = 'center';
    ctx.fillText('♛', 0, -18);
  } else if (!isCapital && hasIntel) {
    ctx.beginPath();
    ctx.arc(11, -9, 3.3, 0, Math.PI * 2);
    ctx.fillStyle = '#6fd48c';
    ctx.fill();
    ctx.strokeStyle = '#182418';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWorldAgents(
  ctx: CanvasRenderingContext2D,
  agents: readonly WorldAgentMission[],
  scaleFactor: number,
  capitalCoords?: { readonly x: number; readonly y: number },
  simTimeSec = 0,
): void {
  const from = capitalCoords ?? SAXONY_NODE_BY_ID.player_capital;
  if (!from) return;
  for (let idx = 0; idx < agents.length; idx += 1) {
    const agent = agents[idx];
    const to = SAXONY_NODE_BY_ID[agent.targetNodeId];
    if (!to) continue;
    const [cx, cy] = quadCtrlPoint(from.x, from.y, to.x, to.y);
    const ratio = Math.max(0, Math.min(1, agent.progressDays / Math.max(1, agent.oneWayDays)));
    const t = agent.phase === 'outbound' ? ratio : 1 - ratio;
    const mt = 1 - t;
    const ax = mt * mt * from.x + 2 * mt * t * cx + t * t * to.x;
    const ay = mt * mt * from.y + 2 * mt * t * cy + t * t * to.y;

    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(cx, cy, to.x, to.y);
    ctx.strokeStyle =
      agent.type === 'expedition' ? 'rgba(205, 62, 48, 0.85)'
        : agent.viaRiver ? 'rgba(72, 168, 212, 0.9)' : 'rgba(232, 184, 72, 0.85)';
    ctx.lineWidth = 2.6 * scaleFactor;
    ctx.stroke();
    ctx.restore();

    if (agent.viaRiver) {
      const dx = (agent.phase === 'outbound' ? 1 : -1) * (to.x - from.x);
      const dy = (agent.phase === 'outbound' ? 1 : -1) * (to.y - from.y);
      if (drawPropLongboat(ctx, ax, ay, 28 * scaleFactor, Math.atan2(dy, dx), simTimeSec, idx * 1.3, false)) {
        continue;
      }
    }

    ctx.save();
    ctx.translate(ax, ay);
    ctx.scale(scaleFactor, scaleFactor);
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = agent.type === 'expedition' ? '#9b2d23' : agent.type === 'spy' ? '#2e4a38'
      : agent.type === 'envoy' ? '#65448a' : agent.viaRiver ? '#245d82' : '#8d6522';
    ctx.fill();
    ctx.strokeStyle = '#f8e6b0';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#fff8dc';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(agent.type === 'expedition' ? '⚔' : agent.type === 'spy' ? '👁' : agent.type === 'envoy' ? '📜' : agent.viaRiver ? '⛵' : '⚑', 0, 0.5);
    ctx.restore();
  }
}

export function drawSmartLabels(ctx: CanvasRenderingContext2D, items: readonly SmartLabelItem[], viewW: number, viewH: number): void {
  const sorted = [...items].sort((a, b) => b.priority - a.priority);
  const placed: { x1: number; y1: number; x2: number; y2: number }[] = [];

  for (const item of sorted) {
    if (item.x < -80 || item.x > viewW + 80 || item.y < -30 || item.y > viewH + 30) continue;
    const isRegion = item.style === 'region';
    const isRiver = item.style === 'river';
    const fontSize = isRegion ? 14 : item.style === 'featured' ? 11.5 : 10.5;
    ctx.font = `${isRegion || isRiver ? 'italic ' : ''}${item.style === 'featured' || isRegion ? 'bold ' : ''}${fontSize}px Georgia, serif`;
    const mainW = ctx.measureText(item.text).width;
    const subW = item.subtext ? ctx.measureText(item.subtext).width * 0.84 : 0;
    const boxW = Math.max(mainW, subW) + (isRegion || isRiver ? 6 : 10);
    const boxH = fontSize + (item.subtext ? 13 : 5);
    const x1 = item.x - boxW / 2;
    const y1 = item.y;
    const x2 = x1 + boxW;
    const y2 = y1 + boxH;

    if (!isRegion) {
      if (placed.some((b) => x1 - 4 < b.x2 && x2 + 4 > b.x1 && y1 - 3 < b.y2 && y2 + 3 > b.y1)) continue;
      placed.push({ x1, y1, x2, y2 });
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    if (isRegion) {
      ctx.fillStyle = 'rgba(64, 44, 24, 0.34)';
      ctx.fillText(item.text, item.x, y1);
    } else if (isRiver) {
      ctx.fillStyle = item.accentColor ?? '#1c445e';
      ctx.fillText(item.text, item.x, y1);
    } else if (item.style === 'featured') {
      ctx.fillStyle = 'rgba(28, 19, 12, 0.85)';
      ctx.fillRect(x1, y1, boxW, boxH);
      ctx.strokeStyle = item.accentColor ?? 'rgba(214, 174, 88, 0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x1, y1, boxW, boxH);
      ctx.fillStyle = '#fae5a7';
      ctx.fillText(item.text, item.x, y1 + 2.5);
      if (item.subtext) {
        ctx.font = '9px monospace';
        ctx.fillStyle = '#d3c4a2';
        ctx.fillText(item.subtext, item.x, y1 + fontSize + 3.5);
      }
    } else {
      ctx.fillStyle = 'rgba(240, 224, 190, 0.82)';
      ctx.fillRect(x1 + 1, y1, boxW - 2, boxH);
      ctx.fillStyle = '#24170d';
      ctx.fillText(item.text, item.x, y1 + 2);
      if (item.subtext) {
        ctx.font = '9px monospace';
        ctx.fillStyle = '#4e3922';
        ctx.fillText(item.subtext, item.x, y1 + fontSize + 2.5);
      }
    }
  }
}
