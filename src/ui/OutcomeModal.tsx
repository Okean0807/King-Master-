import { PRODUCTION_RULES } from '../data/recipesConfig';
import { getNonGrainFoodKg } from '../data/resourcesConfig';
import { useGameStore } from '../store/gameStore';

function StatCell({
  label,
  value,
  sub,
  tone = 'neutral',
}: {
  readonly label: string;
  readonly value: string;
  readonly sub?: string;
  readonly tone?: 'neutral' | 'good' | 'warn';
}) {
  const valColor =
    tone === 'good'
      ? 'text-[#89be63]'
      : tone === 'warn'
        ? 'text-[#df745c]'
        : 'text-[#e8dcc4]';
  return (
    <div className="inset-slot px-2.5 py-2">
      <div className="text-[10px] text-[#a99878] leading-tight">{label}</div>
      <div className={`font-mono-num text-sm font-semibold mt-0.5 ${valColor}`}>{value}</div>
      {sub && <div className="text-[10px] text-[#9b8a6c] leading-tight mt-0.5">{sub}</div>}
    </div>
  );
}

export function OutcomeModal() {
  const settlement = useGameStore((s) => s.settlement);
  const continueAfterVictory = useGameStore((s) => s.continueAfterVictory);
  const startNewGame = useGameStore((s) => s.startNewGame);

  const outcome = settlement.outcome;
  if (outcome.status === 'playing') {
    return null;
  }

  if (outcome.status === 'defeat') {
    const isDynastyEnd = Boolean(outcome.dynastyExtinct);
    const d = settlement.dynasty;
    return (
      <div
        className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090504]/86 p-2 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={isDynastyEnd ? 'Род пресёкся (Game Over)' : 'Поселение погибло'}
        data-testid={isDynastyEnd ? 'dynasty-gameover-modal' : 'defeat-modal'}
      >
        <div className="w-full max-w-md max-h-[88vh] flex flex-col panel-wood frame-iron frame-iron-rivets !border-[#853b30] overflow-hidden">
          <div className="panel-wood-header px-4 py-3 !border-b-[#6e3128] shrink-0">
            <p className="text-[11px] uppercase tracking-wider text-[#df6a58] font-semibold">
              {isDynastyEnd ? 'Конец династии · Game Over' : 'Конец летописи'}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f7e7e2] mt-0.5">
              {isDynastyEnd ? 'Род пресёкся (Game Over)' : 'Поселение погибло'}
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto iron-scroll p-4 space-y-3">
            <p className="text-xs sm:text-sm text-[#e6cbc4] leading-relaxed">{outcome.cause}</p>

            <div className="divider-iron" />

            {isDynastyEnd && d ? (
              <div className="grid grid-cols-2 gap-2">
                <StatCell label="Род и поколения" value={d.houseName} sub={`Поколений: ${d.generation} · Правителей: ${d.rulersCount}`} />
                <StatCell label="Пик Престижа" value={`${d.peakPrestige}`} sub={`Отношения со знатью: ${d.nobilityRelations}`} />
                <StatCell label="Лет правления" value={`${d.yearsRuled} л.`} sub={`Дней: ${outcome.dayReached}`} />
                <StatCell label="Казна поселения" value={`${Math.round(settlement.resources.pfennigs)} пф.`} sub={`Тир ${settlement.settlementTier}`} />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <StatCell label="Продержались" value={`${outcome.dayReached} дн.`} />
                <StatCell
                  label="Построено зданий"
                  value={`+${settlement.stats.buildingsBuiltCount}`}
                  sub={`Всего: ${settlement.buildings.filter((b) => b.status === 'completed').length}`}
                />
                <StatCell label="Добыто туш" value={`${settlement.stats.totalCarcassesHunted}`} />
                <StatCell label="Собрано урожая" value={`${Math.round(settlement.stats.totalGrainHarvestedKg)} кг`} />
              </div>
            )}

            <button
              type="button"
              tabIndex={-1}
              data-testid="outcome-restart-btn"
              onClick={startNewGame}
              className="btn-iron btn-iron-active w-full min-h-[44px] px-4 text-sm font-bold cursor-pointer"
            >
              {isDynastyEnd ? 'Начать новую игру' : 'Начать заново'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Victory screen: Spring, Day 1, Year 2 (180 days survived)
  const r = settlement.resources;
  const grainKg = Math.round(r.grain);
  const seedNeededPerField = PRODUCTION_RULES.farming.seedCostGrainKg;
  const fieldsSowable = Math.floor(grainKg / seedNeededPerField);
  const foodLeftKg = Math.round(getNonGrainFoodKg(r));
  const completedBuildings = settlement.buildings.filter((b) => b.status === 'completed').length;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090604]/84 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Первая зима пережита!"
      data-testid="victory-modal"
    >
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col panel-wood frame-iron frame-iron-rivets !border-[#8c6223] overflow-hidden">
        <div className="panel-wood-header px-4 py-3 !border-b-[#785726] shrink-0">
          <p className="text-[11px] uppercase tracking-wider text-[#d8b060] font-semibold">
            Весна 2-го года · 180 дней позади
          </p>
          <h2 className="font-display text-lg sm:text-2xl font-bold text-[#f0e2c6] mt-0.5">
            Первая зима пережита!
          </h2>
          <p className="text-xs text-[#cbbba0] mt-1 leading-snug">
            Саксонская община выстояла в лютые холода, сохранила очаги и встречает новую весну.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto iron-scroll p-3.5 sm:p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <StatCell
              label="Выжившие жители"
              value={`${settlement.villagers.length} / 12`}
              sub={
                settlement.stats.deathsCount === 0
                  ? 'Без потерь!'
                  : `Погибло: ${settlement.stats.deathsCount}`
              }
              tone={settlement.villagers.length >= 10 ? 'good' : 'warn'}
            />
            <StatCell
              label="Запас зерна"
              value={`${grainKg} кг`}
              sub={
                fieldsSowable >= 1
                  ? `Хватит на сев (${fieldsSowable} пол.)`
                  : 'Мало семян (< 60 кг)'
              }
              tone={fieldsSowable >= 1 ? 'good' : 'warn'}
            />
            <StatCell
              label="Дрова и еда"
              value={`${Math.round(r.firewood)} / ${foodLeftKg} кг`}
              sub="Дрова · Мясо и рыба"
            />
            <StatCell label="Казна поселения" value={`${Math.round(r.pfennigs)} пф.`} />
            <StatCell
              label="Построено зданий"
              value={`+${settlement.stats.buildingsBuiltCount}`}
              sub={`Всего готово: ${completedBuildings}`}
            />
            <StatCell
              label="Охота и урожай"
              value={`${settlement.stats.totalCarcassesHunted} туш`}
              sub={`Урожай: ${Math.round(settlement.stats.totalGrainHarvestedKg)} кг`}
            />
          </div>

          <div className="divider-iron" />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              tabIndex={-1}
              data-testid="outcome-continue-btn"
              onClick={continueAfterVictory}
              className="btn-iron btn-iron-active min-h-[44px] px-4 text-xs sm:text-sm font-bold cursor-pointer"
            >
              Продолжить игру (Год 2+)
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="outcome-new-game-btn"
              onClick={startNewGame}
              className="btn-iron min-h-[44px] px-4 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Начать новую деревню
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
