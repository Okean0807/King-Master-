import { useState } from 'react';
import { WATCHTOWER_RULES } from '../data/dogsConfig';
import { TIER4_RULES } from '../data/tier4BuildingsConfig';
import {
  getTowerMaxGarrison,
  getWatchtowerCandidates,
  getWatchtowerEffects,
  getWatchtowerGarrisonIds,
} from '../sim/watchtower';
import { useGameStore } from '../store/gameStore';

interface WatchtowerInspectorSectionProps {
  readonly buildingId: string;
}

export function WatchtowerInspectorSection({ buildingId }: WatchtowerInspectorSectionProps) {
  const settlement = useGameStore((s) => s.settlement);
  const assignWatchtowerArcher = useGameStore((s) => s.assignWatchtowerArcher);
  const removeWatchtowerArcher = useGameStore((s) => s.removeWatchtowerArcher);
  const [notice, setNotice] = useState<string | null>(null);

  const building = settlement.buildings.find((b) => b.id === buildingId);
  const isBergfried = building?.typeId === 'bergfried';
  const maxSlots = building ? getTowerMaxGarrison(building.typeId) : WATCHTOWER_RULES.maxGarrisonPerTower;
  const rangePct = isBergfried ? Math.round(TIER4_RULES.bergfried.rangeBonus * 100) : WATCHTOWER_RULES.garrisonRangeBonusPct;
  const dmgRedPct = isBergfried ? Math.round(TIER4_RULES.bergfried.incomingDamageReduction * 100) : WATCHTOWER_RULES.garrisonDamageReductionPct;

  const garrisonIds = getWatchtowerGarrisonIds(settlement, buildingId);
  const garrison = garrisonIds
    .map((id) => settlement.villagers.find((v) => v.id === id))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));
  const candidates = getWatchtowerCandidates(settlement, buildingId);
  const fx = getWatchtowerEffects(settlement);

  return (
    <div className="space-y-2 text-xs" data-testid="watchtower-inspector">
      <div className="inset-slot p-2 space-y-1 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Безопасность двора</span>
          <span className="font-mono-num font-bold text-[#89be63]">+{fx.securityMoodBonus} настроя</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Раннее оповещение</span>
          <span className="font-semibold text-[#f0cf88]">Активно</span>
        </div>
        <div className="text-[10px] font-mono-num text-[#baa684]">
          Бонус гарнизона: +{rangePct}% дальность · −{dmgRedPct}% входящий урон
        </div>
      </div>

      {notice && <div className="text-[11px] text-[#df6a58]">{notice}</div>}

      <div className="inset-slot p-2 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-display font-bold text-[#f0e2c6]">{isBergfried ? 'Гарнизон бергфрида' : 'Гарнизон вышки'}</span>
          <span className="font-mono-num text-[#c89b4b]" data-testid="watchtower-garrison-count">
            {garrison.length} / {maxSlots}
          </span>
        </div>

        {garrison.length === 0 ? (
          <p className="text-[10px] text-[#9b8a6c]">Никто не назначен в дозор.</p>
        ) : (
          <div className="space-y-1">
            {garrison.map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] px-2 py-1">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#f0e2c6] truncate">
                    {v.name} {v.equipment.weapon === 'bow' ? '🏹' : ''}
                  </div>
                  <div className="text-[10px] font-mono-num text-[#a89677]">
                    Охота {v.skills.hunting} · Бой {v.skills.combat}
                  </div>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid={`watchtower-remove-${v.id}`}
                  onClick={() => {
                    const res = removeWatchtowerArcher(buildingId, v.id);
                    setNotice(res.ok ? null : (res.reason ?? null));
                  }}
                  className="btn-iron btn-iron-crimson min-h-[28px] px-2 text-[10px] cursor-pointer"
                >
                  Снять
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {garrison.length < maxSlots && (
        <div className="inset-slot p-2 space-y-1">
          <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
            Назначить стрелка (лучники и охотники выше)
          </div>
          <div className="space-y-1 max-h-[120px] overflow-y-auto iron-scroll">
            {candidates.slice(0, 6).map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate text-[#e8dcc4]">
                  {v.name}
                  <span className="font-mono-num text-[10px] text-[#9b8a6c] ml-1">
                    ({v.equipment.weapon === 'bow' ? 'лук · ' : ''}ох.{v.skills.hunting}/бой {v.skills.combat})
                  </span>
                </span>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid={`watchtower-assign-${v.id}`}
                  onClick={() => {
                    const res = assignWatchtowerArcher(buildingId, v.id);
                    setNotice(res.ok ? null : (res.reason ?? null));
                  }}
                  className="btn-iron btn-iron-active min-h-[26px] px-2 text-[10px] font-semibold cursor-pointer shrink-0"
                >
                  В дозор
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
