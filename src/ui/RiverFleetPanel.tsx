import { useState } from 'react';
import { FLEET_RULES, FLEET_VESSELS_CONFIG, type FleetVesselId } from '../data/fleetConfig';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import type { SeasonId } from '../data/worldConfig';
import { canBuildFleetVessel, getMaxFleetCapacity, getRiverFleet } from '../sim/riverFleet';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';
import { ConfirmActionModal } from './ConfirmActionModal';

export function RiverFleetPanel({
  settlement,
  season,
  onNotice,
}: {
  readonly settlement: SettlementState;
  readonly season: SeasonId;
  readonly onNotice: (msg: string | null) => void;
}) {
  const buildFleetVesselAction = useGameStore((s) => s.buildFleetVesselAction);
  const [confirmVessel, setConfirmVessel] = useState<FleetVesselId | null>(null);

  const fleet = getRiverFleet(settlement);
  const cap = getMaxFleetCapacity(settlement);
  const activeRiverAgents = (settlement.worldMap?.agents ?? []).filter((a) => a.viaRiver);
  const isWinter = season === 'winter';
  const bargeCfg = FLEET_VESSELS_CONFIG.trade_barge;
  const canBarge = canBuildFleetVessel(settlement, 'trade_barge');

  return (
    <div className="space-y-2 text-xs" data-testid="river-fleet-panel">
      <div className="inset-slot p-2 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[#7db8dc]">Речной торговый флот</span>
          <span className="font-mono-num text-[11px] text-[#e5be75]">
            Судов: {fleet.vessels.length}/{cap}
          </span>
        </div>
        {isWinter && (
          <div className="rounded border border-[#4a6f8a] bg-[#162735] px-2 py-1 text-[10px] text-[#b8ddf5]">
            ❄ {FLEET_RULES.winterIceReason} — суда на зимовке в порту.
          </div>
        )}
        <div className="text-[10px] text-[#cbb892]">
          {bargeCfg.shortEffect}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
          <span className="text-[10px] text-[#a99878] font-mono-num">
            {bargeCfg.costLogs} брёв. · {bargeCfg.costIronKg} кг жел. · {bargeCfg.costCloth} сукна · {bargeCfg.costPfennigs} пф.
          </span>
          <button
            type="button"
            data-testid="trade-build-barge-btn"
            disabled={!canBarge.ok}
            title={canBarge.reason}
            onClick={() => setConfirmVessel('trade_barge')}
            className="btn-iron btn-iron-verdant px-2.5 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {canBarge.ok ? 'Построить ладью' : (canBarge.reason ?? 'Недоступно')}
          </button>
        </div>
      </div>

      {fleet.vessels.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-[#a99878] font-semibold">Приписанные суда</div>
          {fleet.vessels.map((v) => (
            <div key={v.id} className="inset-slot px-2 py-1 flex items-center justify-between text-[11px]">
              <span className="text-[#f0e2c6]">
                ⛵ «{v.name}» ({FLEET_VESSELS_CONFIG[v.type].name})
              </span>
              <span className="text-[10px] text-[#baa684]">
                {v.status === 'wintering' ? 'Зимовка' : v.status === 'sailing' ? 'В рейсе' : 'В порту'}
              </span>
            </div>
          ))}
        </div>
      )}

      {activeRiverAgents.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-[#7db8dc] font-semibold">Активные речные рейсы</div>
          {activeRiverAgents.map((a) => (
            <div key={a.id} className="inset-slot px-2 py-1 text-[10px] text-[#d9c8a3]">
              {SAXONY_NODE_BY_ID[a.targetNodeId]?.name ?? a.targetNodeId} ·{' '}
              {a.phase === 'outbound' ? 'Туда' : 'Обратно'} ({Math.round(a.progressDays)}/{a.oneWayDays} дн.)
            </div>
          ))}
        </div>
      )}

      <ConfirmActionModal
        open={confirmVessel !== null}
        title="Постройка речной ладьи"
        lines={[
          `Судно: ${bargeCfg.name}`,
          `Расход: ${bargeCfg.costLogs} брёвен, ${bargeCfg.costIronKg} кг железа, ${bargeCfg.costCloth} сукна, ${bargeCfg.costPfennigs} пф.`,
          bargeCfg.shortEffect,
        ]}
        confirmLabel="Спустить на воду"
        confirmVariant="verdant"
        testId="fleet-build-confirm-modal"
        onConfirm={() => {
          if (confirmVessel) {
            const r = buildFleetVesselAction(confirmVessel);
            onNotice(r.ok ? `Ладья спущена на воду!` : (r.reason ?? 'Ошибка постройки'));
          }
          setConfirmVessel(null);
        }}
        onCancel={() => setConfirmVessel(null)}
      />
    </div>
  );
}
