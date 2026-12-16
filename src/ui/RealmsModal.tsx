import { useState } from 'react';
import { BIOMES_CONFIG } from '../data/biomesConfig';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { SETTLEMENT_TIER_META } from '../sim/progression';
import { getVassalLoyalty } from '../sim/vassals';
import { useGameStore } from '../store/gameStore';

interface RealmsModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function RealmsModal({ open, onClose }: RealmsModalProps) {
  const settlement = useGameStore((s) => s.settlement);
  const biomeId = useGameStore((s) => s.biomeId);
  const openWorldMap = useGameStore((s) => s.toggleWorldMap);
  const callVassalLevy = useGameStore((s) => s.callVassalLevy);
  const [tab, setTab] = useState<'capital' | 'lands' | 'vassals'>('capital');
  const [msg, setMsg] = useState<string | null>(null);

  if (!open) return null;

  const tierMeta = SETTLEMENT_TIER_META[settlement.settlementTier];
  const biome = BIOMES_CONFIG[biomeId];
  const fieldPlots = Object.values(settlement.fieldPlots);
  const avgFertility = fieldPlots.length > 0
    ? Math.round((fieldPlots.reduce((s, p) => s + p.fertility, 0) / fieldPlots.length) * 100)
    : 100;
  const vassals = Object.entries(settlement.worldMap?.nodes ?? {}).filter(([, n]) => n.vassalized);

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/75 p-2 sm:p-4" data-testid="realms-modal">
      <div className="panel-wood frame-iron w-full max-w-2xl max-h-[88dvh] rounded-md flex flex-col overflow-hidden text-[#efe2c4] text-xs">
        <div className="panel-wood-header flex items-center justify-between px-3.5 py-2 shrink-0">
          <div>
            <h2 className="font-display font-bold text-sm sm:text-base text-[#f5d98e]">Земли и Владения</h2>
            <p className="text-[11px] text-[#baa684]">{tierMeta.shortLabel} · {biome.name}</p>
          </div>
          <button type="button" onClick={onClose} className="btn-iron px-2.5 py-1 text-xs cursor-pointer" data-testid="realms-close-btn">×</button>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#19120c] border-b border-[#4a3723] shrink-0 overflow-x-auto">
          <button type="button" onClick={() => setTab('capital')} className={`btn-iron px-2.5 py-1 text-xs cursor-pointer ${tab === 'capital' ? 'btn-iron-active' : ''}`}>Столица</button>
          <button type="button" onClick={() => setTab('lands')} className={`btn-iron px-2.5 py-1 text-xs cursor-pointer ${tab === 'lands' ? 'btn-iron-active' : ''}`}>Наделы и Поля</button>
          <button type="button" onClick={() => setTab('vassals')} className={`btn-iron px-2.5 py-1 text-xs cursor-pointer ${tab === 'vassals' ? 'btn-iron-active' : ''}`}>Вассалы ({vassals.length})</button>
        </div>

        <div className="p-3 overflow-y-auto space-y-2.5">
          {msg && <div className="inset-slot px-2.5 py-1.5 text-[#f3d485]">{msg}</div>}

          {tab === 'capital' && (
            <div className="space-y-2">
              <div className="inset-slot p-2.5 space-y-1">
                <div className="font-semibold text-[#f0d89e]">{tierMeta.title} (Тир {settlement.settlementTier})</div>
                <div className="text-[#cbb892]">Население: {settlement.population} чел. · Построек: {settlement.buildings.filter((b) => b.status === 'completed').length}</div>
                <div className="text-[#cbb892]">Плодородие пашни: {avgFertility}% · Полей: {fieldPlots.length}</div>
              </div>
            </div>
          )}

          {tab === 'lands' && (
            <div className="inset-slot p-2.5 space-y-1.5">
              <div className="font-semibold text-[#f0d89e]">Природные условия удела</div>
              <div>Биом: {biome.name} ({biome.hasCoast ? 'выход к морю' : biome.hasRiver ? 'судоходная река' : 'безречный край'})</div>
              <div className="text-[#cbb892]">Регион: {biome.shortName}</div>
              <button type="button" onClick={() => { onClose(); openWorldMap(); }} className="btn-iron px-3 py-1 text-xs cursor-pointer">
                Открыть карту Саксонии
              </button>
            </div>
          )}

          {tab === 'vassals' && (
            <div className="space-y-2">
              {vassals.length === 0 ? (
                <div className="inset-slot p-2.5 text-[#baa684]">У вас пока нет вассальных узлов. Покоряйте соседей на карте Саксонии.</div>
              ) : (
                vassals.map(([id, n]) => (
                  <div key={id} className="inset-slot p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#f0d89e]">{SAXONY_NODE_BY_ID[id]?.name ?? id}</div>
                      <div className="text-[11px] text-[#cbb892]">Лояльность: {getVassalLoyalty(n)}% · Гарнизон: {n.garrison}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const r = callVassalLevy(id);
                        setMsg(r.ok ? 'Призван Heerbann вассала!' : (r.reason ?? 'Недоступно'));
                      }}
                      className="btn-iron px-2.5 py-1 text-[11px] cursor-pointer"
                    >
                      Призыв Heerbann
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
