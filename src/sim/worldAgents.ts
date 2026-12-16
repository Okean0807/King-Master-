import {
  SAXONY_FACTIONS,
  SAXONY_NODE_BY_ID,
  WORLD_AGENT_RULES,
} from '../data/saxonyMapConfig';
import type { SeasonId } from '../data/worldConfig';
import { getCaravanHorseSpeedMult } from './animalBreeding';
import { biomeHasNavigableWater } from './buildingBiomeRules';
import { appendEventLogs } from './economyHelpers';
import type { SettlementState } from './settlement';
import {
  canReachByRiver,
  computeOneWayDays,
  createInitialWorldMapState,
  type EnvoyIntentId,
  type ExpeditionModeId,
  type WorldAgentMission,
  type WorldMapState,
  type WorldTradeBuyGood,
} from './worldTick';
import { getRouteWeatherImpact, WORLD_WEATHER_RULES } from './worldWeather';

export { devCompleteAllWorldAgents, devRevealAllSaxonyIntel, stepWorldAgentsDaily } from './worldAgentResolve';

export interface WorldAgentActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly summary?: string;
  readonly settlement: SettlementState;
}

function ensureWorldMap(settlement: SettlementState): WorldMapState {
  return settlement.worldMap ?? createInitialWorldMapState(104729);
}

export function getBusyExpeditionSquadIds(settlement: SettlementState): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const a of settlement.worldMap?.agents ?? []) {
    if (a.type === 'expedition' && a.squadId) ids.add(a.squadId);
  }
  return ids;
}

export function computeExpeditionFoodCostKg(
  fighterCount: number,
  targetNodeId: string,
  season: SeasonId,
  worldMap?: WorldMapState,
): { readonly oneWayDays: number; readonly foodKg: number } {
  const oneWayDays = computeOneWayDays(targetNodeId, false, season, worldMap);
  const seasonMult = season === 'winter' ? WORLD_AGENT_RULES.winterFoodMult : 1;
  const weatherMult = getRouteWeatherImpact(worldMap, targetNodeId, 0.5).hazardLabel
    ? WORLD_WEATHER_RULES.hazardExpeditionFoodMult
    : 1;
  const foodKg = Math.ceil(fighterCount * WORLD_AGENT_RULES.expeditionFoodKgPerFighterDay * oneWayDays * 2 * seasonMult * weatherMult);
  return { oneWayDays, foodKg };
}

function deductExpeditionFood(
  settlement: SettlementState,
  needKg: number,
): { readonly ok: boolean; readonly resources: SettlementState['resources'] } {
  const res = { ...settlement.resources };
  let left = needKg;
  const order: readonly ('meatSalted' | 'grain' | 'flour' | 'meatFresh')[] = ['meatSalted', 'grain', 'flour', 'meatFresh'];
  for (const id of order) {
    if (left <= 0) break;
    const avail = id === 'grain' && settlement.seedReserveLocked
      ? Math.max(0, res.grain - settlement.seedReserveKg)
      : res[id];
    const take = Math.min(avail, left);
    res[id] = Math.round((res[id] - take) * 100) / 100;
    left = Math.round((left - take) * 100) / 100;
  }
  return { ok: left <= 0.01, resources: res };
}

