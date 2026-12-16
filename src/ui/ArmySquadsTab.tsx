import { SQUAD_STANCES, SQUAD_STANCE_ORDER, type SquadStanceId } from '../data/armyConfig';
import { ESTATES_CONFIG } from '../data/estatesConfig';
import { getSquadWarDogs } from '../sim/kennel';
import { computeSquadMetrics, getSquadMembers, isMilitiaActiveMember, isMilitiaEligible, selectBestBannerBearer } from '../sim/squads';
import type { SettlementState } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';

interface ArmySquadsTabProps {
  readonly settlement: SettlementState;
  readonly onNotice: (msg: string | null) => void;
}

export function ArmySquadsTab({ settlement, onNotice }: ArmySquadsTabProps) {
  const toggleMilitia = useGameStore((s) => s.toggleMilitia);
  const setSquadStance = useGameStore((s) => s.setSquadStance);
  const setSquadBannerBearer = useGameStore((s) => s.setSquadBannerBearer);
  const startBannerPlacement = useGameStore((s) => s.startBannerPlacement);
  const clearSquadBanner = useGameStore((s) => s.clearSquadBanner);
  const focusVillager = useGameStore((s) => s.focusVillager);

  const militiaEligibleCount = settlement.villagers.filter((v) => isMilitiaEligible(v)).length;
  const activeMilitiaCount = settlement.villagers.filter((v) => isMilitiaActiveMember(settlement, v)).length;
  const knechtCount = settlement.villagers.filter((v) => v.estate === 'knecht').length;
  const militiaSquad = settlement.squads.find((s) => s.id === 'squad-4') ?? null;

  const handleToggleMilitia = () => {
    const res = toggleMilitia();
    onNotice(res.ok ? null : (res.reason ?? 'Не удалось изменить сбор ополчения'));
  };

  const handleStance = (squadId: string, stance: SquadStanceId) => {
    const res = setSquadStance(squadId, stance);
    onNotice(res.ok ? null : (res.reason ?? 'Не удалось сменить строй'));
  };

  return (
    <div className="space-y-2.5">
      {/* Militia (Heerbann) global muster toggle */}
      <div className="inset-slot p-2.5 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display text-xs font-bold text-[#f0e2c6]">
              Ополчение (Heerbann)
            </div>
            <p className="text-[10px] text-[#baa684] leading-snug mt-0.5">
              Доступно бойцов: <span className="font-mono-num text-[#e8dcc4]">{militiaEligibleCount}</span>
              {' · '}0 пф., паёк 1.2 кг/день. Кнехты ({knechtCount}) не призываются.
            </p>
            <p className="text-[10px] text-[#d98a5f] leading-snug mt-0.5">
              При созыве мирные работы (поля, лес, стройка) полностью останавливаются.
            </p>
            {settlement.militiaActive && (
              <p
                className="text-[11px] font-semibold text-[#c7e8ad] mt-1 font-mono-num"
                data-testid="militia-mustered-status"
              >
                Ополчение созвано: {activeMilitiaCount} чел.
              </p>
            )}
            {settlement.militiaActive && militiaSquad?.rallyPoint && militiaSquad.rallyIsVillageDefault && (
              <p
                className="text-[10px] text-[#f0cf88] leading-snug mt-0.5"
                data-testid="militia-default-banner-hint"
              >
                Знамя в центре деревни. Переставьте знамя на карте, чтобы вести отряд.
              </p>
            )}
          </div>
          <button
            type="button"
            tabIndex={-1}
            data-testid="toggle-militia-btn"
            onClick={handleToggleMilitia}
            className={`btn-iron min-h-[36px] px-2.5 text-[11px] font-semibold cursor-pointer shrink-0 ${
              settlement.militiaActive ? 'btn-iron-crimson' : 'btn-iron-active'
            }`}
          >
            {settlement.militiaActive ? 'Распустить ополчение' : 'Созвать ополчение'}
          </button>
        </div>
      </div>

      {/* 4 Banner Squads */}
      <div className="space-y-2">
        {settlement.squads.map((squad, idx) => {
          const metrics = computeSquadMetrics(settlement, squad);
          const members = getSquadMembers(settlement, squad.id);
          const warDogs = getSquadWarDogs(settlement, squad.id);
          const activeStance = SQUAD_STANCES[squad.stance];
          return (
            <div
              key={squad.id}
              data-testid={`squad-card-${squad.id}`}
              className="inset-slot p-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-[#140e09] shrink-0"
                    style={{ backgroundColor: squad.color }}
                  />
                  <span className="font-display text-xs font-bold text-[#f0e2c6] truncate">
                    {idx + 1}. {squad.name}
                  </span>
                  <span className="text-[10px] font-mono-num text-[#baa684] shrink-0">
                    ({metrics.memberCount} чел.)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-mono-num shrink-0">
                  <span className="text-[#f0cf88]">Мощь {metrics.combatPower}</span>
                  <span className="text-[#7e7469]">·</span>
                  <span className={metrics.memberCount === 0 ? 'text-[#9b8d72]' : metrics.moralePct < 35 ? 'text-[#e36d5b]' : 'text-[#a8d18a]'}>
                    {metrics.memberCount === 0 ? 'Мораль —' : `Мораль ${metrics.moralePct}%`}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-[#baa684]">
                <span>
                  Дружина: {metrics.retainerCount} · Наёмн.: {metrics.mercenaryCount} · Ополч.: {metrics.militiaCount}
                  {metrics.warDogCount > 0 ? ` · Волкодавы: ${metrics.warDogCount}` : ''}
                </span>
                <div className="flex items-center gap-1">
                  {squad.rallyPoint && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid={`clear-banner-${squad.id}`}
                      onClick={() => clearSquadBanner(squad.id)}
                      className="btn-iron min-h-[28px] px-2 text-[10px] cursor-pointer"
                    >
                      Снять ({Math.round(squad.rallyPoint.x)},{Math.round(squad.rallyPoint.y)})
                    </button>
                  )}
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid={`place-banner-${squad.id}`}
                    onClick={() => startBannerPlacement(squad.id)}
                    className="btn-iron btn-iron-active min-h-[28px] px-2 text-[10px] font-semibold cursor-pointer"
                  >
                    Поставить знамя
                  </button>
                </div>
              </div>

              {/* 4 tactical stances */}
              <div className="grid grid-cols-4 gap-1" role="group" aria-label={`Приказ отряду ${squad.name}`}>
                {SQUAD_STANCE_ORDER.map((stId) => {
                  const cfg = SQUAD_STANCES[stId];
                  const active = squad.stance === stId;
                  const emptySquad = metrics.memberCount === 0;
                  return (
                    <button
                      key={stId}
                      type="button"
                      tabIndex={-1}
                      disabled={emptySquad}
                      data-testid={`stance-${squad.id}-${stId}`}
                      title={emptySquad ? 'Нужен хотя бы 1 боец в отряде' : cfg.description}
                      onClick={() => handleStance(squad.id, stId)}
                      className={`btn-iron min-h-[30px] px-1 text-[10px] font-semibold truncate ${
                        emptySquad ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                      } ${active && !emptySquad ? 'btn-iron-active' : ''}`}
                    >
                      {cfg.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-[#9b8d72] leading-tight">
                {metrics.memberCount === 0 ? 'Приказы недоступны: нужен хотя бы 1 боец в отряде.' : activeStance.description}
              </p>
              {squad.rallyPoint && squad.rallyIsVillageDefault && (
                <p className="text-[10px] text-[#f0cf88] leading-tight">
                  Точка сбора в центре деревни — переставьте знамя на карте, чтобы вести отряд.
                </p>
              )}

              {members.length > 0 && (() => {
                const bearer = members.find((m) => m.id === squad.bannerBearerId) ?? selectBestBannerBearer(members);
                return (
                  <div className="flex items-center justify-between gap-2 text-[10px] pt-0.5">
                    <span className="text-[#c89b4b] font-semibold truncate">
                      Знаменосец: {squad.droppedBannerPos ? 'знамя упало!' : (bearer?.name ?? '—')}
                    </span>
                    <select
                      aria-label={`Знаменосец отряда ${squad.name}`}
                      data-testid={`bearer-select-${squad.id}`}
                      value={bearer?.id ?? ''}
                      onChange={(e) => {
                        const res = setSquadBannerBearer(squad.id, e.target.value);
                        onNotice(res.ok ? null : (res.reason ?? 'Не удалось сменить знаменосца'));
                      }}
                      className="inset-slot bg-[#1a140f] text-[#f0e2c6] text-[10px] px-1.5 py-0.5 max-w-[140px] cursor-pointer"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (Бой {m.skills.combat})
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })()}

              {(members.length > 0 || warDogs.length > 0) && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {members.map((m) => {
                    const isBearer = m.id === (squad.bannerBearerId ?? selectBestBannerBearer(members)?.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        tabIndex={-1}
                        onClick={() => focusVillager(m.id)}
                        title={`${m.name} (${ESTATES_CONFIG[m.estate].label}) — клик для фокуса`}
                        className={`text-[10px] px-1.5 py-0.5 rounded-[2px] border bg-[#1a140f] text-[#e8dcc4] hover:border-[#c89b4b] cursor-pointer ${
                          isBearer ? 'border-[#d6a449] text-[#f4d799]' : 'border-[#4a4238]'
                        }`}
                      >
                        {isBearer ? `⚑ ${m.name}` : m.name}
                      </button>
                    );
                  })}
                  {warDogs.map((d) => (
                    <span
                      key={d.id}
                      data-testid={`squad-dog-badge-${d.id}`}
                      className="text-[10px] px-1.5 py-0.5 rounded-[2px] border border-[#9b7638] bg-[#241b11] text-[#f0cf88]"
                    >
                      Пёс: {d.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
