import { useEffect, useMemo, useRef } from 'react';
import { BIOMES_CONFIG, type BiomeId } from '../data/biomesConfig';
import {
  SAXONY_NORTH_SEA_COAST,
  SAXONY_REGIONS,
  SAXONY_RIVERS,
  SAXONY_SEA_ROUTES,
  SAXONY_NODE_BY_ID,
  SAXONY_WORLD_SIZE,
} from '../data/saxonyMapConfig';
import {
  SAXONY_START_SITES,
  getStartSiteById,
  type SaxonyStartSiteConfig,
} from '../data/saxonyStartSites';
import { resolveCustomStartLocation, type ResolvedStartLocation } from '../sim/startLocation';

interface SaxonyStartPickerProps {
  readonly selectedSiteId: string | null;
  readonly customCoords: { readonly x: number; readonly y: number } | null;
  readonly onSelectSite: (site: SaxonyStartSiteConfig) => void;
  readonly onSelectCustomPoint: (resolved: ResolvedStartLocation) => void;
}

const BIOME_MARKER_COLORS: Record<BiomeId, string> = {
  river_valley: '#68b07b',
  deep_forest: '#457a49',
  rocky_foothills: '#b09a78',
  border_marsh: '#608c99',
  dry_heath: '#a78d56',
  mountain_gorge: '#877f78',
  fertile_plain: '#b5b85c',
  sea_coast: '#4d9bb5',
};

