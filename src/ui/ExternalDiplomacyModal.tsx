import { SAXONY_FACTIONS, SAXONY_NODES } from '../data/saxonyMapConfig';
import { isBishopricNodeConfig } from '../sim/bishops';
import { computeCounterIntelVigilance } from '../sim/counterIntel';
import { getDiplomacyStatus } from '../sim/worldTick';
import { useGameStore } from '../store/gameStore';

interface ExternalDiplomacyModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function ExternalDiplomacyModal({ open, onClose }: ExternalDiplomacyModalProps) {
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const toggleWorldMap = useGameStore((s) => s.toggleWorldMap);
  const openEspionage = useGameStore((s) => s.openEspionageModal);

  if (!open) return null;

  const day = calendar.totalDaysElapsed + 1;
  const wm = settlement.worldMap;
  const aiWars = wm?.aiWars ?? [];
  const bishoprics = SAXONY_NODES.filter((c) => isBishopricNodeConfig(c));
  const majorNodes = SAXONY_NODES.filter((c) => c.id !== 'player_capital' && c.tier >= 4).slice(0, 8);
  const vigilance = computeCounterIntelVigilance(settlement, day);

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/75 p-2 sm:p-4" data-testid="diplomacy-modal">
      <div className="surface-parchment w-full max-w-2xl max-h-[88dvh] rounded-md flex flex-col overflow-hidden text-[#2a1c12] text-xs">
        <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#8a6a42]/40 shrink-0">
          <div>
            <h2 className="font-display font-bold text-sm sm:text-base text-[#2a1c12]">Внешняя дипломатия и Разведка</h2>
            <p className="text-[11px] text-[#5d4327]">Карта Саксонии, войны ИИ, епископства и лазутчики</p>
          </div>
          <button type="button" onClick={onClose} className="btn-iron px-2.5 py-1 text-xs cursor-pointer" data-testid="diplomacy-close-btn">×</button>
        </div>

        <div className="p-3 overflow-y-auto space-y-2.5">
          <div className="flex flex-wrap gap-2">
            <button type="button" data-testid="diplo-open-map-btn" onClick={() => { onClose(); toggleWorldMap(); }} className="btn-iron btn-iron-active px-3 py-1.5 text-xs font-semibold cursor-pointer">
              🧭 Открыть карту Саксонии
            </button>
            <button type="button" data-testid="diplo-open-espionage-btn" onClick={() => { onClose(); openEspionage(); }} className="btn-iron px-3 py-1.5 text-xs font-semibold cursor-pointer">
              👁 Разведка и Контрразведка (Бдительность {vigilance}%)
            </button>
          </div>

          <div className="inset-slot p-2.5 space-y-1.5">
            <div className="font-semibold text-[#f0d89e]">Войны ИИ-соседей ({aiWars.length})</div>
            {aiWars.length === 0 ? (
              <div className="text-[11px] text-[#baa684]">В Саксонии сейчас нет крупных междоусобных войн.</div>
            ) : (
              aiWars.map((w) => (
                <div key={w.id} className="bg-[#2c1914] border border-[#733a2c] rounded px-2 py-1 flex justify-between">
                  <span>⚔ {w.attackerName} vs {w.defenderName}</span>
                  <span className="text-[#cbb892]">до дн. {w.endDay}</span>
                </div>
              ))
            )}
          </div>

          <div className="inset-slot p-2.5 space-y-1.5" data-testid="diplo-alliances-box">
            <div className="font-semibold text-[#f0d89e]">
              Брачные союзы ИИ-домов ({(wm?.aiAlliances ?? []).length}) · Претензии рода ({(settlement.playerClaims ?? []).length})
            </div>
            {(wm?.aiAlliances ?? []).length === 0 ? (
              <div className="text-[11px] text-[#baa684]">Брачных союзов между ИИ-домами пока нет.</div>
            ) : (
              (wm?.aiAlliances ?? []).map((al) => (
                <div key={al.id} className="bg-[#1b140d] border border-[#4a3723] rounded px-2 py-1 flex justify-between text-[11px]">
                  <span>💍 {al.nodeAName} ↔ {al.nodeBName}</span>
                  <span className="text-[#9b8d72]">с дн. {al.formedDay}</span>
                </div>
              ))
            )}
          </div>

          <div className="inset-slot p-2.5 space-y-1.5">
            <div className="font-semibold text-[#f0d89e]">Ключевые центры и Епископства ({bishoprics.length})</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {majorNodes.map((cfg) => {
                const rt = wm?.nodes[cfg.id];
                const diplo = rt ? getDiplomacyStatus(rt) : null;
                return (
                  <div key={cfg.id} className="bg-[#1b140d] border border-[#453421] rounded px-2 py-1 flex items-center justify-between">
                    <span>{isBishopricNodeConfig(cfg) ? '⛪ ' : ''}{cfg.name} ({SAXONY_FACTIONS[cfg.faction].label})</span>
                    {diplo && <span style={{ color: diplo.color }}>{rt!.relations >= 0 ? `+${rt!.relations}` : rt!.relations}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
