import { useState } from 'react';
import { PRODUCTION_RULES } from '../data/recipesConfig';
import { getSettlementStats } from '../sim/buildingSystem';
import {
  SETTLEMENT_TIER_META,
  computeAverageVillageMood,
  getTier2UpgradeStatus,
} from '../sim/progression';
import { useGameStore } from '../store/gameStore';
import { Tier3UpgradeCard, Tier4UpgradeCard } from './Tier3UpgradeSection';
import { Tier5UpgradeCard } from './Tier5UpgradeCard';

export function TierStatusCard() {
  const settlement = useGameStore((s) => s.settlement);
  const upgradeToTier2 = useGameStore((s) => s.upgradeToTier2);
  const [feedback, setFeedback] = useState<string | null>(null);

  const tierMeta = SETTLEMENT_TIER_META[settlement.settlementTier];
  const status = getTier2UpgradeStatus(settlement);
  const stats = getSettlementStats(settlement);
  const avgMood = Math.round(computeAverageVillageMood(settlement.villagers));
  const freeBeds = Math.max(0, stats.housingCapacity - settlement.villagers.length);

  return (
    <section
      className="inset-slot !border-[#6e5632] p-2.5 sm:p-3 space-y-2 text-xs"
      data-testid="tier-status-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-display text-xs sm:text-sm font-bold text-[#f0e2c6]">
            Статус поселения: {tierMeta.title}{' '}
            <span className="text-[#c89b4b] font-semibold">({tierMeta.historicalName})</span>
          </div>
          <div className="text-[10px] sm:text-[11px] text-[#b4a386] mt-0.5 font-mono-num">
            Свободных коек: {freeBeds} · Средний настрой: {avgMood}% (приток при ≥
            {PRODUCTION_RULES.immigration.minAvgMood}%)
          </div>
        </div>
        <span
          className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-[2px] border shrink-0 ${
            status.isTier2
              ? 'bg-[#2a2113] border-[#c89b4b] text-[#f0cf88]'
              : 'bg-[#251f19] border-[#5d5349] text-[#d5c5a6]'
          }`}
        >
          ТИР {settlement.settlementTier}
        </span>
      </div>

      {!status.isTier2 ? (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px]">
            <div className="bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1 flex items-center justify-between gap-1">
              <span className="text-[#b9a88b]">Жители ≥ {status.populationRequired}</span>
              <span
                className={`font-mono-num font-bold ${
                  status.populationOk ? 'text-[#89be63]' : 'text-[#df6a58]'
                }`}
              >
                {status.populationCount}/{status.populationRequired}
              </span>
            </div>

            <div className="bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1 flex items-center justify-between gap-1">
              <span className="text-[#b9a88b] truncate">Кузница + Погреб/Пристань</span>
              <span
                className={`font-mono-num font-bold shrink-0 ${
                  status.buildingsOk ? 'text-[#89be63]' : 'text-[#df6a58]'
                }`}
              >
                {status.buildingsOk ? 'Да' : 'Нет'}
              </span>
            </div>

            <div className="bg-[#140f0a] border border-[#322b24] rounded-[2px] px-2 py-1 flex items-center justify-between gap-1">
              <span className="text-[#b9a88b]">Казна ≥ {status.treasuryRequired} пф.</span>
              <span
                className={`font-mono-num font-bold ${
                  status.treasuryOk ? 'text-[#89be63]' : 'text-[#df6a58]'
                }`}
              >
                {Math.round(status.treasuryPfennigs)} пф.
              </span>
            </div>
          </div>

          <button
            type="button"
            tabIndex={-1}
            disabled={!status.canUpgrade}
            data-testid="upgrade-tier2-btn"
            onClick={(e) => {
              const res = upgradeToTier2();
              setFeedback(
                res.ok
                  ? 'Поселение возведено в Укреплённый двор! Открыты постройки Тира 2.'
                  : res.reason ?? null,
              );
              e.currentTarget.blur();
            }}
            className={`btn-iron w-full min-h-[38px] px-3 text-xs font-bold ${
              status.canUpgrade ? 'btn-iron-active cursor-pointer' : 'opacity-60 cursor-not-allowed'
            }`}
          >
            Повысить до Укреплённого двора (−{status.upgradeCostPfennigs} пф.)
          </button>

          {feedback && (
            <div className="text-[11px] text-[#e6be76]" data-testid="tier2-upgrade-feedback">
              {feedback}
            </div>
          )}
        </div>
      ) : settlement.settlementTier === 2 ? (
        <div className="space-y-2">
          <div className="text-[11px] text-[#a9d888]">
            Открыты постройки Тира 2 (Мельница, Углежогная яма, Кожевня и Ткацкая, Хлев и Сенник).
          </div>
          <Tier3UpgradeCard testIdPrefix="status" />
        </div>
      ) : settlement.settlementTier === 3 ? (
        <div className="space-y-2">
          <div className="text-[11px] text-[#a9d888]">
            Открыты постройки Тира 3 (Оружейная, Дом дружины, Медовый зал, Пивоварня, Церковь).
          </div>
          <Tier4UpgradeCard testIdPrefix="status" />
        </div>
      ) : settlement.settlementTier === 4 ? (
        <div className="space-y-2">
          <div className="text-[11px] text-[#f0cf88]">
            Открыты постройки Тира 4 (Каменная стена, Бергфрид, Таможенная застава, Речная верфь) и Primogenitur.
          </div>
          <Tier5UpgradeCard testIdPrefix="status" />
        </div>
      ) : (
        <div className="text-[11px] text-[#fae09b]">
          Поселение возведено в Герцогскую столицу (Pfalz, Тир 5). Открыты Каменный Пфальц, Собор, Монетный двор (Münzrecht) и Гильдейский порт.
        </div>
      )}
    </section>
  );
}
