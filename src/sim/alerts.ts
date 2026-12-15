import { PRODUCTION_RULES } from '../data/recipesConfig';
import { ECONOMY_RULES } from '../data/resourcesConfig';
import type { SeasonId } from '../data/worldConfig';
import { countUnharvestedReadyFields } from './farming';
import { calculateDailyDemand, type SettlementState } from './settlement';
import { buildVillagerAlerts } from './villagerNeeds';

import { DISASTERS_CONFIG } from '../data/disastersConfig';
import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { getActiveDisaster, getWeather } from './disasterTypes';
import { getVassalLoyalty, VASSAL_RULES } from './vassals';

export type HudAlertKind =
  | 'hungry'
  | 'cold'
  | 'homeless'
  | 'merchant'
  | 'settler'
  | 'firewood_winter'
  | 'frost_harvest'
  | 'mercenary_unpaid'
  | 'raid_warning'
  | 'raid_active'
  | 'dynasty_mentor'
  | 'vassal_disloyal'
  | 'disaster'
  | 'death';

export interface HudAlertItem {
  readonly id: string;
  readonly kind: HudAlertKind;
  readonly severity: 'info' | 'warning' | 'danger';
  readonly message: string;
  readonly villagerId?: string;
  readonly buildingId?: string;
}

export function buildAllSettlementAlerts(
  settlement: SettlementState,
  season: SeasonId,
  dayOfYear: number,
): readonly HudAlertItem[] {
  const alerts: HudAlertItem[] = [];

  if (settlement.activeRaid) {
    alerts.push({
      id: `alert-raid-active-${settlement.activeRaid.id}`,
      kind: 'raid_active',
      severity: 'danger',
      message: `Набег! Врагов: ${settlement.activeRaid.enemies.length} (${settlement.activeRaid.originLabel})`,
    });
  } else if (settlement.pendingRaidWarning) {
    const w = settlement.pendingRaidWarning;
    alerts.push({
      id: `alert-raid-warning-${w.arrivalDay}`,
      kind: 'raid_warning',
      severity: 'warning',
      message: `Вышка: враг (~${w.estimatedCount}) через 1 дн. (${w.originLabel})`,
    });
  }

  const disaster = getActiveDisaster(settlement);
  if (disaster) {
    const meta = DISASTERS_CONFIG[disaster.id];
    const extra =
      disaster.id === 'wildfire'
        ? `очагов: ${disaster.burningTiles.length}`
        : `${disaster.daysRemaining} дн.`;
    alerts.push({
      id: `alert-disaster-${disaster.id}-${disaster.startedDay}`,
      kind: 'disaster',
      severity: disaster.id === 'wildfire' || disaster.id === 'locusts' ? 'danger' : 'warning',
      message: `${meta.shortLabel} (${extra})`,
    });
  } else if (getWeather(settlement) === 'snowstorm') {
    alerts.push({
      id: 'alert-weather-snowstorm',
      kind: 'disaster',
      severity: 'warning',
      message: 'Метель: холод и −20% к ходьбе',
    });
  }

  const unmentoredChild = settlement.dynasty?.children.find(
    (c) => c.alive && !c.inClergy && c.age >= 6 && c.age < 16 && c.mentorPath === null,
  );
  if (unmentoredChild) {
    alerts.push({
      id: `alert-dynasty-mentor-${unmentoredChild.id}`,
      kind: 'dynasty_mentor',
      severity: 'info',
      message: `Выберите наставника для ребёнка: ${unmentoredChild.name} (${unmentoredChild.age} л.)`,
    });
  }

  const disloyalVassal = Object.values(settlement.worldMap?.nodes ?? {}).find(
    (n) => n.vassalized && getVassalLoyalty(n) < VASSAL_RULES.disloyalAlertThreshold,
  );
  if (disloyalVassal) {
    const vName = SAXONY_NODE_BY_ID[disloyalVassal.id]?.name ?? disloyalVassal.id;
    alerts.push({
      id: `alert-vassal-disloyal-${disloyalVassal.id}`,
      kind: 'vassal_disloyal',
      severity: 'danger',
      message: `Вассал на грани мятежа: ${vName} (${getVassalLoyalty(disloyalVassal)}%)`,
    });
  }

  // 0. Recent villager death alert (latest fatal event)
  const latestDeath = settlement.eventLog.find((e) => e.id.startsWith('death-'));
  if (latestDeath && dayOfYear - ((latestDeath.day - 1) % 180 + 1) <= 3 && dayOfYear - ((latestDeath.day - 1) % 180 + 1) >= 0) {
    alerts.push({
      id: `alert-${latestDeath.id}`,
      kind: 'death',
      severity: 'danger',
      message: latestDeath.text,
    });
  }

  // 0a. Mercenary unpaid wages red danger alert
  if (settlement.mercenaryUnpaidDays > 0) {
    alerts.push({
      id: 'alert-mercenary-unpaid',
      kind: 'mercenary_unpaid',
      severity: 'danger',
      message: `Долг наёмникам ${settlement.mercenaryDebtPfennigs} пф. (${settlement.mercenaryUnpaidDays}/3 дн. до дезертирства)`,
    });
  }

  // 0b. Recent settler arrival alert (latest arrival within 3 days)
  const latestSettler = settlement.eventLog.find((e) => e.id.startsWith('settler-'));
  const settlerDayDiff = latestSettler ? dayOfYear - (((latestSettler.day - 1) % 180) + 1) : -1;
  if (latestSettler && settlerDayDiff >= 0 && settlerDayDiff <= 3) {
    alerts.push({
      id: `alert-${latestSettler.id}`,
      kind: 'settler',
      severity: 'info',
      villagerId: settlement.lastImmigrantVillagerId ?? undefined,
      message: latestSettler.text.replace('По торговому тракту ', ''),
    });
  }

  // 1. Active merchant arrivals (highest convenience priority)
  if (settlement.merchants.river) {
    alerts.push({
      id: `alert-merchant-river-${settlement.merchants.river.visitKey}`,
      kind: 'merchant',
      severity: 'info',
      message: `Речная ладья у пристани (${settlement.merchants.river.daysRemaining} дн.)`,
    });
  }
  if (settlement.merchants.overland) {
    const label = settlement.merchants.overland.isWinterSled
      ? 'Зимние сани купца'
      : 'Прибыл сухопутный обоз';
    alerts.push({
      id: `alert-merchant-overland-${settlement.merchants.overland.visitKey}`,
      kind: 'merchant',
      severity: 'info',
      message: `${label} (${settlement.merchants.overland.daysRemaining} дн.)`,
    });
  }

  // 2. Approaching frost with unharvested fields in late autumn (day 118..135)
  const unharvested = countUnharvestedReadyFields(settlement.fieldPlots);
  if (
    season === 'autumn' &&
    dayOfYear >= PRODUCTION_RULES.farming.frostWarningStartDayOfYear &&
    unharvested > 0
  ) {
    const firstReadyId = Object.values(settlement.fieldPlots).find(
      (p) => p.stage === 'ready',
    )?.buildingId;
    const isFrostActive = dayOfYear > PRODUCTION_RULES.farming.frostDayOfYear;
    alerts.push({
      id: 'alert-frost-harvest',
      kind: 'frost_harvest',
      severity: isFrostActive ? 'danger' : 'warning',
      buildingId: firstReadyId,
      message: isFrostActive
        ? `Заморозки! Не убрано полей: ${unharvested}`
        : `Скоро заморозки: не убрано полей (${unharvested})`,
    });
  }

  // 3. Firewood shortage before/during winter
  const heatedHouses = Math.max(1, calculateDailyDemand(settlement, 'winter').heatedHouses);
  const winterDailyBurn = heatedHouses * ECONOMY_RULES.firewoodPerHouseKgPerDay.winter;
  const winterReserveRecommended = winterDailyBurn * 12;
  if (
    ((season === 'autumn' && dayOfYear >= 115) || season === 'winter') &&
    settlement.resources.firewood < winterReserveRecommended
  ) {
    const daysLeft = Math.floor(settlement.resources.firewood / Math.max(1, winterDailyBurn));
    alerts.push({
      id: 'alert-firewood-winter',
      kind: 'firewood_winter',
      severity: season === 'winter' && daysLeft < 5 ? 'danger' : 'warning',
      message:
        season === 'winter'
          ? `Мало дров: хватит на ${daysLeft} дн. зимы`
          : `Запасите дрова к зиме (${Math.round(settlement.resources.firewood)} кг)`,
    });
  }

  // 4. Villager critical alerts (hungry, cold, homeless)
  for (const va of buildVillagerAlerts(settlement.villagers)) {
    alerts.push({
      id: va.id,
      kind: va.kind,
      severity: va.severity,
      villagerId: va.villagerId,
      message: va.message,
    });
  }

  return alerts;
}