export function dispatchTradeAgent(
  settlement: SettlementState,
  targetNodeId: string,
  viaRiver: boolean,
  buyGood: WorldTradeBuyGood,
  season: SeasonId,
  dayNumber: number,
): WorldAgentActionResult {
  const cfg = SAXONY_NODE_BY_ID[targetNodeId];
  const wm = ensureWorldMap(settlement);
  const node = wm.nodes[targetNodeId];
  if (!cfg || !node || cfg.id === 'player_capital') {
    return { ok: false, reason: 'Выберите чужое поселение', settlement };
  }
  if (cfg.faction === 'bandits' || node.relations <= -40) {
    return { ok: false, reason: 'Торговля невозможна при враждебных отношениях', settlement };
  }
  if (viaRiver) {
    if (!biomeHasNavigableWater(settlement.biomeId ?? 'river_valley')) {
      return { ok: false, reason: 'В этом крае нет судоходной реки или выхода к морю', settlement };
    }
    if (season === 'winter') {
      return { ok: false, reason: 'Река скована льдом до весны', settlement };
    }
    if (!canReachByRiver(targetNodeId)) {
      return { ok: false, reason: 'Этот узел не связан с речной или морской сетью', settlement };
    }
    const fleetCount = settlement.riverFleet?.vessels.filter((v) => v.type === 'trade_barge').length ?? 0;
    const boats = Math.max(settlement.riverBoatsCount ?? 0, fleetCount);
    const busyBoats = wm.agents.filter((a) => a.viaRiver).length;
    if (boats <= 0) return { ok: false, reason: 'Нужна речная ладья (постройте в «Торговля → Флот» или на верфи)', settlement };
    if (busyBoats >= boats) return { ok: false, reason: 'Все речные ладьи уже в плавании', settlement };
  }

  const cargoMult = viaRiver ? WORLD_AGENT_RULES.riverBoatCargoMult : 1;
  const sellingGrain = buyGood === 'sell_grain';
  const maxUnits = WORLD_AGENT_RULES.caravanBaseSellFurs * cargoMult;
  const sentFurs = sellingGrain ? 0 : Math.min(Math.floor(settlement.resources.furs), maxUnits);
  const sentHides = sellingGrain ? 0 : Math.min(Math.floor(settlement.resources.hides), Math.max(0, maxUnits - sentFurs));
  const availGrain = settlement.seedReserveLocked
    ? Math.max(0, Math.floor(settlement.resources.grain - settlement.seedReserveKg))
    : Math.floor(settlement.resources.grain);
  const sentGrainKg = sellingGrain ? Math.min(availGrain, 80 * cargoMult) : 0;

  const buyQty = buyGood === 'none' || sellingGrain ? 0 : WORLD_AGENT_RULES.caravanBaseBuyKg * cargoMult;
  const discount = node.hasTradePact ? 0.85 : 1;
  const neededBudget =
    buyGood === 'none' || sellingGrain
      ? 0
      : buyGood === 'silver'
        ? Math.round((viaRiver ? 3 : 2) * 120 * discount)
        : Math.max(10, Math.round((buyQty / 10) * (buyGood === 'salt' ? cfg.saltBuyPricePf : cfg.ironBuyPricePf) * discount));
  const budgetPf = Math.min(Math.floor(settlement.resources.pfennigs), neededBudget);

  if (sentFurs === 0 && sentHides === 0 && sentGrainKg === 0 && budgetPf <= 0) {
    return {
      ok: false,
      reason: sellingGrain
        ? 'Нет свободного зерна сверх семенного фонда для отправки'
        : 'Нужны меха/шкуры на продажу или пфенниги на закупку',
      settlement,
    };
  }

  const horseMult = viaRiver ? 1 : getCaravanHorseSpeedMult(settlement);
  const oneWayDays = computeOneWayDays(targetNodeId, viaRiver, season, wm, horseMult, settlement.culture);
  const mission: WorldAgentMission = {
    id: `wm-tr-${dayNumber}-${wm.agents.length + 1}`,
    type: viaRiver ? 'river_boat' : 'trade_caravan',
    targetNodeId,
    phase: 'outbound',
    departDay: dayNumber,
    progressDays: 0,
    oneWayDays,
    viaRiver,
    sentFurs,
    sentHides,
    sentGrainKg,
    buyGood,
    budgetPf,
    lootPf: 0,
    boughtSaltKg: 0,
    boughtIronKg: 0,
    summary: `${viaRiver ? 'Речная ладья' : 'Торговый обоз'} → ${cfg.name}${sentGrainKg > 0 ? ` (${sentGrainKg} кг зерна)` : ''} (${oneWayDays} дн. в одну сторону)`,
  };
  return {
    ok: true,
    summary: mission.summary,
    settlement: {
      ...settlement,
      resources: {
        ...settlement.resources,
        furs: settlement.resources.furs - sentFurs,
        hides: settlement.resources.hides - sentHides,
        grain: settlement.resources.grain - sentGrainKg,
        pfennigs: settlement.resources.pfennigs - budgetPf,
      },
      worldMap: { ...wm, agents: [...wm.agents, mission] },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: mission.id, day: dayNumber, kind: 'trade', text: mission.summary }]),
    },
  };
}

