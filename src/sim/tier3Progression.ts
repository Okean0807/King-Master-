import { PRODUCTION_RULES } from '../data/recipesConfig';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import type { TierUpgradeResult } from './progression';
import type { SettlementEventLogEntry, SettlementState } from './settlement';

export interface Tier3UpgradeStatus {
  readonly isTier3: boolean;
  readonly isTier2: boolean;
  readonly populationCount: number;
  readonly populationRequired: number;
  readonly populationOk: boolean;
  readonly hasBarn: boolean;
  readonly hasCharcoalPit: boolean;
  readonly buildingsOk: boolean;
  readonly treasuryPfennigs: number;
  readonly treasuryRequired: number;
  readonly treasuryOk: boolean;
  readonly upgradeCostPfennigs: number;
  readonly canUpgrade: boolean;
}

export function getTier3UpgradeStatus(settlement: SettlementState): Tier3UpgradeStatus {
  const rules = PRODUCTION_RULES.tier3Upgrade;
  const populationCount = settlement.villagers.length;
  const hasBarn = hasCompletedBuilding(settlement.buildings, 'barn');
  const hasCharcoalPit = hasCompletedBuilding(settlement.buildings, 'charcoal_pit');
  const treasuryPfennigs = settlement.resources.pfennigs;

  const isTier3 = settlement.settlementTier >= 3;
  const isTier2 = settlement.settlementTier >= 2;
  const populationOk = populationCount >= rules.minPopulation;
  const buildingsOk = hasBarn && hasCharcoalPit;
  const treasuryOk = treasuryPfennigs >= rules.minTreasuryPfennigs;

  return {
    isTier3,
    isTier2,
    populationCount,
    populationRequired: rules.minPopulation,
    populationOk,
    hasBarn,
    hasCharcoalPit,
    buildingsOk,
    treasuryPfennigs,
    treasuryRequired: rules.minTreasuryPfennigs,
    treasuryOk,
    upgradeCostPfennigs: rules.upgradeCostPfennigs,
    canUpgrade: isTier2 && !isTier3 && populationOk && buildingsOk && treasuryOk,
  };
}

export function upgradeSettlementToTier3(
  settlement: SettlementState,
  dayNumber: number,
): TierUpgradeResult {
  const status = getTier3UpgradeStatus(settlement);
  if (status.isTier3) {
    return { ok: false, reason: 'Поселение уже имеет статус «Деревянный бург»', settlement };
  }
  if (!status.isTier2) {
    return { ok: false, reason: 'Сначала повысьте поселение до Тира 2 («Укреплённый двор»)', settlement };
  }
  if (!status.populationOk) {
    return { ok: false, reason: `Нужно не менее ${status.populationRequired} жителей`, settlement };
  }
  if (!status.buildingsOk) {
    return {
      ok: false,
      reason: 'Нужны готовые Хлев и Сенник и Углежогная яма',
      settlement,
    };
  }
  if (!status.treasuryOk) {
    return { ok: false, reason: `В казне должно быть ≥ ${status.treasuryRequired} пф.`, settlement };
  }

  const nextPfennigs = round2(settlement.resources.pfennigs - status.upgradeCostPfennigs);
  const log: SettlementEventLogEntry = {
    id: `tier3-upgrade-${dayNumber}`,
    day: dayNumber,
    kind: 'feast',
    text: `Статус повышен до «Деревянный бург (Wallburg)»! (−${status.upgradeCostPfennigs} пф.). Открыты Оружейная, Дом дружины и Медовый зал.`,
  };

  return {
    ok: true,
    settlement: {
      ...settlement,
      settlementTier: 3,
      resources: { ...settlement.resources, pfennigs: nextPfennigs },
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}
