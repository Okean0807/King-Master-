import { useState } from 'react';
import type { SeasonId } from '../data/worldConfig';
import { computeHudResourceClusters, type HudClusterId } from '../sim/hudClusters';
import type { SettlementState } from '../sim/settlement';
import { ClusterIconById } from './icons/MedievalResourceIcons';

export function HudResourceCluster({
  settlement,
  season,
}: {
  readonly settlement: SettlementState;
  readonly season: SeasonId;
}) {
  const [openId, setOpenId] = useState<HudClusterId | null>(null);
  const clusters = computeHudResourceClusters(settlement, season);
  const openCluster = clusters.find((c) => c.id === openId) ?? null;

  return (
    <div className="relative flex items-center gap-1 sm:gap-1.5" data-testid="hud-resource-clusters">
      {clusters.map((cl) => {
        const isOpen = openId === cl.id;
        return (
          <button
            key={cl.id}
            type="button"
            tabIndex={-1}
            data-testid={`hud-cluster-${cl.id}`}
            aria-expanded={isOpen}
            onClick={(e) => {
              setOpenId(isOpen ? null : cl.id);
              e.currentTarget.blur();
            }}
            className={`btn-iron-carved px-1.5 sm:px-2 py-1 min-h-[34px] flex items-center gap-1 text-left cursor-pointer ${
              isOpen ? 'btn-iron-carved-active' : ''
            } ${cl.alert ? '!border-[#b5473a] bg-[#2f1512]' : ''}`}
          >
            <ClusterIconById id={cl.id} className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <div className="leading-tight min-w-0">
              <div className="font-mono-num text-[10px] sm:text-[11px] font-bold text-[#f3e3be] whitespace-nowrap">
                {cl.headline}
              </div>
              <div className={`font-mono-num text-[9px] whitespace-nowrap ${cl.alert ? 'text-[#f59f91]' : 'text-[#b7a37e]'}`}>
                {cl.subline}
              </div>
            </div>
          </button>
        );
      })}

      {openCluster && (
        <div
          className="absolute left-0 top-full mt-1.5 z-40 w-56 surface-oak p-2.5 text-xs shadow-2xl"
          data-testid={`hud-cluster-popover-${openCluster.id}`}
        >
          <div className="flex items-center justify-between border-b border-[#4d453d] pb-1 mb-1.5">
            <span className="font-display font-bold text-[#f0d89e]">{openCluster.label}</span>
            <button
              type="button"
              onClick={() => setOpenId(null)}
              className="text-xs text-[#baa684] hover:text-white px-1 cursor-pointer"
            >
              ×
            </button>
          </div>
          <div className="space-y-1">
            {openCluster.details.map((d) => (
              <div key={d.label} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#cbb892]">{d.label}</span>
                <span className="font-mono-num font-semibold text-[#f3e3be]">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
