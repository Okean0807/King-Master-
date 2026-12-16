import {
  ESPIONAGE_RULES,
  SPY_MISSIONS,
  type IntelLevel,
  type SpyMissionId,
} from '../data/espionageConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { getCourtBonuses } from './court'; import { appendEventLogs, round2 } from './economyHelpers';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';
import {
  computeOneWayDays,
  createInitialWorldMapState,
  type WorldAgentMission,
  type WorldMapState,
  type WorldNodeRuntimeState,
} from './worldTick';

export interface NodeIntelState {
  readonly level: IntelLevel;
  readonly lastUpdatedDay: number;
  readonly scoutedUntilDay: number;
  readonly infiltratedUntilDay: number;
  readonly sabotageBonusUntilDay: number;
}

export interface CapturedSpyRecord {
  readonly id: string;
  readonly villagerId: string;
  readonly villagerName: string;
  readonly targetNodeId: string;
  readonly targetName: string;
  readonly ransomPf: number;
  readonly capturedDay: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function detRoll(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt, 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function buildInitialIntelByNode(
  nodes: Readonly<Record<string, WorldNodeRuntimeState>>,
  capCoords: { readonly x: number; readonly y: number },
  dayNumber = 1,
): Record<string, NodeIntelState> {
  const result: Record<string, NodeIntelState> = {};
  for (const cfg of SAXONY_NODES) {
    const rt = nodes[cfg.id];
    const dist = Math.hypot(cfg.x - capCoords.x, cfg.y - capCoords.y);
    const isOwnedOrAlly = cfg.id === 'player_capital' || Boolean(rt?.vassalized || rt?.hasAlliance);
    let level: IntelLevel = 'unknown';
    if (isOwnedOrAlly || dist <= ESPIONAGE_RULES.startScoutedDistance) level = 'scouted';
    else if (dist <= ESPIONAGE_RULES.startRumorsDistance) level = 'rumors';
    result[cfg.id] = {
      level,
      lastUpdatedDay: level === 'unknown' ? 0 : dayNumber,
      scoutedUntilDay: isOwnedOrAlly ? 999999 : level === 'scouted' ? dayNumber + ESPIONAGE_RULES.scoutedDurationDays : 0,
      infiltratedUntilDay: 0,
      sabotageBonusUntilDay: 0,
    };
  }
  return result;
}

export function getEffectiveNodeIntel(
  worldMap: WorldMapState | undefined,
  nodeId: string,
  currentDay: number,
): NodeIntelState {
  if (nodeId === 'player_capital') {
    return { level: 'scouted', lastUpdatedDay: currentDay, scoutedUntilDay: 999999, infiltratedUntilDay: 0, sabotageBonusUntilDay: 0 };
  }
  const node = worldMap?.nodes[nodeId];
  const raw = worldMap?.intelByNode?.[nodeId];
  const isAlly = Boolean(node?.vassalized || node?.hasAlliance);
  const infiltrated = (raw?.infiltratedUntilDay ?? 0) >= currentDay;
  const legacyScouted = (node?.intelUntilDay ?? 0) >= currentDay;
  const scouted = isAlly || infiltrated || legacyScouted || (raw?.scoutedUntilDay ?? 0) >= currentDay;
  let level: IntelLevel = raw?.level ?? 'unknown';
  if (scouted) level = 'scouted';
  else if (level === 'scouted') level = 'rumors'; // degraded after 30 days
  else if (node && (node.hasTradePact || (raw?.lastUpdatedDay ?? 0) > 0) && level === 'unknown') level = 'rumors';

  return {
    level,
    lastUpdatedDay: raw?.lastUpdatedDay ?? 0,
    scoutedUntilDay: raw?.scoutedUntilDay ?? (node?.intelUntilDay ?? 0),
    infiltratedUntilDay: raw?.infiltratedUntilDay ?? 0,
    sabotageBonusUntilDay: raw?.sabotageBonusUntilDay ?? 0,
  };
}

export function revealNodeAndNeighbors(
  intelByNode: Readonly<Record<string, NodeIntelState>> | undefined,
  targetNodeId: string,
  targetLevel: IntelLevel,
  dayNumber: number,
  revealNearbyBandits = false,
): Record<string, NodeIntelState> {
  const next: Record<string, NodeIntelState> = { ...(intelByNode ?? {}) };
  const targetCfg = SAXONY_NODE_BY_ID[targetNodeId];
  if (!targetCfg) return next;

  const cur = next[targetNodeId] ?? { level: 'unknown', lastUpdatedDay: 0, scoutedUntilDay: 0, infiltratedUntilDay: 0, sabotageBonusUntilDay: 0 };
  const nextLevel: IntelLevel = targetLevel === 'scouted' || cur.level === 'scouted' ? 'scouted' : 'rumors';
  next[targetNodeId] = {
    ...cur,
    level: nextLevel,
    lastUpdatedDay: dayNumber,
    scoutedUntilDay: targetLevel === 'scouted' ? Math.max(cur.scoutedUntilDay, dayNumber + ESPIONAGE_RULES.scoutedDurationDays) : cur.scoutedUntilDay,
  };

  for (const cfg of SAXONY_NODES) {
    if (cfg.id === targetNodeId) continue;
    const dist = Math.hypot(cfg.x - targetCfg.x, cfg.y - targetCfg.y);
    if (dist <= ESPIONAGE_RULES.neighborRumorsDistance) {
      const prev = next[cfg.id] ?? { level: 'unknown', lastUpdatedDay: 0, scoutedUntilDay: 0, infiltratedUntilDay: 0, sabotageBonusUntilDay: 0 };
      const shouldScoutBandit = revealNearbyBandits && cfg.kind === 'bandit_camp';
      next[cfg.id] = {
        ...prev,
        level: shouldScoutBandit || prev.level === 'scouted' ? 'scouted' : 'rumors',
        lastUpdatedDay: dayNumber,
        scoutedUntilDay: shouldScoutBandit ? Math.max(prev.scoutedUntilDay, dayNumber + ESPIONAGE_RULES.scoutedDurationDays) : prev.scoutedUntilDay,
      };
    }
  }
  return next;
}

export function computeSpyMissionChance(
  villager: Villager | undefined, missionId: SpyMissionId, isInfiltrated: boolean, courtBonus = 0,
): number {
  const cfg = SPY_MISSIONS[missionId];
  let bonus = courtBonus;
  if (villager) {
    bonus += (villager.skills.hunting - 2) * 0.025;
    bonus += (villager.skills.craft - 2) * 0.015;
    if (villager.perks?.includes('pathfinder')) bonus += 0.1;
    if (villager.traits.includes('deceitful')) bonus += 0.12;
  }
  if (isInfiltrated && missionId !== 'infiltrate') bonus += 0.08;
  return clamp(Math.round((cfg.baseSuccessChance + bonus) * 100) / 100, 0.25, 0.96);
}

export function pickBestSpyVillager(settlement: SettlementState): Villager | undefined {
  const busyIds = new Set<string>();
  for (const a of settlement.worldMap?.agents ?? []) {
    if (a.spyVillagerId) busyIds.add(a.spyVillagerId);
    for (const fid of a.fighterIds ?? []) busyIds.add(fid);
  }
  for (const c of settlement.capturedSpies ?? []) busyIds.add(c.villagerId);
  const candidates = settlement.villagers.filter(
    (v) => v.age >= 16 && !v.isMercenary && v.estate !== 'knecht' && !busyIds.has(v.id) && (v.injuredDays ?? 0) === 0,
  );
  candidates.sort((a, b) => computeSpyMissionChance(b, 'recon', false) - computeSpyMissionChance(a, 'recon', false));
  return candidates[0];
}

export function dispatchSpyMission(
  settlement: SettlementState,
  targetNodeId: string,
  missionId: SpyMissionId,
  dayNumber: number,
  villagerId?: string,
): { readonly ok: boolean; readonly reason?: string; readonly summary?: string; readonly settlement: SettlementState } {
  const cfg = SAXONY_NODE_BY_ID[targetNodeId];
  const mCfg = SPY_MISSIONS[missionId];
  const wm = settlement.worldMap ?? createInitialWorldMapState(104729);
  const node = wm.nodes[targetNodeId];
  if (!cfg || !node || cfg.id === 'player_capital') {
    return { ok: false, reason: 'Выберите чужое поселение или лагерь', settlement };
  }
  const intel = getEffectiveNodeIntel(wm, targetNodeId, dayNumber);
  const isInfiltrated = intel.infiltratedUntilDay >= dayNumber;
  if (mCfg.requiresInfiltration && !isInfiltrated) {
    return { ok: false, reason: 'Требуется предварительное внедрение в гарнизон узла', settlement };
  }
  if (settlement.resources.pfennigs < mCfg.costPf) {
    return { ok: false, reason: `Недостаточно средств (нужно ${mCfg.costPf} пф.)`, settlement };
  }
  const spy = villagerId ? settlement.villagers.find((v) => v.id === villagerId) : pickBestSpyVillager(settlement);
  if (!spy) {
    return { ok: false, reason: 'Нет свободного жителя для отправки лазутчиком', settlement };
  }
  const oneWayDays = clamp(
    Math.min(mCfg.baseDaysMax, Math.max(mCfg.baseDaysMin, computeOneWayDays(targetNodeId, false, 'summer', wm))),
    mCfg.baseDaysMin,
    mCfg.baseDaysMax,
  );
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
    budgetPf: mCfg.costPf,
    lootPf: 0,
    boughtSaltKg: 0,
    boughtIronKg: 0,
    spyMissionId: missionId,
    spyVillagerId: spy.id,
    summary: `Лазутчик ${spy.name} (${mCfg.label}) → ${cfg.name}`,
  };
  return {
    ok: true,
    summary: `Лазутчик ${spy.name} отправлен в ${cfg.name} (${mCfg.label}, ${oneWayDays} дн. в пути).`,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - mCfg.costPf) },
      worldMap: { ...wm, agents: [...wm.agents, mission] },
    },
  };
}

