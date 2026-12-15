import { useState } from 'react';
import { TIER4_RULES } from '../data/tier4BuildingsConfig';
import { getTier3UpgradeStatus, getTier4UpgradeStatus } from '../sim/progression';
import { getRiverTradeMultiplier } from '../sim/tier4';
import { getMaxRiverBoats } from '../sim/tier5';
import type { BuildingInstance } from '../sim/settlement';
import { useGameStore } from '../store/gameStore';

export function Tier3UpgradeCard({
  testIdPrefix = 'build',
}: {
  readonly testIdPrefix?: 'build' | 'status';
}) {
  const settlement = useGameStore((s) => s.settlement);
  const upgradeToTier3 = useGameStore((s) => s.upgradeToTier3);
  const [notice, setNotice] = useState<string | null>(null);

  const status = getTier3UpgradeStatus(settlement);
  if (status.isTier3) return null;

  return (
    <div
      className="inset-slot !border-[#8b6b37] bg-[#1c150e] p-2.5 space-y-2"
      data-testid={`${testIdPrefix}-tier3-upgrade-card`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xs font-bold text-[#f0cf88]">
          Тир 2 → Тир 3 · Деревянный бург
        </span>
        <span className="font-mono-num text-[10px] text-[#b8a586]">Wallburg</span>
      </div>

      <div className="space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Жители ≥ {status.populationRequired}</span>
          <span className={`font-mono-num font-bold ${status.populationOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {status.populationCount}/{status.populationRequired}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Хлев + Углежогная яма</span>
          <span className={`font-mono-num font-bold shrink-0 ${status.buildingsOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {status.buildingsOk ? 'Готово' : 'Нет'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Казна ≥ {status.treasuryRequired} пф.</span>
          <span className={`font-mono-num font-bold ${status.treasuryOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {Math.round(status.treasuryPfennigs)} пф.
          </span>
        </div>
      </div>

      <button
        type="button"
        tabIndex={-1}
        disabled={!status.canUpgrade}
        data-testid={`${testIdPrefix}-upgrade-tier3-btn`}
        onClick={(e) => {
          const res = upgradeToTier3();
          setNotice(
            res.ok
              ? 'Поселение возведено в Деревянный бург! Открыты постройки Тира 3.'
              : res.reason ?? null,
          );
          e.currentTarget.blur();
        }}
        className={`btn-iron w-full min-h-[38px] px-2.5 text-xs font-bold ${
          status.canUpgrade ? 'btn-iron-active cursor-pointer' : 'opacity-55 cursor-not-allowed'
        }`}
      >
        Повысить до Деревянного бурга (−{status.upgradeCostPfennigs} пф.)
      </button>

      {notice && (
        <div className="text-[11px] text-[#e6be76]" data-testid={`${testIdPrefix}-tier3-upgrade-feedback`}>
          {notice}
        </div>
      )}
    </div>
  );
}

export function Tier4UpgradeCard({
  testIdPrefix = 'build',
}: {
  readonly testIdPrefix?: 'build' | 'status';
}) {
  const settlement = useGameStore((s) => s.settlement);
  const upgradeToTier4 = useGameStore((s) => s.upgradeToTier4);
  const [notice, setNotice] = useState<string | null>(null);

  const status = getTier4UpgradeStatus(settlement);
  if (status.isTier4) return null;

  return (
    <div
      className="inset-slot !border-[#a87e3a] bg-[#1e160d] p-2.5 space-y-2"
      data-testid={`${testIdPrefix}-tier4-upgrade-card`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xs font-bold text-[#f5d58b]">
          Тир 3 → Тир 4 · Торговый град
        </span>
        <span className="font-mono-num text-[10px] text-[#b8a586]">Burgstadt / Wik</span>
      </div>

      <div className="space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Жители ≥ {status.populationRequired}</span>
          <span className={`font-mono-num font-bold ${status.populationOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {status.populationCount}/{status.populationRequired}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Медовый зал + Оружейная</span>
          <span className={`font-mono-num font-bold shrink-0 ${status.buildingsOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {status.buildingsOk ? 'Готово' : 'Нет'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Престиж рода ≥ {status.prestigeRequired}</span>
          <span className={`font-mono-num font-bold ${status.prestigeOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {status.prestige}/{status.prestigeRequired}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Казна ≥ {status.treasuryRequired} пф.</span>
          <span className={`font-mono-num font-bold ${status.treasuryOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {Math.round(status.treasuryPfennigs)} пф.
          </span>
        </div>
      </div>

      <button
        type="button"
        tabIndex={-1}
        disabled={!status.canUpgrade}
        data-testid={`${testIdPrefix}-upgrade-tier4-btn`}
        onClick={(e) => {
          const res = upgradeToTier4();
          setNotice(
            res.ok
              ? 'Поселение возведено в Торговый град! Открыты Тир 4 и закон первородства.'
              : res.reason ?? null,
          );
          e.currentTarget.blur();
        }}
        className={`btn-iron w-full min-h-[38px] px-2.5 text-xs font-bold ${
          status.canUpgrade ? 'btn-iron-active cursor-pointer' : 'opacity-55 cursor-not-allowed'
        }`}
      >
        Возвести в Торговый град (−{status.upgradeCostPfennigs} пф.)
      </button>

      {notice && (
        <div className="text-[11px] text-[#e6be76]" data-testid={`${testIdPrefix}-tier4-upgrade-feedback`}>
          {notice}
        </div>
      )}
    </div>
  );
}

export function Tier4BuildingInspector({ building }: { readonly building: BuildingInstance }) {
  const settlement = useGameStore((s) => s.settlement);
  const buildRiverBoat = useGameStore((s) => s.buildRiverBoat);
  const [note, setNote] = useState<string | null>(null);

  if (building.typeId === 'brewery_tavern') {
    return (
      <div className="inset-slot p-2 space-y-1 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Эль на складе</span>
          <span className="font-mono-num font-semibold text-[#f0cf88]">
            {Math.round(settlement.resources.ale)} л
          </span>
        </div>
        <div className="text-[10px] text-[#baa684]">
          20 кг зерна → 40 л эля/дн. · +12–25 пф. с визита купцов · +6 Настроя
        </div>
      </div>
    );
  }

  if (building.typeId === 'church') {
    return (
      <div className="inset-slot p-2 space-y-1 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Ежегодный престиж</span>
          <span className="font-mono-num font-semibold text-[#89be63]">+{TIER4_RULES.church.annualPrestigeBonus} Прест./год</span>
        </div>
        <div className="text-[10px] text-[#baa684]">
          Бесплатное обучение у клирика · +10 Настроя жителям
        </div>
      </div>
    );
  }

  if (building.typeId === 'customs_post') {
    return (
      <div className="inset-slot p-2 space-y-1 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Торговая пошлина</span>
          <span className="font-mono-num font-semibold text-[#f0cf88]">
            +{Math.round(TIER4_RULES.customsPost.tollRate * 100)}% пф.
          </span>
        </div>
        <div className="text-[10px] text-[#baa684]">
          Начисляется автоматически с каждой сделки на тракте и реке.
        </div>
      </div>
    );
  }

  if (building.typeId === 'river_shipyard') {
    const boats = settlement.riverBoatsCount ?? 0;
    const bonusPct = Math.round((getRiverTradeMultiplier(settlement) - 1) * 100);
    const maxBoats = getMaxRiverBoats(settlement);
    return (
      <div className="space-y-1.5 text-xs" data-testid="shipyard-inspector">
        <div className="inset-slot p-2 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[#a89677]">Речные ладьи</span>
            <span className="font-mono-num font-semibold text-[#f0cf88]" data-testid="shipyard-boats-count">
              {boats} / {maxBoats} шт.
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#a89677]">Бонус речной торговли</span>
            <span className="font-mono-num font-semibold text-[#89be63]">+{bonusPct}%</span>
          </div>
        </div>
        <button
          type="button"
          tabIndex={-1}
          disabled={boats >= maxBoats}
          data-testid="build-river-boat-btn"
          onClick={(e) => {
            const res = buildRiverBoat();
            setNote(res.ok ? 'Построена речная ладья (+25% к лимитам речной торговли)!' : (res.reason ?? null));
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-active w-full min-h-[38px] px-2.5 text-[11px] font-bold cursor-pointer disabled:opacity-50"
        >
          Построить ладью (20 брёв., 4 сукна, 4 кг жел.)
        </button>
        {note && <div className="text-[11px] text-[#d9b879]">{note}</div>}
      </div>
    );
  }

  return null;
}
