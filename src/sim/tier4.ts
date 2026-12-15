import { TIER4_RULES } from '../data/tier4BuildingsConfig';
import { TIER5_RULES } from '../data/tier5BuildingsConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import { createInitialDynasty } from './dynasty';
import { appendChronicle, clampStat, type DynastyState } from './dynastyTypes';
import { getCultureBoatCostMult, getSettlementCulture } from './cultureModifiers';
import { isRiverPortFlooded } from './disasterTypes';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import type { TierUpgradeResult } from './progression';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { getMaxRiverBoats, getSeigniorageMultiplier } from './tier5';
import type { Villager } from './villagers';

export interface Tier4UpgradeStatus {
  readonly isTier4: boolean;
  readonly isTier3: boolean;
  readonly populationCount: number;
  readonly populationRequired: number;
  readonly populationOk: boolean;
  readonly hasMeadHall: boolean;
  readonly hasArmory: boolean;
  readonly buildingsOk: boolean;
  readonly prestige: number;
  readonly prestigeRequired: number;
  readonly prestigeOk: boolean;
  readonly treasuryPfennigs: number;
  readonly treasuryRequired: number;
  readonly treasuryOk: boolean;
  readonly upgradeCostPfennigs: number;
  readonly canUpgrade: boolean;
}

export interface Tier4ActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export function getTier4UpgradeStatus(settlement: SettlementState): Tier4UpgradeStatus {
  const rules = TIER4_RULES.upgrade;
  const populationCount = settlement.villagers.length;
  const hasMeadHall = hasCompletedBuilding(settlement.buildings, 'mead_hall');
  const hasArmory = hasCompletedBuilding(settlement.buildings, 'armory');
  const prestige = settlement.dynasty?.prestige ?? 0;
  const treasuryPfennigs = settlement.resources.pfennigs;

  const isTier4 = settlement.settlementTier >= 4;
  const isTier3 = settlement.settlementTier >= 3;
  const populationOk = populationCount >= rules.minPopulation;
  const buildingsOk = hasMeadHall && hasArmory;
  const prestigeOk = prestige >= rules.minPrestige;
  const treasuryOk = treasuryPfennigs >= rules.minTreasuryPfennigs;

  return {
    isTier4,
    isTier3,
    populationCount,
    populationRequired: rules.minPopulation,
    populationOk,
    hasMeadHall,
    hasArmory,
    buildingsOk,
    prestige,
    prestigeRequired: rules.minPrestige,
    prestigeOk,
    treasuryPfennigs,
    treasuryRequired: rules.minTreasuryPfennigs,
    treasuryOk,
    upgradeCostPfennigs: rules.upgradeCostPfennigs,
    canUpgrade: isTier3 && !isTier4 && populationOk && buildingsOk && prestigeOk && treasuryOk,
  };
}

