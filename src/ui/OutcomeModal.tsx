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
      ? 'text-[#9bd17b]'
      : tone === 'warn'
        ? 'text-[#e59866]'
        : 'text-[#f3e8d2]';
  return (
    <div className="rounded bg-[#221b14] border border-[#3d3023] px-2.5 py-2">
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
    return (
      <div
        className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#0b0706]/85 p-2 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Поселение погибло"
        data-testid="defeat-modal"
      >
        <div className="w-full max-w-md max-h-[88vh] flex flex-col bg-[#1b1210] border border-[#8f4438] rounded-md shadow-[0_16px_48px_rgba(0,0,0,0.8)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#4d2721] bg-[#271512]">
            <p className="text-[11px] uppercase tracking-wider text-[#df8679] font-semibold">
              Конец летописи
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f7e7e2] mt-0.5">
              Поселение погибло
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <p className="text-xs sm:text-sm text-[#e6cbc4] leading-relaxed">{outcome.cause}</p>

            <div className="grid grid-cols-2 gap-2">
              <StatCell label="Продержались" value={`${outcome.dayReached} дн.`} />
              <StatCell
                label="Построено зданий"
                value={`+${settlement.stats.buildingsBuiltCount}`}
                sub={`Всего: ${settlement.buildings.filter((b) => b.status === 'completed').length}`}
              />
              <StatCell
                label="Добыто туш"
                value={`${settlement.stats.totalCarcassesHunted}`}
              />
              <StatCell
                label="Собрано урожая"
                value={`${Math.round(settlement.stats.totalGrainHarvestedKg)} кг`}
              />
            </div>

            <button
              type="button"
              tabIndex={-1}
              data-testid="outcome-restart-btn"
              onClick={startNewGame}
              className="w-full min-h-[46px] px-4 rounded border border-[#e6be76] bg-[#c79443] hover:bg-[#d8a552] text-sm font-semibold text-[#17110b] cursor-pointer"
            >
              Начать заново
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
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#0d0a07]/82 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Первая зима пережита!"
      data-testid="victory-modal"
    >
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col bg-[#1b1510] border border-[#c79443] rounded-md shadow-[0_18px_52px_rgba(0,0,0,0.82)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#4c3b25] bg-gradient-to-r from-[#2c2114] to-[#211911]">
          <p className="text-[11px] uppercase tracking-wider text-[#d8b36a] font-semibold">
            Весна 2-го года · 180 дней позади
          </p>
          <h2 className="font-display text-lg sm:text-2xl font-bold text-[#f6ecd7] mt-0.5">
            Первая зима пережита!
          </h2>
          <p className="text-xs text-[#cbbba0] mt-1 leading-snug">
            Саксонская община выстояла в лютые холода, сохранила очаги и встречает новую весну.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              tabIndex={-1}
              data-testid="outcome-continue-btn"
              onClick={continueAfterVictory}
              className="min-h-[44px] px-4 rounded border border-[#e6be76] bg-[#c79443] hover:bg-[#d8a552] text-xs sm:text-sm font-semibold text-[#17110b] cursor-pointer"
            >
              Продолжить игру (Год 2+)
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="outcome-new-game-btn"
              onClick={startNewGame}
              className="min-h-[44px] px-4 rounded border border-[#5a4935] bg-[#261e17] hover:bg-[#34291f] text-xs sm:text-sm font-semibold text-[#efe4cd] cursor-pointer"
            >
              Начать новую деревню
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
