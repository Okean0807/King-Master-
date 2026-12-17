import { useEffect, useState } from 'react';
import { SEASON_PALETTES } from '../data/worldConfig';
import { useSpriteAtlas } from '../render/useSpriteAtlas';
import { worldArtAtlas } from '../render/WorldArtAtlas';
import { useGameStore } from '../store/gameStore';
import { DevAudioSection } from './DevAudioSection';
import { DevBreedingSection } from './DevBreedingSection';
import { DevEnvironmentSection } from './DevEnvironmentSection';
import { DevSocialSection } from './DevSocialSection';
import { DevBattleSection } from './DevBattleSection';
import { DevCourtSection } from './DevCourtSection';
import { DevEspionageSection } from './DevEspionageSection';
import { DevLivingWorldSection } from './DevLivingWorldSection';
import { DevPfalzIntrigueSection } from './DevPfalzIntrigueSection';
import { DevSiegeFleetSection } from './DevSiegeFleetSection';
import { DevTradeSection } from './DevTradeSection';

export function DevPanel() {
  const devModeEnabled = useGameStore((s) => s.devModeEnabled);
  const devPanelOpen = useGameStore((s) => s.devPanelOpen);
  const instantBuild = useGameStore((s) => s.instantBuild);
  const settlement = useGameStore((s) => s.settlement);
  const calendar = useGameStore((s) => s.calendar);

  const closeDevPanel = useGameStore((s) => s.closeDevPanel);
  const openNewSettlementModal = useGameStore((s) => s.openNewSettlementModal);
  const forceUnlockTier2 = useGameStore((s) => s.forceUnlockTier2);
  const forceUnlockTier3 = useGameStore((s) => s.forceUnlockTier3);
  const forceUnlockTier4 = useGameStore((s) => s.forceUnlockTier4);
  const forceUnlockTier5 = useGameStore((s) => s.forceUnlockTier5);
  const addDevSilver = useGameStore((s) => s.addDevSilver);
  const devVassalizeNearestVillage = useGameStore((s) => s.devVassalizeNearestVillage);
  const triggerDevHistoricalEvent = useGameStore((s) => s.triggerDevHistoricalEvent);
  const addDevEquipmentKit = useGameStore((s) => s.addDevEquipmentKit);
  const assembleDevTestRetinue = useGameStore((s) => s.assembleDevTestRetinue);
  const finishAllConstructions = useGameStore((s) => s.finishAllConstructions);
  const toggleInstantBuild = useGameStore((s) => s.toggleInstantBuild);
  const addPfennigs = useGameStore((s) => s.addPfennigs);
  const addBuildingResources = useGameStore((s) => s.addBuildingResources);
  const addSurvivalResources = useGameStore((s) => s.addSurvivalResources);
  const refillVillagerNeeds = useGameStore((s) => s.refillVillagerNeeds);
  const skipDays = useGameStore((s) => s.skipDays);
  const jumpToNextSeason = useGameStore((s) => s.jumpToNextSeason);
  const spawnVillagers = useGameStore((s) => s.spawnVillagers);
  const spawnMerchant = useGameStore((s) => s.spawnMerchant);
  const populateBarnTestHerd = useGameStore((s) => s.populateBarnTestHerd);
  const addDevKennelDogs = useGameStore((s) => s.addDevKennelDogs);
  const addHay = useGameStore((s) => s.addHay);
  const jumpToStMartinsSlaughter = useGameStore((s) => s.jumpToStMartinsSlaughter);
  const triggerDevRaid = useGameStore((s) => s.triggerDevRaid);
  const devAgeDynastyOneYear = useGameStore((s) => s.devAgeDynastyOneYear);
  const devBirthDynastyHeir = useGameStore((s) => s.devBirthDynastyHeir);
  const devSimulateRulerDeath = useGameStore((s) => s.devSimulateRulerDeath);
  const devFinishWorldAgents = useGameStore((s) => s.devFinishWorldAgents);
  const devRevealWorldIntel = useGameStore((s) => s.devRevealWorldIntel);
  const instantCompleteModular = useGameStore((s) => s.instantCompleteModular);
  const buildTestModularLanghaus = useGameStore((s) => s.buildTestModularLanghaus);
  const { usePngSprites, loadedCount: pngLoadedCount, toggleUsePngSprites } = useSpriteAtlas();
  const [worldLoaded, setWorldLoaded] = useState(() => worldArtAtlas.getLoadedCount());
  useEffect(() => {
    setWorldLoaded(worldArtAtlas.getLoadedCount());
    return worldArtAtlas.subscribe(() => setWorldLoaded(worldArtAtlas.getLoadedCount()));
  }, []);

  const [feedback, setFeedback] = useState<string | null>(null);

  if (!devModeEnabled || !devPanelOpen) {
    return null;
  }

  const pendingSites = settlement.buildings.filter((b) => b.status === 'under_construction').length;
  const seasonLabel = SEASON_PALETTES[calendar.season].label;

  return (
    <div className="pointer-events-none fixed right-2 top-[114px] sm:top-[82px] z-30 w-[min(calc(100vw-1rem),356px)]">
      <aside
        className="pointer-events-auto w-full max-h-[min(65dvh,calc(100dvh-180px))] sm:max-h-[calc(100dvh-146px)] lg:max-h-[65vh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.82)]"
        aria-label="Панель разработчика"
        data-testid="dev-panel"
      >
      <div className="panel-wood-header flex items-center justify-between gap-2 px-3 py-1.5 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-xs sm:text-sm font-bold text-[#f0cf88] leading-tight">
            Панель разработчика (DEV)
          </h2>
          <p className="text-[10px] text-[#baa98a] font-mono-num truncate">
            Тир {settlement.settlementTier} · {seasonLabel} Д.{calendar.dayInSeason} · Жит.{' '}
            {settlement.villagers.length}
          </p>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть панель разработчика"
          onClick={closeDevPanel}
          className="btn-iron min-w-[32px] min-h-[32px] flex items-center justify-center text-base leading-none cursor-pointer"
        >
          ×
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-2.5 space-y-2.5">
        {feedback && (
          <div
            className="inset-slot !border-[#6f9e4c] bg-[#1a2614] px-2 py-1 text-[11px] text-[#c7e8ad] font-mono-num"
            data-testid="dev-feedback"
          >
            {feedback}
          </div>
        )}

        {/* Section 1: Tier & Construction */}
        <section className="space-y-1.5">
          <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
            Тир и стройка
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button" tabIndex={-1} data-testid="dev-force-tier2"
              onClick={(e) => { forceUnlockTier2(); setFeedback('Тир 2 (Укреплённый двор) разблокирован'); e.currentTarget.blur(); }}
              className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
            >
              Открыть Тир 2
            </button>
            <button
              type="button" tabIndex={-1} data-testid="dev-force-tier3"
              onClick={(e) => { forceUnlockTier3(); setFeedback('Тир 3 (Деревянный бург) разблокирован'); e.currentTarget.blur(); }}
              className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
            >
              Открыть Тир 3 (Бург)
            </button>
            <button type="button" tabIndex={-1} data-testid="dev-force-tier4" onClick={(e) => { forceUnlockTier4(); setFeedback('Тир 4 (Торговый град) разблокирован'); e.currentTarget.blur(); }} className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">
              Открыть Тир 4 (Град)
            </button>
            <button type="button" tabIndex={-1} data-testid="dev-force-tier5" onClick={(e) => { forceUnlockTier5(); setFeedback('Тир 5 (Герцогская столица / Пфальц) разблокирован'); e.currentTarget.blur(); }} className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">
              Открыть Тир 5 (Пфальц)
            </button>
            <button
              type="button" tabIndex={-1} data-testid="dev-finish-all"
              onClick={(e) => {
                const done = finishAllConstructions();
                setFeedback(done > 0 ? `Завершено строек: ${done} шт.` : 'Активных стройплощадок нет');
                e.currentTarget.blur();
              }}
              className="col-span-2 btn-iron min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
            >
              Достроить всё ({pendingSites})
            </button>
            <button
              type="button" role="switch" aria-checked={instantBuild} tabIndex={-1} data-testid="dev-instant-build"
              onClick={(e) => {
                toggleInstantBuild();
                setFeedback(!instantBuild ? 'Мгновенная стройка: ВКЛ' : 'Мгновенная стройка: ВЫКЛ');
                e.currentTarget.blur();
              }}
              className={`col-span-2 btn-iron min-h-[36px] px-2.5 flex items-center justify-between gap-2 text-[11px] font-semibold cursor-pointer ${
                instantBuild ? 'btn-iron-verdant' : ''
              }`}
            >
              <span>Мгновенная стройка при установке</span>
              <span className="font-mono-num text-[10px] font-bold">{instantBuild ? 'ВКЛ' : 'ВЫКЛ'}</span>
            </button>
            <button
              type="button" tabIndex={-1} data-testid="dev-open-mapgen"
              onClick={(e) => { openNewSettlementModal(); e.currentTarget.blur(); }}
              className="col-span-2 btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
            >
              Генератор карты / Биом
            </button>
            <button
              type="button" role="switch" aria-checked={usePngSprites} tabIndex={-1} data-testid="dev-graphics-toggle"
              onClick={(e) => {
                toggleUsePngSprites();
                setFeedback(!usePngSprites ? 'Графика: PNG-спрайты (+fallback)' : 'Графика: Процедурная (Canvas)');
                e.currentTarget.blur();
              }}
              className={`col-span-2 btn-iron min-h-[36px] px-2.5 flex items-center justify-between gap-2 text-[11px] font-semibold cursor-pointer ${
                usePngSprites ? 'btn-iron-verdant' : ''
              }`}
            >
              <span>Графика: {usePngSprites ? 'PNG-спрайты' : 'Процедурная'}</span>
              <span className="font-mono-num text-[10px] font-bold" data-testid="dev-graphics-count">
                PNG загружено: {pngLoadedCount}
              </span>
            </button>
            <div
              className="col-span-2 inset-slot px-2.5 py-1 flex items-center justify-between text-[11px] text-[#d9c8a6]"
              data-testid="dev-world-art-status"
            >
              <span>Арт мира</span>
              <span className="font-mono-num font-bold">{worldLoaded}/{worldArtAtlas.getTotalCount()} загружено</span>
            </div>
          </div>
        </section>

        <div className="divider-iron" />

        {/* Section 2: Resources */}
        <section className="space-y-1.5">
          <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
            Ресурсы
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button" tabIndex={-1} data-testid="dev-add-pfennigs"
              onClick={(e) => { addPfennigs(500); setFeedback('Казна: +500 пф.'); e.currentTarget.blur(); }}
              className="btn-iron min-h-[36px] px-2 text-[11px] font-semibold font-mono-num cursor-pointer"
            >
              +500 пф.
            </button>
            <button
              type="button" tabIndex={-1} data-testid="dev-refill-needs"
              onClick={(e) => { refillVillagerNeeds(); setFeedback('Сытость, тепло, бодрость и настрой = 100%'); e.currentTarget.blur(); }}
              className="btn-iron btn-iron-verdant min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
            >
              Нужды 100%
            </button>
            <button
              type="button" tabIndex={-1} data-testid="dev-add-build-res"
              onClick={(e) => { addBuildingResources(); setFeedback('+100 брёвен, +2000 камня, +1500 глины, +50 жел., +10 инстр.'); e.currentTarget.blur(); }}
              className="btn-iron min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
            >
              +Стройматериалы
            </button>
            <button
              type="button" tabIndex={-1} data-testid="dev-add-survival-res"
              onClick={(e) => { addSurvivalResources(); setFeedback('+500 зерна, +300 мяса, +50 соли, +3000 дров, +200 угля, +20 шкур'); e.currentTarget.blur(); }}
              className="btn-iron min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer"
            >
              +Запасы и дрова
            </button>
            <button type="button" tabIndex={-1} data-testid="dev-add-hay" onClick={(e) => { addHay(1000); setFeedback('Добавлено +1000 кг сена'); e.currentTarget.blur(); }} className="btn-iron btn-iron-verdant min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">+1000 кг сена</button>
            <button type="button" tabIndex={-1} data-testid="dev-add-silver" onClick={(e) => { addDevSilver(5); setFeedback('Добавлено +5 кг серебра'); e.currentTarget.blur(); }} className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold font-mono-num cursor-pointer">+5 кг серебра</button>
            <button type="button" tabIndex={-1} data-testid="dev-add-equipment-kit" onClick={(e) => { addDevEquipmentKit(); setFeedback('Выдан комплект снаряжения дружины'); e.currentTarget.blur(); }} className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer truncate">+Снаряжение</button>
            <button type="button" tabIndex={-1} data-testid="dev-assemble-retinue" onClick={(e) => { assembleDevTestRetinue(); setFeedback('Собрана тест-дружина (4 бойца в броне)'); e.currentTarget.blur(); }} className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer truncate">Тест-дружина (4)</button>
            <button type="button" tabIndex={-1} data-testid="dev-complete-modular" onClick={(e) => { instantCompleteModular(); setFeedback('Модульная стройка завершена'); e.currentTarget.blur(); }} className="btn-iron btn-iron-verdant min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer truncate">Завершить модули</button>
            <button type="button" tabIndex={-1} data-testid="dev-build-modular-langhaus" onClick={(e) => { const r = buildTestModularLanghaus(); setFeedback(r.ok ? 'Построен модульный Langhaus' : (r.reason ?? 'Ошибка')); e.currentTarget.blur(); }} className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer truncate">Тест Langhaus (мод.)</button>
          </div>
        </section>

        <div className="divider-iron" />

        {/* Section 3: Time & Seasons */}
        <section className="space-y-1.5">
          <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">Время и сезоны</h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" tabIndex={-1} data-testid="dev-skip-1d" onClick={(e) => { skipDays(1); setFeedback('Промотан +1 игровой день'); e.currentTarget.blur(); }} className="btn-iron min-h-[36px] px-2 text-[11px] font-semibold font-mono-num cursor-pointer">+1 день</button>
            <button type="button" tabIndex={-1} data-testid="dev-skip-10d" onClick={(e) => { skipDays(10); setFeedback('Промотано +10 игровых дней'); e.currentTarget.blur(); }} className="btn-iron min-h-[36px] px-2 text-[11px] font-semibold font-mono-num cursor-pointer">+10 дней</button>
            <button type="button" tabIndex={-1} data-testid="dev-next-season" onClick={(e) => { jumpToNextSeason(); const nextCal = useGameStore.getState().calendar; setFeedback(`Переход: ${SEASON_PALETTES[nextCal.season].label}, День 1 (Год ${nextCal.year})`); e.currentTarget.blur(); }} className="col-span-2 btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Следующий сезон (День 1) →</button>
            <button type="button" tabIndex={-1} data-testid="dev-jump-st-martin" onClick={(e) => { jumpToStMartinsSlaughter(); setFeedback('Переход к Мартынову дню (Осень, День 35)'); e.currentTarget.blur(); }} className="col-span-2 btn-iron btn-iron-crimson min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">К Мартынову дню (Осень Д.35)</button>
          </div>
        </section>

        <div className="divider-iron" />
        <DevEnvironmentSection onFeedback={setFeedback} />
        <div className="divider-iron" />
        <DevSocialSection onFeedback={setFeedback} />
        <div className="divider-iron" />

        {/* Section 3b: Raids (Tier 3) */}
        <section className="space-y-1.5">
          <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#e57e6a]">Набеги и бой (Тир 3)</h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" tabIndex={-1} data-testid="dev-raid-wolves" onClick={(e) => { triggerDevRaid('wolves'); setFeedback('Вызвана стая волков'); e.currentTarget.blur(); }} className="btn-iron btn-iron-crimson min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Набег волков</button>
            <button type="button" tabIndex={-1} data-testid="dev-raid-bandits" onClick={(e) => { triggerDevRaid('bandits'); setFeedback('Вызван набег разбойников'); e.currentTarget.blur(); }} className="btn-iron btn-iron-crimson min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Набег разбойников</button>
            <button type="button" tabIndex={-1} data-testid="dev-raid-danes" onClick={(e) => { triggerDevRaid('danes'); setFeedback('Вызван речной рейд данов'); e.currentTarget.blur(); }} className="col-span-2 btn-iron btn-iron-crimson min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Рейд данов (река)</button>
          </div>
        </section>

        <div className="divider-iron" />

        {/* Section 3c: Dynasty & Events (v0.4.2) */}
        <section className="space-y-1.5">
          <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#d7ad5c]">Династия и события (v0.4.2)</h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" tabIndex={-1} data-testid="dev-dynasty-age" onClick={(e) => { devAgeDynastyOneYear(); setFeedback('Род постарел на +1 год'); e.currentTarget.blur(); }} className="btn-iron min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">+1 год (состарить род)</button>
            <button type="button" tabIndex={-1} data-testid="dev-dynasty-heir" onClick={(e) => { devBirthDynastyHeir(); setFeedback('Рождён тестовый наследник (сын)'); e.currentTarget.blur(); }} className="btn-iron btn-iron-verdant min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Родить наследника (тест)</button>
            <button type="button" tabIndex={-1} data-testid="dev-trigger-event" onClick={(e) => { triggerDevHistoricalEvent(); e.currentTarget.blur(); }} className="col-span-2 btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Вызвать событие (Thing/Wergeld)</button>
            <button type="button" tabIndex={-1} data-testid="dev-dynasty-death" onClick={(e) => { devSimulateRulerDeath(); setFeedback('Симулирована смерть правителя'); e.currentTarget.blur(); }} className="col-span-2 btn-iron btn-iron-crimson min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Симулировать смерть правителя</button>
          </div>
        </section>

        <div className="divider-iron" />

        {/* Section 3d: Global Map & Vassals (v0.5.2) */}
        <section className="space-y-1.5">
          <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#7db8dc]">Глобальная карта и вассалы (v0.5.2)</h3>
          <div className="grid grid-cols-1 gap-1.5">
            <button type="button" tabIndex={-1} data-testid="dev-vassalize-nearest" onClick={(e) => { const r = devVassalizeNearestVillage(); setFeedback(r.ok ? 'Ближайшая деревня присягнула в вассалы (тест)' : (r.reason ?? 'Все деревни уже вассалы')); e.currentTarget.blur(); }} className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Сделать ближайшую деревню вассалом (тест)</button>
            <button type="button" tabIndex={-1} data-testid="dev-finish-world-agents" onClick={(e) => { devFinishWorldAgents(); setFeedback('Все мировые агенты завершили походы'); e.currentTarget.blur(); }} className="btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Ускорить агентов мира (завершить походы)</button>
            <button type="button" tabIndex={-1} data-testid="dev-reveal-world-intel" onClick={(e) => { devRevealWorldIntel(); setFeedback('Разведка открыта по всей Саксонии (1 сезон)'); e.currentTarget.blur(); }} className="btn-iron btn-iron-verdant min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Открыть разведку всей Саксонии</button>
          </div>
        </section>

        <div className="divider-iron" />
        <DevTradeSection onFeedback={setFeedback} />
        <div className="divider-iron" />
        <DevBattleSection onFeedback={setFeedback} />
        <div className="divider-iron" />
        <DevSiegeFleetSection onFeedback={setFeedback} />
        <div className="divider-iron" />
        <DevPfalzIntrigueSection onFeedback={setFeedback} />
        <div className="divider-iron" />
        <DevLivingWorldSection onFeedback={setFeedback} />
        <div className="divider-iron" />
        <DevEspionageSection />
        <div className="divider-iron" />
        <DevCourtSection onFeedback={setFeedback} />
        <div className="divider-iron" />

        {/* Section 4: Villagers & Merchants */}
        <section className="space-y-1.5">
          <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
            Жители и купцы
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" tabIndex={-1} data-testid="dev-spawn-villagers" onClick={(e) => { spawnVillagers(2); setFeedback('Добавлено +2 новых жителя'); e.currentTarget.blur(); }} className="col-span-2 btn-iron min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">+2 жителя в деревню</button>
            <button type="button" tabIndex={-1} data-testid="dev-spawn-road-merchant" onClick={(e) => { spawnMerchant('road'); setFeedback('Вызван сухопутный обоз (4 дн.)'); e.currentTarget.blur(); }} className="btn-iron min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Купец (тракт)</button>
            <button type="button" tabIndex={-1} data-testid="dev-spawn-river-merchant" onClick={(e) => { spawnMerchant('river'); setFeedback('Вызвана речная ладья (5 дн.)'); e.currentTarget.blur(); }} className="btn-iron min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Ладья (река)</button>
            <button type="button" tabIndex={-1} data-testid="dev-populate-barn" onClick={(e) => { const res = populateBarnTestHerd(); setFeedback(res.ok ? `Хлев заселён тест-стадом (+${res.added}: корова, вол, овца, свинья, куры)` : res.reason ?? 'Нет мест в хлеву'); e.currentTarget.blur(); }} className="col-span-2 btn-iron btn-iron-verdant min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">Заселить хлев (тест-стадо)</button>
            {settlement.buildings.some((b) => b.typeId === 'kennel' && b.status === 'completed') && (
              <button type="button" tabIndex={-1} data-testid="dev-add-dogs" onClick={(e) => { const res = addDevKennelDogs(); setFeedback(res.ok ? `Добавлено +${res.added} собак (охотн. и боев.)` : res.reason ?? 'Нет мест в псарне'); e.currentTarget.blur(); }} className="col-span-2 btn-iron btn-iron-active min-h-[36px] px-2 text-[11px] font-semibold cursor-pointer">+4 собаки (2 охотн. + 2 боев.)</button>
            )}
          </div>
        </section>
        <div className="divider-iron" />
        <DevBreedingSection onFeedback={setFeedback} />
        <div className="divider-iron" />
        <DevAudioSection onFeedback={setFeedback} />
      </div>
      </aside>
    </div>
  );
}
