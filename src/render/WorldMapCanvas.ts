import {
  SAXONY_FACTIONS,
  SAXONY_NODES,
  SAXONY_REGIONS,
  SAXONY_RIVERS,
  SAXONY_WORLD_SIZE,
  type WorldNodeTier,
} from '../data/saxonyMapConfig';
import { getCapitalNodeCoords } from '../data/saxonyStartSites';
import type { SeasonId } from '../data/worldConfig';
import { getEffectiveNodeIntel } from '../sim/espionage';
import type { WorldMapState } from '../sim/worldTick';
import { getBakedWorldMapLayers } from './worldMapBorders';
import { drawWorldMapFogOfWar } from './worldMapFogPainter';
import {
  drawRoadsAndBridges,
  drawSaxonyRivers,
  drawSettlementTierIcon,
  drawSmartLabels,
  drawWorldAgents,
  type SmartLabelItem,
} from './worldMapPainters';
import { drawWaterRouteLongboats } from './worldArtInteriorHelper';
import {
  drawWorldMapDroughtGround,
  drawWorldMapFloodedCrossings,
  drawWorldMapFloodedRiversAndCrossings,
  drawWorldMapWeatherOverlay,
} from './worldMapWeatherPainter';

export const WORLD_MAP_ZOOM = {
  min: 0.7,
  max: 3.5,
  default: 1.0,
} as const;

export interface WorldMapCamera {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

export function getWorldMapScale(width: number, height: number, zoom: number): number {
  const base = (Math.min(width, height) * 0.42 + Math.max(width, height) * 0.58) / SAXONY_WORLD_SIZE;
  return base * zoom;
}

export function clampWorldCamera(cam: WorldMapCamera, width: number, height: number): WorldMapCamera {
  const zoom = Math.max(WORLD_MAP_ZOOM.min, Math.min(WORLD_MAP_ZOOM.max, cam.zoom));
  const scale = getWorldMapScale(width, height, zoom);
  const halfW = width / (2 * Math.max(0.001, scale));
  const halfH = height / (2 * Math.max(0.001, scale));
  const pad = 160;
  const minX = Math.min(SAXONY_WORLD_SIZE * 0.5, Math.max(-pad, halfW - pad));
  const maxX = Math.max(SAXONY_WORLD_SIZE * 0.5, SAXONY_WORLD_SIZE - minX);
  const minY = Math.min(SAXONY_WORLD_SIZE * 0.5, Math.max(-pad, halfH - pad));
  const maxY = Math.max(SAXONY_WORLD_SIZE * 0.5, SAXONY_WORLD_SIZE - minY);
  return {
    x: Math.max(minX, Math.min(maxX, cam.x)),
    y: Math.max(minY, Math.min(maxY, cam.y)),
    zoom,
  };
}

export function worldToScreen(
  wx: number,
  wy: number,
  cam: WorldMapCamera,
  width: number,
  height: number,
): readonly [number, number] {
  const s = getWorldMapScale(width, height, cam.zoom);
  return [width * 0.5 + (wx - cam.x) * s, height * 0.5 + (wy - cam.y) * s];
}

export function screenToWorld(
  sx: number,
  sy: number,
  cam: WorldMapCamera,
  width: number,
  height: number,
): readonly [number, number] {
  const s = getWorldMapScale(width, height, cam.zoom);
  return [cam.x + (sx - width * 0.5) / s, cam.y + (sy - height * 0.5) / s];
}

export function hitTestWorldNode(
  sx: number,
  sy: number,
  cam: WorldMapCamera,
  width: number,
  height: number,
  worldMap?: WorldMapState,
): string | null {
  const cap = getCapitalNodeCoords(worldMap);
  let bestId: string | null = null;
  let bestDist = 28;
  for (const node of SAXONY_NODES) {
    const wx = node.id === 'player_capital' ? cap.x : node.x;
    const wy = node.id === 'player_capital' ? cap.y : node.y;
    const [nx, ny] = worldToScreen(wx, wy, cam, width, height);
    const d = Math.hypot(sx - nx, sy - ny);
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

function drawCompassRose(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(232, 212, 170, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 48, 24, 0.82)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(110, 76, 38, 0.5)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(4, 0);
    ctx.lineTo(0, -3);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#8c281c' : '#4a321a';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(-4, 0);
    ctx.lineTo(0, -3);
    ctx.closePath();
    ctx.fillStyle = '#e7cf9a';
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = '#3b2412';
  ctx.font = 'bold 9px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('С', 0, -27);
  ctx.restore();
}

export function drawSaxonyWorldMap(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: WorldMapCamera,
  worldMap: WorldMapState,
  season: SeasonId,
  currentDay: number,
  selectedNodeId: string | null,
  capitalTier: WorldNodeTier,
  capitalLabel: string,
  simTimeSec = 0,
): void {
  const isWinter = season === 'winter';
  const cam = clampWorldCamera(camera, width, height);
  const scale = getWorldMapScale(width, height, cam.zoom);
  const baked = getBakedWorldMapLayers(worldMap, season);

  // Seamless aged-parchment outer canvas so map feels full-bleed at every aspect ratio
  const outerGrad = ctx.createRadialGradient(width * 0.5, height * 0.5, 80, width * 0.5, height * 0.5, Math.max(width, height) * 0.78);
  outerGrad.addColorStop(0, isWinter ? '#9aa6a8' : '#ad8f5b');
  outerGrad.addColorStop(1, isWinter ? '#6c797d' : '#7b6039');
  ctx.fillStyle = outerGrad;
  ctx.fillRect(0, 0, width, height);

  // World-space pass
  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);

  // Subtle double cartographic frame around Saxony parchment
  ctx.strokeStyle = 'rgba(58, 38, 18, 0.55)';
  ctx.lineWidth = 8;
  ctx.strokeRect(-10, -10, SAXONY_WORLD_SIZE + 20, SAXONY_WORLD_SIZE + 20);
  ctx.drawImage(baked.baseCanvas, 0, 0, SAXONY_WORLD_SIZE, SAXONY_WORLD_SIZE);

  // Local village/district dashed borders appear on zoom >= 1.15
  if (cam.zoom >= 1.15) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (cam.zoom - 1.15) / 0.35);
    ctx.drawImage(baked.localBordersCanvas, 0, 0, SAXONY_WORLD_SIZE, SAXONY_WORLD_SIZE);
    ctx.restore();
  }

