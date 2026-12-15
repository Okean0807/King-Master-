import { useState } from 'react';
import { TIER5_RULES } from '../data/tier5BuildingsConfig';
import { getTier5UpgradeStatus } from '../sim/progression';
import type { BuildingInstance } from '../sim/settlement';
import { getRiverTradeMultiplier } from '../sim/tier4';
import { getMaxRiverBoats } from '../sim/tier5';
import { useGameStore } from '../store/gameStore';

export function Tier5UpgradeCard({
  testIdPrefix = 'build',
}: {
  readonly testIdPrefix?: 'build' | 'status';
}) {
  const settlement = useGameStore((s) => s.settlement);
  const upgradeToTier5 = useGameStore((s) => s.upgradeToTier5);
  const [notice, setNotice] = useState<string | null>(null);

  const status = getTier5UpgradeStatus(settlement);
  if (status.isTier5 || !status.isTier4) return null;

  return (
    <div
      className="inset-slot !border-[#c89b4b] bg-[#21170b] p-2.5 space-y-2"
      data-testid={`${testIdPrefix}-tier5-upgrade-card`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xs font-bold text-[#fae09b]">
          Тир 4 → Тир 5 · Герцогская столица
        </span>
        <span className="font-mono-num text-[10px] text-[#cbb792]">Pfalz</span>
      </div>

      <div className="space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Жители ≥ {status.populationRequired}</span>
          <span className={`font-mono-num font-bold ${status.populationOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {status.populationCount}/{status.populationRequired}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Бергфрид + Церковь + Верфь/Таможня</span>
          <span className={`font-mono-num font-bold shrink-0 ${status.buildingsOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {status.buildingsOk ? 'Готово' : 'Нет'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">Престиж династии ≥ {status.prestigeRequired}</span>
          <span className={`font-mono-num font-bold ${status.prestigeOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {status.prestige}/{status.prestigeRequired}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1">
          <span className="text-[#c5b596]">≥ 1 вассал или союзник в Саксонии</span>
          <span className={`font-mono-num font-bold ${status.diplomacyOk ? 'text-[#89be63]' : 'text-[#df6a58]'}`}>
            {status.vassalsOrAlliesCount}/1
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
        data-testid={`${testIdPrefix}-upgrade-tier5-btn`}
        onClick={(e) => {
          const res = upgradeToTier5();
          setNotice(
            res.ok
              ? 'Поселение возведено в Герцогскую столицу (Pfalz)! Открыты постройки Тира 5.'
              : res.reason ?? null,
          );
          e.currentTarget.blur();
        }}
        className={`btn-iron w-full min-h-[38px] px-2.5 text-xs font-bold ${
          status.canUpgrade ? 'btn-iron-active cursor-pointer' : 'opacity-55 cursor-not-allowed'
        }`}
      >
        Возвести в Герцогскую столицу (−{status.upgradeCostPfennigs} пф.)
      </button>

      {notice && (
        <div className="text-[11px] text-[#e6be76]" data-testid={`${testIdPrefix}-tier5-upgrade-feedback`}>
          {notice}
        </div>
      )}
    </div>
  );
}

export function Tier5BuildingInspector({ building }: { readonly building: BuildingInstance }) {
  const settlement = useGameStore((s) => s.settlement);
  const mintCoins = useGameStore((s) => s.mintSilverCoins);
  const buildRiverBoat = useGameStore((s) => s.buildRiverBoat);
  const [note, setNote] = useState<string | null>(null);

  if (building.typeId === 'pfalz') {
    return (
      <div className="inset-slot p-2 space-y-1 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Титул правителя</span>
          <span className="font-mono-num font-semibold text-[#f5d580]">Герцог / Herzog</span>
        </div>
        <div className="text-[10px] text-[#baa684]">
          +{TIER5_RULES.pfalz.moodBonus} Настроя всем · +{TIER5_RULES.pfalz.annualPrestigeBonus} Престижа в год
        </div>
      </div>
    );
  }

  if (building.typeId === 'cathedral') {
    return (
      <div className="inset-slot p-2 space-y-1 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#a89677]">Защита от болезней</span>
          <span className="font-mono-num font-semibold text-[#89be63]">−50% риск мора</span>
        </div>
        <div className="text-[10px] text-[#baa684]">
          +{TIER5_RULES.cathedral.moodBonus} Настроя · +{TIER5_RULES.cathedral.annualPrestigeBonus} Престижа в год · ускоренное лечение
        </div>
      </div>
    );
  }

  if (building.typeId === 'mint') {
    const canMint =
      settlement.resources.silver >= TIER5_RULES.mint.silverInputKg &&
      settlement.resources.charcoal >= TIER5_RULES.mint.charcoalInputKg;
    return (
      <div className="space-y-1.5 text-xs" data-testid="mint-inspector">
        <div className="inset-slot p-2 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[#a89677]">Серебро / Уголь</span>
            <span className="font-mono-num font-semibold text-[#f0cf88]">
              {settlement.resources.silver.toFixed(1)} кг / {Math.round(settlement.resources.charcoal)} кг
            </span>
          </div>
          <div className="text-[10px] text-[#baa684]">
            Сеньораж +15% с пошлин и дани вассалов · +{TIER5_RULES.mint.annualPrestigeBonus} Прест./год
          </div>
        </div>
        <button
          type="button"
          tabIndex={-1}
          disabled={!canMint}
          data-testid="mint-coins-btn"
          onClick={(e) => {
            const res = mintCoins();
            setNote(res.ok ? 'Отчеканено +180 пф. из 1 кг серебра!' : (res.reason ?? null));
            e.currentTarget.blur();
          }}
          className="btn-iron btn-iron-active w-full min-h-[38px] px-2.5 text-[11px] font-bold cursor-pointer disabled:opacity-50"
        >
          Чеканить монету (1 кг серебра + 20 кг угля → +180 пф.)
        </button>
        {note && <div className="text-[11px] text-[#d9b879]">{note}</div>}
      </div>
    );
  }

  if (building.typeId === 'guild_port') {
    const boats = settlement.riverBoatsCount ?? 0;
    const maxBoats = getMaxRiverBoats(settlement);
    const bonusPct = Math.round((getRiverTradeMultiplier(settlement) - 1) * 100);
    return (
      <div className="space-y-1.5 text-xs" data-testid="guild-port-inspector">
        <div className="inset-slot p-2 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[#a89677]">Флотилия ладей</span>
            <span className="font-mono-num font-semibold text-[#f0cf88]">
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
          onClick={(e) => {
            const res = buildRiverBoat();
            setNote(res.ok ? 'Построена речная ладья!' : (res.reason ?? null));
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
