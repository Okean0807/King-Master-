import { useState } from 'react';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import type { SettlementState } from '../sim/settlement';
import {
  canPeacefullyVassalize,
  getAvailableGovernorCandidates,
  getVassalLoyalty,
  getVassalTributeRate,
  VASSAL_RULES,
  type VassalGovernor,
  type VassalTributeRate,
} from '../sim/vassals';
import type { WorldNodeRuntimeState } from '../sim/worldTick';
import { useGameStore } from '../store/gameStore';

interface WorldMapVassalSectionProps {
  readonly nodeId: string;
  readonly node: WorldNodeRuntimeState;
  readonly settlement: SettlementState;
  readonly currentDay: number;
  readonly onFeedback: (ok: boolean, text: string) => void;
}

export function WorldMapVassalSection({
  nodeId,
  node,
  settlement,
  currentDay,
  onFeedback,
}: WorldMapVassalSectionProps) {
  const vassalizePeacefully = useGameStore((s) => s.vassalizeNodePeacefully);
  const assignGovernor = useGameStore((s) => s.assignVassalGovernor);
  const setTributeRate = useGameStore((s) => s.setVassalTributeRate);
  const callLevy = useGameStore((s) => s.callVassalLevy);
  const [selectedGovVal, setSelectedGovVal] = useState<string>('');

  const cfg = SAXONY_NODE_BY_ID[nodeId];
  if (!cfg || cfg.id === 'player_capital' || cfg.kind === 'bandit_camp') return null;

  if (!node.vassalized) {
    const check = canPeacefullyVassalize(settlement, nodeId);
    if (!check.ok) return null;
    return (
      <div className="bg-[#231b0e] rounded p-2 border border-[#a98137] flex flex-col gap-1.5">
        <div className="text-[11px] font-semibold text-[#f3cf78]">Мирная вассализация доступна</div>
        <div className="text-[10px] text-[#d5c39c]">
          Отношения ≥ 80 и ваш Тир ({settlement.settlementTier}) выше Тира {cfg.name} ({cfg.tier}).
        </div>
        <button
          type="button"
          data-testid="wm-peaceful-vassalize-btn"
          onClick={() => {
            const res = vassalizePeacefully(nodeId);
            onFeedback(res.ok, res.ok ? `${cfg.name} стал вашим вассалом!` : (res.reason ?? 'Ошибка'));
          }}
          className="btn-iron btn-iron-active py-1.5 px-2 text-[11px] font-bold rounded cursor-pointer"
        >
          Принять присягу вассала (+10 Престижа)
        </button>
      </div>
    );
  }

  const loyalty = getVassalLoyalty(node);
  const rate = getVassalTributeRate(node);
  const { dynasty, retainers } = getAvailableGovernorCandidates(settlement);
  const allOptions: readonly VassalGovernor[] = [...dynasty, ...retainers];
  const lastLevyDay = node.lastLevyDay ?? null;
  const levyWait =
    lastLevyDay !== null ? Math.max(0, VASSAL_RULES.levyCooldownDays - (currentDay - lastLevyDay)) : 0;
  const pendingLevy = settlement.worldMap?.pendingLevyBonus ?? 0;

  const loyaltyColor =
    loyalty < VASSAL_RULES.disloyalAlertThreshold
      ? '#e25c4b'
      : loyalty < 45
        ? '#e0a94f'
        : '#76bd68';

  const specialtyLabel =
    cfg.kind === 'salt_mines'
      ? 'пф. + соль'
      : cfg.kind === 'harz_mines'
        ? 'пф. + серебро и железо'
        : 'пф. + зерно';

  return (
    <div
      className="bg-[#1e170d] rounded p-2 border border-[#b0883b] flex flex-col gap-2"
      data-testid="wm-vassal-panel"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[11px] text-[#f5d580]">♛ Вассальное владение</span>
        <span className="text-[10px] text-[#cbb892]">Дань раз в сезон ({specialtyLabel})</span>
      </div>

      {/* Loyalty bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#c7b38b]">Лояльность вассала</span>
          <span
            className="font-mono-num font-bold"
            style={{ color: loyaltyColor }}
            data-testid="wm-vassal-loyalty"
          >
            {loyalty}%{loyalty < 20 ? ' (риск мятежа!)' : ''}
          </span>
        </div>
        <div className="w-full h-2 bg-black/50 border border-[#4a3924] rounded-[2px] overflow-hidden">
          <div
            className="h-full transition-all"
            style={{ width: `${Math.max(2, loyalty)}%`, backgroundColor: loyaltyColor }}
          />
        </div>
      </div>

      {/* Tribute rate */}
      <div className="space-y-1">
        <div className="text-[10px] text-[#c7b38b]">Ставка сезонной дани:</div>
        <div className="grid grid-cols-3 gap-1">
          {(['low', 'normal', 'high'] as const).map((rId: VassalTributeRate) => {
            const meta = VASSAL_RULES.tributeRates[rId];
            return (
              <button
                key={rId}
                type="button"
                data-testid={`wm-tribute-${rId}`}
                onClick={() => {
                  const res = setTributeRate(nodeId, rId);
                  onFeedback(res.ok, res.ok ? `Ставка дани: ${meta.label}` : (res.reason ?? 'Ошибка'));
                }}
                className={`py-1 px-1 rounded text-[10px] border cursor-pointer ${
                  rate === rId
                    ? 'bg-[#6b4f26] border-[#e2bc63] text-[#fff4d0] font-bold'
                    : 'bg-black/35 border-[#4b3824] text-[#d5c39c]'
                }`}
              >
                {meta.short}
              </button>
            );
          })}
        </div>
      </div>

      {/* Governor assignment */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-[#c7b38b]">Наместник:</span>
          <span className="text-[#f0dca4] font-semibold" data-testid="wm-vassal-governor">
            {node.governor
              ? `${node.governor.name} (${node.governor.kind === 'dynasty' ? '+15 лоял.' : '+10 гарн.'})`
              : 'Не назначен'}
          </span>
        </div>
        <div className="flex gap-1">
          <select
            value={selectedGovVal}
            onChange={(e) => setSelectedGovVal(e.target.value)}
            data-testid="wm-governor-select"
            className="flex-1 min-w-0 bg-[#231910] border border-[#5a432b] rounded px-1.5 py-1 text-[10px] text-[#f0e0bd]"
          >
            <option value="">— Выбрать наместника —</option>
            {dynasty.map((g) => (
              <option key={g.id} value={`dynasty:${g.id}`}>
                Родня: {g.name} (+15 лоял.)
              </option>
            ))}
            {retainers.map((g) => (
              <option key={g.id} value={`retainer:${g.id}`}>
                Дружина: {g.name} (+10 гарн.)
              </option>
            ))}
          </select>
          <button
            type="button"
            data-testid="wm-assign-governor-btn"
            disabled={!selectedGovVal && !node.governor}
            onClick={() => {
              if (!selectedGovVal) {
                const res = assignGovernor(nodeId, null);
                onFeedback(res.ok, res.ok ? 'Наместник отозван' : (res.reason ?? 'Ошибка'));
                return;
              }
              const [kind, id] = selectedGovVal.split(':');
              const picked = allOptions.find((g) => g.kind === kind && g.id === id) ?? null;
              const res = assignGovernor(nodeId, picked);
              if (res.ok) setSelectedGovVal('');
              onFeedback(res.ok, res.ok ? `Назначен наместник: ${picked?.name ?? ''}` : (res.reason ?? 'Ошибка'));
            }}
            className="btn-iron px-2 py-1 text-[10px] rounded shrink-0 cursor-pointer disabled:opacity-45"
          >
            {selectedGovVal ? 'Назначить' : 'Снять'}
          </button>
        </div>
      </div>

      {/* Call vassal levy */}
      <button
        type="button"
        data-testid="wm-call-levy-btn"
        disabled={levyWait > 0}
        onClick={() => {
          const res = callLevy(nodeId);
          onFeedback(
            res.ok,
            res.ok ? `Отряд вассала призван (−10 лояльности)!` : (res.reason ?? 'Ошибка'),
          );
        }}
        className="btn-iron py-1.5 px-2 text-[11px] font-semibold rounded cursor-pointer disabled:opacity-45"
      >
        {levyWait > 0
          ? `Отряд вассала через ${levyWait} дн.`
          : `Призвать отряд вассала (−10 лояльности)${pendingLevy > 0 ? ` · в резерве +${pendingLevy}` : ''}`}
      </button>
    </div>
  );
}
