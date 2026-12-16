import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BIOMES_CONFIG,
  BIOME_ORDER,
  MINIMAP_TERRAIN_COLORS,
  type BiomeId,
} from '../data/biomesConfig';
import { DEFAULT_CULTURE_ID, type CultureId } from '../data/culturesConfig';
import { DEFAULT_START_YEAR, START_YEAR_OPTIONS, type StartYearOption } from '../data/calendarConfig';
import { DEFAULT_START_SITE_ID } from '../data/saxonyStartSites';
import { APP_VERSION, MAP_SIZE_PRESETS, MAP_WIDTH, TERRAIN_LIST, type MapSizePresetId, type TerrainType } from '../data/worldConfig';
import { countTerrainTypes, generateMap, normalizeMapSeed } from '../sim/mapGen';
import { useGameStore } from '../store/gameStore';
import { CultureSelector } from './CultureSelector';
import { SaxonyStartPicker } from './SaxonyStartPicker';

const MINIMAP_SCALE = 1;

const LEGEND_ITEMS: ReadonlyArray<{ readonly id: TerrainType; readonly label: string }> = [
  { id: 'meadow', label: 'Луг' },
  { id: 'forest', label: 'Лес' },
  { id: 'river', label: 'Вода' },
  { id: 'stone', label: 'Камень' },
  { id: 'clay', label: 'Глина' },
  { id: 'swamp', label: 'Болото' },
  { id: 'road', label: 'Тракт' },
];

function rollRandomSeed(): number {
  return Math.floor(1000 + Math.random() * 999_000);
}

