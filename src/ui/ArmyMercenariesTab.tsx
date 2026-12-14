import { EQUIPMENT_CONFIG } from '../data/equipmentConfig';
import { getMercenaryVillagers } from '../sim/army';
import { hasCompletedBuilding } from '../sim/economyHelpers';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';

interface ArmyMercenariesTabProps {
  readonly settlement: SettlementState;
  readonly onNotice: (msg: string | null) => void;
}

export function ArmyMercenariesTab({ settlement, onNotice }: ArmyMercenariesTabProps) {
  const hireMercenary = useGameStore((s) => s.hireMercenary);
  const dismissMercenary = useGameStore((s) => s.dismissMercenary);
  const assignToSquad = useGameStore((s) => s.assignToSquad);
  const focusVillager = useGameStore((s) => s.focusVillager);

  const hiredMercs = getMercenaryVillagers(settlement.villagers);
  const hasPier = hasCompletedBuilding(settlement.buildings, 'river_pier');

  return (
    <div className="space-y-2.5">
      {settlement.mercenaryUnpaidDays > 0 && (
        <div
          className="inset-slot !border-[#b54738] bg-[#2e1511] p-2 text-[11px] text-[#f4b1a6]"
          data-testid="mercenary-debt-warning"
        >
          Долг по жалованью наёмникам: <strong className="font-mono-num">{settlement.mercenaryDebtPfennigs} пф.</strong>{' '}
          (просрочка {settlement.mercenaryUnpaidDays}/3 дн.). Пополните казну, иначе наёмники уйдут с 10% казны!
        </div>
      )}

      {/* Seasonal mercenary offers */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
            Сезонные отряды наёмников
          </h3>
          {!hasPier && (
            <span className="text-[10px] text-[#9b8d72]">Пристань откроет данов</span>
          )}
        </div>
        {settlement.mercenaryOffers.map((offer) => {
          const canAfford = settlement.resources.pfennigs >= offer.advancePfennigs;
          return (
            <div
              key={offer.id}
              data-testid={`merc-offer-${offer.origin}`}
              className="inset-slot p-2.5 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-display font-bold text-[#f0e2c6]">
                    {offer.title} ({offer.fighterCount} бойц.)
                  </div>
                  <p className="text-[10px] text-[#baa684] leading-snug">{offer.summary}</p>
                  <p className="text-[10px] font-mono-num text-[#d7ad5c] mt-0.5">
                    Аванс: {offer.advancePfennigs} пф. · Жалованье: {offer.wagePerSeasonPfennigs} пф./сезон + 1.5 кг еды/день
                  </p>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  disabled={offer.hired || !canAfford}
                  data-testid={`hire-merc-${offer.origin}`}
                  onClick={() => {
                    const res = hireMercenary(offer.id, 'squad-2');
                    onNotice(res.ok ? `Нанят отряд: ${offer.title}` : (res.reason ?? 'Не удалось нанять'));
                  }}
                  className="btn-iron btn-iron-active min-h-[34px] px-2.5 text-[11px] font-semibold cursor-pointer shrink-0 disabled:opacity-45"
                >
                  {offer.hired ? 'Нанято' : 'Нанять'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Currently hired mercenaries */}
      <div className="space-y-1.5">
        <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
          На службе ({hiredMercs.length})
        </h3>
        {hiredMercs.length === 0 ? (
          <p className="text-[11px] text-[#9b8d72] inset-slot p-2">
            Сейчас в поселении нет наёмников. Предложения обновляются в начале каждого сезона.
          </p>
        ) : (
          hiredMercs.map((v) => {
            const wLabel = v.equipment.weapon ? EQUIPMENT_CONFIG[v.equipment.weapon].label : 'Меч';
            const aLabel = v.equipment.armor ? EQUIPMENT_CONFIG[v.equipment.armor].label : 'Доспех';
            return (
              <div key={v.id} className="inset-slot p-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => focusVillager(v.id)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#f0e2c6] truncate">{v.name}</div>
                  <div className="text-[10px] text-[#baa684] truncate">
                    Бой {v.skills.combat} · {wLabel}, {aLabel} · {v.mercenaryWagePerSeason} пф./сез.
                  </div>
                </button>
                <select
                  aria-label={`Отряд наёмника ${v.name}`}
                  value={v.squadId ?? 'squad-2'}
                  onChange={(e) => {
                    const res = assignToSquad(v.id, e.target.value);
                    onNotice(res.ok ? null : (res.reason ?? null));
                  }}
                  className="min-h-[30px] max-w-[102px] px-1 rounded-[2px] border border-[#4d4843] bg-[#221d19] text-[10px] text-[#e8dcc4]"
                >
                  {settlement.squads.map((sq) => (
                    <option key={sq.id} value={sq.id}>{sq.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid={`dismiss-merc-${v.id}`}
                  onClick={() => dismissMercenary(v.id)}
                  className="btn-iron btn-iron-crimson min-h-[30px] px-2 text-[10px] cursor-pointer shrink-0"
                >
                  Отпустить
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
