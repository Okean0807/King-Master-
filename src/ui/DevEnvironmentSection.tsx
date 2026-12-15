import { BIOMES_CONFIG } from '../data/biomesConfig';
import { CULTURES_CONFIG, CULTURE_ICONS } from '../data/culturesConfig';
import {
  DISASTERS_CONFIG,
  DISASTER_ORDER,
  WEATHER_CONFIG,
  WEATHER_ORDER,
  type DisasterId,
  type WeatherId,
} from '../data/disastersConfig';
import { getSettlementCulture } from '../sim/cultureModifiers';
import { getDayNightState } from '../sim/dayNight';
import { getActiveDisaster, getWeather } from '../sim/disasterTypes';
import { useGameStore } from '../store/gameStore';

interface DevEnvironmentSectionProps {
  readonly onFeedback: (msg: string) => void;
}

export function DevEnvironmentSection({ onFeedback }: DevEnvironmentSectionProps) {
  const calendar = useGameStore((s) => s.calendar);
  const settlement = useGameStore((s) => s.settlement);
  const devSetDayPhase = useGameStore((s) => s.devSetDayPhase);
  const devSetWeather = useGameStore((s) => s.devSetWeather);
  const devTriggerDisaster = useGameStore((s) => s.devTriggerDisaster);
  const devShiftWeatherFrontToCapital = useGameStore((s) => s.devShiftWeatherFrontToCapital);
  const devGrantPerkPointsAll = useGameStore((s) => s.devGrantPerkPointsAll);
  const devInflictFighterInjury = useGameStore((s) => s.devInflictFighterInjury);
  const devTriggerDesertersArrival = useGameStore((s) => s.devTriggerDesertersArrival);
  const devSwitchToDryHeath = useGameStore((s) => s.devSwitchToDryHeath);
  const devAddPiety = useGameStore((s) => s.devAddPiety);
  const devToggleExcommunication = useGameStore((s) => s.devToggleExcommunication);
  const devTriggerReligiousEvent = useGameStore((s) => s.devTriggerReligiousEvent);
  const cultureMeta = CULTURES_CONFIG[getSettlementCulture(settlement)];
  const biomeMeta = BIOMES_CONFIG[settlement.biomeId ?? 'river_valley'];

  const dayNight = getDayNightState(calendar.season, calendar.dayProgress);
  const weather = getWeather(settlement);
  const activeDisaster = getActiveDisaster(settlement);
  const nextTarget: 'day' | 'night' = dayNight.isNight ? 'day' : 'night';

  const handleWeather = (w: WeatherId, target: HTMLButtonElement) => {
    devSetWeather(w);
    onFeedback(`Погода: ${WEATHER_CONFIG[w].icon} ${WEATHER_CONFIG[w].label}`);
    target.blur();
  };

  const handleTrigger = (id: DisasterId, target: HTMLButtonElement) => {
    devTriggerDisaster(id);
    onFeedback(`Стихия запущена: ${DISASTERS_CONFIG[id].label}`);
    target.blur();
  };

  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#8cc2e0]">
          Сутки и стихия (v0.7.1.3)
        </h3>
        <span className="text-[10px] font-mono-num text-[#baa98a]">
          {dayNight.icon} {dayNight.label} · {WEATHER_CONFIG[weather].icon} {WEATHER_CONFIG[weather].label}
        </span>
      </div>

      <button
        type="button"
        tabIndex={-1}
        data-testid="dev-toggle-day-night"
        onClick={(e) => {
          devSetDayPhase(nextTarget);
          onFeedback(nextTarget === 'night' ? 'Установлена фаза: 🌙 Ночь' : 'Установлена фаза: ☀️ День');
          e.currentTarget.blur();
        }}
        className="w-full btn-iron btn-iron-active min-h-[36px] px-2.5 flex items-center justify-between text-[11px] font-semibold cursor-pointer"
      >
        <span>Переключить: День / Ночь</span>
        <span className="font-mono-num text-[10px]">
          {dayNight.isNight ? '🌙 → ☀️ День' : '☀️ → 🌙 Ночь'}
        </span>
      </button>

      <div className="grid grid-cols-3 gap-1">
        {WEATHER_ORDER.map((w) => {
          const meta = WEATHER_CONFIG[w];
          return (
            <button
              key={w}
              type="button"
              tabIndex={-1}
              data-testid={`dev-weather-${w}`}
              onClick={(e) => handleWeather(w, e.currentTarget)}
              className={`btn-iron min-h-[32px] px-1.5 text-[10px] font-semibold cursor-pointer truncate ${
                weather === w ? 'btn-iron-active' : ''
              }`}
              title={meta.penaltySummary}
            >
              {meta.icon} {meta.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-1">
        {DISASTER_ORDER.map((id) => {
          const meta = DISASTERS_CONFIG[id];
          const isCurrent = activeDisaster?.id === id;
          return (
            <button
              key={id}
              type="button"
              tabIndex={-1}
              data-testid={`dev-disaster-${id}`}
              onClick={(e) => handleTrigger(id, e.currentTarget)}
              className={`btn-iron min-h-[34px] px-1.5 text-[10px] font-semibold cursor-pointer truncate ${
                isCurrent ? 'btn-iron-crimson' : ''
              }`}
              title={meta.summary}
            >
              {meta.icon} {meta.shortLabel}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        tabIndex={-1}
        data-testid="dev-shift-weather-front"
        onClick={(e) => {
          devShiftWeatherFrontToCapital();
          onFeedback('Погодный фронт Саксонии сдвинут на удел игрока');
          e.currentTarget.blur();
        }}
        className="w-full btn-iron min-h-[34px] px-2.5 flex items-center justify-between text-[10px] font-semibold text-[#cbe5fa] cursor-pointer"
      >
        <span>🌦 Сдвинуть погодный фронт на удел игрока</span>
        <span className="font-mono-num text-[9px] text-[#8cc2e0]">Саксония → Удел</span>
      </button>

      <div className="divider-iron my-1.5" />
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#e8bd6a]">
        Люди, перки и шрамы (v0.7.2)
      </h3>
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-grant-perks-all"
          onClick={(e) => {
            devGrantPerkPointsAll();
            onFeedback('Всем жителям выдан опыт и +1 очко перка');
            e.currentTarget.blur();
          }}
          className="w-full btn-iron btn-iron-verdant min-h-[34px] px-2.5 flex items-center justify-between text-[10px] font-semibold cursor-pointer"
        >
          <span>⭐ +Опыт и очко перка всем жителям</span>
          <span className="font-mono-num text-[9px]">+1/+2 ур.</span>
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-test-injury-scar"
          onClick={(e) => {
            const res = devInflictFighterInjury();
            onFeedback(`Тест травмы/шрама: ${res.label}`);
            e.currentTarget.blur();
          }}
          className="w-full btn-iron btn-iron-crimson min-h-[34px] px-2.5 flex items-center justify-between text-[10px] font-semibold cursor-pointer"
        >
          <span>🩸 Тест: ранение / шрам бойцу</span>
          <span className="font-mono-num text-[9px]">Досье</span>
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-deserters-arrival"
          onClick={(e) => {
            devTriggerDesertersArrival();
            onFeedback('У ворот появилась группа дезертиров из воюющего удела');
            e.currentTarget.blur();
          }}
          className="w-full btn-iron btn-iron-active min-h-[34px] px-2.5 flex items-center justify-between text-[10px] font-semibold cursor-pointer"
        >
          <span>⚔️ Приход дезертиров (тест)</span>
          <span className="font-mono-num text-[9px]">Ворота</span>
        </button>
        <button
          type="button"
          tabIndex={-1}
          data-testid="dev-switch-dry-heath"
          onClick={(e) => {
            devSwitchToDryHeath();
            onFeedback('Запущена безречная Люнебургская пустошь (dry_heath)');
            e.currentTarget.blur();
          }}
          className="w-full btn-iron min-h-[34px] px-2.5 flex items-center justify-between text-[10px] font-semibold cursor-pointer"
        >
          <span>🌾 Старт: Люнебургская пустошь (без реки)</span>
          <span className="font-mono-num text-[9px] text-[#c89b4b]">
            {CULTURE_ICONS[cultureMeta.id]} {biomeMeta.shortName}
          </span>
        </button>
      </div>

      <div className="divider-iron my-1.5" />
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#d9bc7a]">
        Религия и епископы (v0.8.3)
      </h3>
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button" tabIndex={-1} data-testid="dev-add-piety"
          onClick={(e) => { devAddPiety(30); onFeedback('+30 Благочестия правителю'); e.currentTarget.blur(); }}
          className="w-full btn-iron btn-iron-verdant min-h-[34px] px-2.5 flex items-center justify-between text-[10px] font-semibold cursor-pointer"
        >
          <span>🕊 +30 Благочестия</span>
          <span className="font-mono-num text-[9px]">{settlement.dynasty?.piety ?? 0}</span>
        </button>
        <button
          type="button" tabIndex={-1} data-testid="dev-toggle-excomm"
          onClick={(e) => { devToggleExcommunication(); onFeedback('Статус Отлучения переключён'); e.currentTarget.blur(); }}
          className="w-full btn-iron btn-iron-crimson min-h-[34px] px-2.5 flex items-center justify-between text-[10px] font-semibold cursor-pointer"
        >
          <span>⛔ Тест: Отлучение (Kirchenbann)</span>
          <span className="font-mono-num text-[9px]">{settlement.dynasty?.excommunicated ? 'Активно' : 'Нет'}</span>
        </button>
        <button
          type="button" tabIndex={-1} data-testid="dev-religious-event"
          onClick={(e) => { devTriggerReligiousEvent(); onFeedback('Вызвано религиозное событие'); e.currentTarget.blur(); }}
          className="w-full btn-iron btn-iron-active min-h-[34px] px-2.5 flex items-center justify-between text-[10px] font-semibold cursor-pointer"
        >
          <span>✝ Религиозное событие (тест)</span>
          <span className="font-mono-num text-[9px]">Хроника</span>
        </button>
      </div>
    </section>
  );
}