export function dispatchEnvoyAgent(
  settlement: SettlementState,
  targetNodeId: string,
  intent: EnvoyIntentId,
  season: SeasonId,
  dayNumber: number,
): WorldAgentActionResult {
  const cfg = SAXONY_NODE_BY_ID[targetNodeId];
  const wm = ensureWorldMap(settlement);
  const node = wm.nodes[targetNodeId];
  if (!cfg || !node || !SAXONY_FACTIONS[cfg.faction].canDiplomacy) {
    return { ok: false, reason: 'С этой стороной нельзя вести переговоры', settlement };
  }
  const cost = WORLD_AGENT_RULES.envoyCostPfennigs;
  if (settlement.resources.pfennigs < cost) {
    return { ok: false, reason: `Нужно ${cost} пф. на дары послу`, settlement };
  }
  if (intent === 'trade_pact' && node.hasTradePact) return { ok: false, reason: 'Торговый пакт уже заключён', settlement };
  if (intent === 'alliance' && (node.hasAlliance || node.relations < 25)) {
    return { ok: false, reason: node.hasAlliance ? 'Союз уже заключён' : 'Для союза нужны отношения не ниже +25', settlement };
  }
  if (intent === 'peace' && node.relations > -15) return { ok: false, reason: 'Вражда отсутствует', settlement };
  const oneWayDays = computeOneWayDays(targetNodeId, false, season, wm);
  const mission: WorldAgentMission = {
    id: `wm-env-${dayNumber}-${wm.agents.length + 1}`,
    type: 'envoy',
    targetNodeId,
    phase: 'outbound',
    departDay: dayNumber,
    progressDays: 0,
    oneWayDays,
    viaRiver: false,
    sentFurs: 0,
    sentHides: 0,
    buyGood: 'none',
    budgetPf: cost,
    lootPf: 0,
    boughtSaltKg: 0,
    boughtIronKg: 0,
    envoyIntent: intent,
    summary: `Посол отправлен в ${cfg.name} (−${cost} пф., ${oneWayDays} дн.)`,
  };
  return {
    ok: true,
    summary: mission.summary,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: settlement.resources.pfennigs - cost },
      worldMap: { ...wm, agents: [...wm.agents, mission] },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: mission.id, day: dayNumber, kind: 'trade', text: mission.summary }]),
    },
  };
}

export function dispatchSpyAgent(
  settlement: SettlementState,
  targetNodeId: string,
  season: SeasonId,
  dayNumber: number,
): WorldAgentActionResult {
  const cfg = SAXONY_NODE_BY_ID[targetNodeId];
  const wm = ensureWorldMap(settlement);
  if (!cfg || cfg.id === 'player_capital') {
    return { ok: false, reason: 'Нельзя отправить лазутчика в собственный удел', settlement };
  }
  const cost = WORLD_AGENT_RULES.spyCostPfennigs;
  if (settlement.resources.pfennigs < cost) {
    return { ok: false, reason: `Нужно ${cost} пф. на лазутчика`, settlement };
  }
  const oneWayDays = Math.max(1, Math.ceil(computeOneWayDays(targetNodeId, false, season, wm) * 0.85));
  const mission: WorldAgentMission = {
    id: `wm-spy-${dayNumber}-${wm.agents.length + 1}`,
    type: 'spy',
    targetNodeId,
    phase: 'outbound',
    departDay: dayNumber,
    progressDays: 0,
    oneWayDays,
    viaRiver: false,
    sentFurs: 0,
    sentHides: 0,
    buyGood: 'none',
    budgetPf: cost,
    lootPf: 0,
    boughtSaltKg: 0,
    boughtIronKg: 0,
    summary: `Лазутчик направлен к ${cfg.name} (−${cost} пф., ${oneWayDays} дн.)`,
  };
  return {
    ok: true,
    summary: mission.summary,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: settlement.resources.pfennigs - cost },
      worldMap: { ...wm, agents: [...wm.agents, mission] },
    },
  };
}

