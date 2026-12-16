import { FLEET_VESSEL_ORDER, FLEET_VESSELS_CONFIG } from '../data/fleetConfig';
import { SIEGE_WEAPON_ORDER, SIEGE_WEAPONS_CONFIG } from '../data/siegeConfig';
import { canBuildFleetVessel, getMaxFleetCapacity, getPortDefenseBonusFromFleet, getRiverFleet } from '../sim/riverFleet';
import type { SettlementState } from '../sim/settlement';
import { canCraftSiegeWeapon, getSiegeState } from '../sim/siege';
import { useGameStore } from '../store/gameStore';

export function SiegeWorkshopTab({
  settlement,
  onNotice,
}: {
  readonly settlement: SettlementState;
  readonly onNotice: (msg: string | null) => void;
}) {
  const buildSiegeWeaponAction = useGameStore((s) => s.buildSiegeWeaponAction);
  const buildFleetVesselAction = useGameStore((s) => s.buildFleetVesselAction);
  const sortieBurnEnemyRamAction = useGameStore((s) => s.sortieBurnEnemyRamAction);

  const siege = getSiegeState(settlement);
  const fleet = getRiverFleet(settlement);
  const fleetCap = getMaxFleetCapacity(settlement);
  const portBonus = Math.round(getPortDefenseBonusFromFleet(settlement) * 100);
  const hasEnemyRam =
    (settlement.pendingRaidWarning?.hasSiegeRam && !settlement.pendingRaidWarning?.ramBurned) ||
    (settlement.activeRaid?.hasSiegeRam && !settlement.activeRaid?.ramBurned);

  return (
    <div className="space-y-2.5 text-xs" data-testid="siege-workshop-tab">
      {hasEnemyRam && (
        <div className="inset-slot !border-[#b5473a] bg-[#2c1512] p-2 space-y-1.5">
          <div className="font-semibold text-[#f5b0a5]">У врага замечен осадный таран!</div>
          <button
            type="button"
            data-testid="siege-sortie-burn-ram"
            onClick={() => {
              const r = sortieBurnEnemyRamAction();
              onNotice(r.ok ? 'Вылазка удалась: таран врага сожжён!' : (r.reason ?? 'Вылазка не удалась'));
            }}
            className="btn-iron btn-iron-crimson w-full py-1.5 px-2 text-[11px] font-semibold cursor-pointer"
          >
            Вылазка: сжечь таран до штурма (мин. 2 дружинника)
          </button>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[#e5be75]">
            Осадные орудия
          </span>
          {siege.activeJob && (
            <span className="text-[10px] text-[#9de3ab] font-mono-num">
              Строится: {SIEGE_WEAPONS_CONFIG[siege.activeJob.weaponId].name} ({siege.activeJob.daysRemaining} дн.)
            </span>
          )}
        </div>
        {SIEGE_WEAPON_ORDER.map((wId) => {
          const cfg = SIEGE_WEAPONS_CONFIG[wId];
          const count = siege.stock[wId] ?? 0;
          const avail = canCraftSiegeWeapon(settlement, wId);
          return (
            <div key={wId} className="inset-slot p-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#f0e2c6]">{cfg.name}</span>
                <span className="font-mono-num text-[11px] text-[#e5be75]">В запасе: {count} шт.</span>
              </div>
              <div className="text-[10px] text-[#cbb892]">{cfg.shortEffect}</div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                <span className="text-[10px] text-[#a99878] font-mono-num">
                  {cfg.costLogs} брёв.{cfg.costIronKg > 0 ? ` · ${cfg.costIronKg} кг жел.` : ''}
                  {cfg.costFatKg > 0 ? ` · ${cfg.costFatKg} кг жира` : ''} · {cfg.costPfennigs} пф. · {cfg.buildDays} дн.
                </span>
                <button
                  type="button"
                  data-testid={`build-siege-${wId}`}
                  disabled={!avail.ok}
                  title={avail.reason}
                  onClick={() => {
                    const r = buildSiegeWeaponAction(wId);
                    onNotice(r.ok ? `Начата сборка: ${cfg.name}` : (r.reason ?? 'Недоступно'));
                  }}
                  className="btn-iron btn-iron-active px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {avail.ok ? 'Собрать' : (avail.reason ?? 'Недоступно')}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-1.5 pt-1 border-t border-[#43311e]">
        <div className="flex items-center justify-between">
          <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[#7db8dc]">
            Речной флот ({fleet.vessels.length}/{fleetCap})
          </span>
          {portBonus > 0 && (
            <span className="text-[10px] text-[#9de3ab]">Оборона порта +{portBonus}%</span>
          )}
        </div>
        {FLEET_VESSEL_ORDER.map((vId) => {
          const cfg = FLEET_VESSELS_CONFIG[vId];
          const count = fleet.vessels.filter((v) => v.type === vId).length;
          const avail = canBuildFleetVessel(settlement, vId);
          return (
            <div key={vId} className="inset-slot p-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#f0e2c6]">{cfg.name}</span>
                <span className="font-mono-num text-[11px] text-[#7db8dc]">На воде: {count} шт.</span>
              </div>
              <div className="text-[10px] text-[#cbb892]">{cfg.shortEffect}</div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                <span className="text-[10px] text-[#a99878] font-mono-num">
                  {cfg.costLogs} брёв. · {cfg.costIronKg} кг жел. · {cfg.costCloth} сукна · {cfg.costPfennigs} пф.
                </span>
                <button
                  type="button"
                  data-testid={`build-vessel-${vId}`}
                  disabled={!avail.ok}
                  title={avail.reason}
                  onClick={() => {
                    const r = buildFleetVesselAction(vId);
                    onNotice(r.ok ? `Спущено судно: ${cfg.name}` : (r.reason ?? 'Недоступно'));
                  }}
                  className="btn-iron btn-iron-verdant px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {avail.ok ? 'Построить' : (avail.reason ?? 'Недоступно')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
