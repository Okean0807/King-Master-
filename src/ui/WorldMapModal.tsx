import { useCallback, useEffect, useRef, useState } from 'react';
import { SAXONY_NODE_BY_ID, type WorldNodeTier } from '../data/saxonyMapConfig';
import { getCapitalNodeCoords } from '../data/saxonyStartSites';
import { DAY_DURATION_SECONDS_1X, SEASON_PALETTES } from '../data/worldConfig';
import {
  clampWorldCamera,
  drawSaxonyWorldMap,
  getWorldMapScale,
  hitTestWorldNode,
  screenToWorld,
  WORLD_MAP_ZOOM,
  type WorldMapCamera,
} from '../render/WorldMapCanvas';
import { SETTLEMENT_TIER_META } from '../sim/progression';
import { createInitialWorldMapState } from '../sim/worldTick';
import { useGameStore } from '../store/gameStore';
import { WorldMapNodeCard } from './WorldMapNodeCard';

const QUICK_NODES: readonly (readonly [string, string])[] = [
  ['player_capital', 'Удел'],
  ['luneburg', 'Люнебург'],
  ['rammelsberg', 'Гарц'],
  ['braunschweig', 'Брауншвейг'],
  ['heide_bandits', 'Разбойники'],
];

export function WorldMapModal() {
  const open = useGameStore((s) => s.worldMapOpen);
  const closeWorldMap = useGameStore((s) => s.closeWorldMap);
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const mapSeed = useGameStore((s) => s.mapSeed);

  const worldMap = settlement.worldMap ?? createInitialWorldMapState(mapSeed);
  const capCoords = getCapitalNodeCoords(worldMap);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [camera, setCamera] = useState<WorldMapCamera>({ x: capCoords.x, y: capCoords.y, zoom: WORLD_MAP_ZOOM.default });
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 960, h: 600 });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{ moved: number; lastX: number; lastY: number; pinchDist: number | null }>({
    moved: 0,
    lastX: 0,
    lastY: 0,
    pinchDist: null,
  });

  const currentDay = calendar.totalDaysElapsed + 1;
  const capitalLabel = SETTLEMENT_TIER_META[settlement.settlementTier].shortLabel;
  const capitalTier = Math.max(1, Math.min(5, settlement.settlementTier)) as WorldNodeTier;

  // Reset to clean fullscreen view centered on capital when opening
  useEffect(() => {
    if (!open) return;
    setSelectedNodeId(null);
    setCamera({ x: capCoords.x, y: capCoords.y, zoom: WORLD_MAP_ZOOM.default });
  }, [open, capCoords.x, capCoords.y]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedNodeId) setSelectedNodeId(null);
        else closeWorldMap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, selectedNodeId, closeWorldMap]);

  useEffect(() => {
    if (!open || !containerRef.current) return;
    const el = containerRef.current;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) setSize({ w: Math.floor(r.width), h: Math.floor(r.height) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(size.w * dpr));
    canvas.height = Math.max(1, Math.floor(size.h * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const simTimeSec = (calendar.totalDaysElapsed + calendar.dayProgress) * DAY_DURATION_SECONDS_1X;
    drawSaxonyWorldMap(ctx, size.w, size.h, camera, worldMap, calendar.season, currentDay, selectedNodeId, capitalTier, capitalLabel, simTimeSec);
  }, [open, size, camera, worldMap, calendar.season, calendar.totalDaysElapsed, calendar.dayProgress, currentDay, selectedNodeId, capitalTier, capitalLabel]);

  const applyZoom = useCallback(
    (factor: number, focusScreenX?: number, focusScreenY?: number) => {
      setCamera((prev) => {
        const nextZoom = Math.max(WORLD_MAP_ZOOM.min, Math.min(WORLD_MAP_ZOOM.max, prev.zoom * factor));
        if (focusScreenX === undefined || focusScreenY === undefined) {
          return clampWorldCamera({ ...prev, zoom: nextZoom }, size.w, size.h);
        }
        const [wx, wy] = screenToWorld(focusScreenX, focusScreenY, prev, size.w, size.h);
        const nextScale = getWorldMapScale(size.w, size.h, nextZoom);
        const nextX = wx - (focusScreenX - size.w * 0.5) / nextScale;
        const nextY = wy - (focusScreenY - size.h * 0.5) / nextScale;
        return clampWorldCamera({ x: nextX, y: nextY, zoom: nextZoom }, size.w, size.h);
      });
    },
    [size.w, size.h],
  );

  const flyToNode = useCallback(
    (nodeId: string, openCard: boolean, minZoom?: number) => {
      const cfg = SAXONY_NODE_BY_ID[nodeId];
      if (!cfg) return;
      const tx = nodeId === 'player_capital' ? capCoords.x : cfg.x;
      const ty = nodeId === 'player_capital' ? capCoords.y : cfg.y;
      setCamera((prev) =>
        clampWorldCamera(
          { x: tx, y: ty, zoom: minZoom ? Math.max(prev.zoom, minZoom) : prev.zoom },
          size.w,
          size.h,
        ),
      );
      if (openCard) setSelectedNodeId(nodeId);
    },
    [size.w, size.h, capCoords.x, capCoords.y],
  );

  if (!open) return null;

  const selectedNode = selectedNodeId ? worldMap.nodes[selectedNodeId] ?? null : null;
  const isWinter = calendar.season === 'winter';
  const boatsCount = settlement.riverBoatsCount ?? 0;

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      dragRef.current = { moved: 0, lastX: e.clientX, lastY: e.clientY, pinchDist: null };
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      dragRef.current.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      dragRef.current.moved = 20;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.moved += Math.hypot(dx, dy);
      setCamera((prev) => {
        const s = getWorldMapScale(size.w, size.h, prev.zoom);
        return clampWorldCamera({ ...prev, x: prev.x - dx / s, y: prev.y - dy / s }, size.w, size.h);
      });
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const prevDist = dragRef.current.pinchDist;
      dragRef.current.pinchDist = dist;
      if (prevDist && prevDist > 10 && dist > 10) {
        const rect = e.currentTarget.getBoundingClientRect();
        applyZoom(dist / prevDist, (pts[0].x + pts[1].x) * 0.5 - rect.left, (pts[0].y + pts[1].y) * 0.5 - rect.top);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasSingleTap = pointersRef.current.size === 1 && dragRef.current.moved < 8;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) dragRef.current.pinchDist = null;
    if (wasSingleTap) {
      const rect = e.currentTarget.getBoundingClientRect();
      const hit = hitTestWorldNode(e.clientX - rect.left, e.clientY - rect.top, camera, size.w, size.h, worldMap);
      setSelectedNodeId(hit);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
    applyZoom(factor, e.clientX - rect.left, e.clientY - rect.top);
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-40 pointer-events-auto bg-[#20160e] overflow-hidden select-none"
      data-testid="world-map-modal"
      role="dialog"
      aria-label="Глобальная карта Саксонии"
    >
      <canvas
        ref={canvasRef}
        data-testid="world-map-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Minimal floating top bar */}
      <div className="pointer-events-none fixed top-2 inset-x-2 z-10 flex items-center justify-between gap-1.5">
        <div className="pointer-events-auto panel-wood frame-iron rounded px-2.5 py-1 flex items-center gap-2 min-w-0 max-w-[calc(100vw-130px)] overflow-x-auto hud-scroll-hide shadow-xl">
          <span className="font-display text-xs sm:text-sm font-bold text-[#f5d98e] whitespace-nowrap shrink-0">
            Саксония
          </span>
          <span className="text-[11px] text-[#d9c8a3] font-mono-num whitespace-nowrap shrink-0">
            {SEASON_PALETTES[calendar.season].label}, д.{calendar.dayInSeason} · ⛵{boatsCount} · ⚑{worldMap.agents.length}{(worldMap.aiWars?.length ?? 0) > 0 ? ` · ⚔${worldMap.aiWars!.length}` : ''}
          </span>
          {isWinter && (
            <span className="px-1.5 py-0.5 rounded bg-[#233a4a] border border-[#6ca8cf] text-[10px] text-[#d3eefc] font-semibold whitespace-nowrap shrink-0">
              ❄ Лёд
            </span>
          )}
          <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-[#523d26]">
            {QUICK_NODES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-testid={`wm-quick-${id}`}
                onClick={() => flyToNode(id, true, id === 'player_capital' ? 1.65 : 1.35)}
                className={`px-2 py-0.5 rounded text-[10px] border whitespace-nowrap cursor-pointer ${
                  selectedNodeId === id
                    ? 'bg-[#6b4f26] border-[#e2bc63] text-[#fff4d0] font-semibold'
                    : 'bg-black/35 border-[#4b3824] text-[#d8c7a3] hover:bg-black/55'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button type="button" data-testid="wm-open-espionage-btn" onClick={() => useGameStore.getState().openEspionageModal()} className="btn-iron px-2 py-1.5 rounded text-xs font-semibold cursor-pointer shadow-xl">Разведка</button>
          <button type="button" data-testid="world-map-close-btn" aria-label="Вернуться в поселение" onClick={closeWorldMap} className="btn-iron px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xl">
            <span className="hidden sm:inline">В поселение</span><span className="text-sm leading-none">×</span>
          </button>
        </div>
      </div>

      {/* Floating zoom & center controls (kept below top bar on right or left of open desktop card) */}
      <div
        className={`fixed top-14 z-10 flex flex-col gap-1 transition-all ${
          selectedNode ? 'right-2 md:right-[348px]' : 'right-2'
        }`}
      >
        <button
          type="button"
          data-testid="wm-zoom-in"
          aria-label="Приблизить карту"
          onClick={() => applyZoom(1.3)}
          className="btn-iron w-9 h-9 rounded flex items-center justify-center text-base font-bold cursor-pointer shadow-lg"
        >
          +
        </button>
        <div
          data-testid="wm-zoom-readout"
          className="panel-wood frame-iron rounded px-1 py-0.5 text-[10px] font-mono-num text-center text-[#f0dca8]"
        >
          {camera.zoom.toFixed(1)}×
        </div>
        <button
          type="button"
          data-testid="wm-zoom-out"
          aria-label="Отдалить карту"
          onClick={() => applyZoom(1 / 1.3)}
          className="btn-iron w-9 h-9 rounded flex items-center justify-center text-base font-bold cursor-pointer shadow-lg"
        >
          −
        </button>
        <button
          type="button"
          data-testid="wm-center-capital"
          aria-label="Центр на уделе"
          title="Центр на уделе"
          onClick={() => flyToNode('player_capital', false, 1.5)}
          className="btn-iron w-9 h-9 rounded flex items-center justify-center text-base cursor-pointer shadow-lg"
        >
          ⌖
        </button>
      </div>

      {/* Compact bottom-left active agents & last report pill */}
      {(worldMap.agents.length > 0 || worldMap.lastReport) && (
        <div className="fixed bottom-2 left-2 z-10 max-w-[min(420px,calc(100vw-16px))] panel-wood frame-iron rounded px-2.5 py-1.5 text-[10px] text-[#e2d2ae] shadow-xl flex flex-col gap-1">
          {worldMap.agents.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto hud-scroll-hide" data-testid="wm-active-agents">
              <span className="text-[#e6c36c] font-semibold shrink-0">В пути:</span>
              {worldMap.agents.map((a) => {
                const targetName = SAXONY_NODE_BY_ID[a.targetNodeId]?.name ?? a.targetNodeId;
                const rem = Math.max(1, Math.ceil(a.oneWayDays - a.progressDays));
                const icon = a.type === 'expedition' ? '⚔' : a.type === 'spy' ? '👁' : a.type === 'envoy' ? '📜' : a.viaRiver ? '⛵' : '⚑';
                return (
                  <span
                    key={a.id}
                    className="px-1.5 py-0.5 rounded bg-[#231910] border border-[#5d472e] whitespace-nowrap shrink-0"
                  >
                    {icon} {targetName} ({a.phase === 'outbound' ? 'туда' : 'назад'} ~{rem} дн.)
                  </span>
                );
              })}
            </div>
          )}
          {worldMap.lastReport && (
            <div className="text-[#f0d897] truncate" data-testid="wm-last-report">
              Вести: {worldMap.lastReport}
            </div>
          )}
        </div>
      )}

      {/* Slide-out Node Card (opens ONLY when a settlement is tapped) */}
      {selectedNode && (
        <div className="fixed z-20 inset-x-2 bottom-2 max-h-[48dvh] md:inset-x-auto md:top-14 md:bottom-3 md:right-3 md:w-[332px] md:max-h-none flex flex-col">
          <WorldMapNodeCard
            nodeId={selectedNode.id}
            node={selectedNode}
            settlement={settlement}
            season={calendar.season}
            currentDay={currentDay}
            onClose={() => setSelectedNodeId(null)}
          />
        </div>
      )}
    </div>
  );
}
