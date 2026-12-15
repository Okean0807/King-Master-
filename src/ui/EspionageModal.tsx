import { useState } from 'react';
import { ESPIONAGE_RULES, SPY_MISSIONS } from '../data/espionageConfig';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { computeCounterIntelVigilance } from '../sim/counterIntel';
import { useGameStore } from '../store/gameStore';

export function EspionageModal() {
  const open = useGameStore((s) => s.espionageOpen);
  const close = useGameStore((s) => s.closeEspionageModal);
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const boostPatrolsAction = useGameStore((s) => s.boostPatrolsAction);
  const ransomSpyAction = useGameStore((s) => s.ransomSpyAction);
  const abandonSpyAction = useGameStore((s) => s.abandonSpyAction);
  const [msg, setMsg] = useState<string | null>(null);

  if (!open) return null;

  const day = calendar.totalDaysElapsed + 1;
  const vigilance = computeCounterIntelVigilance(settlement, day);
  const ci = settlement.counterIntel;
  const activeSpies = (settlement.worldMap?.agents ?? []).filter((a) => a.type === 'spy');
  const infiltratedNodes = Object.entries(settlement.worldMap?.intelByNode ?? {}).filter(
    ([, st]) => st.infiltratedUntilDay >= day,
  );
  const capturedSpies = settlement.capturedSpies ?? [];

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/75 p-2 sm:p-4" data-testid="espionage-modal">
      <div className="panel-wood frame-iron w-full max-w-2xl max-h-[90dvh] rounded-md flex flex-col overflow-hidden text-[#efe2c4]">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#5b442b] bg-[#1b140d]">
          <div>
            <h2 className="font-serif font-bold text-sm sm:text-base text-[#f5d98e]">Разведка и Контрразведка</h2>
            <p className="text-[11px] text-[#baa684]">Лазутчики в Саксонии, внедрённые агенты и охрана удела</p>
          </div>
          <button type="button" onClick={close} className="btn-iron px-2.5 py-1 text-xs cursor-pointer" data-testid="espionage-close-btn">
            Закрыть
          </button>
        </div>

        <div className="p-3 overflow-y-auto flex flex-col gap-3 text-xs">
          {msg && <div className="px-2.5 py-1.5 rounded bg-[#23190f] border border-[#6e5232] text-[#f3d485]">{msg}</div>}

          <div className="bg-[#1b140d]/85 border border-[#4a3723] rounded p-2.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-[#e6c478]">Контрразведка удела · Бдительность: {vigilance}%</div>
                <div className="text-[11px] text-[#b8a582]">
                  Поймано шпионов: {ci?.totalCaught ?? 0} · Диверсий врага: {ci?.totalSabotages ?? 0}
                  {(ci?.vigilanceBonusUntilDay ?? 0) >= day ? ` · Дозоры усилены до дн. ${ci?.vigilanceBonusUntilDay}` : ''}
                </div>
              </div>
              <button
                type="button"
                data-testid="espionage-boost-patrols-btn"
                onClick={() => {
                  const res = boostPatrolsAction();
                  setMsg(res.ok ? 'Дозоры усилены на 45 дн. (+25% бдительности).' : (res.reason ?? 'Недоступно'));
                }}
                className="btn-iron px-2.5 py-1 text-[11px] cursor-pointer"
              >
                Усилить дозоры ({ESPIONAGE_RULES.patrolBoostCostPf} пф. → +25%)
              </button>
            </div>
            <div className="w-full h-2 rounded bg-[#2a1f14] overflow-hidden border border-[#4d3924]">
              <div className="h-full bg-gradient-to-r from-[#8f3d2f] via-[#c7983b] to-[#5d9d61]" style={{ width: `${vigilance}%` }} />
            </div>
          </div>

          <div className="bg-[#1b140d]/85 border border-[#4a3723] rounded p-2.5 flex flex-col gap-1.5">
            <div className="font-semibold text-[#e6c478]">Активные миссии лазутчиков ({activeSpies.length})</div>
            {activeSpies.length === 0 ? (
              <div className="text-[11px] text-[#9b8968]">На заданиях нет лазутчиков. Отправьте агента через карточку узла на карте Саксонии.</div>
            ) : (
              activeSpies.map((a) => {
                const target = SAXONY_NODE_BY_ID[a.targetNodeId];
                const mLabel = a.spyMissionId ? SPY_MISSIONS[a.spyMissionId].label : 'Разведка';
                return (
                  <div key={a.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#241b12] border border-[#3f2e1d]">
                    <span>{target?.name ?? a.targetNodeId} · {mLabel}</span>
                    <span className="text-[#c7b38e]">{a.phase === 'outbound' ? 'В пути к цели' : 'Возвращается'} ({Math.ceil(Math.max(0, a.oneWayDays - a.progressDays))} дн.)</span>
                  </div>
                );
              })
            )}
          </div>

          <div className="bg-[#1b140d]/85 border border-[#4a3723] rounded p-2.5 flex flex-col gap-1.5">
            <div className="font-semibold text-[#e6c478]">Внедрённые агенты ({infiltratedNodes.length})</div>
            {infiltratedNodes.length === 0 ? (
              <div className="text-[11px] text-[#9b8968]">Нет внедрённых агентов.</div>
            ) : (
              infiltratedNodes.map(([id, st]) => (
                <div key={id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#1d2c1f] border border-[#37593b]">
                  <span>{SAXONY_NODE_BY_ID[id]?.name ?? id}</span>
                  <span className="text-[#9de3ab]">До дня {st.infiltratedUntilDay}</span>
                </div>
              ))
            )}
          </div>

          {capturedSpies.length > 0 && (
            <div className="bg-[#2c1914] border border-[#733a2c] rounded p-2.5 flex flex-col gap-1.5">
              <div className="font-semibold text-[#f3a68e]">Схваченные лазутчики ({capturedSpies.length})</div>
              {capturedSpies.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-2 py-1 rounded bg-[#1c110e] border border-[#52291f]">
                  <span>{c.villagerName} (в {c.targetName}) · Выкуп {c.ransomPf} пф.</span>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => { const r = ransomSpyAction(c.id); setMsg(r.ok ? 'Лазутчик выкуплен.' : (r.reason ?? 'Недоступно')); }} className="btn-iron px-2 py-0.5 text-[11px] cursor-pointer">
                      Выкупить ({c.ransomPf} пф.)
                    </button>
                    <button type="button" onClick={() => { abandonSpyAction(c.id); setMsg('Лазутчик оставлен.'); }} className="btn-iron px-2 py-0.5 text-[11px] cursor-pointer text-[#e09887]">
                      Бросить
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