export function resolveSpyMissionArrival(
  settlement: SettlementState,
  nodes: Record<string, WorldNodeRuntimeState>,
  intelByNode: Record<string, NodeIntelState>,
  agent: WorldAgentMission,
  dayNumber: number,
  seed: number,
): {
  readonly settlement: SettlementState;
  readonly intelByNode: Record<string, NodeIntelState>;
  readonly agent: WorldAgentMission | null;
  readonly report: string;
} {
  const cfg = SAXONY_NODE_BY_ID[agent.targetNodeId];
  const node = nodes[agent.targetNodeId];
  if (!cfg || !node) return { settlement, intelByNode, agent: null, report: '' };

  const missionId = agent.spyMissionId ?? 'recon';
  const mCfg = SPY_MISSIONS[missionId];
  const spy = agent.spyVillagerId ? settlement.villagers.find((v) => v.id === agent.spyVillagerId) : undefined;
  const curIntel = intelByNode[cfg.id] ?? { level: 'unknown', lastUpdatedDay: 0, scoutedUntilDay: 0, infiltratedUntilDay: 0, sabotageBonusUntilDay: 0 };
  const chance = computeSpyMissionChance(spy, missionId, curIntel.infiltratedUntilDay >= dayNumber, getCourtBonuses(settlement).spymasterMissionBonus);
  const roll = detRoll(seed + dayNumber * 31, cfg.x + cfg.y + missionId.length);

  if (roll <= chance) {
    let nextIntel = revealNodeAndNeighbors(intelByNode, cfg.id, 'scouted', dayNumber, missionId === 'recon');
    let report = `Лазутчик раскрыл ${cfg.name}: гарнизон ${node.garrison} бойц., казна ${node.treasuryPf} пф.`;
    if (missionId === 'infiltrate') {
      const until = dayNumber + ESPIONAGE_RULES.infiltratedDurationDays;
      nextIntel = { ...nextIntel, [cfg.id]: { ...nextIntel[cfg.id], level: 'scouted', infiltratedUntilDay: until, scoutedUntilDay: Math.max(nextIntel[cfg.id].scoutedUntilDay, until) } };
      report = `Агент внедрился в ${cfg.name} на 60 дн.: открыты диверсии и постоянная разведка.`;
    } else if (missionId === 'sabotage_food') {
      const ratio = ESPIONAGE_RULES.sabotageFoodMinRatio + detRoll(seed + 7, dayNumber) * (ESPIONAGE_RULES.sabotageFoodMaxRatio - ESPIONAGE_RULES.sabotageFoodMinRatio);
      const lostKg = Math.round(node.foodKg * ratio);
      nodes[cfg.id] = { ...node, foodKg: Math.max(0, node.foodKg - lostKg) };
      report = `Диверсия в ${cfg.name}: сожжено ${lostKg} кг припасов!`;
    } else if (missionId === 'open_gates') {
      const bonusUntil = dayNumber + ESPIONAGE_RULES.openGatesDurationDays;
      nextIntel = { ...nextIntel, [cfg.id]: { ...nextIntel[cfg.id], sabotageBonusUntilDay: bonusUntil } };
      report = `Стража в ${cfg.name} подкуплена: +25% к атаке при штурме на 15 дн.`;
    } else if (missionId === 'sow_dissent') {
      const nextLoyalty = clamp((node.vassalLoyalty ?? 65) - ESPIONAGE_RULES.sowDissentLoyaltyPenalty, 0, 100);
      nodes[cfg.id] = { ...node, vassalLoyalty: nextLoyalty, relations: clamp(node.relations - 8, -100, 100) };
      report = `Смута в ${cfg.name}: лояльность снижена до ${nextLoyalty}%.`;
    }
    return {
      settlement,
      intelByNode: nextIntel,
      agent: { ...agent, phase: 'returning', progressDays: 0, summary: report },
      report,
    };
  }

  // Mission failed — check capture
  nodes[cfg.id] = { ...node, relations: clamp(node.relations + ESPIONAGE_RULES.captureRelationsPenalty, -100, 100) };
  const capRoll = detRoll(seed + 99, dayNumber + cfg.x);
  if (spy && capRoll <= mCfg.captureRiskOnFail) {
    const ransomPf = Math.round(ESPIONAGE_RULES.ransomSpyMinPf + detRoll(seed + 13, dayNumber) * (ESPIONAGE_RULES.ransomSpyMaxPf - ESPIONAGE_RULES.ransomSpyMinPf));
    const captured: CapturedSpyRecord = {
      id: `cap-spy-${dayNumber}-${spy.id}`,
      villagerId: spy.id,
      villagerName: spy.name,
      targetNodeId: cfg.id,
      targetName: cfg.name,
      ransomPf,
      capturedDay: dayNumber,
    };
    const report = `Провал в ${cfg.name}! Лазутчик ${spy.name} схвачен (выкуп ${ransomPf} пф., отн. −15).`;
    return {
      settlement: {
        ...settlement,
        capturedSpies: [...(settlement.capturedSpies ?? []), captured],
        eventLog: appendEventLogs(settlement.eventLog, [{ id: `spy-cap-${dayNumber}`, day: dayNumber, kind: 'warning', text: report }]),
      },
      intelByNode,
      agent: null,
      report,
    };
  }
  const report = `Провал разведки в ${cfg.name}: отн. −15, лазутчик ушёл ни с чем.`;
  return {
    settlement,
    intelByNode,
    agent: { ...agent, phase: 'returning', progressDays: 0, summary: report },
    report,
  };
}

