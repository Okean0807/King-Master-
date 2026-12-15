import { SAXONY_NODE_BY_ID, WORLD_AGENT_RULES } from '../data/saxonyMapConfig';
import type { SeasonId } from '../data/worldConfig';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs } from './economyHelpers';
import type { SettlementState } from './settlement';
import {
  createInitialWorldMapState,
  type WorldAgentMission,
  type WorldNodeRuntimeState,
} from './worldTick';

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
    const pactBonus = node.hasTradePact ? 1.15 : 1;
    const salePf = Math.round((agent.sentFurs * 16 + agent.sentHides * 9) * cfg.furSellMult * pactBonus);
    const totalWallet = agent.budgetPf + salePf;
    let boughtSaltKg = 0;
    let boughtIronKg = 0;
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
    }
    const lootPf = Math.max(0, totalWallet - spent);
    nodes[cfg.id] = { ...node, relations: clamp(node.relations + 2, -100, 100) };
    const report = `${agent.viaRiver ? 'Ладья' : 'Обоз'} в ${cfg.name}: выручка ${lootPf} пф.${boughtSaltKg > 0 ? `, соль +${boughtSaltKg} кг` : ''}${boughtIronKg > 0 ? `, железо +${boughtIronKg} кг` : ''}.`;
    return {
      settlement,
      agent: { ...agent, phase: 'returning', progressDays: 0, lootPf, boughtSaltKg, boughtIronKg, summary: report },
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
    let nextNode = node;
    let prestigeDelta = 0;
    let report = `Посол в ${cfg.name}: отношения улучшены.`;
    if (intent === 'trade_pact') {
      nextNode = { ...node, relations: clamp(node.relations + 15, -100, 100), hasTradePact: true };
      prestigeDelta = 4;
      report = `Торговый пакт с ${cfg.name} заключён (+15 к отношениям, скидка −15% на закупку).`;
    } else if (intent === 'alliance') {
      nextNode = { ...node, relations: clamp(node.relations + 15, -100, 100), hasAlliance: true, hasTradePact: true };
      prestigeDelta = 10;
      report = `Заключён союз с ${cfg.name} (+10 Престижа династии).`;
    } else if (intent === 'peace') {
      nextNode = { ...node, relations: Math.max(-5, node.relations + 35) };
      report = `Посол договорился о мире с ${cfg.name}.`;
    } else {
      nextNode = { ...node, relations: clamp(node.relations + 15, -100, 100) };
      report = `Посол улучшил отношения с ${cfg.name} (+15).`;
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
  let playerPower = liveFighters.reduce((sum, v) => {
    const gear = (v.equipment.weapon ? 1.4 : 0.7) + (v.equipment.armor ? 1.1 : 0.2) + (v.equipment.shield ? 0.6 : 0);
    return sum + 2.2 + gear + v.skills.combat * 0.25;
  }, 0) + rulerCombat * 0.6;
  if (season === 'winter') playerPower *= 0.85;
  const enemyPower = Math.max(4, node.garrison * 2.5);
  const victory = playerPower >= enemyPower;
  const lossRatio = victory
    ? clamp((enemyPower / Math.max(1, playerPower)) * 0.28 + (season === 'winter' ? 0.08 : 0), 0, 0.35)
    : clamp(0.35 + (season === 'winter' ? 0.12 : 0), 0.35, 0.6);
  const losses = Math.min(Math.max(0, liveFighters.length - 1), Math.floor(liveFighters.length * lossRatio));
  const fallenIds = new Set(liveFighters.slice(0, losses).map((f) => f.id));
  const nextVillagers = fallenIds.size > 0
    ? settlement.villagers.filter((v) => !fallenIds.has(v.id))
    : settlement.villagers;

  let lootPf = 0;
  let prestigeDelta = 0;
  let report = '';
  if (victory) {
    if (cfg.kind === 'bandit_camp') {
      lootPf = Math.max(60, Math.round(node.treasuryPf * 0.85));
      prestigeDelta = 6;
      nodes[cfg.id] = { ...node, garrison: 0, treasuryPf: 0, clearedUntilDay: dayNumber + WORLD_AGENT_RULES.banditCampRespawnDays };
      report = `Лагерь «${cfg.name}» разгромлен! Добыча ${lootPf} пф., потери: ${losses}.`;
    } else if (agent.expeditionMode === 'subjugate') {
      lootPf = Math.round(node.treasuryPf * 0.45);
      prestigeDelta = 12;
      nodes[cfg.id] = { ...node, garrison: Math.max(3, Math.floor(node.garrison * 0.35)), treasuryPf: Math.max(30, node.treasuryPf - lootPf), vassalized: true, relations: clamp(node.relations - 20, -100, 100) };
      report = `${cfg.name} покорился и признал вассалитет! Добыча ${lootPf} пф., +12 Престижа, потери: ${losses}.`;
    } else {
      lootPf = Math.round(node.treasuryPf * 0.35);
      prestigeDelta = 5;
      nodes[cfg.id] = { ...node, garrison: Math.max(4, Math.floor(node.garrison * 0.55)), treasuryPf: Math.max(30, node.treasuryPf - lootPf), relations: clamp(node.relations - 35, -100, 100) };
      report = `Удачный набег на ${cfg.name}: добыча ${lootPf} пф., потери: ${losses}.`;
    }
  } else {
    nodes[cfg.id] = { ...node, garrison: Math.max(3, node.garrison - Math.max(1, Math.floor(liveFighters.length * 0.4))), relations: clamp(node.relations - 25, -100, 100) };
    report = `Поход на ${cfg.name} отбит гарнизоном. Потери отряда: ${losses}.`;
  }

  return {
    settlement: { ...settlement, villagers: nextVillagers, population: nextVillagers.length, dynasty: addDynastyNote(settlement, year, dayNumber, report, prestigeDelta) },
    agent: { ...agent, phase: 'returning', progressDays: 0, lootPf, fighterIds: liveFighters.filter((f) => !fallenIds.has(f.id)).map((f) => f.id), fighterCount: liveFighters.length - losses, summary: report },
    report,
  };
}

export function stepWorldAgentsDaily(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  year: number,
): SettlementState {
  const wm = settlement.worldMap;
  if (!wm || wm.agents.length === 0) return settlement;

  let cur = settlement;
  const nextNodes: Record<string, WorldNodeRuntimeState> = { ...wm.nodes };
  const remaining: WorldAgentMission[] = [];
  const logs: { id: string; day: number; kind: 'trade' | 'warning'; text: string }[] = [];
  let lastReport = wm.lastReport;

  for (const rawAgent of wm.agents) {
    const stepInc = !rawAgent.viaRiver && season === 'winter' ? WORLD_AGENT_RULES.winterLandSpeedMult : 1;
    const progressed = rawAgent.progressDays + stepInc;
    if (rawAgent.phase === 'outbound' && progressed >= rawAgent.oneWayDays) {
      const resolved = resolveArrivalAtTarget(cur, nextNodes, rawAgent, season, dayNumber, year);
      cur = resolved.settlement;
      remaining.push(resolved.agent);
      if (resolved.report) {
        lastReport = resolved.report;
        logs.push({ id: `${rawAgent.id}-arr-${dayNumber}`, day: dayNumber, kind: rawAgent.type === 'expedition' ? 'warning' : 'trade', text: resolved.report });
      }
      continue;
    }
    if (rawAgent.phase === 'returning' && progressed >= rawAgent.oneWayDays) {
      cur = {
        ...cur,
        resources: {
          ...cur.resources,
          pfennigs: cur.resources.pfennigs + rawAgent.lootPf,
          salt: cur.resources.salt + rawAgent.boughtSaltKg,
          iron: cur.resources.iron + rawAgent.boughtIronKg,
        },
      };
      const doneText = `Вернулся агент: ${rawAgent.summary}`;
      lastReport = doneText;
      logs.push({ id: `${rawAgent.id}-ret-${dayNumber}`, day: dayNumber, kind: 'trade', text: doneText });
      continue;
    }
    remaining.push({ ...rawAgent, progressDays: Math.round(progressed * 100) / 100 });
  }

  return {
    ...cur,
    worldMap: { ...wm, nodes: nextNodes, agents: remaining, lastReport },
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
  for (const [id, node] of Object.entries(wm.nodes)) {
    nextNodes[id] = { ...node, intelUntilDay: Math.max(node.intelUntilDay, until) };
  }
  return {
    ...settlement,
    worldMap: { ...wm, nodes: nextNodes, lastReport: `[DEV] Разведка открыта по всей Саксонии до дня ${until}.` },
  };
}
