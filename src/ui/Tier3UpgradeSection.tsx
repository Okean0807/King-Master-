import { useState } from 'react';
import { getTier3UpgradeStatus } from '../sim/progression';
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
        <div
          className="text-[11px] text-[#e6be76]"
          data-testid={`${testIdPrefix}-tier3-upgrade-feedback`}
        >
          {notice}
        </div>
      )}
    </div>
  );
}
