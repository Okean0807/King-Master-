import {
  ARMY_RULES,
  MERCENARY_TEMPLATES,
  type MercenaryOffer,
  type MercenaryOriginId,
} from '../data/armyConfig';
import {
  APPEARANCE_PALETTES,
  SAXON_MALE_NAMES,
} from '../data/villagersConfig';
import type { ArmyActionResult } from './army';
import { createVillagerIdentityBundle } from './characterProgression';
import { getVillagerUpkeepMultiplier, stepDeserterFlightDaily } from './deserters';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import { syncSettlementNewcomerGenetics } from './geneticsRegistry';
import type { WorldMap } from './mapGen';
import { nextVillagerOrdinal } from './progression';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';

const MERC_NAMES: Record<MercenaryOriginId, readonly string[]> = {
  slav_spears: ['Радомир', 'Болеслав', 'Любомир', 'Ярослав'],
  free_archers: ['Вальтер', 'Бертхольд', 'Конрад', 'Хайнц'],
  dane_vikings: ['Сигурд', 'Харальд', 'Торстейн', 'Свен'],
};

export function getRetainerVillagers(villagers: readonly Villager[]): readonly Villager[] {
  return villagers.filter((v) => !v.isMercenary && v.role === 'retainer');
}

export function getMercenaryVillagers(villagers: readonly Villager[]): readonly Villager[] {
  return villagers.filter((v) => v.isMercenary);
}

export function buildSeasonalMercenaryOffers(
  buildings: readonly BuildingInstance[],
  seasonSeed: number,
): readonly MercenaryOffer[] {
  const hasPier = hasCompletedBuilding(buildings, 'river_pier');
  const origins: MercenaryOriginId[] = hasPier
    ? ['slav_spears', 'free_archers', 'dane_vikings']
    : ['slav_spears', 'free_archers'];

  return origins.map((origin, idx) => {
    const tpl = MERCENARY_TEMPLATES[origin];
    const span = tpl.squadSizeMax - tpl.squadSizeMin + 1;
    const count = tpl.squadSizeMin + ((Math.abs(seasonSeed) + idx) % span);
    return {
      id: `merc-${seasonSeed}-${origin}`,
      origin,
      title: tpl.title,
      fighterCount: count,
      advancePfennigs: count * tpl.advancePerFighterPf,
      wagePerSeasonPfennigs: count * tpl.wagePerSeasonPerFighterPf,
      summary: tpl.summary,
      hired: false,
    };
  });
}

export function refreshMercenaryOffers(
  settlement: SettlementState,
  seasonSeed: number,
): SettlementState {
  return {
    ...settlement,
    mercenaryOffers: buildSeasonalMercenaryOffers(settlement.buildings, seasonSeed),
  };
}