export function SaxonyStartPicker({
  selectedSiteId,
  customCoords,
  onSelectSite,
  onSelectCustomPoint,
}: SaxonyStartPickerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectedSite = selectedSiteId ? getStartSiteById(selectedSiteId) : null;
  const resolvedCustom = useMemo(
    () => (customCoords ? resolveCustomStartLocation(customCoords.x, customCoords.y) : null),
    [customCoords],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const s = W / SAXONY_WORLD_SIZE;

    const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 20, W * 0.5, H * 0.5, W * 0.72);
    bg.addColorStop(0, '#dfc798');
    bg.addColorStop(1, '#a98a56');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.beginPath();
    SAXONY_NORTH_SEA_COAST.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x * s, y * s);
      else ctx.lineTo(x * s, y * s);
    });
    ctx.closePath();
    ctx.fillStyle = '#537b91';
    ctx.fill();
    ctx.strokeStyle = '#2d4b5e';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(43, 97, 130, 0.75)';
    ctx.lineWidth = 1.2;
    for (const [aId, bId] of SAXONY_SEA_ROUTES) {
      const a = SAXONY_NODE_BY_ID[aId];
      const b = SAXONY_NODE_BY_ID[bId];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * s, a.y * s);
      ctx.lineTo(b.x * s, b.y * s);
      ctx.stroke();
    }
    ctx.restore();

    ctx.lineCap = 'round';
    for (const r of SAXONY_RIVERS) {
      ctx.beginPath();
      r.points.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px * s, py * s);
        else ctx.lineTo(px * s, py * s);
      });
      ctx.strokeStyle = '#3c7193';
      ctx.lineWidth = Math.max(1.5, r.width * s * 1.15);
      ctx.stroke();
    }

    ctx.font = 'italic bold 9.5px Georgia, serif';
    ctx.fillStyle = 'rgba(66, 44, 22, 0.44)';
    ctx.textAlign = 'center';
    for (const reg of Object.values(SAXONY_REGIONS)) {
      ctx.fillText(reg.label.toUpperCase(), reg.labelX * s, reg.labelY * s);
    }

    for (const site of SAXONY_START_SITES) {
      const sx = site.x * s;
      const sy = site.y * s;
      const active = !customCoords && selectedSite?.id === site.id;
      if (active) {
        ctx.beginPath();
        ctx.arc(sx, sy, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(248, 212, 102, 0.35)';
        ctx.fill();
        ctx.strokeStyle = '#fae084';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(sx, sy, active ? 6.5 : 5, 0, Math.PI * 2);
      ctx.fillStyle = BIOME_MARKER_COLORS[site.biomeId];
      ctx.fill();
      ctx.strokeStyle = active ? '#fff4cc' : '#24160b';
      ctx.lineWidth = active ? 1.8 : 1.2;
      ctx.stroke();

      ctx.font = active ? 'bold 9px Georgia, serif' : '8px Georgia, serif';
      ctx.fillStyle = active ? '#1e1208' : '#2e1e0f';
      ctx.fillText(site.name, sx, sy + 13);
    }

    if (resolvedCustom) {
      const cx = resolvedCustom.x * s;
      const cy = resolvedCustom.y * s;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 224, 110, 0.32)';
      ctx.fill();
      ctx.strokeStyle = '#ffd966';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = BIOME_MARKER_COLORS[resolvedCustom.biomeId];
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = 'bold 9px Georgia, serif';
      ctx.fillStyle = '#1b1106';
      ctx.fillText('★ Старт', cx, cy - 13);
    }

    ctx.strokeStyle = 'rgba(58, 38, 18, 0.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
  }, [selectedSite?.id, customCoords, resolvedCustom]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * SAXONY_WORLD_SIZE;
    const wy = ((e.clientY - rect.top) / rect.height) * SAXONY_WORLD_SIZE;
    let best: SaxonyStartSiteConfig | null = null;
    let bestDist = 42;
    for (const site of SAXONY_START_SITES) {
      const d = Math.hypot(wx - site.x, wy - site.y);
      if (d < bestDist) {
        bestDist = d;
        best = site;
      }
    }
    if (best) onSelectSite(best);
    else onSelectCustomPoint(resolveCustomStartLocation(wx, wy));
  };

  const activeBiomeId = resolvedCustom?.biomeId ?? selectedSite?.biomeId ?? 'river_valley';
  const activeRegionId = resolvedCustom?.region ?? selectedSite?.region ?? 'ostphalia';
  const biome = BIOMES_CONFIG[activeBiomeId];
  const region = SAXONY_REGIONS[activeRegionId];
  const waterTag = biome.hasCoast ? '· морской берег' : biome.hasRiver ? '· у реки' : '· безречный край';

  return (
    <div className="space-y-2" data-testid="saxony-start-picker">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_218px] gap-2.5 items-start">
        <div className="space-y-1">
          <canvas
            ref={canvasRef}
            width={420}
            height={320}
            onClick={handleCanvasClick}
            data-testid="saxony-start-canvas"
            className="w-full aspect-[420/320] rounded-[2px] border border-[#5f472c] cursor-crosshair block"
          />
          <p className="text-[10px] text-[#baa98a]">
            Кликните по любой суше на карте для произвольного старта или выберите историческое место.
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="inset-slot p-2 space-y-1 text-[11px]" data-testid="saxony-start-summary">
            <div className="font-display font-bold text-[#f5d88e]">
              {resolvedCustom ? `Точка (${resolvedCustom.x}, ${resolvedCustom.y})` : selectedSite?.name}
            </div>
            <div className="text-[10px] text-[#c89b4b]">
              {region.label} · {biome.name} {waterTag}
            </div>
            <p className="text-[10px] text-[#d9c8a3] leading-snug">
              {resolvedCustom
                ? `Рядом: ${resolvedCustom.nearestNodes.join(', ')}.`
                : selectedSite?.summary}
            </p>
            <div className="text-[10px] text-[#98c979]">+ {biome.pros}</div>
            <div className="text-[10px] text-[#de8a78]">− {biome.cons}</div>
          </div>
          <div className="grid grid-cols-2 gap-1 max-h-[168px] overflow-y-auto iron-scroll pr-0.5">
            {SAXONY_START_SITES.map((site) => {
              const active = !customCoords && selectedSite?.id === site.id;
              return (
                <button
                  key={site.id}
                  type="button"
                  tabIndex={-1}
                  data-testid={`start-site-btn-${site.id}`}
                  onClick={() => onSelectSite(site)}
                  className={`px-1.5 py-1 rounded-[2px] text-[10px] text-left border truncate cursor-pointer ${
                    active
                      ? 'bg-[#6b4f26] border-[#e2bc63] text-[#fff4d0] font-semibold'
                      : 'bg-[#1a130c] border-[#443321] text-[#cfc0a2] hover:bg-[#261c12]'
                  }`}
                >
                  {site.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
