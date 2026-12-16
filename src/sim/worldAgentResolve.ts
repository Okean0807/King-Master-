import { ESPIONAGE_RULES } from '../data/espionageConfig';
import { RELIGION_RULES } from '../data/religionConfig';
import { SAXONY_NODE_BY_ID, WORLD_AGENT_RULES } from '../data/saxonyMapConfig';
import type { SeasonId } from '../data/worldConfig';
import { inflictExcommunication, isBishopricNodeConfig } from './bishops';
import { getCultureRaidLootMult, getCultureTradeDiplomacyMult } from './cultureModifiers';
import { revealNodeAndNeighbors, resolveSpyMissionArrival, type NodeIntelState } from './espionage';
import { pickBattlegroundKind, type PendingExpeditionEncounter } from './expeditionBattle';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs } from './economyHelpers';
import { getSettlementReligion } from './religion';
import type { SettlementState } from './settlement';
import { computeSiegeModifiers } from './siege';
import {
  createInitialWorldMapState,
  type WorldAgentMission,
  type WorldNodeRuntimeState,
} from './worldTick';
import { getNodeFoodPriceMultiplier, getRouteWeatherImpact, WORLD_WEATHER_RULES } from './worldWeather';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function addDynastyNote(
  settlement: SettlementState,
  year: number,
  dayNumber: number,
  text: string,
  prestigeDelta = 0,
): SettlementState['dynasty'] {
  const d = settlement.dynasty;
  if (!d) return d;
  const nextPrestige = Math.max(0, d.prestige + prestigeDelta);
  return {
    ...d,
    prestige: nextPrestige,
    peakPrestige: Math.max(d.peakPrestige, nextPrestige),
    chronicle: appendDynastyChronicle(d.chronicle, {
      id: `chr-wm-${dayNumber}-${d.chronicle.length}`,
      year,
      day: dayNumber,
      kind: 'event',
      text,
    }),
  };
}

