import { EVENT_SCHEDULER_RULES, HISTORICAL_EVENTS_CONFIG, HISTORICAL_EVENT_ORDER, type HistoricalEventId } from '../data/eventsConfig';
import { ECONOMY_RULES, type ResourceInventory } from '../data/resourcesConfig';
import type { SeasonId } from '../data/worldConfig';
import { resolveDeserterBandChoice } from './deserters';
import { createInitialDynasty } from './dynasty';
import { appendChronicle, clampStat } from './dynastyTypes';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import { syncSettlementNewcomerGenetics } from './geneticsRegistry';
import type { WorldMap } from './mapGen';
import { createImmigrantVillager, nextVillagerOrdinal } from './progression';
import { spawnRaidState } from './raids';
import { getSettlementReligion } from './religion';
import { resolveReligiousEventChoice } from './religionEvents';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';

export interface ActiveHistoricalEvent {
  readonly id: string;
  readonly eventId: HistoricalEventId;
  readonly triggeredDay: number;
  readonly season: SeasonId;
}

export interface EventActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly summary?: string;
  readonly spawnedRaid?: boolean;
  readonly settlement: SettlementState;
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 19.31 + 41.73) * 43758.5453;
  return x - Math.floor(x);
}

function getAvailableFoodKg(settlement: SettlementState): number {
  const r = settlement.resources;
  const grainAvail = settlement.seedReserveLocked
    ? Math.max(0, r.grain - settlement.seedReserveKg)
    : r.grain;
  return r.offal + r.dairy + r.meatFresh + r.meatSalted + r.flour + grainAvail;
}

function deductFoodKg(settlement: SettlementState, amountKg: number): ResourceInventory | null {
  if (getAvailableFoodKg(settlement) < amountKg) return null;
  const next: ResourceInventory = { ...settlement.resources };
  let rem = amountKg;
  for (const id of ECONOMY_RULES.foodConsumptionOrder) {
    if (rem <= 0) break;
    const avail =
      id === 'grain' && settlement.seedReserveLocked
        ? Math.max(0, next.grain - settlement.seedReserveKg)
        : next[id];
    const take = Math.min(avail, rem);
    if (take > 0) {
      next[id] = round2(next[id] - take);
      rem = round2(rem - take);
    }
  }
  return rem <= 0.01 ? next : null;
}

function adjustAllVillagersMood(villagers: readonly Villager[], delta: number): readonly Villager[] {
  return villagers.map((v) => ({
    ...v,
    needs: { ...v.needs, mood: Math.max(0, Math.min(100, Math.round(v.needs.mood + delta))) },
  }));
}

function removeOneFighter(settlement: SettlementState): {
  readonly villagers: readonly Villager[];
  readonly removedName: string | null;
} {
  if (settlement.villagers.length <= 1) {
    return { villagers: settlement.villagers, removedName: null };
  }
  const retainerIdx = settlement.villagers.findIndex((v) => v.role === 'retainer' || v.isMercenary);
  const idx = retainerIdx >= 0 ? retainerIdx : settlement.villagers.length - 1;
  const removed = settlement.villagers[idx];
  return {
    villagers: settlement.villagers.filter((_, i) => i !== idx),
    removedName: removed.name,
  };
}

export function pickHistoricalEvent(settlement: SettlementState, season: SeasonId, seed: number): HistoricalEventId {
  const isChristian = getSettlementReligion(settlement) === 'christian';
  const hasRetainers = settlement.villagers.some((v) => v.role === 'retainer' || v.isMercenary);
  const eligible = HISTORICAL_EVENT_ORDER.filter((id) => {
    if ((id === 'bishop_tithe_demand' || id === 'secret_pagan_shrine') && !isChristian) return false;
    if ((id === 'fehde_wergeld' || id === 'duke_envoy') && !hasRetainers) return false;
    const def = HISTORICAL_EVENTS_CONFIG[id];
    return (!def.minTier || settlement.settlementTier >= def.minTier) && (!def.seasons || def.seasons.includes(season));
  });
  const pool =
    eligible.length > 1 && settlement.lastHistoricalEventId
      ? eligible.filter((id) => id !== settlement.lastHistoricalEventId)
      : eligible;
  return pool[Math.floor(hash01(seed) * pool.length)] ?? 'thing_assembly';
}

