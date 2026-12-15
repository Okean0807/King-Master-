import { TIER4_RULES } from '../data/tier4BuildingsConfig';
import { TIER5_RULES } from '../data/tier5BuildingsConfig';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import type { SettlementState } from './settlement';

export interface Tier5UpgradeStatus {
  readonly isTier5: boolean;
  readonly isTier4: boolean;
  readonly populationCount: number;
  readonly populationRequired: number;
  readonly populationOk: boolean;
  readonly hasBergfried: boolean;
  readonly hasChurch: boolean;
  readonly hasPortOrCustoms: boolean;
  readonly buildingsOk: boolean;
  readonly prestige: number;
  readonly prestigeRequired: number;
  readonly prestigeOk: boolean;
  readonly vassalsOrAlliesCount: number;
  readonly diplomacyOk: boolean;
  readonly treasuryPfennigs: number;
  readonly treasuryRequired: number;
  readonly treasuryOk: boolean;
  readonly upgradeCostPfennigs: number;
  readonly canUpgrade: boolean;
}

export function getTier5UpgradeStatus(settlement: SettlementState): Tier5UpgradeStatus {
  const populationCount = settlement.villagers.length;
  const populationRequired = TIER5_RULES.upgradePopulationRequired;
  const populationOk = populationCount >= populationRequired;
  const hasBergfried = hasCompletedBuilding(settlement.buildings, 'bergfried');
  const hasChurch = hasCompletedBuilding(settlement.buildings, 'church');
  const hasPortOrCustoms =
    hasCompletedBuilding(settlement.buildings, 'river_shipyard') ||
    hasCompletedBuilding(settlement.buildings, 'customs_post');
  const buildingsOk = hasBergfried && hasChurch && hasPortOrCustoms;
  const prestige = settlement.dynasty?.prestige ?? 0;
  const prestigeRequired = TIER5_RULES.upgradePrestigeRequired;
  const prestigeOk = prestige >= prestigeRequired;
  const worldNodes = Object.values(settlement.worldMap?.nodes ?? {});
  const vassalsOrAlliesCount = worldNodes.filter((n) => n.vassalized || n.hasAlliance).length;
  const diplomacyOk = vassalsOrAlliesCount >= 1;
  const treasuryPfennigs = settlement.resources.pfennigs;
  const treasuryRequired = TIER5_RULES.upgradeTreasuryRequired;
  const treasuryOk = treasuryPfennigs >= treasuryRequired;
  const isTier5 = settlement.settlementTier >= 5;
  const isTier4 = settlement.settlementTier >= 4;
  return {
    isTier5,
    isTier4,
    populationCount,
    populationRequired,
    populationOk,
    hasBergfried,
    hasChurch,
    hasPortOrCustoms,
    buildingsOk,
    prestige,
    prestigeRequired,
    prestigeOk,
    vassalsOrAlliesCount,
    diplomacyOk,
    treasuryPfennigs,
    treasuryRequired,
    treasuryOk,
    upgradeCostPfennigs: TIER5_RULES.upgradeCostPfennigs,
    canUpgrade:
      settlement.settlementTier === 4 &&
      populationOk &&
      buildingsOk &&
      prestigeOk &&
      diplomacyOk &&
      treasuryOk,
  };
}

export function upgradeSettlementToTier5(
  settlement: SettlementState,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const status = getTier5UpgradeStatus(settlement);
  if (status.isTier5) return { ok: false, reason: 'Поселение уже имеет статус «Герцогская столица»', settlement };
  if (settlement.settlementTier < 4) return { ok: false, reason: 'Сначала возведите поселение в Торговый град (Тир 4)', settlement };
  if (!status.populationOk) return { ok: false, reason: `Нужно ≥ ${status.populationRequired} жителей`, settlement };
  if (!status.buildingsOk) return { ok: false, reason: 'Нужны Бергфрид, Церковь и Речная верфь или Таможня', settlement };
  if (!status.prestigeOk) return { ok: false, reason: `Нужен Престиж династии ≥ ${status.prestigeRequired}`, settlement };
  if (!status.diplomacyOk) return { ok: false, reason: 'Нужен хотя бы 1 вассал или союзник на карте Саксонии', settlement };
  if (!status.treasuryOk) return { ok: false, reason: `В казне нужно ≥ ${status.treasuryRequired} пф.`, settlement };

  const nextDynasty = settlement.dynasty
    ? {
        ...settlement.dynasty,
        prestige: settlement.dynasty.prestige + 25,
        peakPrestige: Math.max(settlement.dynasty.peakPrestige, settlement.dynasty.prestige + 25),
      }
    : settlement.dynasty;

  return {
    ok: true,
    settlement: {
      ...settlement,
      settlementTier: 5,
      dynasty: nextDynasty,
      resources: {
        ...settlement.resources,
        pfennigs: round2(settlement.resources.pfennigs - TIER5_RULES.upgradeCostPfennigs),
      },
      eventLog: appendEventLogs(settlement.eventLog, [
        {
          id: `tier5-up-${dayNumber}`,
          day: dayNumber,
          kind: 'feast',
          text: `Поселение возведено в Герцогскую столицу (Pfalz, Тир 5, −${TIER5_RULES.upgradeCostPfennigs} пф.)! Открыты Пфальц, Собор, Монетный двор и Гильдейский порт.`,
        },
      ]),
    },
  };
}

export function getSeigniorageMultiplier(settlement: SettlementState): number {
  return hasCompletedBuilding(settlement.buildings, 'mint')
    ? 1 + TIER5_RULES.mint.seigniorageBonusRate
    : 1;
}