export function hireMercenaryOffer(
  map: WorldMap,
  settlement: SettlementState,
  offerId: string,
  dayNumber: number,
  targetSquadId = 'squad-2',
): ArmyActionResult {
  const offer = settlement.mercenaryOffers.find((o) => o.id === offerId);
  if (!offer || offer.hired) {
    return { ok: false, reason: 'Отряд наёмников уже нанят или недоступен', settlement };
  }
  const tpl = MERCENARY_TEMPLATES[offer.origin];
  if (tpl.requiresRiverPier && !hasCompletedBuilding(settlement.buildings, 'river_pier')) {
    return { ok: false, reason: 'Для найма данов требуется построенная Речная пристань', settlement };
  }
  if (settlement.resources.pfennigs < offer.advancePfennigs) {
    return {
      ok: false,
      reason: `Не хватает серебра на аванс (нужно ${offer.advancePfennigs} пф.)`,
      settlement,
    };
  }

  const pier = settlement.buildings.find((b) => b.status === 'completed' && b.typeId === 'river_pier');
  const anchor = tpl.requiresRiverPier && pier
    ? { x: pier.x + 1.5, y: pier.y + 1.5 }
    : { x: map.landmarks.roadCenter.x + 1, y: map.landmarks.roadCenter.y };

  const startOrd = nextVillagerOrdinal(settlement.villagers);
  const namesPool = MERC_NAMES[offer.origin] ?? SAXON_MALE_NAMES;
  const created: Villager[] = [];
  for (let i = 0; i < offer.fighterCount; i += 1) {
    const ord = startOrd + i;
    const x = Math.max(2, Math.min(map.width - 3, anchor.x + (i % 2) * 0.9));
    const y = Math.max(2, Math.min(map.height - 3, anchor.y + Math.floor(i / 2) * 0.9));
    const id = `villager-${ord}`;
    const baseSkills = { farming: 1, craft: 2, hunting: 4, smithing: 1, combat: tpl.baseCombatSkill };
    const baseAppearance = {
      skinTone: APPEARANCE_PALETTES.skinTones[ord % APPEARANCE_PALETTES.skinTones.length],
      hairColor: APPEARANCE_PALETTES.hairColors[ord % APPEARANCE_PALETTES.hairColors.length],
      tunicColor: offer.origin === 'dane_vikings' ? '#7b302b' : offer.origin === 'slav_spears' ? '#3f5a75' : '#4a6242',
      cloakColor: APPEARANCE_PALETTES.cloakColors[ord % APPEARANCE_PALETTES.cloakColors.length],
      headgear: 'none' as const,
      headgearColor: '#5c4b3b',
      hasBeard: true,
      beardStyle: (ord % 3) as 0 | 1 | 2,
    };
    const identity = createVillagerIdentityBundle(id, 'male', 'friling', 'retainer', baseSkills, baseAppearance, true);
    created.push({
      id, name: `${namesPool[i % namesPool.length]} (наёмн.)`, gender: 'male', age: 26 + ((ord * 3) % 10),
      estate: 'friling', role: 'retainer', hasWarmClothes: tpl.armor === 'gambeson',
      homeId: null, homeSlot: 0, traits: ['hardy'],
      needs: { hunger: 85, warmth: 85, energy: 90, mood: 80 },
      ...identity,
      x, y, targetX: x, targetY: y, facing: 1, walkPhase: ord * 0.5,
      activity: 'idle', activityLabel: 'В наёмной дружине', targetBuildingId: null, isIndoors: false,
      health: 100, equipment: { weapon: tpl.weapon, shield: tpl.shield, armor: tpl.armor, helmet: tpl.helmet },
      lowMoodDays: 0, squadId: settlement.squads.some((s) => s.id === targetSquadId) ? targetSquadId : 'squad-2',
      isMercenary: true, mercenaryOrigin: offer.origin, mercenaryWagePerSeason: tpl.wagePerSeasonPerFighterPf,
    });
  }

  const synced = reassignHomesAndSyncOccupants([...settlement.villagers, ...created], settlement.buildings);
  const log: SettlementEventLogEntry = {
    id: `hire-merc-${dayNumber}-${offer.id}`,
    day: dayNumber,
    kind: 'trade',
    text: `Нанят отряд «${offer.title}» (${offer.fighterCount} бойц.) за ${offer.advancePfennigs} пф. аванса.`,
  };
  return {
    ok: true,
    settlement: syncSettlementNewcomerGenetics({
      ...settlement,
      population: synced.villagers.length,
      villagers: synced.villagers,
      buildings: synced.buildings,
      resources: {
        ...settlement.resources,
        pfennigs: round2(settlement.resources.pfennigs - offer.advancePfennigs),
      },
      mercenaryOffers: settlement.mercenaryOffers.map((o) => (o.id === offerId ? { ...o, hired: true } : o)),
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    }, map.seed, dayNumber),
  };
}