  const cap = getCapitalNodeCoords(worldMap);
  // Drought parched ground, rivers, roads/bridges, flooded channels & crossings
  drawWorldMapDroughtGround(ctx, worldMap, cap);
  drawSaxonyRivers(ctx, isWinter);
  drawWorldMapFloodedRiversAndCrossings(ctx, worldMap, cap);
  drawRoadsAndBridges(ctx, cam.zoom, cap);
  drawWorldMapFloodedCrossings(ctx, worldMap, cap);

  // Settlement tier icons (scaled gently so they never bloat or vanish)
  const iconScale = Math.max(0.72, Math.min(1.5, 1.08 / Math.pow(cam.zoom, 0.52)));
  for (const cfg of SAXONY_NODES) {
    const rt = worldMap.nodes[cfg.id];
    const isCapital = cfg.id === 'player_capital';
    const intel = getEffectiveNodeIntel(worldMap, cfg.id, currentDay);
    if (cfg.kind === 'bandit_camp' && intel.level === 'unknown') continue;
    const effTier: WorldNodeTier = isCapital ? capitalTier : cfg.tier;
    const isCleared = cfg.kind === 'bandit_camp' && rt && rt.garrison === 0;
    const hasIntel = isCapital || intel.level === 'scouted';
    drawSettlementTierIcon(
      ctx,
      cfg,
      effTier,
      Boolean(isCleared),
      cfg.id === selectedNodeId,
      hasIntel,
      Boolean(rt?.vassalized),
      iconScale,
      isCapital ? cap : undefined,
    );
  }