export function getMaxRiverBoats(settlement: SettlementState): number {
  const hasPort = hasCompletedBuilding(settlement.buildings, 'guild_port');
  return TIER4_RULES.riverShipyard.maxBoats + (hasPort ? TIER5_RULES.guildPort.extraRiverBoatsCap : 0);
}

export function mintSilverCoins(
  settlement: SettlementState,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  if (!hasCompletedBuilding(settlement.buildings, 'mint')) {
    return { ok: false, reason: 'Сначала постройте Монетный двор (Тир 5)', settlement };
  }
  const { silverInputKg, charcoalInputKg, pfennigsOutput } = TIER5_RULES.mint;
  if (settlement.resources.silver < silverInputKg) {
    return { ok: false, reason: `Нужно ≥ ${silverInputKg} кг серебра`, settlement };
  }
  if (settlement.resources.charcoal < charcoalInputKg) {
    return { ok: false, reason: `Нужно ≥ ${charcoalInputKg} кг древесного угля`, settlement };
  }
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: {
        ...settlement.resources,
        silver: round2(settlement.resources.silver - silverInputKg),
        charcoal: round2(settlement.resources.charcoal - charcoalInputKg),
        pfennigs: round2(settlement.resources.pfennigs + pfennigsOutput),
      },
      eventLog: appendEventLogs(settlement.eventLog, [
        {
          id: `mint-coin-${dayNumber}-${Math.round(settlement.resources.pfennigs)}`,
          day: dayNumber,
          kind: 'craft',
          text: `Монетный двор отчеканил +${pfennigsOutput} пф. (−${silverInputKg} кг серебра, −${charcoalInputKg} кг угля).`,
        },
      ]),
    },
  };
}

export function stepTier5DailyBuildings(
  settlement: SettlementState,
  dayNumber: number,
  isYearRollover: boolean,
): SettlementState {
  let next = settlement;
  const hasMint = hasCompletedBuilding(next.buildings, 'mint');
  if (
    hasMint &&
    next.resources.silver >= TIER5_RULES.mint.silverInputKg &&
    next.resources.charcoal >= TIER5_RULES.mint.charcoalInputKg
  ) {
    const minted = mintSilverCoins(next, dayNumber);
    if (minted.ok) next = minted.settlement;
  }

  if (hasCompletedBuilding(next.buildings, 'cathedral')) {
    const healed = next.villagers.map((v) =>
      (v.injuredDays ?? 0) > 1
        ? { ...v, injuredDays: (v.injuredDays ?? 0) - 1, health: Math.min(100, v.health + 5) }
        : v,
    );
    next = { ...next, villagers: healed };
  }

  if (isYearRollover && next.dynasty) {
    let annualPrestige = 0;
    if (hasCompletedBuilding(next.buildings, 'pfalz')) annualPrestige += TIER5_RULES.pfalz.annualPrestigeBonus;
    if (hasCompletedBuilding(next.buildings, 'cathedral')) annualPrestige += TIER5_RULES.cathedral.annualPrestigeBonus;
    if (hasMint) annualPrestige += TIER5_RULES.mint.annualPrestigeBonus;
    if (annualPrestige > 0) {
      const p = next.dynasty.prestige + annualPrestige;
      next = {
        ...next,
        dynasty: { ...next.dynasty, prestige: p, peakPrestige: Math.max(next.dynasty.peakPrestige, p) },
        eventLog: appendEventLogs(next.eventLog, [
          {
            id: `tier5-prestige-${dayNumber}`,
            day: dayNumber,
            kind: 'feast',
            text: `Величие столицы (Тир 5): +${annualPrestige} Престижа династии за год.`,
          },
        ]),
      };
    }
  }
  return next;
}

export function forceUnlockTier5State(settlement: SettlementState, dayNumber: number): SettlementState {
  const nextDynasty = settlement.dynasty
    ? {
        ...settlement.dynasty,
        prestige: Math.max(settlement.dynasty.prestige, 130),
        peakPrestige: Math.max(settlement.dynasty.peakPrestige, 130),
        successionLaw: 'primogenitur' as const,
      }
    : settlement.dynasty;
  return {
    ...settlement,
    settlementTier: 5,
    dynasty: nextDynasty,
    resources: {
      ...settlement.resources,
      logs: Math.max(settlement.resources.logs, 120),
      stone: Math.max(settlement.resources.stone, 8000),
      clay: Math.max(settlement.resources.clay, 3000),
      charcoal: Math.max(settlement.resources.charcoal, 120),
      silver: Math.max(settlement.resources.silver, 5),
      pfennigs: Math.max(settlement.resources.pfennigs, 1800),
    },
    eventLog: appendEventLogs(settlement.eventLog, [
      {
        id: `dev-tier5-${dayNumber}`,
        day: dayNumber,
        kind: 'feast',
        text: 'DEV: открыт Тир 5 («Герцогская столица / Pfalz») + стройматериалы и 5 кг серебра.',
      },
    ]),
  };
}

export function addDevSilverState(settlement: SettlementState, amountKg: number, dayNumber: number): SettlementState {
  return {
    ...settlement,
    resources: {
      ...settlement.resources,
      silver: round2(settlement.resources.silver + amountKg),
      charcoal: Math.max(settlement.resources.charcoal, 40),
    },
    eventLog: appendEventLogs(settlement.eventLog, [
      {
        id: `dev-silver-${dayNumber}-${Math.round(settlement.resources.silver)}`,
        day: dayNumber,
        kind: 'trade',
        text: `DEV: доставлено +${amountKg} кг гарцского серебра на склад.`,
      },
    ]),
  };
}
