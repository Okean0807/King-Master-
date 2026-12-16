import { useState } from 'react';
import { FORTIFICATION_BY_TIER, SIEGE_WEAPON_ORDER, SIEGE_WEAPONS_CONFIG, type SiegeWeaponId } from '../data/siegeConfig';
import type { SaxonyNodeConfig } from '../data/saxonyMapConfig';
import type { SeasonId } from '../data/worldConfig';
import type { SettlementState } from '../sim/settlement';
import { computeSiegeModifiers, getSiegeState } from '../sim/siege';
import { computeExpeditionFoodCostKg, getBusyExpeditionSquadIds } from '../sim/worldAgents';
import type { ExpeditionModeId, WorldNodeRuntimeState } from '../sim/worldTick';
import { useGameStore } from '../store/gameStore';

export function WorldMapExpeditionSection({
  cfg,
  node,
  settlement,
  season,
  riverReachable,
  onFeedback,
}: {
  readonly cfg: SaxonyNodeConfig;
  readonly node: WorldNodeRuntimeState;
  readonly settlement: SettlementState;
  readonly season: SeasonId;
  readonly riverReachable: boolean;
  readonly onFeedback: (res: { ok: boolean; reason?: string }, okText: string) => void;
}) {
  const sendWorldExpedition = useGameStore((s) => s.sendWorldExpedition);
  const [selectedSquadId, setSelectedSquadId] = useState<string>(settlement.squads[0]?.id ?? 'squad-1');
  const [siegeLoadout, setSiegeLoadout] = useState<SiegeWeaponId[]>([]);
  const [viaRiver, setViaRiver] = useState(false);

  const isWinter = season === 'winter';
  const busySquads = getBusyExpeditionSquadIds(settlement);
  const squadFightersCount = (squadId: string) =>
    settlement.villagers.filter((v) => (v.role === 'retainer' || v.isMercenary) && v.squadId === squadId).length;
  const chosenFighters = squadFightersCount(selectedSquadId);
  const expCost = computeExpeditionFoodCostKg(Math.max(1, chosenFighters), cfg.id, season, settlement.worldMap);
  const siegeStock = getSiegeState(settlement).stock;
  const hasWarship = (settlement.riverFleet?.vessels ?? []).some((v) => v.type === 'war_longship');
  const fort = FORTIFICATION_BY_TIER[cfg.tier];
  const siegeMods = computeSiegeModifiers(cfg.tier, siegeLoadout);

  const toggleSiegeItem = (wId: SiegeWeaponId) => {
    setSiegeLoadout((prev) => (prev.includes(wId) ? prev.filter((x) => x !== wId) : [...prev, wId]));
  };

  return (
    <div className="bg-black/25 rounded p-1.5 border border-[#593228] flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[#e69a8a]">Военный поход</span>
        <span className="text-[10px] text-[#cbb892]">
          Провиант: {expCost.foodKg} кг{isWinter ? ' (×1.35 зима)' : ''}
        </span>
      </div>

      {cfg.tier >= 3 && (
        <div className="text-[10px] text-[#d9c8a3] bg-[#211710] rounded px-1.5 py-1 border border-[#4a3723]">
          Укрепления: {fort.label} · бонус стен +{Math.round(siegeMods.effectiveWallPenalty * 100)}%
        </div>
      )}

      <select
        value={selectedSquadId}
        onChange={(e) => setSelectedSquadId(e.target.value)}
        className="bg-[#231910] border border-[#5a432b] rounded px-1.5 py-1 text-[11px] text-[#f0e0bd]"
      >
        {settlement.squads.map((sq) => {
          const cnt = squadFightersCount(sq.id);
          const busy = busySquads.has(sq.id);
          return (
            <option key={sq.id} value={sq.id}>
              {sq.name} ({cnt} бойц.{busy ? ' · в походе' : ''})
            </option>
          );
        })}
      </select>

      {SIEGE_WEAPON_ORDER.some((wId) => (siegeStock[wId] ?? 0) > 0) && (
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          {SIEGE_WEAPON_ORDER.map((wId) => {
            const cnt = siegeStock[wId] ?? 0;
            if (cnt <= 0) return null;
            const checked = siegeLoadout.includes(wId);
            return (
              <label key={wId} className="inline-flex items-center gap-1 cursor-pointer bg-[#241a11] border border-[#544029] rounded px-1.5 py-0.5">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSiegeItem(wId)}
                  data-testid={`wm-siege-check-${wId}`}
                />
                <span>{SIEGE_WEAPONS_CONFIG[wId].name} ({cnt})</span>
              </label>
            );
          })}
        </div>
      )}

      {riverReachable && hasWarship && (
        <label className="inline-flex items-center gap-1.5 text-[10px] text-[#8ec8ec] cursor-pointer">
          <input
            type="checkbox"
            checked={viaRiver}
            disabled={isWinter}
            onChange={(e) => setViaRiver(e.target.checked)}
            data-testid="wm-expedition-river-check"
          />
          <span>
            По реке на драккаре (×1.8 скор.{isWinter ? ', ледостав!' : ''})
          </span>
        </label>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="wm-send-raid"
          onClick={() =>
            onFeedback(
              sendWorldExpedition(cfg.id, selectedSquadId, 'raid' as ExpeditionModeId, siegeLoadout, viaRiver),
              `Отряд выступил на ${cfg.name}`,
            )
          }
          className="btn-iron py-1 px-2 text-[11px] rounded border-[#8f3f32]"
        >
          {cfg.kind === 'bandit_camp' ? 'Зачистить лагерь' : 'Набег'}
        </button>
        {cfg.kind !== 'bandit_camp' && (
          <button
            type="button"
            data-testid="wm-send-subjugate"
            disabled={node.vassalized}
            onClick={() =>
              onFeedback(
                sendWorldExpedition(cfg.id, selectedSquadId, 'subjugate', siegeLoadout, viaRiver),
                `Поход на подчинение ${cfg.name} начат`,
              )
            }
            className="btn-iron py-1 px-2 text-[11px] rounded disabled:opacity-45"
          >
            {node.vassalized ? 'Уже вассал' : 'Подчинить'}
          </button>
        )}
      </div>
    </div>
  );
}
