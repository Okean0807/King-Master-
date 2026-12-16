import { useState } from 'react';
import { getSeasonalWageForecast } from '../sim/army';
import { isMilitiaActiveMember, isOnMilitaryDuty } from '../sim/squads';
import { useGameStore } from '../store/gameStore';
import { ArmyMercenariesTab } from './ArmyMercenariesTab';
import { ArmyRetinueTab } from './ArmyRetinueTab';
import { ArmySquadsTab } from './ArmySquadsTab';
import { PrisonersPanel } from './PrisonersPanel';
import { SiegeWorkshopTab } from './SiegeWorkshopTab';

type ArmyTabId = 'squads' | 'retinue' | 'mercenaries' | 'prisoners' | 'siege_fleet';

export function ArmyPanel() {
  const settlement = useGameStore((s) => s.settlement);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const [tab, setTab] = useState<ArmyTabId>('squads');
  const [notice, setNotice] = useState<string | null>(null);

  const armedCount = settlement.villagers.filter((v) => isOnMilitaryDuty(settlement, v)).length;
  const militiaCount = settlement.villagers.filter((v) => isMilitiaActiveMember(settlement, v)).length;
  const forecast = getSeasonalWageForecast(settlement);
  const prisonersCount = (settlement.prisoners ?? []).length;

  return (
    <section
      className="pointer-events-auto w-full sm:w-[440px] max-w-lg max-h-[54vh] sm:max-h-[58vh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden"
      aria-label="Армия и отряды"
      data-testid="army-panel"
    >
      <div className="panel-wood-header flex items-center justify-between gap-2 px-3 py-1.5 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-xs sm:text-sm font-bold text-[#f0e2c6] leading-tight">
            Армия и дружина
          </h2>
          <p className="text-[10px] sm:text-[11px] text-[#baa684] font-mono-num truncate">
            В строю: {armedCount}
            {settlement.militiaActive ? ` (ополч. ${militiaCount})` : ''} · Казна:{' '}
            {Math.round(settlement.resources.pfennigs)} пф. · Содержание: {forecast.totalSeasonPf} пф./сез.
          </p>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть панель армии"
          onClick={closeMenu}
          className="btn-iron min-w-[34px] min-h-[34px] flex items-center justify-center text-base leading-none cursor-pointer shrink-0"
        >
          ×
        </button>
      </div>

      {/* 5 compact tabs */}
      <div className="grid grid-cols-5 gap-1 px-2 py-1.5 border-b border-[#3d3a37] bg-[#19130d] shrink-0">
        <button
          type="button" tabIndex={-1} data-testid="army-tab-squads"
          onClick={() => { setTab('squads'); setNotice(null); }}
          className={`btn-iron min-h-[32px] px-1 text-[10px] font-semibold cursor-pointer truncate ${tab === 'squads' ? 'btn-iron-active' : ''}`}
        >
          Отряды
        </button>
        <button
          type="button" tabIndex={-1} data-testid="army-tab-retinue"
          onClick={() => { setTab('retinue'); setNotice(null); }}
          className={`btn-iron min-h-[32px] px-1 text-[10px] font-semibold cursor-pointer truncate ${tab === 'retinue' ? 'btn-iron-active' : ''}`}
        >
          Дружина ({forecast.retainerCount})
        </button>
        <button
          type="button" tabIndex={-1} data-testid="army-tab-mercenaries"
          onClick={() => { setTab('mercenaries'); setNotice(null); }}
          className={`btn-iron min-h-[32px] px-1 text-[10px] font-semibold cursor-pointer truncate ${tab === 'mercenaries' ? 'btn-iron-active' : ''}`}
        >
          Наёмники ({forecast.mercenaryCount})
        </button>
        <button
          type="button" tabIndex={-1} data-testid="army-tab-prisoners"
          onClick={() => { setTab('prisoners'); setNotice(null); }}
          className={`btn-iron min-h-[32px] px-1 text-[10px] font-semibold cursor-pointer truncate ${tab === 'prisoners' ? 'btn-iron-active' : ''}`}
        >
          Пленные ({prisonersCount})
        </button>
        <button
          type="button" tabIndex={-1} data-testid="army-tab-siege-fleet"
          onClick={() => { setTab('siege_fleet'); setNotice(null); }}
          className={`btn-iron min-h-[32px] px-1 text-[10px] font-semibold cursor-pointer truncate ${tab === 'siege_fleet' ? 'btn-iron-active' : ''}`}
        >
          Осада/Флот
        </button>
      </div>

      {notice && (
        <div className="mx-2.5 mt-2 inset-slot !border-[#a87932] bg-[#241b10] px-2.5 py-1 text-[11px] text-[#f3d18d] shrink-0">
          {notice}
        </div>
      )}

      <div className="p-2.5 overflow-y-auto iron-scroll min-h-0 flex-1">
        {tab === 'squads' && <ArmySquadsTab settlement={settlement} onNotice={setNotice} />}
        {tab === 'retinue' && <ArmyRetinueTab settlement={settlement} onNotice={setNotice} />}
        {tab === 'mercenaries' && <ArmyMercenariesTab settlement={settlement} onNotice={setNotice} />}
        {tab === 'prisoners' && <PrisonersPanel settlement={settlement} onNotice={setNotice} />}
        {tab === 'siege_fleet' && <SiegeWorkshopTab settlement={settlement} onNotice={setNotice} />}
      </div>
    </section>
  );
}