function resolveArrivalAtTarget(
  settlement: SettlementState,
  nodes: Record<string, WorldNodeRuntimeState>,
  agent: WorldAgentMission,
  season: SeasonId,
  dayNumber: number,
  year: number,
): { readonly settlement: SettlementState; readonly agent: WorldAgentMission; readonly report: string } {
  const cfg = SAXONY_NODE_BY_ID[agent.targetNodeId];
  const node = nodes[agent.targetNodeId];
  if (!cfg || !node) return { settlement, agent: { ...agent, phase: 'returning', progressDays: 0 }, report: '' };

  if (agent.type === 'trade_caravan' || agent.type === 'river_boat') {
    const pactBonus = (node.hasTradePact ? 1.15 : 1) * getCultureTradeDiplomacyMult(settlement.culture);
    const grainMult = getNodeFoodPriceMultiplier(node);
    const grainKg = agent.sentGrainKg ?? 0;
    const grainSalePf = Math.round((grainKg / 10) * WORLD_WEATHER_RULES.baseGrainSellPricePer10Kg * grainMult * pactBonus);
    const salePf = Math.round((agent.sentFurs * 16 + agent.sentHides * 9) * cfg.furSellMult * pactBonus) + grainSalePf;
    const totalWallet = agent.budgetPf + salePf;
    let boughtSaltKg = 0;
    let boughtIronKg = 0;
    let boughtSilverKg = 0;
    let spent = 0;
    const discount = node.hasTradePact ? 0.85 : 1;
    const maxBuyKg = WORLD_AGENT_RULES.caravanBaseBuyKg * (agent.viaRiver ? WORLD_AGENT_RULES.riverBoatCargoMult : 1);
    if (agent.buyGood === 'salt' && totalWallet > 0) {
      const pricePer10 = Math.max(4, cfg.saltBuyPricePf * discount);
      boughtSaltKg = Math.min(maxBuyKg, Math.floor((totalWallet / pricePer10) * 10));
      spent = Math.round((boughtSaltKg / 10) * pricePer10);
    } else if (agent.buyGood === 'iron' && totalWallet > 0) {
      const pricePer10 = Math.max(6, cfg.ironBuyPricePf * discount);
      boughtIronKg = Math.min(maxBuyKg, Math.floor((totalWallet / pricePer10) * 10));
      spent = Math.round((boughtIronKg / 10) * pricePer10);
    } else if (agent.buyGood === 'silver' && cfg.kind === 'harz_mines' && totalWallet > 0) {
      const pricePerKg = Math.round(120 * discount);
      const maxSilver = agent.viaRiver ? 4 : 2;
      boughtSilverKg = Math.min(maxSilver, Math.floor(totalWallet / pricePerKg));
      spent = boughtSilverKg * pricePerKg;
    }
    const lootPf = Math.max(0, totalWallet - spent);
    nodes[cfg.id] = {
      ...node,
      foodKg: Math.min(cfg.baseFoodKg * 2.2, node.foodKg + grainKg),
      relations: clamp(node.relations + 2, -100, 100),
    };
    const grainNote = grainKg > 0 ? ` (зерно ${grainKg} кг ×${grainMult.toFixed(1)})` : '';
    const report = `${agent.viaRiver ? 'Ладья' : 'Обоз'} в ${cfg.name}${grainNote}: выручка ${lootPf} пф.${boughtSaltKg > 0 ? `, соль +${boughtSaltKg} кг` : ''}${boughtIronKg > 0 ? `, железо +${boughtIronKg} кг` : ''}${boughtSilverKg > 0 ? `, серебро +${boughtSilverKg} кг` : ''}.`;
    return {
      settlement,
      agent: { ...agent, phase: 'returning', progressDays: 0, lootPf, boughtSaltKg, boughtIronKg, boughtSilverKg, summary: report },
      report,
    };
  }

  if (agent.type === 'spy') {
    const until = dayNumber + WORLD_AGENT_RULES.spyIntelDurationDays;
    nodes[cfg.id] = { ...node, intelUntilDay: until };
    const report = `Лазутчик раскрыл ${cfg.name}: гарнизон ${node.garrison} бойц., казна ${node.treasuryPf} пф. (до дня ${until}).`;
    return { settlement, agent: { ...agent, phase: 'returning', progressDays: 0, summary: report }, report };
  }

  if (agent.type === 'envoy') {
    const intent = agent.envoyIntent ?? 'improve';
    const relBonus = Math.round(15 * getCultureTradeDiplomacyMult(settlement.culture));
    let nextNode = node;
    let prestigeDelta = 0;
    let report = `Посол в ${cfg.name}: отношения улучшены.`;
    if (intent === 'trade_pact') {
      nextNode = { ...node, relations: clamp(node.relations + relBonus, -100, 100), hasTradePact: true };
      prestigeDelta = 4;
      report = `Торговый пакт с ${cfg.name} заключён (+${relBonus} к отношениям, скидка −15% на закупку).`;
    } else if (intent === 'alliance') {
      nextNode = { ...node, relations: clamp(node.relations + relBonus, -100, 100), hasAlliance: true, hasTradePact: true };
      prestigeDelta = 10;
      report = `Заключён союз с ${cfg.name} (+10 Престижа династии).`;
    } else if (intent === 'peace') {
      nextNode = { ...node, relations: Math.max(-5, node.relations + Math.round(35 * getCultureTradeDiplomacyMult(settlement.culture))) };
      report = `Посол договорился о мире с ${cfg.name}.`;
    } else {
      nextNode = { ...node, relations: clamp(node.relations + relBonus, -100, 100) };
      report = `Посол улучшил отношения с ${cfg.name} (+${relBonus}).`;
    }
    nodes[cfg.id] = nextNode;
    return {
      settlement: { ...settlement, dynasty: addDynastyNote(settlement, year, dayNumber, report, prestigeDelta) },
      agent: { ...agent, phase: 'returning', progressDays: 0, summary: report },
      report,
    };
  }

  // Military expedition phased auto-battle
  const liveIds = new Set(agent.fighterIds ?? []);
  const liveFighters = settlement.villagers.filter((v) => liveIds.has(v.id));
  const rulerCombat = settlement.dynasty?.ruler.stats.combat ?? 3;
  const levyPower = (agent.levyBonusFighters ?? 0) * 2.4;
  let playerPower = liveFighters.reduce((sum, v) => {
    const gear = (v.equipment.weapon ? 1.4 : 0.7) + (v.equipment.armor ? 1.1 : 0.2) + (v.equipment.shield ? 0.6 : 0);
    return sum + 2.2 + gear + v.skills.combat * 0.25;
  }, 0) + rulerCombat * 0.6 + levyPower;
  if (season === 'winter') playerPower *= 0.85;
  if ((settlement.worldMap?.intelByNode?.[cfg.id]?.sabotageBonusUntilDay ?? 0) >= dayNumber) {
    playerPower *= 1 + ESPIONAGE_RULES.openGatesAttackBonus;
  }
  const isBishopric = isBishopricNodeConfig(cfg);
  const openGates = (settlement.worldMap?.intelByNode?.[cfg.id]?.sabotageBonusUntilDay ?? 0) >= dayNumber;
  const siegeMods = computeSiegeModifiers(cfg.tier, agent.siegeLoadout ?? [], openGates);
  const wallFactor = agent.expeditionMode === 'subjugate' ? siegeMods.wallBonusMult : 1;
  const enemyPower = Math.max(4, node.garrison * 2.5 * (isBishopric ? 1.25 : 1) * wallFactor);
  const victory = playerPower >= enemyPower;
  const baseLossRatio = victory
    ? clamp((enemyPower / Math.max(1, playerPower)) * 0.28 + (season === 'winter' ? 0.08 : 0), 0, 0.35)
    : clamp(0.35 + (season === 'winter' ? 0.12 : 0), 0.35, 0.6);
  const lossRatio = clamp(baseLossRatio * siegeMods.attackerLossMult, 0, 0.6);
  const losses = Math.min(Math.max(0, liveFighters.length - 1), Math.floor(liveFighters.length * lossRatio));
  const fallenIds = new Set(liveFighters.slice(0, losses).map((f) => f.id));
  const nextVillagers = fallenIds.size > 0
    ? settlement.villagers.filter((v) => !fallenIds.has(v.id))
    : settlement.villagers;

  let lootPf = 0;
  let lootSilverKg = 0;
  let prestigeDelta = 0;
  let report = '';
  if (victory) {
    if (cfg.kind === 'harz_mines') lootSilverKg = 2;
    else if (cfg.tier >= 4) lootSilverKg = 1;
    const expLootMult = getCultureRaidLootMult(settlement.culture);
    if (cfg.kind === 'bandit_camp') {
      lootPf = Math.max(60, Math.round(node.treasuryPf * 0.85 * expLootMult));
      prestigeDelta = 6;
      nodes[cfg.id] = { ...node, garrison: 0, treasuryPf: 0, clearedUntilDay: dayNumber + WORLD_AGENT_RULES.banditCampRespawnDays };
      report = `Лагерь «${cfg.name}» разгромлен! Добыча ${lootPf} пф., потери: ${losses}.`;
    } else if (agent.expeditionMode === 'subjugate') {
      const hasClaim = (settlement.playerClaims ?? []).includes(cfg.id);
      lootPf = Math.round(node.treasuryPf * 0.45 * expLootMult);
      prestigeDelta = hasClaim ? 27 : 12;
      const relPen = hasClaim ? -10 : -20;
      nodes[cfg.id] = {
        ...node, garrison: Math.max(3, Math.floor(node.garrison * 0.35)), treasuryPf: Math.max(30, node.treasuryPf - lootPf),
        vassalized: true, vassalLoyalty: 55, tributeRate: 'normal', governor: null, relations: clamp(node.relations + relPen, -100, 100),
      };
      report = `${cfg.name} покорился и признал вассалитет${hasClaim ? ' (по законной Претензии)' : ''}! Добыча ${lootPf} пф.${lootSilverKg > 0 ? `, +${lootSilverKg} кг серебра` : ''}, +${prestigeDelta} Престижа, потери: ${losses}.`;
    } else {
      lootPf = Math.round(node.treasuryPf * 0.35 * expLootMult);
      prestigeDelta = 5;
      nodes[cfg.id] = { ...node, garrison: Math.max(4, Math.floor(node.garrison * 0.55)), treasuryPf: Math.max(30, node.treasuryPf - lootPf), relations: clamp(node.relations - 35, -100, 100) };
      report = `Удачный набег на ${cfg.name}: добыча ${lootPf} пф.${lootSilverKg > 0 ? `, +${lootSilverKg} кг серебра` : ''}, потери: ${losses}.`;
    }
  } else {
    nodes[cfg.id] = { ...node, garrison: Math.max(3, node.garrison - Math.max(1, Math.floor(liveFighters.length * 0.4))), relations: clamp(node.relations - 25, -100, 100) };
    report = `Поход на ${cfg.name} отбит гарнизоном. Потери отряда: ${losses}.`;
  }
  for (const al of (settlement.worldMap?.aiAlliances ?? [])) {
    const allyId = al.nodeAId === cfg.id ? al.nodeBId : al.nodeBId === cfg.id ? al.nodeAId : null;
    if (allyId && nodes[allyId]) {
      nodes[allyId] = { ...nodes[allyId], relations: clamp(nodes[allyId].relations - 25, -100, 100) };
    }
  }

  if (victory && isBishopric && getSettlementReligion(settlement) !== 'christian') {
    lootSilverKg = Math.max(1, Math.round((lootSilverKg || 1) * RELIGION_RULES.paganBishopricSilverMult));
    lootPf = Math.round(lootPf * RELIGION_RULES.paganBishopricSilverMult);
    report += ` (+${Math.round((RELIGION_RULES.paganBishopricSilverMult - 1) * 100)}% церковного серебра)`;
  }
  let nextSettlement: SettlementState = {
    ...settlement,
    villagers: nextVillagers,
    population: nextVillagers.length,
    dynasty: addDynastyNote(settlement, year, dayNumber, report, prestigeDelta),
  };
  if (isBishopric && getSettlementReligion(settlement) === 'christian') {
    nextSettlement = inflictExcommunication(nextSettlement, dayNumber, year, `Нападение на владение церкви (${cfg.name})`);
  }
  return {
    settlement: nextSettlement,
    agent: { ...agent, phase: 'returning', progressDays: 0, lootPf, boughtSilverKg: lootSilverKg, fighterIds: liveFighters.filter((f) => !fallenIds.has(f.id)).map((f) => f.id), fighterCount: liveFighters.length - losses, summary: report },
    report,
  };
}

