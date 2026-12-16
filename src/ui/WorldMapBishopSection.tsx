import { useState } from 'react';
import { RELIGION_RULES } from '../data/religionConfig';
import { getPrimaryHeir } from '../sim/dynastyTypes';
import { getBishopAidAvailability, isBishopricNodeConfig } from '../sim/bishops';
import { getSettlementReligion } from '../sim/religion';
import type { SaxonyNodeConfig } from '../data/saxonyMapConfig';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';
import { ConfirmActionModal } from './ConfirmActionModal';

interface WorldMapBishopSectionProps {
  readonly cfg: SaxonyNodeConfig;
  readonly settlement: SettlementState;
  readonly onFeedback: (ok: boolean, text: string) => void;
}

export function WorldMapBishopSection({ cfg, settlement, onFeedback }: WorldMapBishopSectionProps) {
  const calendar = useGameStore((s) => s.calendar);
  const donateToBishopric = useGameStore((s) => s.donateToBishopric);
  const requestBishopAntiPaganAid = useGameStore((s) => s.requestBishopAntiPaganAid);
  const sendYoungerSonToAbbey = useGameStore((s) => s.sendYoungerSonToAbbey);
  const performPublicPenance = useGameStore((s) => s.performPublicPenance);
  const [confirmDonateOpen, setConfirmDonateOpen] = useState(false);

  if (!isBishopricNodeConfig(cfg)) return null;

  const isChristian = getSettlementReligion(settlement) === 'christian';
  const aidAvail = getBishopAidAvailability(settlement, cfg.id, calendar.totalDaysElapsed + 1);
  const d = settlement.dynasty;
  const excomm = Boolean(d?.excommunicated);
  const primaryHeir = d ? getPrimaryHeir(d) : null;
  const son = d?.children.find(
    (c) => c.alive && c.gender === 'male' && c.age >= RELIGION_RULES.abbotMinAge && !c.inClergy && c.id !== primaryHeir?.id,
  );

  const run = (res: { readonly ok: boolean; readonly reason?: string; readonly summary?: string }, fallback: string) => {
    onFeedback(res.ok, res.ok ? (res.summary ?? fallback) : (res.reason ?? 'Недоступно'));
  };

  return (
    <div className="bg-[#1b1726]/85 rounded p-1.5 border border-[#6e568c] flex flex-col gap-1.5" data-testid={`wm-bishop-section-${cfg.id}`}>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[#e6cbf8]">⛪ Имперское епископство</span>
        <span className="text-[10px] text-[#cbb8e2]">
          {isChristian ? 'Гарнизон: латники ×1.25' : 'Грабёж даёт +35% серебра'}
        </span>
      </div>
      {isChristian ? (
        <div className="space-y-1">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              data-testid={`wm-bishop-donate-${cfg.id}`}
              disabled={settlement.resources.pfennigs < RELIGION_RULES.bishopDonationCostPf}
              title={
                settlement.resources.pfennigs < RELIGION_RULES.bishopDonationCostPf
                  ? `Нужно ${RELIGION_RULES.bishopDonationCostPf} пф.`
                  : undefined
              }
              onClick={() => setConfirmDonateOpen(true)}
              className="btn-iron py-1 px-1.5 text-[10px] rounded cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {settlement.resources.pfennigs < RELIGION_RULES.bishopDonationCostPf
                ? `Нужно ${RELIGION_RULES.bishopDonationCostPf} пф.`
                : `Дар −${RELIGION_RULES.bishopDonationCostPf} пф.`}
            </button>
            <button
              type="button"
              data-testid={`wm-bishop-aid-${cfg.id}`}
              disabled={!aidAvail.ok}
              title={aidAvail.reason}
              onClick={() => run(requestBishopAntiPaganAid(cfg.id), 'Помощь получена')}
              className="btn-iron btn-iron-verdant py-1 px-1.5 text-[10px] rounded cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Помощь (+120 пф.)
            </button>
          {son && (
            <button
              type="button"
              data-testid={`wm-bishop-abbey-${cfg.id}`}
              onClick={() => run(sendYoungerSonToAbbey(cfg.id, son.id), `${son.name} в аббатстве`)}
              className="btn-iron py-1 px-1.5 text-[10px] rounded col-span-2 cursor-pointer"
            >
              Сына ({son.name}) в аббаты (+25 Благочестия)
            </button>
          )}
          {excomm && (
            <button
              type="button"
              data-testid={`wm-bishop-penance-${cfg.id}`}
              onClick={() => run(performPublicPenance(cfg.id), 'Отлучение снято')}
              className="btn-iron btn-iron-crimson py-1 px-1.5 text-[10px] rounded col-span-2 cursor-pointer"
            >
              Покаяние (−{RELIGION_RULES.penanceCostPf} пф., −{RELIGION_RULES.penancePrestigeCost} Прест.)
            </button>
          )}
          </div>
          {!aidAvail.ok && aidAvail.reason && (
            <div className="text-[10px] text-[#baa684] leading-tight" data-testid={`wm-bishop-aid-reason-${cfg.id}`}>
              Помощь: {aidAvail.reason}
            </div>
          )}
        </div>
      ) : (
        <div className="text-[10px] text-[#e0c49a]">
          Языческий набег на кафедру принесёт на 35% больше церковного серебра, но встретит отпор тяжёлой конницы.
        </div>
      )}
      <ConfirmActionModal
        open={confirmDonateOpen}
        title={`Пожертвование: ${cfg.name}`}
        lines={[
          `Расход: −${RELIGION_RULES.bishopDonationCostPf} пф. (в казне: ${Math.round(settlement.resources.pfennigs)} пф.)`,
          `Эффект: +${RELIGION_RULES.bishopDonationPiety} Благочестия и +${RELIGION_RULES.bishopDonationRelations} отношений с епархией.`,
        ]}
        confirmLabel={`Передать ${RELIGION_RULES.bishopDonationCostPf} пф.`}
        confirmVariant="active"
        testId={`wm-bishop-donate-confirm-${cfg.id}`}
        onConfirm={() => {
          setConfirmDonateOpen(false);
          run(donateToBishopric(cfg.id), 'Пожертвование передано');
        }}
        onCancel={() => setConfirmDonateOpen(false)}
      />
    </div>
  );
}
