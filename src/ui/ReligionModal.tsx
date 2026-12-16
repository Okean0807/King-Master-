import { useState } from 'react';
import { RELIGION_RULES, RELIGIONS_CONFIG, TITHE_MODES_CONFIG, type TitheModeId } from '../data/religionConfig';
import { getPrimaryHeir } from '../sim/dynastyTypes';
import { getBishopricNodesSorted } from '../sim/bishops';
import {
  getActiveClericInfo,
  getSacrificeMoraleBonus,
  getSettlementReligion,
  getVillageReligionBreakdown,
} from '../sim/religion';
import { getSettlementCulture } from '../sim/cultureModifiers';
import { useGameStore } from '../store/gameStore';
import { ConfirmActionModal } from './ConfirmActionModal';

export function ReligionModal() {
  const open = useGameStore((s) => s.religionOpen);
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const closeReligionModal = useGameStore((s) => s.closeReligionModal);
  const setTitheMode = useGameStore((s) => s.setTitheMode);
  const performPaganSacrifice = useGameStore((s) => s.performPaganSacrifice);
  const convertSettlementReligion = useGameStore((s) => s.convertSettlementReligion);
  const donateToBishopric = useGameStore((s) => s.donateToBishopric);
  const requestBishopAntiPaganAid = useGameStore((s) => s.requestBishopAntiPaganAid);
  const sendYoungerSonToAbbey = useGameStore((s) => s.sendYoungerSonToAbbey);
  const performPublicPenance = useGameStore((s) => s.performPublicPenance);

  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedSonId, setSelectedSonId] = useState<string>('');
  const [confirmDonateBishopId, setConfirmDonateBishopId] = useState<string | null>(null);

  if (!open) return null;

  const dayNumber = calendar.totalDaysElapsed + 1;
  const relId = getSettlementReligion(settlement);
  const relMeta = RELIGIONS_CONFIG[relId];
  const isChristian = relId === 'christian';
  const culture = getSettlementCulture(settlement);
  const paganTarget = culture === 'slav' ? 'slavic_pagan' : 'norse_pagan';
  const d = settlement.dynasty;
  const piety = d?.piety ?? RELIGION_RULES.initialPiety;
  const excomm = Boolean(d?.excommunicated);
  const titheMode: TitheModeId = settlement.titheMode ?? 'eigenkirche';
  const breakdown = getVillageReligionBreakdown(settlement);
  const cleric = getActiveClericInfo(settlement);
  const sacrificeBonus = getSacrificeMoraleBonus(settlement, dayNumber);
  const sacrificeDaysLeft = Math.max(0, (settlement.sacrificeMoraleUntilDay ?? 0) - dayNumber + 1);
  const bishoprics = getBishopricNodesSorted(settlement);

  const primaryHeir = d ? getPrimaryHeir(d) : null;
  const eligibleSons = d
    ? d.children.filter(
        (c) =>
          c.alive &&
          c.gender === 'male' &&
          c.age >= RELIGION_RULES.abbotMinAge &&
          !c.inClergy &&
          c.id !== primaryHeir?.id,
      )
    : [];
  const chosenSonId = eligibleSons.some((s) => s.id === selectedSonId)
    ? selectedSonId
    : (eligibleSons[0]?.id ?? '');

  const run = (res: { readonly ok: boolean; readonly reason?: string; readonly summary?: string }, fallbackOk: string) => {
    setFeedback({ ok: res.ok, text: res.ok ? (res.summary ?? fallbackOk) : (res.reason ?? 'Действие недоступно') });
  };

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#090604]/82 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Вера, десятина и епископы"
      data-testid="religion-modal"
    >
      <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden">
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2.5 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-lg font-bold text-[#f0e2c6] truncate flex items-center gap-1.5">
              <span>{relMeta.icon}</span>
              <span>Вера двора: {relMeta.label}</span>
              {excomm && (
                <span
                  data-testid="religion-excomm-badge"
                  className="text-[10px] font-mono-num px-1.5 py-0.5 rounded-[2px] bg-[#5c1614] border border-[#d65b4c] text-[#ffd4cf]"
                >
                  ОТЛУЧЁН (Kirchenbann)
                </span>
              )}
            </h2>
            <p className="text-[11px] text-[#baa98a] font-mono-num">
              Благочестие: <strong className="text-[#f5d58b]">{piety}</strong>/{RELIGION_RULES.maxPiety} ·{' '}
              {cleric.active
                ? `${relMeta.priestTitle} в служении (+${RELIGION_RULES.priestMoodBonus} Настроя)`
                : `Нет ${relMeta.priestTitle.toLowerCase()}а в храме`}
            </p>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть окно Веры"
            data-testid="religion-close-btn"
            onClick={closeReligionModal}
            className="btn-iron min-w-[36px] min-h-[36px] flex items-center justify-center text-lg leading-none cursor-pointer shrink-0"
          >
            ×
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-3 sm:p-4 space-y-3 text-xs text-[#e8dcc4]">
          {feedback && (
            <div
              data-testid="religion-feedback"
              className={`inset-slot px-2.5 py-1.5 text-xs ${
                feedback.ok ? '!border-[#588a48] bg-[#192815] text-[#cdeec2]' : '!border-[#9c453a] bg-[#361714] text-[#f7c5be]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {excomm && (
            <div className="inset-slot !border-[#b54236] bg-[#361412] p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-[11px] text-[#f7cbc5]">
                <strong>Церковное Отлучение (Kirchenbann):</strong> −30 лояльности христианских вассалов, −25 отношений с князьями и диоцезами, угроза карательных походов епископов!
              </div>
              <button
                type="button"
                tabIndex={-1}
                data-testid="religion-penance-btn"
                onClick={() => run(performPublicPenance(bishoprics[0]?.cfg.id ?? 'bremen'), 'Покаяние принесено')}
                className="btn-iron btn-iron-active min-h-[36px] px-3 text-[11px] font-bold shrink-0 cursor-pointer"
              >
                Покаяние (−{RELIGION_RULES.penanceCostPf} пф., −{RELIGION_RULES.penancePrestigeCost} Прест.)
              </button>
            </div>
          )}

          {/* Dual faith composition (Двоеверие) */}
          <section className="inset-slot p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display font-bold text-[#f0cf88]">
                Вера жителей ({breakdown.total} чел.) — двоеверие
              </span>
              <span className="font-mono-num text-[11px] text-[#cbb894]">
                ✝ Христ.: {breakdown.counts.christian} ({breakdown.percentages.christian}%) · Язычн.:{' '}
                {breakdown.counts.norse_pagan + breakdown.counts.slavic_pagan} ({breakdown.paganSharePct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-[2px] overflow-hidden bg-[#140f0a] border border-[#4a3a27] flex">
              <div style={{ width: `${breakdown.percentages.christian}%`, backgroundColor: RELIGIONS_CONFIG.christian.color }} />
              <div style={{ width: `${breakdown.percentages.norse_pagan}%`, backgroundColor: RELIGIONS_CONFIG.norse_pagan.color }} />
              <div style={{ width: `${breakdown.percentages.slavic_pagan}%`, backgroundColor: RELIGIONS_CONFIG.slavic_pagan.color }} />
            </div>
            <div className="text-[11px] text-[#b8a586]">
              {cleric.hasTemple
                ? cleric.active
                  ? `${relMeta.priestTitle} активно проповедует и обращает по 1 жителю каждые ${RELIGION_RULES.priestConvertIntervalDays} дн. (+${RELIGION_RULES.priestPietyPerSeason} Благочестия/сезон).`
                  : `Храм построен — назначьте одного жителя на роль «Священник / Волхв» для обращения общины и +${RELIGION_RULES.priestMoodBonus} Настроя.`
                : `Постройте ${isChristian ? 'Деревянную часовню' : 'Священную рощу'} (Тир 1) и назначьте жреца/священника.`}
            </div>
          </section>

          {/* Faith Mechanics & Conversion */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {isChristian ? (
              <div className="inset-slot p-2.5 space-y-2">
                <div className="font-display font-bold text-[#e6c16a]">Десятина (Zehnt · 10% зерна/сезон)</div>
                <div className="grid grid-cols-1 gap-1.5">
                  {(['eigenkirche', 'diocese'] as const).map((modeId) => {
                    const mCfg = TITHE_MODES_CONFIG[modeId];
                    const active = titheMode === modeId;
                    return (
                      <button
                        key={modeId}
                        type="button"
                        tabIndex={-1}
                        data-testid={`tithe-mode-${modeId}`}
                        onClick={() => run(setTitheMode(modeId), mCfg.label)}
                        className={`btn-iron text-left p-2 flex flex-col gap-0.5 cursor-pointer ${active ? 'btn-iron-active' : ''}`}
                      >
                        <span className="font-semibold text-[11px] text-[#f2e2be]">
                          {active ? '✓ ' : ''}{mCfg.label}
                        </span>
                        <span className="text-[10px] text-[#b9a788]">{mCfg.summary}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="inset-slot p-2.5 space-y-2">
                <div className="font-display font-bold text-[#88c474]">Языческие обряды и набеги</div>
                <p className="text-[11px] text-[#cbb894]">
                  {relMeta.summary} Бонус боевого духа сейчас: <strong className="font-mono-num text-[#f0cf88]">+{sacrificeBonus}</strong>
                  {sacrificeDaysLeft > 0 ? ` (ост. ${sacrificeDaysLeft} дн.)` : ''}.
                </p>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="religion-sacrifice-btn"
                  onClick={() => run(performPaganSacrifice(), 'Жертвоприношение совершено')}
                  className="btn-iron btn-iron-verdant w-full min-h-[38px] px-2.5 text-[11px] font-bold cursor-pointer"
                >
                  🔥 Жертвоприношение (1 овца/свинья или 40 кг мяса → +15 морали)
                </button>
              </div>
            )}

            <div className="inset-slot p-2.5 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <div className="font-display font-bold text-[#f0e2c6]">Смена веры (Крещение / Отступничество)</div>
                <p className="text-[11px] text-[#b9a788]">
                  {isChristian
                    ? 'Возврат к старым богам отменит десятину и усилит воинов (+10 морали), но обрушит отношения с епископами (−45).'
                    : 'Крещение укрепит мир с епископствами и франками (+20 отн.) и откроет Часовню, но вызовет недовольство язычников на 12 дн.'}
                </p>
              </div>
              {isChristian ? (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="religion-convert-pagan"
                  onClick={() => run(convertSettlementReligion(paganTarget), 'Возврат к старым богам')}
                  className="btn-iron btn-iron-crimson min-h-[38px] px-3 text-[11px] font-bold cursor-pointer"
                >
                  ᛉ Вернуться к старым богам
                </button>
              ) : (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="religion-convert-christian"
                  onClick={() => run(convertSettlementReligion('christian'), 'Правитель принял крещение')}
                  className="btn-iron btn-iron-active min-h-[38px] px-3 text-[11px] font-bold cursor-pointer"
                >
                  ✝ Принять крещение
                </button>
              )}
            </div>
          </section>

          {/* Imperial Bishoprics */}
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
                Имперские епископства и аббатства Саксонии ({bishoprics.length})
              </h3>
              {eligibleSons.length > 0 && (
                <select
                  aria-label="Выбрать младшего сына для отправки в аббаты"
                  value={chosenSonId}
                  onChange={(e) => setSelectedSonId(e.target.value)}
                  className="bg-[#231910] border border-[#5a432b] rounded px-2 py-1 text-[11px] text-[#f0e0bd]"
                >
                  {eligibleSons.map((son) => (
                    <option key={son.id} value={son.id}>
                      Сын: {son.name} ({son.age} л.)
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {bishoprics.map(({ cfg, node, distance }) => {
                const aidAvail = isChristian
                  ? {
                      ok:
                        !excomm &&
                        (settlement.dynasty?.piety ?? 0) >= RELIGION_RULES.bishopAidMinPiety &&
                        node.relations >= RELIGION_RULES.bishopAidMinRelations &&
                        calendar.totalDaysElapsed + 1 >= (settlement.bishopAidCooldownUntilDay ?? 0),
                      reason: excomm
                        ? 'Отлучение: сначала покаяние'
                        : (settlement.dynasty?.piety ?? 0) < RELIGION_RULES.bishopAidMinPiety ||
                            node.relations < RELIGION_RULES.bishopAidMinRelations
                          ? `Нужно Благоч. ≥ ${RELIGION_RULES.bishopAidMinPiety} (сейчас ${Math.round(settlement.dynasty?.piety ?? 0)}) и отн. ≥ ${RELIGION_RULES.bishopAidMinRelations} (сейчас ${Math.round(node.relations)})`
                          : calendar.totalDaysElapsed + 1 < (settlement.bishopAidCooldownUntilDay ?? 0)
                            ? `Перезарядка ещё ${(settlement.bishopAidCooldownUntilDay ?? 0) - (calendar.totalDaysElapsed + 1)} дн.`
                            : undefined,
                    }
                  : { ok: false, reason: 'Доступно только христианам' };
                return (
                <div key={cfg.id} className="inset-slot p-2 flex flex-col gap-1.5" data-testid={`bishopric-card-${cfg.id}`}>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display font-bold text-[#f0cf88] truncate">⛪ {cfg.name}</span>
                    <span className="font-mono-num text-[10px] text-[#cbb894]">
                      Отн: {node.relations >= 0 ? `+${node.relations}` : node.relations} · {distance} у.е.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid={`bishop-donate-${cfg.id}`}
                      disabled={!isChristian || settlement.resources.pfennigs < RELIGION_RULES.bishopDonationCostPf}
                      title={
                        settlement.resources.pfennigs < RELIGION_RULES.bishopDonationCostPf
                          ? `Нужно ${RELIGION_RULES.bishopDonationCostPf} пф.`
                          : undefined
                      }
                      onClick={() => setConfirmDonateBishopId(cfg.id)}
                      className="btn-iron px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {settlement.resources.pfennigs < RELIGION_RULES.bishopDonationCostPf
                        ? `Нужно ${RELIGION_RULES.bishopDonationCostPf} пф.`
                        : `Дар −${RELIGION_RULES.bishopDonationCostPf} пф. (+15 Благоч.)`}
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid={`bishop-aid-${cfg.id}`}
                      disabled={!aidAvail.ok}
                      title={aidAvail.reason}
                      onClick={() => run(requestBishopAntiPaganAid(cfg.id), `Помощь от ${cfg.name}`)}
                      className="btn-iron btn-iron-verdant px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Помощь (+120 пф., +3 всад.)
                    </button>
                    {eligibleSons.length > 0 && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid={`bishop-abbey-${cfg.id}`}
                        disabled={!isChristian}
                        onClick={() => run(sendYoungerSonToAbbey(cfg.id, chosenSonId), 'Сын стал аббатом')}
                        className="btn-iron px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        Сына в аббаты (+25 Благоч.)
                      </button>
                    )}
                  </div>
                  {!aidAvail.ok && aidAvail.reason && (
                    <div className="text-[10px] text-[#baa684] leading-tight" data-testid={`bishop-aid-reason-${cfg.id}`}>
                      Помощь: {aidAvail.reason}
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
      <ConfirmActionModal
        open={confirmDonateBishopId !== null}
        title="Дар епископству"
        lines={[
          confirmDonateBishopId
            ? `Епархия: ${getBishopricNodesSorted(settlement).find((n) => n.cfg.id === confirmDonateBishopId)?.cfg.name ?? confirmDonateBishopId}`
            : '',
          `Расход: −${RELIGION_RULES.bishopDonationCostPf} пф.`,
          'Эффект: +12 отношений с епархией, +15 Благочестия',
        ].filter(Boolean)}
        confirmLabel="Отправить дар"
        confirmVariant="verdant"
        testId="religion-bishop-donate-confirm"
        onConfirm={() => {
          if (confirmDonateBishopId) {
            run(donateToBishopric(confirmDonateBishopId), 'Дар отправлен епископу');
          }
          setConfirmDonateBishopId(null);
        }}
        onCancel={() => setConfirmDonateBishopId(null)}
      />
    </div>
  );
}