export function upgradeSettlementToTier4(
  settlement: SettlementState,
  dayNumber: number,
  year = 1,
): TierUpgradeResult {
  const st = getTier4UpgradeStatus(settlement);
  if (st.isTier4) return { ok: false, reason: 'Поселение уже имеет статус «Торговый град»', settlement };
  if (!st.isTier3) return { ok: false, reason: 'Сначала повысьте поселение до Тира 3 («Деревянный бург»)', settlement };
  if (!st.populationOk) return { ok: false, reason: `Нужно не менее ${st.populationRequired} жителей`, settlement };
  if (!st.buildingsOk) return { ok: false, reason: 'Нужны готовые Медовый зал и Оружейная', settlement };
  if (!st.prestigeOk) return { ok: false, reason: `Нужен Престиж династии ≥ ${st.prestigeRequired}`, settlement };
  if (!st.treasuryOk) return { ok: false, reason: `В казне должно быть ≥ ${st.treasuryRequired} пф.`, settlement };

  const nextPf = round2(settlement.resources.pfennigs - st.upgradeCostPfennigs);
  const d = settlement.dynasty ?? createInitialDynasty();
  const log: SettlementEventLogEntry = {
    id: `tier4-upgrade-${dayNumber}`,
    day: dayNumber,
    kind: 'feast',
    text: `Статус повышен до «Торговый град (Burgstadt / Wik)»! (−${st.upgradeCostPfennigs} пф.). Открыты Каменная стена, Донжон, Таможенная застава, Речная верфь и закон Первородства.`,
  };
  return {
    ok: true,
    settlement: {
      ...settlement,
      settlementTier: 4,
      resources: { ...settlement.resources, pfennigs: nextPf },
      dynasty: {
        ...d,
        prestige: clampStat(d.prestige + 15, 0, 500),
        chronicle: appendChronicle(d.chronicle, {
          id: `t4-chr-${dayNumber}`,
          year,
          day: dayNumber,
          kind: 'title',
          text: 'Поселение получило права Торгового града (Burgstadt / Wik, Тир 4)!',
        }),
      },
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function adoptPrimogeniturLaw(
  settlement: SettlementState,
  dayNumber: number,
  year = 1,
): Tier4ActionResult {
  const d = settlement.dynasty ?? createInitialDynasty();
  if (d.successionLaw === 'primogenitur') {
    return { ok: false, reason: 'Закон первородства (Primogenitur) уже принят', settlement };
  }
  if (settlement.settlementTier < 4) {
    return { ok: false, reason: 'Требуется статус «Торговый град» (Тир 4)', settlement };
  }
  const rules = TIER4_RULES.primogenitur;
  if (d.prestige < rules.minPrestige) {
    return { ok: false, reason: `Нужен Престиж династии ≥ ${rules.minPrestige}`, settlement };
  }
  if (settlement.resources.pfennigs < rules.costPfennigs) {
    return { ok: false, reason: `Недостаточно средств (нужно ${rules.costPfennigs} пф.)`, settlement };
  }

  const nextPf = round2(settlement.resources.pfennigs - rules.costPfennigs);
  const log: SettlementEventLogEntry = {
    id: `primogenitur-${dayNumber}`,
    day: dayNumber,
    kind: 'feast',
    text: `Принят закон первородства (Primogenitur, −${rules.costPfennigs} пф.)! Казна больше не дробится при наследовании.`,
  };
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: nextPf },
      dynasty: {
        ...d,
        successionLaw: 'primogenitur',
        chronicle: appendChronicle(d.chronicle, {
          id: `primo-chr-${dayNumber}`,
          year,
          day: dayNumber,
          kind: 'title',
          text: 'Утверждён закон первородства (Primogenitur): отныне вся казна и домен переходят старшему наследнику.',
        }),
      },
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function buildRiverBoat(settlement: SettlementState, dayNumber: number): Tier4ActionResult {
  const hasShipyard =
    hasCompletedBuilding(settlement.buildings, 'river_shipyard') ||
    hasCompletedBuilding(settlement.buildings, 'guild_port');
  if (!hasShipyard) {
    return { ok: false, reason: 'Сначала постройте Речную верфь (Тир 4) или Гильдейский порт (Тир 5)', settlement };
  }
  if (isRiverPortFlooded(settlement)) {
    return { ok: false, reason: 'Весенний паводок подтопил берег — верфь временно остановлена', settlement };
  }
  const rules = TIER4_RULES.riverShipyard;
  const maxBoats = getMaxRiverBoats(settlement);
  const currentBoats = settlement.riverBoatsCount ?? 0;
  if (currentBoats >= maxBoats) {
    return { ok: false, reason: `Достигнут предел флотилии (${maxBoats} ладей)`, settlement };
  }
  const costMult = getCultureBoatCostMult(getSettlementCulture(settlement));
  const logsCost = Math.max(1, Math.round(rules.boatCostLogs * costMult));
  const clothCost = Math.max(1, Math.round(rules.boatCostCloth * costMult));
  const ironCost = Math.max(1, Math.round(rules.boatCostIronKg * costMult));
  const r = settlement.resources;
  if (r.logs < logsCost || r.cloth < clothCost || r.iron < ironCost) {
    return {
      ok: false,
      reason: `Нужно: ${logsCost} брёвен, ${clothCost} м сукна, ${ironCost} кг железа`,
      settlement,
    };
  }
  const nextCount = currentBoats + 1;
  const log: SettlementEventLogEntry = {
    id: `boat-built-${dayNumber}-${nextCount}`,
    day: dayNumber,
    kind: 'craft',
    text: `Спущена на воду Речная ладья #${nextCount} (+${Math.round(nextCount * rules.tradeLimitBonusPerBoat * 100)}% к лимитам речной торговли).`,
  };
  return {
    ok: true,
    settlement: {
      ...settlement,
      riverBoatsCount: nextCount,
      resources: {
        ...r,
        logs: round2(r.logs - logsCost),
        cloth: round2(r.cloth - clothCost),
        iron: round2(r.iron - ironCost),
      },
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function getRiverTradeMultiplier(settlement: SettlementState): number {
  const portBonus = hasCompletedBuilding(settlement.buildings, 'guild_port')
    ? TIER5_RULES.guildPort.riverTradeBonus
    : 0;
  return 1 + (settlement.riverBoatsCount ?? 0) * TIER4_RULES.riverShipyard.tradeLimitBonusPerBoat + portBonus;
}

export function computeCustomsTollPfennigs(settlement: SettlementState, grossPfennigs: number): number {
  if (grossPfennigs < 5 || !hasCompletedBuilding(settlement.buildings, 'customs_post')) {
    return 0;
  }
  return Math.max(1, Math.round(grossPfennigs * TIER4_RULES.customsPost.tollRate * getSeigniorageMultiplier(settlement)));
}

export function computeTavernVisitBonusPfennigs(
  settlement: SettlementState,
  seed: number,
): number {
  if (!hasCompletedBuilding(settlement.buildings, 'brewery_tavern')) return 0;
  const { tavernVisitBonusMinPf, tavernVisitBonusMaxPf } = TIER4_RULES.brewery;
  const span = tavernVisitBonusMaxPf - tavernVisitBonusMinPf + 1;
  return tavernVisitBonusMinPf + (Math.abs(seed * 17 + 5) % span);
}

export function stepTier4DailyBuildings(
  settlement: SettlementState,
  res: ResourceInventory,
  villagers: readonly Villager[],
  dayNumber: number,
  year: number,
): {
  readonly villagers: readonly Villager[];
  readonly dynasty: DynastyState;
  readonly logs: readonly SettlementEventLogEntry[];
} {
  const logs: SettlementEventLogEntry[] = [];
  let nextVillagers = villagers;
  let nextDynasty = settlement.dynasty ?? createInitialDynasty();

  if (hasCompletedBuilding(settlement.buildings, 'brewery_tavern')) {
    const availGrain = settlement.seedReserveLocked
      ? Math.max(0, res.grain - settlement.seedReserveKg)
      : res.grain;
    if (availGrain >= TIER4_RULES.brewery.grainInKg) {
      res.grain = round2(res.grain - TIER4_RULES.brewery.grainInKg);
      res.ale = round2(res.ale + TIER4_RULES.brewery.aleOutLiters);
      logs.push({
        id: `brew-${dayNumber}`,
        day: dayNumber,
        kind: 'craft',
        text: `Пивоварня: сварено +${TIER4_RULES.brewery.aleOutLiters} л эля (−${TIER4_RULES.brewery.grainInKg} кг зерна).`,
      });
    }
    if (res.ale >= 10 && nextVillagers.some((v) => (v.injuredDays ?? 0) > 0)) {
      res.ale = round2(res.ale - 2);
      nextVillagers = nextVillagers.map((v) =>
        (v.injuredDays ?? 0) > 0
          ? { ...v, injuredDays: Math.max(0, (v.injuredDays ?? 0) - 1), health: Math.min(100, v.health + 4) }
          : v,
      );
    }
  }

  if (hasCompletedBuilding(settlement.buildings, 'church') && dayNumber > 0 && dayNumber % 180 === 0) {
    nextDynasty = {
      ...nextDynasty,
      prestige: clampStat(nextDynasty.prestige + TIER4_RULES.church.annualPrestigeBonus, 0, 500),
      chronicle: appendChronicle(nextDynasty.chronicle, {
        id: `church-prestige-${year}`,
        year,
        day: dayNumber,
        kind: 'title',
        text: `Церковь укрепила славу рода (+${TIER4_RULES.church.annualPrestigeBonus} Престижа за год).`,
      }),
    };
    logs.push({
      id: `church-yr-${dayNumber}`,
      day: dayNumber,
      kind: 'feast',
      text: `Церковь: +${TIER4_RULES.church.annualPrestigeBonus} Престижа династии за год.`,
    });
  }

  const hasMint = hasCompletedBuilding(settlement.buildings, 'mint');
  if (hasMint && res.silver >= TIER5_RULES.mint.silverInputKg && res.charcoal >= TIER5_RULES.mint.charcoalInputKg) {
    res.silver = round2(res.silver - TIER5_RULES.mint.silverInputKg);
    res.charcoal = round2(res.charcoal - TIER5_RULES.mint.charcoalInputKg);
    res.pfennigs = round2(res.pfennigs + TIER5_RULES.mint.pfennigsOutput);
    logs.push({
      id: `mint-auto-${dayNumber}`,
      day: dayNumber,
      kind: 'craft',
      text: `Монетный двор отчеканил +${TIER5_RULES.mint.pfennigsOutput} пф. (−1 кг серебра, −20 кг угля).`,
    });
  }
  if (hasCompletedBuilding(settlement.buildings, 'cathedral')) {
    nextVillagers = nextVillagers.map((v) =>
      (v.injuredDays ?? 0) > 1 ? { ...v, injuredDays: (v.injuredDays ?? 0) - 1, health: Math.min(100, v.health + 5) } : v,
    );
  }
  if (dayNumber > 0 && dayNumber % 180 === 0) {
    const t5Prestige =
      (hasCompletedBuilding(settlement.buildings, 'pfalz') ? TIER5_RULES.pfalz.annualPrestigeBonus : 0) +
      (hasCompletedBuilding(settlement.buildings, 'cathedral') ? TIER5_RULES.cathedral.annualPrestigeBonus : 0) +
      (hasMint ? TIER5_RULES.mint.annualPrestigeBonus : 0);
    if (t5Prestige > 0) {
      nextDynasty = { ...nextDynasty, prestige: clampStat(nextDynasty.prestige + t5Prestige, 0, 500) };
      logs.push({ id: `t5-yr-${dayNumber}`, day: dayNumber, kind: 'feast', text: `Столица (Тир 5): +${t5Prestige} Престижа династии за год.` });
    }
  }

  return { villagers: nextVillagers, dynasty: nextDynasty, logs };
}

export function forceUnlockTier4State(settlement: SettlementState, dayNumber: number): SettlementState {
  const d = settlement.dynasty ?? createInitialDynasty();
  const nextPrestige = Math.max(d.prestige, TIER4_RULES.primogenitur.minPrestige);
  const log: SettlementEventLogEntry = {
    id: `dev-tier4-${dayNumber}`,
    day: dayNumber,
    kind: 'feast',
    text: '[DEV] Мгновенно открыт Тир 4: Торговый град (Burgstadt / Wik).',
  };
  return {
    ...settlement,
    settlementTier: 4,
    dynasty: { ...d, prestige: nextPrestige, peakPrestige: Math.max(d.peakPrestige, nextPrestige) },
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  };
}
