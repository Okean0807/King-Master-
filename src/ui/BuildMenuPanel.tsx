import { useEffect, useState } from 'react';
import {
  ALL_BUILDING_ORDER,
  BUILDING_CATEGORIES,
  BUILDINGS_CONFIG,
  type BuildingCategory,
  type BuildingTypeId,
} from '../data/buildingsConfig';
import { getEffectiveBuildingCost, isBuildingAllowedInBiome } from '../sim/buildingBiomeRules';
import { hasEnoughResources } from '../sim/buildingSystem';
import { getTier2UpgradeStatus, getTier3UpgradeStatus, getTier4UpgradeStatus, getTier5UpgradeStatus } from '../sim/progression';
import { getSettlementReligion, isBuildingAllowedForReligion } from '../sim/religion';
import { useGameStore } from '../store/gameStore';
import { ModularBuildTab } from './ModularBuildTab';
import { Tier3UpgradeCard, Tier4UpgradeCard } from './Tier3UpgradeSection';
import { Tier5UpgradeCard } from './Tier5UpgradeCard';

export function BuildMenuPanel() {
  const [buildMode, setBuildMode] = useState<'buildings' | 'free' | 'blueprints'>('buildings');
  const [filter, setFilter] = useState<BuildingCategory | 'all'>('all');
  const [showFutureTiers, setShowFutureTiers] = useState(false);
  const [upgradeNotice, setUpgradeNotice] = useState<string | null>(null);
  const settlement = useGameStore((s) => s.settlement);
  const instantBuild = useGameStore((s) => s.instantBuild);
  const highlightedBuildId = useGameStore((s) => s.highlightedBuildId);
  const setHighlightedBuildId = useGameStore((s) => s.setHighlightedBuildId);
  const closeMenu = useGameStore((s) => s.closeMenu);
  const startBuildingPlacement = useGameStore((s) => s.startBuildingPlacement);
  const upgradeToTier2 = useGameStore((s) => s.upgradeToTier2);

  useEffect(() => {
    if (!highlightedBuildId) return;
    const cfg = BUILDINGS_CONFIG[highlightedBuildId];
    setFilter(cfg.category);
    if (cfg.tier > settlement.settlementTier) {
      setShowFutureTiers(true);
    }
    const timer = window.setTimeout(() => {
      const el = document.querySelector(`[data-testid="build-card-${highlightedBuildId}"]`);
      if (el instanceof HTMLElement) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, 40);
    return () => window.clearTimeout(timer);
  }, [highlightedBuildId, settlement.settlementTier]);

  const visibleIds = ALL_BUILDING_ORDER.filter((id) =>
    filter === 'all' ? true : BUILDINGS_CONFIG[id].category === filter,
  );
  const tier1Ids = visibleIds.filter((id) => BUILDINGS_CONFIG[id].tier === 1);
  const tier2Ids = visibleIds.filter((id) => BUILDINGS_CONFIG[id].tier === 2);
  const tier3Ids = visibleIds.filter((id) => BUILDINGS_CONFIG[id].tier === 3);
  const tier4Ids = visibleIds.filter((id) => BUILDINGS_CONFIG[id].tier === 4);
  const tier5Ids = visibleIds.filter((id) => BUILDINGS_CONFIG[id].tier === 5);
  const tierStatus = getTier2UpgradeStatus(settlement);
  const tier3Status = getTier3UpgradeStatus(settlement);
  const tier4Status = getTier4UpgradeStatus(settlement);
  const tier5Status = getTier5UpgradeStatus(settlement);

  const renderCard = (id: BuildingTypeId) => {
    const cfg = BUILDINGS_CONFIG[id];
    const effCost = getEffectiveBuildingCost(id, settlement.biomeId, settlement.culture);
    const biomeAllowed = isBuildingAllowedInBiome(id, settlement.biomeId);
    const religionAllowed = isBuildingAllowedForReligion(id, getSettlementReligion(settlement));
    const resCheck = hasEnoughResources(settlement.resources, effCost);
    const tierLocked = cfg.tier > settlement.settlementTier;
    const canBuild = biomeAllowed.ok && religionAllowed.ok && resCheck.ok && !tierLocked;
    const isHighlighted = highlightedBuildId === cfg.id;

    return (
      <button
        key={cfg.id}
        type="button"
        tabIndex={-1}
        disabled={!canBuild}
        data-testid={`build-card-${cfg.id}`}
        onClick={(e) => {
          setHighlightedBuildId(null);
          startBuildingPlacement(cfg.id);
          e.currentTarget.blur();
        }}
        className={`inset-slot text-left p-2 flex flex-col gap-1 transition-colors ${
          isHighlighted ? '!border-[#e8be63] bg-[#2d2112] ring-1 ring-[#e8be63]' : ''
        } ${
          canBuild
            ? 'hover:border-[#c89b4b] hover:bg-[#231a12] active:translate-y-[1px] cursor-pointer'
            : 'opacity-55 cursor-not-allowed'
        }`}
      >
        <div className="flex items-start justify-between gap-1.5 w-full">
          <div className="flex items-center gap-1 min-w-0">
            <span className="font-display text-xs font-bold text-[#f0e2c6] leading-tight truncate">
              {cfg.name}
            </span>
            {isHighlighted && (
              <span
                data-testid={`build-quest-badge-${cfg.id}`}
                className="font-mono-num text-[9px] font-bold px-1 py-0.5 rounded-[2px] border border-[#e8be63] bg-[#3a2a12] text-[#ffe199] shrink-0"
              >
                Квест
              </span>
            )}
            {cfg.tier >= 2 && (
              <span
                data-testid={`tier${cfg.tier}-badge-${cfg.id}`}
                className="font-mono-num text-[9px] font-bold px-1 py-0.5 rounded-[2px] border border-[#b7893a] bg-[#2e2212] text-[#f0cf88] shrink-0"
              >
                Тир {cfg.tier}
              </span>
            )}
          </div>
          <span className="font-mono-num text-[10px] font-semibold text-[#c89b4b] shrink-0">
            {cfg.width}×{cfg.height}
          </span>
        </div>

        <p className="text-[10px] text-[#baa98b] leading-snug">{cfg.shortEffect}</p>

        {!biomeAllowed.ok && (
          <div className="text-[10px] font-semibold text-[#e6846e]" data-testid={`biome-blocked-${cfg.id}`}>
            {biomeAllowed.reason}
          </div>
        )}
        {!religionAllowed.ok && (
          <div className="text-[10px] font-semibold text-[#e6846e]" data-testid={`religion-blocked-${cfg.id}`}>
            {religionAllowed.reason}
          </div>
        )}
        {tierLocked && (
          <div className="text-[10px] font-semibold text-[#df9c59]">
            {cfg.tier === 5 ? 'Откроется в «Герцогской столице»' : cfg.tier === 4 ? 'Откроется в «Торговом граде»' : cfg.tier === 3 ? 'Откроется в «Деревянном бурге»' : 'Откроется в «Укреплённом дворе»'}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono-num pt-1 mt-auto border-t border-[#322b24] w-full">
          {effCost.logs > 0 && (
            <span className={resCheck.missing.logs > 0 ? 'text-[#df6a58] font-semibold' : 'text-[#e8dcc4]'}>
              Брёвна: {Math.floor(settlement.resources.logs)}/{effCost.logs} шт.
            </span>
          )}
          {effCost.stone > 0 && (
            <span className={resCheck.missing.stone > 0 ? 'text-[#df6a58] font-semibold' : 'text-[#e8dcc4]'}>
              Камень: {Math.floor(settlement.resources.stone)}/{effCost.stone} кг
            </span>
          )}
          {effCost.clay > 0 && (
            <span className={resCheck.missing.clay > 0 ? 'text-[#df6a58] font-semibold' : 'text-[#e8dcc4]'}>
              Глина: {Math.floor(settlement.resources.clay)}/{effCost.clay} кг
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <section
      className="pointer-events-auto w-full sm:w-[412px] max-w-md max-h-[68dvh] sm:max-h-[calc(100dvh-7.25rem)] lg:max-h-[58vh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden"
      aria-label="Строительство Тира 1–5"
      data-testid="build-menu-panel"
    >
      <div className="panel-wood-header flex items-center justify-between gap-2 px-3 py-1.5 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-xs sm:text-sm font-bold text-[#f0e2c6] leading-tight">
            Строительство · Тир {settlement.settlementTier >= 2 ? `1–${settlement.settlementTier}` : '1'}
            {instantBuild && (
              <span className="ml-1.5 font-mono-num text-[9px] font-bold px-1 py-0.5 rounded-[2px] border border-[#6f9e4c] bg-[#1d2c15] text-[#a9d888]">
                INSTANT
              </span>
            )}
          </h2>
          <p className="text-[10px] sm:text-[11px] text-[#baa98a] truncate">
            Выберите постройку и тапните по карте
          </p>
        </div>
        <button type="button" tabIndex={-1} aria-label="Закрыть меню стройки" onClick={closeMenu} className="btn-iron min-w-[34px] min-h-[34px] flex items-center justify-center text-base leading-none cursor-pointer">×</button>
      </div>

      {/* 3-Mode Switcher */}
      <div className="grid grid-cols-3 gap-1 px-2.5 py-1.5 border-b border-[#3d3a37] bg-[#16110b] shrink-0">
        {([
          { id: 'free', label: 'Свободная стройка' },
          { id: 'blueprints', label: 'Чертежи' },
          { id: 'buildings', label: 'Постройки и угодья' },
        ] as const).map((m) => (
          <button
            key={m.id}
            type="button"
            data-testid={`build-mode-${m.id}`}
            onClick={() => setBuildMode(m.id)}
            className={`btn-iron-carved px-1.5 py-1 text-[10.5px] font-semibold truncate cursor-pointer ${buildMode === m.id ? 'btn-iron-carved-active' : ''}`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {buildMode !== 'buildings' ? (
        <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-2.5">
          <ModularBuildTab mode={buildMode === 'free' ? 'free' : 'blueprints'} />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 border-b border-[#3d3a37] bg-[#18120c] shrink-0">
            <button type="button" tabIndex={-1} onClick={() => setFilter('all')} className={`btn-iron min-h-[28px] px-2 text-[10px] font-semibold whitespace-nowrap cursor-pointer ${filter === 'all' ? 'btn-iron-active' : ''}`}>Все</button>
            {BUILDING_CATEGORIES.map((cat) => (
              <button key={cat.id} type="button" tabIndex={-1} onClick={() => setFilter(cat.id)} className={`btn-iron min-h-[28px] px-2 text-[10px] font-semibold whitespace-nowrap cursor-pointer ${filter === cat.id ? 'btn-iron-active' : ''}`}>{cat.label}</button>
            ))}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-2 space-y-2">
            {tier1Ids.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">{tier1Ids.map(renderCard)}</div>
            )}

        {tier2Ids.length > 0 && !tierStatus.isTier2 && (
          <div
            className="inset-slot !border-[#8b6b37] bg-[#1c150e] p-2.5 space-y-2"
            data-testid="build-tier2-upgrade-card"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-bold text-[#f0cf88]">
                Тир 1 → Тир 2 · Укреплённый двор
              </span>
              <span className="font-mono-num text-[10px] text-[#b8a586]">Herrenhof</span>
            </div>

            <div className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
                <span className="text-[#c5b596]">Жители ≥ {tierStatus.populationRequired}</span>
                <span className={`font-mono-num font-bold ${tierStatus.populationOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
                  {tierStatus.populationCount}/{tierStatus.populationRequired}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
                <span className="text-[#c5b596]">Кузница + Погреб или Пристань</span>
                <span className={`font-mono-num font-bold shrink-0 ${tierStatus.buildingsOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
                  {tierStatus.buildingsOk ? 'Готово' : 'Нет'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
                <span className="text-[#c5b596]">Казна ≥ {tierStatus.treasuryRequired} пф.</span>
                <span className={`font-mono-num font-bold ${tierStatus.treasuryOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
                  {Math.round(tierStatus.treasuryPfennigs)} пф.
                </span>
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              disabled={!tierStatus.canUpgrade}
              data-testid="build-upgrade-tier2-btn"
              onClick={(e) => {
                const res = upgradeToTier2();
                setUpgradeNotice(
                  res.ok
                    ? 'Поселение возведено в Укреплённый двор! Постройки Тира 2 открыты.'
                    : res.reason ?? null,
                );
                e.currentTarget.blur();
              }}
              className={`btn-iron w-full min-h-[38px] px-2.5 text-xs font-bold ${
                tierStatus.canUpgrade ? 'btn-iron-active cursor-pointer' : 'opacity-55 cursor-not-allowed'
              }`}
            >
              Повысить до Укреплённого двора (−{tierStatus.upgradeCostPfennigs} пф.)
            </button>
          </div>
        )}

        {upgradeNotice && (
          <div
            className="inset-slot !border-[#6f9e4c] bg-[#1b2914] px-2.5 py-1.5 text-[11px] text-[#c7e8ad]"
            data-testid="build-tier2-upgrade-feedback"
          >
            {upgradeNotice}
          </div>
        )}

        {tierStatus.isTier2 && tier2Ids.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">Постройки Тира 2</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">{tier2Ids.map(renderCard)}</div>
          </div>
        )}
        {tierStatus.isTier2 && !tier3Status.isTier3 && <Tier3UpgradeCard testIdPrefix="build" />}
        {tier3Status.isTier3 && tier3Ids.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">Постройки Тира 3</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">{tier3Ids.map(renderCard)}</div>
          </div>
        )}
        {tier3Status.isTier3 && !tier4Status.isTier4 && <Tier4UpgradeCard testIdPrefix="build" />}
        {tier4Status.isTier4 && tier4Ids.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#f0cf88]">Постройки Тира 4 (Град)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">{tier4Ids.map(renderCard)}</div>
          </div>
        )}
        {tier4Status.isTier4 && !tier5Status.isTier5 && <Tier5UpgradeCard testIdPrefix="build" />}
        {tier5Status.isTier5 && tier5Ids.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#fae09b]">Постройки Тира 5 (Пфальц)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">{tier5Ids.map(renderCard)}</div>
          </div>
        )}

        {(() => {
          const lockedCount =
            (tierStatus.isTier2 ? 0 : tier2Ids.length) +
            (tier3Status.isTier3 ? 0 : tier3Ids.length) +
            (tier4Status.isTier4 ? 0 : tier4Ids.length) +
            (tier5Status.isTier5 ? 0 : tier5Ids.length);
          if (lockedCount === 0) return null;
          return (
            <div className="pt-1 border-t border-[#3b2f21] space-y-2">
              <button
                type="button"
                tabIndex={-1}
                data-testid="build-future-tiers-toggle"
                onClick={() => setShowFutureTiers((v) => !v)}
                className="btn-iron w-full min-h-[32px] px-2.5 text-[11px] font-semibold text-[#cbb894] flex items-center justify-between cursor-pointer"
              >
                <span>Будущие тиры ({lockedCount})</span>
                <span>{showFutureTiers ? '▲ Скрыть' : '▼ Показать'}</span>
              </button>
              {showFutureTiers && (
                <div className="space-y-2">
                  {!tierStatus.isTier2 && tier2Ids.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">{tier2Ids.map(renderCard)}</div>
                  )}
                  {!tier3Status.isTier3 && tier3Ids.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">{tier3Ids.map(renderCard)}</div>
                  )}
                  {!tier4Status.isTier4 && tier4Ids.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">{tier4Ids.map(renderCard)}</div>
                  )}
                  {!tier5Status.isTier5 && tier5Ids.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-max gap-1.5">{tier5Ids.map(renderCard)}</div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
        <p className="text-[10px] text-[#8f7e60] pt-1 border-t border-[#2d241b]">Сокращения: пф. — пфенниги, чел.-дн. — человеко-дни.</p>
      </div>
      </>
      )}
    </section>
  );
}