export function dismissMercenary(
  settlement: SettlementState,
  villagerId: string,
  dayNumber: number,
): ArmyActionResult {
  const target = settlement.villagers.find((v) => v.id === villagerId && v.isMercenary);
  if (!target) return { ok: false, reason: 'Наёмник не найден', settlement };
  const remaining = settlement.villagers.filter((v) => v.id !== villagerId);
  const synced = reassignHomesAndSyncOccupants(remaining, settlement.buildings);
  const log: SettlementEventLogEntry = {
    id: `dismiss-merc-${dayNumber}-${target.id}`,
    day: dayNumber,
    kind: 'trade',
    text: `Наёмник ${target.name} отпущен со службы.`,
  };
  const stillHasMercs = getMercenaryVillagers(synced.villagers).length > 0;
  return {
    ok: true,
    settlement: {
      ...settlement,
      population: synced.villagers.length,
      villagers: synced.villagers,
      buildings: synced.buildings,
      mercenaryUnpaidDays: stillHasMercs ? settlement.mercenaryUnpaidDays : 0,
      mercenaryDebtPfennigs: stillHasMercs ? settlement.mercenaryDebtPfennigs : 0,
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function stepArmyWagesDaily(
  settlement: SettlementState,
  dayNumber: number,
  isSeasonRollover: boolean,
  seasonSeed: number,
): SettlementState {
  let next = settlement;
  const logs: SettlementEventLogEntry[] = [];
  if (isSeasonRollover) {
    next = refreshMercenaryOffers(next, seasonSeed);
  }

  const retainers = getRetainerVillagers(next.villagers);
  const mercenaries = getMercenaryVillagers(next.villagers);
  let pf = next.resources.pfennigs;
  let unpaidDays = next.mercenaryUnpaidDays;
  let debt = next.mercenaryDebtPfennigs;
  let villagers = next.villagers;

  let retainerWagesUnpaid = false;
  if (dayNumber % ARMY_RULES.paydayIntervalDays === 0) {
    const retPay = round2(
      retainers.reduce((s, r) => s + (ARMY_RULES.retainerWagePerSeasonPf / 3) * getVillagerUpkeepMultiplier(r), 0),
    );
    if (retPay > 0) {
      if (pf >= retPay) {
        pf = round2(pf - retPay);
        logs.push({ id: `pay-ret-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Жалованье дружине (${retainers.length} чел.): −${retPay} пф.` });
      } else {
        pf = 0;
        retainerWagesUnpaid = true;
        villagers = villagers.map((v) =>
          !v.isMercenary && v.role === 'retainer' ? { ...v, needs: { ...v.needs, mood: Math.max(5, v.needs.mood - 8) } } : v,
        );
        logs.push({ id: `unpaid-ret-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Нехватка серебра на жалованье дружине (${retPay} пф.) — настрой падает.` });
      }
    }

    const mercPay = round2(
      mercenaries.reduce((s, m) => s + ((m.mercenaryWagePerSeason || ARMY_RULES.mercenaryWagePerSeasonPf) / 3) * getVillagerUpkeepMultiplier(m), 0),
    );
    if (mercPay > 0) {
      const totalDue = round2(mercPay + debt);
      if (pf >= totalDue) {
        pf = round2(pf - totalDue);
        unpaidDays = 0;
        debt = 0;
        logs.push({ id: `pay-merc-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Оплата наёмникам (${mercenaries.length} бойц.): −${totalDue} пф.` });
      } else {
        debt = round2(totalDue - pf);
        pf = 0;
        unpaidDays = Math.max(1, unpaidDays);
        logs.push({ id: `unpaid-merc-${dayNumber}`, day: dayNumber, kind: 'warning', text: `Нет серебра на наёмников (долг ${debt} пф.)! Через 3 дня уйдут с добычей.` });
      }
    }
  } else if (mercenaries.length > 0 && unpaidDays > 0) {
    if (pf >= debt && debt > 0) {
      pf = round2(pf - debt);
      logs.push({ id: `settled-merc-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Долг наёмникам погашен (−${debt} пф.).` });
      unpaidDays = 0;
      debt = 0;
    } else {
      unpaidDays += 1;
    }
  }

  if (mercenaries.length > 0 && unpaidDays >= ARMY_RULES.mercenaryDesertionDays) {
    const stolenPf = round2(pf * ARMY_RULES.mercenaryDesertionTreasuryPenaltyRatio);
    pf = round2(Math.max(0, pf - stolenPf));
    const grainPenalty = stolenPf <= 0 ? round2(next.resources.grain * 0.1) : 0;
    const nextGrain = round2(Math.max(0, next.resources.grain - grainPenalty));
    const synced = reassignHomesAndSyncOccupants(villagers.filter((v) => !v.isMercenary), next.buildings);
    logs.push({
      id: `desert-merc-${dayNumber}`,
      day: dayNumber,
      kind: 'warning',
      text: stolenPf > 0
        ? `Наёмники (${mercenaries.length} бойц.) дезертировали без оплаты и забрали ${stolenPf} пф. (10% казны)!`
        : `Наёмники (${mercenaries.length} бойц.) дезертировали без оплаты и забрали ${grainPenalty} кг зерна!`,
    });
    return {
      ...next,
      population: synced.villagers.length,
      villagers: synced.villagers,
      buildings: synced.buildings,
      resources: { ...next.resources, pfennigs: pf, grain: nextGrain },
      mercenaryUnpaidDays: 0,
      mercenaryDebtPfennigs: 0,
      eventLog: appendEventLogs(next.eventLog, logs),
    };
  }

  if (mercenaries.length === 0) {
    unpaidDays = 0;
    debt = 0;
  }

  const afterWages: SettlementState =
    pf === next.resources.pfennigs &&
    unpaidDays === next.mercenaryUnpaidDays &&
    debt === next.mercenaryDebtPfennigs &&
    villagers === next.villagers &&
    logs.length === 0 &&
    next === settlement
      ? settlement
      : {
          ...next,
          villagers,
          resources: { ...next.resources, pfennigs: pf },
          mercenaryUnpaidDays: unpaidDays,
          mercenaryDebtPfennigs: debt,
          eventLog: logs.length > 0 ? appendEventLogs(next.eventLog, logs) : next.eventLog,
        };
  return stepDeserterFlightDaily(afterWages, dayNumber, retainerWagesUnpaid);
}