export function NewSettlementModal() {
  const isOpen = useGameStore((s) => s.newSettlementOpen);
  const currentBiomeId = useGameStore((s) => s.biomeId);
  const currentMapSeed = useGameStore((s) => s.mapSeed);
  const currentCulture = useGameStore((s) => s.settlement.culture ?? DEFAULT_CULTURE_ID);
  const closeModal = useGameStore((s) => s.closeNewSettlementModal);
  const foundNewSettlement = useGameStore((s) => s.foundNewSettlement);

  const [mode, setMode] = useState<'biome' | 'saxony'>('biome');
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(DEFAULT_START_SITE_ID);
  const [customCoords, setCustomCoords] = useState<{ readonly x: number; readonly y: number } | null>(null);
  const [selectedBiome, setSelectedBiome] = useState<BiomeId>(currentBiomeId);
  const [selectedCulture, setSelectedCulture] = useState<CultureId>(currentCulture);
  const [selectedStartYear, setSelectedStartYear] = useState<StartYearOption>(DEFAULT_START_YEAR);
  const [selectedMapPreset, setSelectedMapPreset] = useState<MapSizePresetId>('normal');
  const [seedInput, setSeedInput] = useState<string>(String(currentMapSeed));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectedMapSize = MAP_SIZE_PRESETS[selectedMapPreset]?.size ?? MAP_WIDTH;

  useEffect(() => {
    if (isOpen) {
      setSelectedBiome(currentBiomeId);
      setSelectedCulture(currentCulture);
      setSeedInput(String(currentMapSeed));
    }
  }, [isOpen, currentBiomeId, currentMapSeed, currentCulture]);

  const parsedSeed = useMemo(() => {
    const trimmed = seedInput.trim();
    if (!trimmed) return currentMapSeed;
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric)) return normalizeMapSeed(numeric);
    let hash = 2166136261;
    for (let i = 0; i < trimmed.length; i += 1) hash = Math.imul(hash ^ trimmed.charCodeAt(i), 16777619);
    return normalizeMapSeed(hash >>> 0);
  }, [seedInput, currentMapSeed]);

  const previewMap = useMemo(
    () => (isOpen ? generateMap(selectedBiome, parsedSeed, selectedMapSize, selectedMapSize) : null),
    [isOpen, selectedBiome, parsedSeed, selectedMapSize],
  );

  const terrainStats = useMemo(() => {
    if (!previewMap) return null;
    const counts = countTerrainTypes(previewMap);
    const total = previewMap.width * previewMap.height;
    const pct = (t: TerrainType) => Math.round((counts[t] / total) * 100);
    return {
      meadow: pct('meadow'),
      forest: pct('forest'),
      stone: pct('stone'),
      clay: pct('clay'),
      swamp: pct('swamp'),
      river: pct('river') + pct('shore'),
    };
  }, [previewMap]);

  useEffect(() => {
    if (!isOpen || !previewMap || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    const { width, height, tiles, landmarks, castleHillBounds } = previewMap;
    const colorById = TERRAIN_LIST.map((t) => MINIMAP_TERRAIN_COLORS[t]);
    for (let y = 0; y < height; y += 1) {
      const row = y * width;
      for (let x = 0; x < width; x += 1) {
        ctx.fillStyle = colorById[tiles[row + x]] ?? '#6d8c4a';
        ctx.fillRect(x * MINIMAP_SCALE, y * MINIMAP_SCALE, MINIMAP_SCALE, MINIMAP_SCALE);
      }
    }

    if (castleHillBounds) {
      ctx.strokeStyle = 'rgba(220, 198, 138, 0.78)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(castleHillBounds.x, castleHillBounds.y, castleHillBounds.width, castleHillBounds.height);
    }

    ctx.strokeStyle = '#f5d27a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(landmarks.clearingCenter.x * MINIMAP_SCALE + 1, landmarks.clearingCenter.y * MINIMAP_SCALE + 1, 9, 0, Math.PI * 2);
    ctx.stroke();

    if (BIOMES_CONFIG[selectedBiome].hasRiver || BIOMES_CONFIG[selectedBiome].hasCoast) {
      ctx.fillStyle = '#9fe2ff';
      ctx.fillRect(landmarks.portSite.x * MINIMAP_SCALE - 1, landmarks.portSite.y * MINIMAP_SCALE - 1, 4, 4);
    }
  }, [isOpen, previewMap, selectedBiome]);

  if (!isOpen) return null;

  const activeBiome = BIOMES_CONFIG[selectedBiome];

  const handleFound = () => {
    if (mode === 'saxony') {
      foundNewSettlement(selectedBiome, parsedSeed, {
        startSiteId: selectedSiteId ?? undefined,
        customCoords: customCoords ?? undefined,
        culture: selectedCulture,
        startYear: selectedStartYear,
        mapSize: selectedMapSize,
      });
    } else {
      foundNewSettlement(selectedBiome, parsedSeed, {
        culture: selectedCulture,
        startYear: selectedStartYear,
        mapSize: selectedMapSize,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#090604]/82 p-2 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Новое поселение — выбор народа, биома и карты"
      data-testid="new-settlement-modal"
      onClick={closeModal}
    >
      <div
        className="w-full max-w-3xl max-h-[90dvh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#f0e2c6] leading-tight">
              Новое поселение — Народ, Биом и Карта
            </h2>
            <p className="text-[10px] sm:text-[11px] text-[#baa98a] font-mono-num truncate">
              King-Master {APP_VERSION} · Саксония и пограничье {selectedMapSize}×{selectedMapSize} · Seed {parsedSeed}
            </p>
          </div>
          <button
            type="button" tabIndex={-1} aria-label="Закрыть генератор карты" onClick={closeModal}
            className="btn-iron min-w-[34px] min-h-[34px] flex items-center justify-center text-lg leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-3.5 py-2 border-b border-[#3d362f] bg-[#18120c] shrink-0">
          <button
            type="button" tabIndex={-1} data-testid="new-settlement-tab-biome"
            onClick={() => setMode('biome')}
            className={`btn-iron min-h-[32px] px-3 text-xs font-semibold cursor-pointer ${mode === 'biome' ? 'btn-iron-active' : ''}`}
          >
            Биомы (8) и Seed
          </button>
          <button
            type="button" tabIndex={-1} data-testid="new-settlement-tab-saxony"
            onClick={() => setMode('saxony')}
            className={`btn-iron min-h-[32px] px-3 text-xs font-semibold cursor-pointer ${mode === 'saxony' ? 'btn-iron-active' : ''}`}
          >
            Точка на карте Саксонии
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 inset-slot px-2.5 py-1.5 text-xs">
            <span className="font-semibold text-[#d7ba78]">Год основания:</span>
            <div className="flex gap-1.5">
              {START_YEAR_OPTIONS.map((yr) => (
                <button
                  key={yr} type="button" data-testid={`start-year-${yr}`}
                  onClick={() => setSelectedStartYear(yr)}
                  className={`btn-iron px-2 py-0.5 text-[11px] font-mono-num cursor-pointer ${selectedStartYear === yr ? 'btn-iron-active' : ''}`}
                >
                  {yr} г.
                </button>
              ))}
            </div>
            <span className="font-semibold text-[#d7ba78]">Карта:</span>
            <div className="flex gap-1">
              {(['small', 'normal', 'large'] as const).map((pid) => (
                <button
                  key={pid} type="button" data-testid={`map-size-${pid}`}
                  onClick={() => setSelectedMapPreset(pid)}
                  className={`btn-iron px-2 py-0.5 text-[11px] font-mono-num cursor-pointer ${selectedMapPreset === pid ? 'btn-iron-active' : ''}`}
                >
                  {MAP_SIZE_PRESETS[pid].size}×{MAP_SIZE_PRESETS[pid].size}
                </button>
              ))}
            </div>
          </div>
          <CultureSelector selectedCulture={selectedCulture} onSelectCulture={setSelectedCulture} />

          {mode === 'saxony' ? (
            <SaxonyStartPicker
              selectedSiteId={selectedSiteId}
              customCoords={customCoords}
              onSelectSite={(site) => {
                setSelectedSiteId(site.id);
                setCustomCoords(null);
                setSelectedBiome(site.biomeId);
                setSeedInput(String(site.defaultSeed));
              }}
              onSelectCustomPoint={(resolved) => {
                setSelectedSiteId(null);
                setCustomCoords({ x: resolved.x, y: resolved.y });
                setSelectedBiome(resolved.biomeId);
                setSeedInput(String(resolved.seed));
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-3">
              <div className="space-y-1.5">
                <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
                  Выберите биом (8 регионов)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {BIOME_ORDER.map((id) => {
                    const cfg = BIOMES_CONFIG[id];
                    const active = id === selectedBiome;
                    const waterLabel = cfg.hasCoast ? 'Море' : cfg.hasRiver ? 'Река' : 'Безречный';
                    return (
                      <button
                        key={id} type="button" tabIndex={-1} data-testid={`biome-opt-${id}`} aria-pressed={active}
                        onClick={() => setSelectedBiome(id)}
                        className={`btn-iron p-2 text-left cursor-pointer ${
                          active ? '!bg-[#2a2013] !border-[#d7a44a] shadow-[inset_0_0_0_1px_rgba(232,184,96,0.55)]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={`font-display text-xs font-bold truncate ${active ? 'text-[#f8e6bd]' : 'text-[#f0e2c6]'}`}>
                            {cfg.name}
                          </span>
                          <span className="text-[9px] font-mono-num px-1 py-0.5 bg-[#1b150e] border border-[#493b2a] text-[#d9c499] shrink-0">
                            {waterLabel}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#cfc0a2] leading-snug mt-0.5">{cfg.summary}</p>
                        <div className="mt-1 space-y-0.5 text-[9.5px] leading-tight">
                          <div className="text-[#89be63]">{cfg.pros}</div>
                          <div className="text-[#df906c]">{cfg.cons}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <div className="inset-slot p-2.5 flex flex-col items-center gap-2">
                  <div className="w-full flex items-center justify-between text-[10px]">
                    <span className="font-display font-bold uppercase tracking-wider text-[#c89b4b]">
                      Превью: {activeBiome.shortName}
                    </span>
                    <span className="font-mono-num text-[#baa98a]">{selectedMapSize}×{selectedMapSize}</span>
                  </div>

                  <canvas
                    ref={canvasRef} width={selectedMapSize * MINIMAP_SCALE} height={selectedMapSize * MINIMAP_SCALE}
                    data-testid="minimap-preview-canvas"
                    className="w-[184px] h-[184px] border border-[#564c42] bg-[#14110e] [image-rendering:pixelated]"
                  />

                  {terrainStats && (
                    <div className="w-full grid grid-cols-3 gap-1 text-[10px] font-mono-num text-[#d8c8aa]" data-testid="minimap-terrain-stats">
                      <span>Луга {terrainStats.meadow}%</span>
                      <span>Лес {terrainStats.forest}%</span>
                      <span>Вода {terrainStats.river}%</span>
                      <span>Камень {terrainStats.stone}%</span>
                      <span>Глина {terrainStats.clay}%</span>
                      <span>Болота {terrainStats.swamp}%</span>
                    </div>
                  )}

                  <div className="w-full flex flex-wrap justify-center gap-x-2 gap-y-1 pt-1 border-t border-[#2d2620]">
                    {LEGEND_ITEMS.map((item) => (
                      <span key={item.id} className="inline-flex items-center gap-1 text-[9px] text-[#baa98a]">
                        <span className="w-2 h-2 inline-block border border-[#14100c]" style={{ backgroundColor: MINIMAP_TERRAIN_COLORS[item.id] }} />
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="inset-slot p-2.5 space-y-1.5">
                  <label htmlFor="map-seed-input" className="block text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
                    Зерно карты (Seed)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="map-seed-input" type="text" inputMode="numeric" value={seedInput}
                      data-testid="map-seed-input" onChange={(e) => setSeedInput(e.target.value)} placeholder="842"
                      className="flex-1 min-w-0 bg-[#14100c] border border-[#4a4138] px-2 py-1.5 text-xs font-mono-num text-[#f0e2c6] focus:outline-none focus:border-[#c89b4b]"
                    />
                    <button
                      type="button" tabIndex={-1} data-testid="map-seed-random-btn"
                      onClick={() => setSeedInput(String(rollRandomSeed()))}
                      className="btn-iron min-h-[34px] px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      🎲 Случайный
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="panel-wood-header border-t border-[#3d362f] px-3.5 py-2.5 flex items-center justify-end gap-2 shrink-0">
          <button type="button" tabIndex={-1} onClick={closeModal} className="btn-iron min-h-[38px] px-3 text-xs font-semibold cursor-pointer">
            Отмена
          </button>
          <button
            type="button" tabIndex={-1} data-testid="found-settlement-btn" onClick={handleFound}
            className="btn-iron btn-iron-verdant min-h-[38px] px-4 text-xs sm:text-sm font-display font-bold cursor-pointer"
          >
            Основать поселение
          </button>
        </div>
      </div>
    </div>
  );
}
