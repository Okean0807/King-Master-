import { useEffect, useState } from 'react';
import { BIOMES_CONFIG } from '../data/biomesConfig';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { APP_VERSION, DAYS_PER_YEAR } from '../data/worldConfig';
import { formatShortDate } from '../sim/calendar';
import { getFeudalTitle } from '../sim/dynasty';
import { SETTLEMENT_TIER_META } from '../sim/progression';
import { getVassalLoyalty } from '../sim/vassals';
import { useGameStore } from '../store/gameStore';
import { AchievementsTab } from './AchievementsTab';

export function ChronicleSummaryModal() {
  const open = useGameStore((s) => s.chronicleOpen);
  const closeChronicleModal = useGameStore((s) => s.closeChronicleModal);
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);
  const biomeId = useGameStore((s) => s.biomeId);
  const mapSeed = useGameStore((s) => s.mapSeed);
  const [tab, setTab] = useState<'summary' | 'achievements'>('summary');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeChronicleModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeChronicleModal]);

  if (!open) return null;

  const hasPfalz = settlement.buildings.some((b) => b.typeId === 'pfalz' && b.status === 'completed');
  const prestige = settlement.dynasty?.prestige ?? 0;
  const title = getFeudalTitle(settlement.settlementTier, prestige, hasPfalz);
  const tierMeta = SETTLEMENT_TIER_META[settlement.settlementTier];
  const yearsLived = Math.floor(calendar.totalDaysElapsed / DAYS_PER_YEAR);
  const extraDays = calendar.totalDaysElapsed % DAYS_PER_YEAR;

  const vassalEntries = Object.values(settlement.worldMap?.nodes ?? {}).filter((n) => n.vassalized);
  const avgLoyalty =
    vassalEntries.length > 0
      ? Math.round(vassalEntries.reduce((sum, n) => sum + getVassalLoyalty(n), 0) / vassalEntries.length)
      : null;

  const completedBuildings = settlement.buildings.filter((b) => b.status === 'completed').length;
  const raidsRepelled = settlement.stats.raidsRepelled ?? 0;
  const pfennigs = Math.round(settlement.resources.pfennigs);
  const silverKg = Math.round((settlement.resources.silver ?? 0) * 10) / 10;
  const retainerCount = settlement.villagers.filter((v) => v.role === 'retainer' && !v.isMercenary).length;
  const ministerialCount = settlement.villagers.filter((v) => v.estate === 'ministerial').length;
  const seasonalUpkeepPf = retainerCount * 25 + ministerialCount * 30;
  const chronicleEntries = settlement.dynasty?.chronicle ?? [];

  return (
    <div
      className="fixed inset-0 z-45 pointer-events-auto flex items-center justify-center bg-[#090604]/82 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Летопись и Итоги"
      data-testid="chronicle-modal"
      onClick={closeChronicleModal}
    >
      <div
        className="w-full max-w-xl max-h-[88dvh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#f0e2c6] truncate">
              Летопись и Итоги · {settlement.dynasty ? `Род ${settlement.dynasty.houseName}` : 'Удел'}
            </h2>
            <p className="text-[10px] sm:text-[11px] text-[#baa98a] font-mono-num truncate">
              {APP_VERSION} · {BIOMES_CONFIG[biomeId].shortName} #{mapSeed} · {tierMeta.shortLabel}
            </p>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть летопись и итоги"
            data-testid="chronicle-close-btn"
            onClick={closeChronicleModal}
            className="btn-iron min-w-[36px] min-h-[36px] flex items-center justify-center text-lg leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#19120c] border-b border-[#4a3723] shrink-0">
          <button type="button" data-testid="chronicle-tab-summary" onClick={() => setTab('summary')} className={`btn-iron px-2.5 py-1 text-xs cursor-pointer ${tab === 'summary' ? 'btn-iron-active' : ''}`}>Итоги и Летопись</button>
          <button type="button" data-testid="chronicle-tab-achievements" onClick={() => setTab('achievements')} className={`btn-iron px-2.5 py-1 text-xs cursor-pointer ${tab === 'achievements' ? 'btn-iron-active' : ''}`}>Вехи и Достижения</button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-3 space-y-2.5">
          {tab === 'achievements' ? (
            <AchievementsTab settlement={settlement} />
          ) : (
            <>
          {/* 6 Key Chronicle KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="inset-slot p-2">
              <div className="text-[10px] text-[#a99878]">Прожито лет</div>
              <div className="font-mono-num text-sm font-bold text-[#f0e2c6]" data-testid="chronicle-years">
                {yearsLived} л. {extraDays} дн.
              </div>
              <div className="text-[10px] text-[#baa98a] font-mono-num">
                Год {calendar.year}, Д.{calendar.dayOfYear}/{DAYS_PER_YEAR}
              </div>
            </div>

            <div className="inset-slot p-2">
              <div className="text-[10px] text-[#a99878]">Текущий титул</div>
              <div className="font-display text-xs sm:text-sm font-bold text-[#f0cf88] leading-snug" data-testid="chronicle-title">
                {title.label}
              </div>
              <div className="text-[10px] text-[#baa98a] font-mono-num">
                Престиж ★{prestige} · Тир {settlement.settlementTier}
              </div>
            </div>

            <div className="inset-slot p-2">
              <div className="text-[10px] text-[#a99878]">Население</div>
              <div className="font-mono-num text-sm font-bold text-[#f0e2c6]" data-testid="chronicle-population">
                {settlement.villagers.length} чел.
              </div>
              <div className="text-[10px] text-[#baa98a] font-mono-num">
                Построек: {completedBuildings} · Потерь: {settlement.stats.deathsCount}
              </div>
            </div>

            <div className="inset-slot p-2">
              <div className="text-[10px] text-[#a99878]">Вассалы</div>
              <div className="font-mono-num text-sm font-bold text-[#e6c477]" data-testid="chronicle-vassals">
                {vassalEntries.length}
              </div>
              <div className="text-[10px] text-[#baa98a] truncate">
                {avgLoyalty !== null ? `Ср. лояльность ${avgLoyalty}%` : 'Нет вассалов'}
              </div>
            </div>

            <div className="inset-slot p-2">
              <div className="text-[10px] text-[#a99878]">Отражённые набеги</div>
              <div className="font-mono-num text-sm font-bold text-[#9bd076]" data-testid="chronicle-raids">
                {raidsRepelled}
              </div>
              <div className="text-[10px] text-[#baa98a] font-mono-num">
                Поколение рода: {settlement.dynasty?.generation ?? 1}
              </div>
            </div>

            <div className="inset-slot p-2">
              <div className="text-[10px] text-[#a99878]">Баланс казны</div>
              <div className="font-mono-num text-sm font-bold text-[#f0cf88]" data-testid="chronicle-treasury">
                {pfennigs} пф.
              </div>
              <div className="text-[10px] text-[#baa98a] font-mono-num">
                Жалов.: {seasonalUpkeepPf} пф./сез.
                {silverKg > 0 ? ` · Ag ${silverKg} кг` : ''}
              </div>
            </div>
          </div>

          {vassalEntries.length > 0 && (
            <div className="inset-slot p-2">
              <div className="text-[10px] font-semibold text-[#c89b4b] mb-1">Вассальные владения:</div>
              <div className="flex flex-wrap gap-1.5">
                {vassalEntries.map((v) => (
                  <span
                    key={v.id}
                    className="text-[10px] font-mono-num px-1.5 py-0.5 bg-[#231b11] border border-[#5a4730] rounded-[2px] text-[#ead9b4]"
                  >
                    {SAXONY_NODE_BY_ID[v.id]?.name ?? v.id} ({getVassalLoyalty(v)}%)
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="divider-iron" />

          {/* Recent Dynasty Chronicle */}
          <section className="space-y-1">
            <h3 className="text-[11px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
              Хроника рода ({chronicleEntries.length})
            </h3>
            <div className="inset-slot p-2 max-h-40 overflow-y-auto iron-scroll space-y-1">
              {chronicleEntries.length === 0 ? (
                <div className="text-[11px] text-[#a99878]">Летопись только начата.</div>
              ) : (
                chronicleEntries.slice(0, 14).map((entry) => (
                  <div key={entry.id} className="text-[11px] text-[#d9ccb2] leading-snug">
                    <span className="font-mono-num text-[#c89b4b] mr-1.5">
                      {formatShortDate(Math.max(0, entry.day - 1), settlement.startYear ?? 919)}:
                    </span>
                    <span>{entry.text}</span>
                  </div>
                ))
              )}
            </div>
          </section>
            </>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              tabIndex={-1}
              onClick={closeChronicleModal}
              className="btn-iron btn-iron-active min-h-[38px] px-4 text-xs font-bold cursor-pointer"
            >
              Закрыть
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