export function triggerHistoricalEvent(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  forcedEventId?: HistoricalEventId,
): SettlementState {
  const eventId = forcedEventId ?? pickHistoricalEvent(settlement, season, dayNumber * 37 + settlement.villagers.length * 13);
  const span = EVENT_SCHEDULER_RULES.maxIntervalDays - EVENT_SCHEDULER_RULES.minIntervalDays;
  const nextInterval = EVENT_SCHEDULER_RULES.minIntervalDays + Math.round(hash01(dayNumber * 17 + 9) * span);
  return {
    ...settlement,
    activeEvent: { id: `event-${dayNumber}-${eventId}`, eventId, triggeredDay: dayNumber, season },
    lastHistoricalEventId: eventId,
    nextHistoricalEventDay: dayNumber + nextInterval,
  };
}

export function stepHistoricalEventsDaily(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
): { readonly settlement: SettlementState; readonly eventTriggered: boolean } {
  let next = settlement;
  if (next.eventWorkSpeedUntilDay != null && dayNumber > next.eventWorkSpeedUntilDay) {
    next = { ...next, eventWorkSpeedMult: 1, eventWorkSpeedUntilDay: null };
  }
  if (next.activeEvent || next.activeRaid || next.villagers.length === 0) {
    return { settlement: next, eventTriggered: false };
  }
  const dueDay = next.nextHistoricalEventDay ?? EVENT_SCHEDULER_RULES.firstEventMinDay;
  if (dayNumber < dueDay) return { settlement: next, eventTriggered: false };
  return { settlement: triggerHistoricalEvent(next, season, dayNumber), eventTriggered: true };
}