export function stepWorldAgentsDaily(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  year: number,
  interactiveEncounters = false,
): SettlementState {
  const wm = settlement.worldMap;
  if (!wm || wm.agents.length === 0) return settlement;

  let cur = settlement;
  const nextNodes: Record<string, WorldNodeRuntimeState> = { ...wm.nodes };
  let nextIntel: Record<string, NodeIntelState> = { ...(wm.intelByNode ?? {}) };
  const remaining: WorldAgentMission[] = [];
  const logs: { id: string; day: number; kind: 'trade' | 'warning'; text: string }[] = [];
  let lastReport = wm.lastReport;

  for (const rawAgent of wm.agents) {
    const ratio = rawAgent.progressDays / Math.max(1, rawAgent.oneWayDays);
    const routeT = rawAgent.phase === 'outbound' ? ratio : 1 - ratio;
    const weatherImpact = getRouteWeatherImpact(wm, rawAgent.targetNodeId, routeT);
    const baseInc = !rawAgent.viaRiver && season === 'winter' ? WORLD_AGENT_RULES.winterLandSpeedMult : 1;
    const stepInc = baseInc * weatherImpact.speedMult;
    const spoiledGrain =
      rawAgent.phase === 'outbound' && (rawAgent.sentGrainKg ?? 0) > 0 && weatherImpact.foodSpoilageRate > 0
        ? Math.max(0, Math.floor((rawAgent.sentGrainKg ?? 0) * (1 - weatherImpact.foodSpoilageRate * 0.5)))
        : rawAgent.sentGrainKg;
    const agent = spoiledGrain !== rawAgent.sentGrainKg ? { ...rawAgent, sentGrainKg: spoiledGrain } : rawAgent;
    const progressed = agent.progressDays + stepInc;
    if (agent.phase === 'outbound' && progressed >= agent.oneWayDays) {
      if (agent.type === 'spy') {
        if (!agent.spyMissionId) {
          const until = dayNumber + WORLD_AGENT_RULES.spyIntelDurationDays;
          const node = nextNodes[agent.targetNodeId];
          if (node) nextNodes[agent.targetNodeId] = { ...node, intelUntilDay: until };
          nextIntel = revealNodeAndNeighbors(nextIntel, agent.targetNodeId, 'scouted', dayNumber, true);
          const report = `Лазутчик раскрыл ${SAXONY_NODE_BY_ID[agent.targetNodeId]?.name ?? agent.targetNodeId} (до дня ${until}).`;
          lastReport = report;
          remaining.push({ ...agent, phase: 'returning', progressDays: 0, summary: report });
          logs.push({ id: `${agent.id}-spy-${dayNumber}`, day: dayNumber, kind: 'trade', text: report });
          continue;
        }
        const spyRes = resolveSpyMissionArrival(cur, nextNodes, nextIntel, agent, dayNumber, dayNumber * 17 + 101);
        cur = spyRes.settlement;
        nextIntel = spyRes.intelByNode;
        if (spyRes.agent) remaining.push(spyRes.agent);
        if (spyRes.report) {
          lastReport = spyRes.report;
          logs.push({ id: `${agent.id}-spy-${dayNumber}`, day: dayNumber, kind: spyRes.agent ? 'trade' : 'warning', text: spyRes.report });
        }
        continue;
      }
      nextIntel = revealNodeAndNeighbors(nextIntel, agent.targetNodeId, agent.type === 'envoy' ? 'rumors' : 'scouted', dayNumber, false);
      if (interactiveEncounters && agent.type === 'expedition' && !cur.pendingExpeditionEncounter && !cur.activeExpeditionBattle) {
        const cfg = SAXONY_NODE_BY_ID[agent.targetNodeId];
        const node = nextNodes[agent.targetNodeId];
        if (cfg && node) {
          const encounter: PendingExpeditionEncounter = {
            id: `enc-${agent.id}-${dayNumber}`,
            agentId: agent.id,
            targetNodeId: cfg.id,
            targetName: cfg.name,
            faction: cfg.faction,
            battlegroundKind: pickBattlegroundKind(cfg.id, agent.expeditionMode ?? 'raid'),
            enemyCount: Math.max(2, node.garrison),
            mode: agent.expeditionMode ?? 'raid',
            squadId: agent.squadId ?? 'squad-1',
            fighterIds: agent.fighterIds ?? [],
            season,
            nodeTier: cfg.tier,
            ...(agent.siegeLoadout ? { siegeLoadout: agent.siegeLoadout } : {}),
          };
          cur = { ...cur, pendingExpeditionEncounter: encounter };
          remaining.push({ ...agent, progressDays: agent.oneWayDays });
          continue;
        }
      }
      const resolved = resolveArrivalAtTarget(cur, nextNodes, agent, season, dayNumber, year);
      cur = resolved.settlement;
      remaining.push(resolved.agent);
      if (resolved.report) {
        lastReport = resolved.report;
        if (agent.type !== 'trade_caravan' && agent.type !== 'river_boat') {
          logs.push({ id: `${agent.id}-arr-${dayNumber}`, day: dayNumber, kind: agent.type === 'expedition' ? 'warning' : 'trade', text: resolved.report });
        }
      }
      continue;
    }
    if (agent.phase === 'returning' && progressed >= agent.oneWayDays) {
      cur = {
        ...cur,
        resources: {
          ...cur.resources,
          pfennigs: cur.resources.pfennigs + agent.lootPf,
          salt: cur.resources.salt + agent.boughtSaltKg,
          iron: cur.resources.iron + agent.boughtIronKg,
          silver: cur.resources.silver + (agent.boughtSilverKg ?? 0),
        },
      };
      const doneText = `Вернулся агент: ${agent.summary}`;
      lastReport = doneText;
      logs.push({ id: `${agent.id}-ret-${dayNumber}`, day: dayNumber, kind: 'trade', text: doneText });
      continue;
    }
    remaining.push({ ...agent, progressDays: Math.round(progressed * 100) / 100 });
  }

  return {
    ...cur,
    worldMap: { ...wm, nodes: nextNodes, agents: remaining, lastReport, intelByNode: nextIntel },
    eventLog: logs.length > 0 ? appendEventLogs(cur.eventLog, logs) : cur.eventLog,
  };
}