export function dispatchMilitaryExpedition(
  settlement: SettlementState,
  targetNodeId: string,
  squadId: string,
  mode: ExpeditionModeId,
  season: SeasonId,
  dayNumber: number,
  siegeLoadout: readonly import('../data/siegeConfig').SiegeWeaponId[] = [],
  viaRiver = false,
): WorldAgentActionResult {
  const cfg = SAXONY_NODE_BY_ID[targetNodeId];
  const wm = ensureWorldMap(settlement);
  const node = wm.nodes[targetNodeId];
  if (!cfg || !node || cfg.id === 'player_capital') {
    return { ok: false, reason: 'Выберите цель похода', settlement };
  }
  if (cfg.kind === 'bandit_camp' && node.clearedUntilDay > dayNumber) {
    return { ok: false, reason: 'Этот разбойничий лагерь уже зачищен', settlement };
  }
  if (getBusyExpeditionSquadIds(settlement).has(squadId)) {
    return { ok: false, reason: 'Этот отряд уже находится в походе', settlement };
  }
  const fighters = settlement.villagers.filter(
    (v) => (v.role === 'retainer' || v.isMercenary) && v.squadId === squadId,
  );
  if (fighters.length === 0) {
    return { ok: false, reason: 'В выбранном отряде нет бойцов (дружинников или наёмников)', settlement };
  }
  if (viaRiver) {
    if (!biomeHasNavigableWater(settlement.biomeId ?? 'river_valley')) {
      return { ok: false, reason: 'В этом крае нет судоходной реки или выхода к морю', settlement };
    }
    if (season === 'winter') {
      return { ok: false, reason: 'Река скована льдом до весны', settlement };
    }
    if (!canReachByRiver(targetNodeId)) {
      return { ok: false, reason: 'Этот узел не связан с речной сетью', settlement };
    }
    const warships = (settlement.riverFleet?.vessels ?? []).filter((v) => v.type === 'war_longship').length;
    if (warships <= 0) {
      return { ok: false, reason: 'Нужен боевой драккар (постройте в «Армия → Осада и Флот»)', settlement };
    }
    if (fighters.length > 20) {
      return { ok: false, reason: 'Боевой драккар вмещает до 20 бойцов', settlement };
    }
  }
  const stock = settlement.siegeEquipment?.stock;
  for (const wId of siegeLoadout) {
    if (!stock || (stock[wId] ?? 0) <= 0) {
      return { ok: false, reason: `Нет осадного орудия (${wId}) на складе`, settlement };
    }
  }
  const { oneWayDays: landDays, foodKg } = computeExpeditionFoodCostKg(fighters.length, targetNodeId, season, wm);
  const oneWayDays = viaRiver ? Math.max(1, Math.ceil(landDays / 1.8)) : landDays;
  const foodDeduct = deductExpeditionFood(settlement, foodKg);
  if (!foodDeduct.ok) {
    return { ok: false, reason: `Недостаточно провианта в поход: нужно ${foodKg} кг`, settlement };
  }
  const nextSiege = siegeLoadout.length > 0 && settlement.siegeEquipment
    ? {
        ...settlement.siegeEquipment,
        stock: {
          ...settlement.siegeEquipment.stock,
          ...Object.fromEntries(siegeLoadout.map((wId) => [wId, Math.max(0, (settlement.siegeEquipment!.stock[wId] ?? 0) - 1)])),
        },
      }
    : settlement.siegeEquipment;
  const levyBonusFighters = wm.pendingLevyBonus ?? 0;
  const mission: WorldAgentMission = {
    id: `wm-exp-${dayNumber}-${wm.agents.length + 1}`,
    type: 'expedition',
    targetNodeId,
    phase: 'outbound',
    departDay: dayNumber,
    progressDays: 0,
    oneWayDays,
    viaRiver,
    sentFurs: 0,
    sentHides: 0,
    buyGood: 'none',
    budgetPf: 0,
    lootPf: 0,
    boughtSaltKg: 0,
    boughtIronKg: 0,
    squadId,
    fighterIds: fighters.map((f) => f.id),
    fighterCount: fighters.length,
    levyBonusFighters,
    expeditionMode: cfg.kind === 'bandit_camp' ? 'raid' : mode,
    ...(siegeLoadout.length > 0 ? { siegeLoadout } : {}),
    summary: `Поход${viaRiver ? ' по реке' : ''} (${fighters.length}${levyBonusFighters > 0 ? `+${levyBonusFighters} вас.` : ''} бойц.) на ${cfg.name} (${foodKg} кг провианта, ${oneWayDays} дн.)`,
  };
  return {
    ok: true,
    summary: mission.summary,
    settlement: {
      ...settlement,
      resources: foodDeduct.resources,
      ...(nextSiege ? { siegeEquipment: nextSiege } : {}),
      worldMap: { ...wm, agents: [...wm.agents, mission], pendingLevyBonus: 0 },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: mission.id, day: dayNumber, kind: 'warning', text: mission.summary }]),
    },
  };
}