  // Active world agents, sea-route longboats & translucent moving weather fronts
  drawWaterRouteLongboats(ctx, isWinter, simTimeSec, iconScale, cap);
  drawWorldAgents(ctx, worldMap.agents, iconScale, cap, simTimeSec);
  drawWorldMapWeatherOverlay(ctx, worldMap, simTimeSec, cap);
  drawWorldMapFogOfWar(ctx, worldMap, currentDay, cap);

  // Crisp inner ink border on the parchment
  ctx.strokeStyle = 'rgba(56, 36, 18, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, SAXONY_WORLD_SIZE - 8, SAXONY_WORLD_SIZE - 8);
  ctx.restore();

  // Screen-space smart anti-overlap LOD labels
  const labels: SmartLabelItem[] = [];
  for (const reg of Object.values(SAXONY_REGIONS)) {
    const [rx, ry] = worldToScreen(reg.labelX, reg.labelY, cam, width, height);
    labels.push({ text: reg.label.toUpperCase(), x: rx, y: ry, priority: 58, style: 'region' });
  }
  for (const river of SAXONY_RIVERS) {
    const mid = river.points[Math.floor(river.points.length * 0.5)] ?? river.points[0];
    const [rx, ry] = worldToScreen(mid[0], mid[1], cam, width, height);
    labels.push({
      text: isWinter ? `${river.label} (лёд)` : river.label,
      x: rx,
      y: ry - 8,
      priority: 44,
      style: 'river',
      accentColor: isWinter ? '#2b5169' : '#1b4763',
    });
  }

  const labelOffsetY = Math.round(13 * iconScale * scale + 5);
  for (const cfg of SAXONY_NODES) {
    const rt = worldMap.nodes[cfg.id];
    const isCapital = cfg.id === 'player_capital';
    const isSelected = cfg.id === selectedNodeId;
    const isMajor =
      isCapital || isSelected || cfg.tier >= 4 || cfg.kind === 'salt_mines' || cfg.kind === 'harz_mines';

    if (!isMajor && (cfg.tier === 3 ? cam.zoom < 0.85 : cam.zoom < 1.12)) continue;

    const [sx, sy] = worldToScreen(isCapital ? cap.x : cfg.x, isCapital ? cap.y : cfg.y, cam, width, height);
    const hasIntel = isCapital || (rt ? rt.intelUntilDay >= currentDay : false);
    let subtext: string | undefined;
    if (cam.zoom >= 1.35 && !isCapital && rt) {
      const relStr = rt.relations >= 0 ? `+${rt.relations}` : `${rt.relations}`;
      const garStr = hasIntel ? `⚔${rt.garrison}` : `⚔~${rt.garrison}`;
      subtext = cfg.kind === 'bandit_camp' ? (rt.garrison === 0 ? 'Зачищен' : garStr) : `${garStr} · ${relStr}`;
    }

    const priority = isSelected
      ? 120
      : isCapital
        ? 110
        : cfg.tier === 5
          ? 92
          : cfg.kind === 'salt_mines' || cfg.kind === 'harz_mines'
            ? 86
            : cfg.tier === 4
              ? 80
              : cfg.tier === 3
                ? 70
                : cfg.tier === 2
                  ? 48
                  : 36;

    labels.push({
      text: isCapital ? `★ ${capitalLabel}` : cfg.name,
      subtext,
      x: sx,
      y: sy + Math.max(12, Math.min(24, labelOffsetY)),
      priority,
      style: isCapital || isSelected || cfg.tier >= 4 ? 'featured' : 'settlement',
      accentColor: isCapital ? '#f5cf6d' : SAXONY_FACTIONS[cfg.faction].color,
    });
  }

  drawSmartLabels(ctx, labels, width, height);

  // Subtle parchment vignette & compass rose
  drawCompassRose(ctx, 34, Math.max(82, height - 86));
}
