import { SPY_MISSIONS, SPY_MISSION_ORDER, type SpyMissionId } from '../data/espionageConfig';
import { computeSpyMissionChance, getEffectiveNodeIntel, pickBestSpyVillager } from '../sim/espionage';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';

interface WorldMapEspionageSectionProps {
  readonly nodeId: string;
  readonly settlement: SettlementState;
  readonly currentDay: number;
  readonly onFeedback: (ok: boolean, text: string) => void;
}

export function WorldMapEspionageSection({
  nodeId,
  settlement,
  currentDay,
  onFeedback,
}: WorldMapEspionageSectionProps) {
  const sendSpyMission = useGameStore((s) => s.sendSpyMission);
  const intel = getEffectiveNodeIntel(settlement.worldMap, nodeId, currentDay);
  const isInfiltrated = intel.infiltratedUntilDay >= currentDay;
  const hasGateBonus = intel.sabotageBonusUntilDay >= currentDay;
  const bestSpy = pickBestSpyVillager(settlement);

  const handleDispatch = (missionId: SpyMissionId) => {
    const res = sendSpyMission(nodeId, missionId, bestSpy?.id);
    const label = SPY_MISSIONS[missionId].label;
    onFeedback(res.ok, res.ok ? `Лазутчик отправлен: ${label}` : (res.reason ?? 'Недоступно'));
  };

  return (
    <div className="bg-[#1b140d]/85 border border-[#4a3723] rounded p-2 flex flex-col gap-1.5" data-testid="wm-espionage-section">
      <div className="flex items-center justify-between gap-1 text-[11px]">
        <span className="font-semibold text-[#e6c478]">Разведка и Лазутчики</span>
        <span className="text-[10px] text-[#b8a582]">
          {bestSpy ? `Агент: ${bestSpy.name}` : 'Нет свободного агента'}
        </span>
      </div>
      {(isInfiltrated || hasGateBonus) && (
        <div className="flex flex-wrap gap-1 text-[10px]">
          {isInfiltrated && (
            <span className="px-1.5 py-0.5 rounded bg-[#233d28] text-[#9de3ab] border border-[#3e6b46]">
              Внедрение активно до дн. {intel.infiltratedUntilDay}
            </span>
          )}
          {hasGateBonus && (
            <span className="px-1.5 py-0.5 rounded bg-[#472b19] text-[#f5b46e] border border-[#7c4928]">
              Стража подкуплена (+25% атаки до дн. {intel.sabotageBonusUntilDay})
            </span>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
        {SPY_MISSION_ORDER.map((mId) => {
          const cfg = SPY_MISSIONS[mId];
          const chance = Math.round(computeSpyMissionChance(bestSpy, mId, isInfiltrated) * 100);
          const locked = (cfg.requiresInfiltration && !isInfiltrated) || !bestSpy || settlement.resources.pfennigs < cfg.costPf;
          return (
            <button
              key={mId}
              type="button"
              disabled={locked}
              title={cfg.shortDesc}
              data-testid={`wm-spy-${mId}`}
              onClick={() => handleDispatch(mId)}
              className="btn-iron px-2 py-1 text-[10px] text-left disabled:opacity-45 cursor-pointer flex items-center justify-between gap-1"
            >
              <span className="truncate">{cfg.label}</span>
              <span className="shrink-0 text-[#f3d485]">{cfg.costPf} пф. · {chance}%</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