export function resolveHistoricalEventChoice(
  map: WorldMap,
  settlement: SettlementState,
  choiceId: string,
  dayNumber: number,
  year: number,
): EventActionResult {
  const active = settlement.activeEvent;
  if (!active) return { ok: false, reason: 'Нет активного события', settlement };
  const def = HISTORICAL_EVENTS_CONFIG[active.eventId];
  const choice = def.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, reason: 'Неизвестный вариант решения', settlement };

  let nextBase: SettlementState = settlement;
  let res: ResourceInventory = { ...settlement.resources };
  let equipmentStock = settlement.equipmentStock;
  let worldMap = settlement.worldMap;
  let villagers: readonly Villager[] = settlement.villagers;
  let buildings = settlement.buildings;
  let dynasty = settlement.dynasty ?? createInitialDynasty();
  let eventWorkSpeedMult = settlement.eventWorkSpeedMult ?? 1;
  let eventWorkSpeedUntilDay = settlement.eventWorkSpeedUntilDay ?? null;
  let summary = '';
  let spawnRaidType: 'bandits' | 'deserters' | null = null;

  const setPrestige = (dp: number, dn = 0) => {
    dynasty = {
      ...dynasty,
      prestige: clampStat(dynasty.prestige + dp, 0, 500),
      nobilityRelations: clampStat(dynasty.nobilityRelations + dn, 0, 100),
    };
  };

  switch (choiceId) {
    case 'pay_wergeld':
      if (res.pfennigs < 120) return { ok: false, reason: 'Недостаточно средств (нужно 120 пф.)', settlement };
      res = { ...res, pfennigs: round2(res.pfennigs - 120) };
      setPrestige(5, 5);
      summary = 'Вира (120 пф.) уплачена по Lex Saxonum. Кровная месть предотвращена (+5 Престижа).';
      break;
    case 'surrender_fighter': {
      const rem = removeOneFighter(settlement);
      villagers = rem.villagers;
      setPrestige(-10);
      summary = rem.removedName ? `Боец ${rem.removedName} выдан родичам убитого (−10 Престижа).` : 'Вы уладили спор уступкой (−10 Престижа).';
      break;
    }
    case 'refuse_wergeld':
      spawnRaidType = 'bandits';
      summary = 'Вы отказали в вире! Мстители из соседнего владения пошли набегом!';
      break;
    case 'concede_thing':
      villagers = adjustAllVillagersMood(villagers, 10);
      eventWorkSpeedMult = 0.85;
      eventWorkSpeedUntilDay = dayNumber + 10;
      summary = 'Тинг добился послаблений: −15% выработки на 10 дн., +10 Настроя.';
      break;
    case 'feast_thing': {
      const fed = deductFoodKg(settlement, 40);
      if (!fed) return { ok: false, reason: 'Недостаточно еды (нужно 40 кг)', settlement };
      res = fed;
      villagers = adjustAllVillagersMood(villagers, 20);
      setPrestige(3);
      summary = 'На Тинге устроен пир (−40 кг еды): +20 Настроя, +3 Престижа.';
      break;
    }
    case 'refuse_thing':
      villagers = adjustAllVillagersMood(villagers, -15);
      setPrestige(5);
      summary = 'Требования Тинга отклонены: −15 Настроя, +5 Престижа власти.';
      break;
    case 'shelter_knechts': {
      const startOrd = nextVillagerOrdinal(villagers);
      const added: Villager[] = [];
      const combined = [...villagers];
      for (let i = 0; i < 2; i += 1) {
        const newcomer = { ...createImmigrantVillager(map, combined, startOrd + i, dayNumber * 23 + i * 11, i), estate: 'knecht' as const, role: 'laborer' as const };
        added.push(newcomer);
        combined.push(newcomer);
      }
      const syncedK = reassignHomesAndSyncOccupants(combined, buildings);
      villagers = syncedK.villagers;
      buildings = syncedK.buildings;
      setPrestige(0, -15);
      summary = `Беглые кнехты приняты (+2 жит.: ${added.map((v) => v.name).join(', ')}), −15 отношений со знатью.`;
      break;
    }
    case 'return_knechts':
      res = { ...res, pfennigs: round2(res.pfennigs + 60) };
      setPrestige(0, 10);
      summary = 'Беглые кнехты выданы соседу: +60 пф., +10 отношений со знатью.';
      break;
    case 'quarantine_village':
      eventWorkSpeedMult = 0.8;
      eventWorkSpeedUntilDay = dayNumber + 7;
      summary = 'Введён строгий карантин: −20% выработки на 7 дн., мор остановлен без потерь.';
      break;
    case 'herbs_and_ale':
      if (res.ale >= 20) {
        res = { ...res, ale: round2(res.ale - 20) };
        villagers = adjustAllVillagersMood(villagers, 8);
        summary = 'Жителям роздан горячий эль (−20 л эля): болезнь отступила, +8 Настроя.';
      } else if (res.pfennigs >= 50) {
        res = { ...res, pfennigs: round2(res.pfennigs - 50) };
        villagers = adjustAllVillagersMood(villagers, 8);
        summary = 'Закуплены лечебные травы (−50 пф.): болезнь отступила, +8 Настроя.';
      } else {
        return { ok: false, reason: 'Нужно 20 л эля или 50 пф.', settlement };
      }
      break;
    case 'pray_only': {
      const hasCathedral = hasCompletedBuilding(buildings, 'cathedral');
      const hasAle = hasCompletedBuilding(buildings, 'brewery_tavern') || res.ale >= 10;
      const baseSick = hasAle ? 1 : Math.min(2, villagers.length);
      const sickCount = hasCathedral ? Math.max(1, Math.floor(baseSick * 0.5)) : baseSick;
      const dmg = Math.round((hasAle ? 12 : 22) * (hasCathedral ? 0.5 : 1));
      const days = Math.max(1, Math.round((hasAle ? 3 : 5) * (hasCathedral ? 0.5 : 1)));
      villagers = villagers.map((v, i) =>
        i < sickCount ? { ...v, health: Math.max(25, v.health - dmg), injuredDays: days } : v,
      );
      summary = hasCathedral
        ? `Собор ослабил мор вдвое: задело ${sickCount} жит. (болезнь ${days} дн.).`
        : hasAle ? 'Лихорадка задела 1 жителя (эль ослабил мор).' : `Лихорадка поразила ${sickCount} жит. (болезнь на 5 дн.).`;
      break;
    }
    case 'free_to_lat': {
      const kIdx = villagers.findIndex((v) => v.estate === 'knecht');
      if (kIdx >= 0) {
        const hero = villagers[kIdx];
        villagers = villagers.map((v, i) => (i === kIdx ? { ...v, estate: 'lat' as const } : v));
        summary = `Кнехт ${hero.name} за подвиг возведён в латы (+8 Настроя, +5 Престижа).`;
      } else {
        summary = 'Подвиг отмечен дарованием вольности (+8 Настроя, +5 Престижа).';
      }
      villagers = adjustAllVillagersMood(villagers, 8);
      setPrestige(5);
      break;
    }
    case 'reward_silver':
      if (res.pfennigs < 25) return { ok: false, reason: 'Недостаточно средств (нужно 25 пф.)', settlement };
      res = { ...res, pfennigs: round2(res.pfennigs - 25) };
      villagers = adjustAllVillagersMood(villagers, 6);
      summary = 'Смелому кнехту выдано серебро (−25 пф., +6 Настроя).';
      break;
    case 'ignore_deed':
      villagers = adjustAllVillagersMood(villagers, -8);
      summary = 'Подвиг оставлен без награды (−8 Настроя в деревне).';
      break;
    case 'pay_duke_tax':
      if (res.pfennigs < 80) return { ok: false, reason: 'Недостаточно средств (нужно 80 пф.)', settlement };
      res = { ...res, pfennigs: round2(res.pfennigs - 80) };
      setPrestige(12, 12);
      summary = 'Военный сбор герцогу уплачен (−80 пф.): +12 Престижа, +12 отношений.';
      break;
    case 'send_ministerial': {
      const rem = removeOneFighter(settlement);
      villagers = rem.villagers;
      setPrestige(18, 15);
      summary = rem.removedName
        ? `Боец ${rem.removedName} отправлен на службу герцогу (+18 Престижа, +15 отношений).`
        : 'Вы подтвердили верность герцогу (+18 Престижа).';
      break;
    }
    case 'refuse_duke':
      setPrestige(-10, -20);
      summary = 'Вы отказали посланнику герцога (−20 отношений, −10 Престижа).';
      break;
    case 'accept_deserters':
    case 'disarm_deserters':
    case 'handover_deserters': {
      const dRes = resolveDeserterBandChoice(map, settlement, choiceId, dayNumber);
      villagers = dRes.villagers;
      equipmentStock = dRes.equipmentStock;
      worldMap = dRes.worldMap;
      setPrestige(dRes.prestigeDelta, dRes.nobilityDelta);
      if (dRes.spawnDeserterRaid) spawnRaidType = 'deserters';
      summary = dRes.summary;
      break;
    }
    default: {
      const relRes = resolveReligiousEventChoice(settlement, choiceId, dayNumber, year);
      if (!relRes.handled) return { ok: false, reason: 'Неизвестное решение', settlement };
      if (!relRes.ok) return { ok: false, reason: relRes.reason, settlement };
      nextBase = relRes.settlement;
      res = nextBase.resources;
      worldMap = nextBase.worldMap;
      villagers = nextBase.villagers;
      dynasty = nextBase.dynasty ?? dynasty;
      summary = relRes.summary;
      break;
    }
  }

  const synced = reassignHomesAndSyncOccupants(villagers, buildings);
  dynasty = {
    ...dynasty,
    chronicle: appendChronicle(dynasty.chronicle, { id: `evt-${active.id}-${choiceId}`, year, day: dayNumber, kind: 'event', text: `${def.title}: ${summary}` }),
  };
  const log: SettlementEventLogEntry = {
    id: `evt-log-${active.id}-${choiceId}`, day: dayNumber, kind: spawnRaidType ? 'warning' : 'feast', text: `${def.title}: ${summary}`,
  };
  let nextSettlement: SettlementState = syncSettlementNewcomerGenetics({
    ...nextBase, resources: res, equipmentStock, worldMap, villagers: synced.villagers, buildings: synced.buildings,
    population: synced.villagers.length, dynasty, activeEvent: null, eventWorkSpeedMult, eventWorkSpeedUntilDay,
    eventLog: appendEventLogs(nextBase.eventLog, [log]),
  }, map.seed, dayNumber);
  let spawnedRaid = false;
  if (spawnRaidType && !nextSettlement.activeRaid) {
    const raidRes = spawnRaidState(map, nextSettlement, spawnRaidType, dayNumber);
    nextSettlement = raidRes.settlement;
    spawnedRaid = raidRes.ok;
  }
  return { ok: true, summary, spawnedRaid, settlement: nextSettlement };
}