export function ransomCapturedSpy(settlement: SettlementState, spyId: string, dayNumber: number): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const list = settlement.capturedSpies ?? [];
  const rec = list.find((c) => c.id === spyId);
  if (!rec) return { ok: false, reason: 'Пленный лазутчик не найден', settlement };
  if (settlement.resources.pfennigs < rec.ransomPf) return { ok: false, reason: `Нужно ${rec.ransomPf} пф.`, settlement };
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - rec.ransomPf) },
      capturedSpies: list.filter((c) => c.id !== spyId),
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `spy-ran-${dayNumber}-${rec.id}`, day: dayNumber, kind: 'trade', text: `Лазутчик ${rec.villagerName} выкуплен из ${rec.targetName} за ${rec.ransomPf} пф.` }]),
    },
  };
}

export function abandonCapturedSpy(settlement: SettlementState, spyId: string, dayNumber: number): { readonly ok: boolean; readonly settlement: SettlementState } {
  const list = settlement.capturedSpies ?? [];
  const rec = list.find((c) => c.id === spyId);
  if (!rec) return { ok: false, settlement };
  const nextVillagers = settlement.villagers.filter((v) => v.id !== rec.villagerId);
  return {
    ok: true,
    settlement: {
      ...settlement,
      villagers: nextVillagers,
      population: nextVillagers.length,
      capturedSpies: list.filter((c) => c.id !== spyId),
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `spy-ab-${dayNumber}-${rec.id}`, day: dayNumber, kind: 'warning', text: `Вы отказались выкупать ${rec.villagerName} в ${rec.targetName}.` }]),
    },
  };
}
