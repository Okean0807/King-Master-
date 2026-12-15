import { EQUIPMENT_CONFIG } from '../data/equipmentConfig';
import { RAIDS_CONFIG } from '../data/raidsConfig';
import { getSquadMembers, isOnMilitaryDuty } from '../sim/squads';
import { getWatchtowerEffects } from '../sim/watchtower';
import { useGameStore } from '../store/gameStore';

export function RaidModals() {
  const settlement = useGameStore((s) => s.settlement);
  const beginManualRaidBattle = useGameStore((s) => s.beginManualRaidBattle);
  const resolveRaidAutoBattle = useGameStore((s) => s.resolveRaidAutoBattle);
  const toggleMilitia = useGameStore((s) => s.toggleMilitia);
  const resolveRaidPrisoners = useGameStore((s) => s.resolveRaidPrisoners);
  const dismissBattleReport = useGameStore((s) => s.dismissBattleReport);

  const raid = settlement.activeRaid;
  const report = settlement.lastBattleReport;

  // 1. Raid Alert Modal (auto-paused on raid arrival)
  if (raid && raid.phase === 'alert') {
    const cfg = RAIDS_CONFIG[raid.type];
    const defendersCount = settlement.villagers.filter((v) => isOnMilitaryDuty(settlement, v)).length;
    const wt = getWatchtowerEffects(settlement);
    const warDogs = settlement.dogs.filter((d) => d.type === 'war').length;
    const activeSquads = settlement.squads.filter((sq) => getSquadMembers(settlement, sq.id).length > 0).length;

    return (
      <div
        className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3"
        role="dialog"
        aria-modal="true"
        aria-label="Тревога: набег"
        data-testid="raid-alert-modal"
      >
        <div className="w-full max-w-md panel-wood frame-iron frame-iron-rivets overflow-hidden shadow-[0_18px_44px_rgba(0,0,0,0.88)]">
          <div className="panel-wood-header px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono-num uppercase tracking-widest text-[#e57e6a]">
                Тревога · Игра на паузе
              </p>
              <h2 className="font-display text-base font-bold text-[#f4d799]">
                {cfg.title} ({raid.enemies.length})
              </h2>
            </div>
            <span className="inset-slot px-2 py-0.5 text-[10px] font-semibold text-[#e8c688]">
              {raid.originLabel}
            </span>
          </div>

          <div className="p-3.5 space-y-3 text-xs text-[#e8dcc4]">
            <p className="text-[11px] text-[#cbb894] leading-snug">{cfg.summary}</p>

            <div className="inset-slot p-2.5 grid grid-cols-2 gap-1.5 text-[11px] font-mono-num">
              <div>Бойцов в строю: <span className="text-[#f0cf88]">{defendersCount}</span> ({activeSquads} отр.)</div>
              <div>Вышки: <span className="text-[#a8d18a]">{wt.garrisonedArchers} стрелк.</span></div>
              <div>Волкодавы: <span className="text-[#f0cf88]">{warDogs}</span></div>
              <div>Ополчение: <span className={settlement.militiaActive ? 'text-[#a8d18a]' : 'text-[#d98a5f]'}>
                {settlement.militiaActive ? 'Созвано' : 'Не созвано'}
              </span></div>
            </div>

            <p className="text-[10px] text-[#baa684]">
              Мирные жители укроются в длинных домах и Медовом зале до конца боя.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                data-testid="raid-manual-btn"
                onClick={() => beginManualRaidBattle()}
                className="btn-iron btn-iron-crimson min-h-[42px] px-2.5 text-xs font-bold cursor-pointer"
              >
                В бой (лично)
              </button>
              <button
                type="button"
                data-testid="raid-auto-btn"
                onClick={() => resolveRaidAutoBattle()}
                className="btn-iron btn-iron-active min-h-[42px] px-2.5 text-xs font-bold cursor-pointer"
              >
                Автобой
              </button>
              <button
                type="button"
                data-testid="raid-militia-btn"
                disabled={settlement.militiaActive}
                onClick={() => toggleMilitia()}
                className={`btn-iron min-h-[42px] px-2 text-[11px] font-semibold cursor-pointer ${
                  settlement.militiaActive ? 'opacity-60 cursor-default' : 'btn-iron-verdant'
                }`}
              >
                {settlement.militiaActive ? 'Ополчение в строю' : 'Созвать ополчение'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Post-Battle Report & Prisoner Decision Modal
  if (!raid && report) {
    const cfg = RAIDS_CONFIG[report.type];
    const isVictory = report.outcome === 'victory';
    const ransomTotal = report.prisonersCount * cfg.prisonerRansomPf;

    return (
      <div
        className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3"
        role="dialog"
        aria-modal="true"
        aria-label="Итоги боя"
        data-testid="battle-report-modal"
      >
        <div className="w-full max-w-md max-h-[88dvh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden shadow-[0_18px_44px_rgba(0,0,0,0.88)]">
          <div className="panel-wood-header px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
            <div>
              <p className={`text-[10px] font-mono-num uppercase tracking-widest ${isVictory ? 'text-[#a8d18a]' : 'text-[#e57e6a]'}`}>
                {report.mode === 'auto' ? 'Автобой' : 'Бой на карте'} · День {report.day}
              </p>
              <h2 className="font-display text-base font-bold text-[#f4d799]">
                {isVictory ? `Победа: ${cfg.title}` : `Поражение: ${cfg.title}`}
              </h2>
            </div>
            <span className="inset-slot px-2 py-0.5 text-[10px] font-mono-num text-[#e8dcc4]">
              {report.enemiesDefeated}/{report.enemiesTotal}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-3.5 space-y-2.5 text-xs text-[#e8dcc4]">
            {report.phases.length > 0 && (
              <div className="inset-slot p-2.5 space-y-1 text-[11px] text-[#d9c8a6]">
                {report.phases.map((line, i) => (
                  <p key={i} className="leading-snug">{line}</p>
                ))}
              </div>
            )}

            <div className="inset-slot p-2.5 grid grid-cols-2 gap-1.5 text-[11px] font-mono-num">
              <div>Повержено врагов: <span className="text-[#a8d18a]">{report.enemiesDefeated}</span></div>
              <div>Бежало врагов: <span className="text-[#e8c688]">{report.enemiesRouted}</span></div>
              <div>Пало защитников: <span className="text-[#e57e6a]">{report.playerDeadNames.length}</span></div>
              <div>Ранено (5 дн., −35%): <span className="text-[#e0a54a]">{report.playerWoundedNames.length}</span></div>
            </div>

            {isVictory ? (
              <div className="inset-slot p-2.5 text-[11px] space-y-1">
                <div className="font-display font-bold text-[#f0cf88]">Добыча</div>
                <div className="font-mono-num text-[#c7e8ad]">
                  {report.lootPfennigs > 0 ? `+${report.lootPfennigs} пф. ` : ''}
                  {report.lootHides > 0 ? `+${report.lootHides} шкур ` : ''}
                  {report.lootEquipment.length > 0
                    ? `· Снаряжение: ${report.lootEquipment.map((id) => EQUIPMENT_CONFIG[id].label).join(', ')}`
                    : report.lootPfennigs === 0 && report.lootHides === 0
                      ? 'Деревня спасена без трофеев.'
                      : ''}
                </div>
              </div>
            ) : (
              <div className="inset-slot p-2.5 text-[11px] text-[#f0b4a8] font-mono-num">
                Разграблено: −{report.lostPfennigs} пф., −{report.lostGrainKg} кг зерна.
              </div>
            )}

            {report.prisonersCount > 0 && !report.prisonersResolved ? (
              <div className="inset-slot !border-[#9b7638] p-2.5 space-y-2" data-testid="prisoners-decision-box">
                <div className="font-display text-xs font-bold text-[#f0cf88]">
                  Захвачено пленных: {report.prisonersCount} чел.
                </div>
                <p className="text-[10px] text-[#cbb894]">
                  Выберите судьбу пленников: получить выкуп в казну или обратить в кнехтов на хозяйственные работы.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="prisoners-ransom-btn"
                    onClick={() => resolveRaidPrisoners('ransom')}
                    className="btn-iron btn-iron-active min-h-[40px] px-2 text-xs font-bold cursor-pointer"
                  >
                    Выкуп (+{ransomTotal} пф.)
                  </button>
                  <button
                    type="button"
                    data-testid="prisoners-knecht-btn"
                    onClick={() => resolveRaidPrisoners('knecht')}
                    className="btn-iron btn-iron-verdant min-h-[40px] px-2 text-xs font-bold cursor-pointer"
                  >
                    В кнехты (+{report.prisonersCount})
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                data-testid="battle-report-close-btn"
                onClick={() => dismissBattleReport()}
                className="w-full btn-iron btn-iron-active min-h-[42px] text-xs font-bold cursor-pointer"
              >
                Закрыть отчёт
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