export function devCompleteAllWorldAgents(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  year: number,
): SettlementState {
  let cur = settlement;
  for (let i = 0; i < 40; i += 1) {
    if (!cur.worldMap || cur.worldMap.agents.length === 0) break;
    cur = stepWorldAgentsDaily(cur, season, dayNumber, year);
  }
  return cur;
}

export function devRevealAllSaxonyIntel(settlement: SettlementState, dayNumber: number): SettlementState {
  const wm = settlement.worldMap ?? createInitialWorldMapState(104729);
  const until = dayNumber + WORLD_AGENT_RULES.spyIntelDurationDays;
  const nextNodes: Record<string, WorldNodeRuntimeState> = {};
  const nextIntel: Record<string, NodeIntelState> = {};
  for (const [id, node] of Object.entries(wm.nodes)) {
    nextNodes[id] = { ...node, intelUntilDay: Math.max(node.intelUntilDay, until) };
    const prev = wm.intelByNode?.[id];
    nextIntel[id] = {
      level: 'scouted',
      lastUpdatedDay: dayNumber,
      scoutedUntilDay: Math.max(prev?.scoutedUntilDay ?? 0, until),
      infiltratedUntilDay: prev?.infiltratedUntilDay ?? 0,
      sabotageBonusUntilDay: prev?.sabotageBonusUntilDay ?? 0,
    };
  }
  return {
    ...settlement,
    worldMap: { ...wm, nodes: nextNodes, intelByNode: nextIntel, lastReport: `[DEV] Разведка открыта по всей Саксонии до дня ${until}.` },
  };
}
