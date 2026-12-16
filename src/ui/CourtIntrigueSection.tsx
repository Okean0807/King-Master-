import { useState } from 'react';
import { HOFTAG_RULES, type HoftagActionId } from '../data/intrigueConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { evaluateAllAdvisorQuarters } from '../sim/courtQuarters';
import { getDucalInfluence, hasActiveRoyalProtection } from '../sim/ducalInfluence';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';
import { ConfirmActionModal } from './ConfirmActionModal';

export function CourtIntrigueSection({
  settlement,
  onFeedback,
}: {
  readonly settlement: SettlementState;
  readonly onFeedback: (msg: string) => void;
}) {
  const calendar = useGameStore((s) => s.calendar);
  const enactImperialClaimAction = useGameStore((s) => s.enactImperialClaimAction);
  const enactMediateAiWarAction = useGameStore((s) => s.enactMediateAiWarAction);
  const enactRoyalProtectionAction = useGameStore((s) => s.enactRoyalProtectionAction);

  const day = calendar.totalDaysElapsed + 1;
  const inf = getDucalInfluence(settlement);
  const claims = settlement.playerClaims ?? [];
  const aiWars = settlement.worldMap?.aiWars ?? [];
  const claimCandidates = SAXONY_NODES.filter(
    (c) => c.id !== 'player_capital' && c.kind !== 'bandit_camp' && !claims.includes(c.id),
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>(claimCandidates[0]?.id ?? 'bremen');
  const [selectedWarId, setSelectedWarId] = useState<string>(aiWars[0]?.id ?? '');
  const [confirmAction, setConfirmAction] = useState<HoftagActionId | null>(null);

  const protActive = hasActiveRoyalProtection(settlement, day);
  const canClaim = inf.influence >= HOFTAG_RULES.claimInfluenceCost && settlement.resources.pfennigs >= HOFTAG_RULES.claimPfCost && claimCandidates.length > 0;
  const canMediate = inf.influence >= HOFTAG_RULES.mediateInfluenceCost && aiWars.length > 0;
  const canProtect = inf.influence >= HOFTAG_RULES.protectionInfluenceCost && settlement.resources.pfennigs >= HOFTAG_RULES.protectionPfCost;
  const quartersReports = evaluateAllAdvisorQuarters(settlement);
  const pfalzRoom = settlement.pfalzSeat?.seatRoomId
    ? settlement.modularRooms?.find((r) => r.id === settlement.pfalzSeat?.seatRoomId)
    : null;

  return (
    <div className="surface-parchment p-2.5 space-y-2 text-xs text-[#2a1c12]" data-testid="court-intrigue-section">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#b79d73] pb-1.5">
        <div>
          <span className="font-display font-bold text-sm text-[#2a1c12]">Сейм и Интриги (Hoftag)</span>
          <div className="text-[10px] text-[#5c432b]">
            Резиденция: {pfalzRoom ? `${pfalzRoom.name}${settlement.pfalzSeat?.isOnCastleHill ? ' · Замковый холм (+15% обороны)' : ''}` : 'Старая усадьба (Нижний город)'}
          </div>
        </div>
        <div className="font-mono-num text-sm font-bold text-[#7c1d18]" data-testid="ducal-influence-value">
          Влияние: {inf.influence}/100
        </div>
      </div>

      <div className="w-full h-2 bg-[#cbb68e] border border-[#8e744c] rounded overflow-hidden">
        <div className="h-full bg-[#8c211d]" style={{ width: `${Math.min(100, inf.influence)}%` }} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[10px]" data-testid="court-quarters-summary">
        {quartersReports.map((q) => (
          <div key={q.officeId} className="bg-[#dccaa3] border border-[#b1966a] rounded px-1.5 py-1">
            <div className="font-bold text-[#2a1c12] truncate">{q.officeLabel}</div>
            <div className={q.dailyLoyaltyDelta < 0 ? 'text-[#8c211d] font-semibold' : 'text-[#355c2e]'}>
              {q.statusLabel} ({q.dailyLoyaltyDelta >= 0 ? `+${q.dailyLoyaltyDelta}` : q.dailyLoyaltyDelta}/дн.)
            </div>
          </div>
        ))}
      </div>

      {protActive && (
        <div className="text-[10px] text-[#1f4d27] bg-[#cbe0c4] border border-[#6e9968] rounded px-2 py-1">
          Королевская грамота защиты активна до дня {inf.royalProtectionUntilDay} (−50% угроз).
        </div>
      )}

      {claims.length > 0 && (
        <div className="text-[11px] text-[#5e3813] font-semibold" data-testid="player-claims-list">
          Претензии рода ({claims.length}):{' '}
          {claims.map((id) => SAXONY_NODE_BY_ID[id]?.name ?? id).join(', ')}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        <div className="bg-[#1b140d] border border-[#4a3723] rounded p-1.5 flex flex-col gap-1">
          <select
            value={selectedNodeId}
            onChange={(e) => setSelectedNodeId(e.target.value)}
            className="bg-[#231910] border border-[#5a432b] rounded px-1 py-0.5 text-[10px] text-[#f0e0bd]"
          >
            {claimCandidates.slice(0, 12).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button
            type="button"
            data-testid="hoftag-claim-btn"
            disabled={!canClaim}
            onClick={() => setConfirmAction('imperial_claim')}
            className="btn-iron btn-iron-active px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45"
          >
            Грамота на землю ({HOFTAG_RULES.claimInfluenceCost} вл. + {HOFTAG_RULES.claimPfCost} пф.)
          </button>
        </div>

        <div className="bg-[#1b140d] border border-[#4a3723] rounded p-1.5 flex flex-col gap-1 justify-between">
          {aiWars.length > 0 ? (
            <select
              value={selectedWarId || aiWars[0].id}
              onChange={(e) => setSelectedWarId(e.target.value)}
              className="bg-[#231910] border border-[#5a432b] rounded px-1 py-0.5 text-[10px] text-[#f0e0bd]"
            >
              {aiWars.map((w) => (
                <option key={w.id} value={w.id}>{w.attackerName} vs {w.defenderName}</option>
              ))}
            </select>
          ) : (
            <span className="text-[10px] text-[#9b8d72]">Нет активных войн ИИ</span>
          )}
          <button
            type="button"
            data-testid="hoftag-mediate-btn"
            disabled={!canMediate}
            onClick={() => setConfirmAction('mediate_peace')}
            className="btn-iron px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45"
          >
            Посредничество ({HOFTAG_RULES.mediateInfluenceCost} вл.)
          </button>
        </div>

        <div className="bg-[#1b140d] border border-[#4a3723] rounded p-1.5 flex flex-col gap-1 justify-between">
          <span className="text-[10px] text-[#cbb892]">−50% набегов и шпионажа (30 дн.)</span>
          <button
            type="button"
            data-testid="hoftag-protect-btn"
            disabled={!canProtect}
            onClick={() => setConfirmAction('royal_protection')}
            className="btn-iron btn-iron-verdant px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45"
          >
            Грамота защиты ({HOFTAG_RULES.protectionInfluenceCost} вл. + {HOFTAG_RULES.protectionPfCost} пф.)
          </button>
        </div>
      </div>

      <ConfirmActionModal
        open={confirmAction !== null}
        title={
          confirmAction === 'imperial_claim'
            ? 'Имперская грамота на землю'
            : confirmAction === 'mediate_peace'
              ? 'Посредничество в мире'
              : 'Королевская грамота защиты'
        }
        lines={
          confirmAction === 'imperial_claim'
            ? [
                `Цель претензии: ${SAXONY_NODE_BY_ID[selectedNodeId]?.name ?? selectedNodeId}`,
                `Расход: ${HOFTAG_RULES.claimInfluenceCost} влияния, ${HOFTAG_RULES.claimPfCost} пф.`,
                'Эффект: законная Претензия (Claim), −50% дипломатического штрафа и +15 Престижа при подчинении.',
              ]
            : confirmAction === 'mediate_peace'
              ? [
                  `Расход: ${HOFTAG_RULES.mediateInfluenceCost} влияния`,
                  'Эффект: прекращает войну ИИ-домов, +15 отношений с обеими сторонами, +10 Престижа.',
                ]
              : [
                  `Расход: ${HOFTAG_RULES.protectionInfluenceCost} влияния, ${HOFTAG_RULES.protectionPfCost} пф.`,
                  'Эффект: на 30 дней снижает угрозу набегов и вражеских лазутчиков на 50%.',
                ]
        }
        confirmLabel="Утвердить печатью"
        confirmVariant="active"
        testId="hoftag-confirm-modal"
        onConfirm={() => {
          if (confirmAction === 'imperial_claim') {
            const r = enactImperialClaimAction(selectedNodeId);
            onFeedback(r.ok ? 'Имперская грамота скреплена печатью!' : (r.reason ?? 'Недоступно'));
          } else if (confirmAction === 'mediate_peace') {
            const r = enactMediateAiWarAction(selectedWarId || aiWars[0]?.id || '');
            onFeedback(r.ok ? 'Война ИИ прекращена посредничеством!' : (r.reason ?? 'Недоступно'));
          } else if (confirmAction === 'royal_protection') {
            const r = enactRoyalProtectionAction();
            onFeedback(r.ok ? 'Королевская грамота защиты вступила в силу!' : (r.reason ?? 'Недоступно'));
          }
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
