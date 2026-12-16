import { useState } from 'react';
import { ARMY_RULES } from '../data/armyConfig';
import { EQUIPMENT_CONFIG } from '../data/equipmentConfig';
import { ESTATES_CONFIG } from '../data/estatesConfig';
import { getRetainerVillagers, getRetinueCapacity, getSeasonalWageForecast } from '../sim/army';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';
import { ConfirmActionModal } from './ConfirmActionModal';

interface ArmyRetinueTabProps {
  readonly settlement: SettlementState;
  readonly onNotice: (msg: string | null) => void;
}

export function ArmyRetinueTab({ settlement, onNotice }: ArmyRetinueTabProps) {
  const [confirmCandidate, setConfirmCandidate] = useState<{ readonly id: string; readonly name: string; readonly combat: number } | null>(null);
  const promoteToRetainer = useGameStore((s) => s.promoteToRetainer);
  const demoteFromRetainer = useGameStore((s) => s.demoteFromRetainer);
  const assignToSquad = useGameStore((s) => s.assignToSquad);
  const focusVillager = useGameStore((s) => s.focusVillager);

  const retainers = getRetainerVillagers(settlement.villagers);
  const cap = getRetinueCapacity(settlement.buildings);
  const forecast = getSeasonalWageForecast(settlement);
  const candidates = settlement.villagers.filter(
    (v) => !v.isMercenary && v.role !== 'retainer' && ESTATES_CONFIG[v.estate].canJoinRetinue,
  );

  return (
    <div className="space-y-2.5">
      <div className="inset-slot p-2.5 text-[11px] space-y-1">
        <div className="flex items-center justify-between font-semibold text-[#f0e2c6]">
          <span>Постоянная дружина (Gefolgschaft)</span>
          <span className="font-mono-num text-[#f0cf88]" data-testid="retinue-capacity">
            {retainers.length} / {cap}
          </span>
        </div>
        <p className="text-[10px] text-[#baa684] leading-snug">
          Лимит: {ARMY_RULES.retinueBaseCapacity} база + {ARMY_RULES.retinuePerGarrisonHouse} за Дом дружины.
          Жалованье: {ARMY_RULES.retainerWagePerSeasonPf} пф./сезон (вычет каждые {ARMY_RULES.paydayIntervalDays} дн.)
          и {ARMY_RULES.retainerFoodPerDayKg} кг еды/день.
        </p>
        <p className="text-[10px] font-mono-num text-[#d7ad5c]">
          Прогноз выплат: {forecast.totalSeasonPf} пф./сезон (ближайшая выплата {forecast.nextPaydayPf} пф.)
        </p>
      </div>

      {/* Active Retainers */}
      <div className="space-y-1.5">
        <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
          Бойцы дружины ({retainers.length})
        </h3>
        {retainers.length === 0 ? (
          <p className="text-[11px] text-[#9b8d72] inset-slot p-2">
            Постоянных дружинников пока нет. Наберите знать, министериалов или фрилингов ниже.
          </p>
        ) : (
          retainers.map((v) => {
            const wLabel = v.equipment.weapon ? EQUIPMENT_CONFIG[v.equipment.weapon].label : 'Без оружия';
            const aLabel = v.equipment.armor ? EQUIPMENT_CONFIG[v.equipment.armor].label : 'Без брони';
            return (
              <div key={v.id} className="inset-slot p-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => focusVillager(v.id)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#f0e2c6] truncate">
                    {v.name} <span className="text-[10px] text-[#c89b4b]">· {ESTATES_CONFIG[v.estate].label}</span>
                  </div>
                  <div className="text-[10px] text-[#baa684] truncate">
                    Бой {v.skills.combat} · {wLabel} · {aLabel}
                  </div>
                </button>
                <select
                  aria-label={`Отряд для ${v.name}`}
                  value={v.squadId ?? 'squad-1'}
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
                  data-testid={`demote-retainer-${v.id}`}
                  onClick={() => {
                    const res = demoteFromRetainer(v.id, 'laborer');
                    onNotice(res.ok ? null : (res.reason ?? null));
                  }}
                  className="btn-iron min-h-[30px] px-2 text-[10px] cursor-pointer shrink-0"
                >
                  Уволить
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Candidates */}
      <div className="space-y-1.5">
        <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
          Доступны для найма в дружину ({candidates.length})
        </h3>
        <div className="space-y-1">
          {candidates.map((v) => (
            <div key={v.id} className="inset-slot px-2 py-1.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#e8dcc4] truncate">
                  {v.name} <span className="text-[10px] text-[#baa684]">· {ESTATES_CONFIG[v.estate].label}</span>
                </div>
                <div className="text-[10px] text-[#9b8d72] font-mono-num">
                  Навык боя: {v.skills.combat}
                </div>
              </div>
              <button
                type="button"
                tabIndex={-1}
                disabled={retainers.length >= cap}
                data-testid={`promote-retainer-${v.id}`}
                onClick={() => setConfirmCandidate({ id: v.id, name: v.name, combat: v.skills.combat })}
                className="btn-iron btn-iron-active min-h-[30px] px-2.5 text-[10px] font-semibold cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                В дружину
              </button>
            </div>
          ))}
        </div>
      </div>

      <ConfirmActionModal
        open={confirmCandidate !== null}
        title={confirmCandidate ? `Нанять в дружину: ${confirmCandidate.name}` : ''}
        lines={
          confirmCandidate
            ? [
                `Навык боя: ${confirmCandidate.combat}`,
                `Разовая стоимость найма: 0 пф.`,
                `Жалованье: ${ARMY_RULES.retainerWagePerSeasonPf} пф./сезон`,
                `Расход еды: ${ARMY_RULES.retainerFoodPerDayKg} кг/день`,
              ]
            : []
        }
        confirmLabel="Зачислить в дружину"
        confirmVariant="active"
        testId="confirm-hire-retainer-modal"
        onCancel={() => setConfirmCandidate(null)}
        onConfirm={() => {
          if (!confirmCandidate) return;
          const res = promoteToRetainer(confirmCandidate.id, 'squad-1');
          onNotice(res.ok ? null : (res.reason ?? 'Лимит дружины заполнен'));
          setConfirmCandidate(null);
        }}
      />
    </div>
  );
}
