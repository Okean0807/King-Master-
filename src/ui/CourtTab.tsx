import { useState } from 'react';
import { COURT_OFFICES, COURT_OFFICE_ORDER, COURT_RULES, type CourtOfficeId } from '../data/courtConfig';
import { getCourtBonuses, getEligibleCourtCandidates } from '../sim/court';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';
import { CourtIntrigueSection } from './CourtIntrigueSection';
import { VillagerPortrait } from './VillagerPortrait';

interface CourtTabProps {
  readonly settlement: SettlementState;
  readonly onFeedback: (text: string) => void;
}

export function CourtTab({ settlement, onFeedback }: CourtTabProps) {
  const appointAdvisor = useGameStore((s) => s.appointCourtAdvisorAction);
  const dismissAdvisor = useGameStore((s) => s.dismissCourtAdvisorAction);
  const rewardAdvisor = useGameStore((s) => s.rewardCourtAdvisorAction);
  const declareIndependence = useGameStore((s) => s.declareIndependenceAction);
  const [selectedByOffice, setSelectedByOffice] = useState<Partial<Record<CourtOfficeId, string>>>({});

  const court = settlement.court ?? { advisors: {} };
  const bonuses = getCourtBonuses(settlement);
  const pv = settlement.playerVassal;

  return (
    <div className="space-y-3 text-xs" data-testid="court-tab">
      {pv?.overlordNodeId && (
        <div className="bg-[#2c1914] border border-[#8e4634] rounded p-2.5 flex flex-wrap items-center justify-between gap-2" data-testid="vassal-status-box">
          <div>
            <div className="font-semibold text-[#ffb9a6]">Вассал сюзерена: {pv.overlordName}</div>
            <div className="text-[11px] text-[#d6b6a8]">
              Сезонная дань: 20% казны (мин. 25 пф.). Сюзерен защищает от мелких налётов.
            </div>
          </div>
          <button
            type="button"
            data-testid="declare-independence-btn"
            onClick={() => {
              const r = declareIndependence();
              onFeedback(r.ok ? 'Восстание за независимость поднято! Ждите карательный поход.' : (r.reason ?? 'Недоступно'));
            }}
            className="btn-iron btn-iron-crimson px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
          >
            Поднять восстание за независимость
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {COURT_OFFICE_ORDER.map((oid) => {
          const cfg = COURT_OFFICES[oid];
          const adv = court.advisors[oid];
          const unlocked = settlement.settlementTier >= cfg.minTier;
          const candidates = getEligibleCourtCandidates(settlement, oid);
          const pickedId = selectedByOffice[oid] ?? candidates[0]?.id ?? '';
          const lowLoyalty = adv && adv.loyalty < COURT_RULES.lowLoyaltyThreshold;

          return (
            <div key={oid} className="inset-slot p-2.5 flex flex-col gap-1.5" data-testid={`court-office-${oid}`}>
              <div className="flex items-center justify-between gap-1">
                <span className="font-display font-bold text-sm text-[#f0d89e]">{cfg.label} ({cfg.altLabel})</span>
                <span className="text-[10px] text-[#b8a582]">Тир {cfg.minTier}+</span>
              </div>
              <p className="text-[11px] text-[#c7b693] leading-snug">{cfg.shortDesc}</p>
              <div className="text-[10px] text-[#9de3ab]">{cfg.bonusSummary}</div>

              {!unlocked ? (
                <div className="text-[11px] text-[#a08b69] italic pt-1">Откроется при достижении Тира {cfg.minTier}.</div>
              ) : adv ? (
                <div className="bg-[#1b140d] border border-[#4a3723] rounded p-2 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {(() => {
                        const v = settlement.villagers.find((x) => x.id === adv.villagerId);
                        return v ? <VillagerPortrait villager={v} size={32} className="rounded-[2px] border border-[#5d4a31] shrink-0" /> : null;
                      })()}
                      <span className="font-semibold text-[#f5e3b8] truncate">{adv.name}</span>
                    </div>
                    <span className={`font-mono-num text-[11px] shrink-0 ${lowLoyalty ? 'text-[#f28b78] font-bold' : 'text-[#d9c088]'}`}>
                      Лояльность: {adv.loyalty}%{lowLoyalty ? ' (НЕНАДЁЖЕН)' : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      data-testid={`court-reward-${oid}`}
                      onClick={() => {
                        const r = rewardAdvisor(oid);
                        onFeedback(r.ok ? `${adv.name}: +${COURT_RULES.giftLoyaltyGain}% лояльности.` : (r.reason ?? 'Недостаточно средств'));
                      }}
                      className="btn-iron px-2 py-0.5 text-[10px] cursor-pointer"
                    >
                      Награда ({COURT_RULES.giftCostPf} пф. → +20%)
                    </button>
                    <button
                      type="button"
                      data-testid={`court-dismiss-${oid}`}
                      onClick={() => {
                        dismissAdvisor(oid);
                        onFeedback(`${adv.name} освобождён от должности.`);
                      }}
                      className="btn-iron px-2 py-0.5 text-[10px] text-[#e09887] cursor-pointer"
                    >
                      Снять
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 pt-1">
                  <select
                    value={pickedId}
                    onChange={(e) => setSelectedByOffice((prev) => ({ ...prev, [oid]: e.target.value }))}
                    className="flex-1 min-w-0 bg-[#1a130c] border border-[#544028] rounded px-1.5 py-1 text-[11px] text-[#efe2c4]"
                  >
                    {candidates.length === 0 ? (
                      <option value="">Нет кандидатов</option>
                    ) : (
                      candidates.map((c) => (
                        <option key={c.id} value={c.id}>{c.name} (Бой {c.skills.combat} · Рем {c.skills.craft})</option>
                      ))
                    )}
                  </select>
                  <button
                    type="button"
                    disabled={!pickedId}
                    data-testid={`court-appoint-${oid}`}
                    onClick={() => {
                      const r = appointAdvisor(oid, pickedId);
                      onFeedback(r.ok ? `Назначен ${cfg.label}.` : (r.reason ?? 'Недоступно'));
                    }}
                    className="btn-iron px-2.5 py-1 text-[11px] disabled:opacity-45 cursor-pointer shrink-0"
                  >
                    Назначить
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-[#1b140d]/85 border border-[#4a3723] rounded p-2 text-[11px] text-[#c7b38e]">
        Итоговые бонусы двора: мораль +{Math.round(bonuses.marshalMoraleBonus * 100)}%, содержание дружины ×{bonuses.marshalUpkeepMult.toFixed(2)}, ярмарки ×{bonuses.stewardFairIncomeMult.toFixed(2)}, бдительность {bonuses.spymasterVigilanceDelta >= 0 ? `+${bonuses.spymasterVigilanceDelta}` : bonuses.spymasterVigilanceDelta}%, духовник +{bonuses.chaplainPietyPerSeason} Благочестия/сезон.
      </div>

      <CourtIntrigueSection settlement={settlement} onFeedback={onFeedback} />
    </div>
  );
}
