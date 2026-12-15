import { isChristianNodeFaction } from '../data/religionConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { getCapitalNodeCoords } from '../data/saxonyStartSites';
import { TIER5_RULES } from '../data/tier5BuildingsConfig';
import { appendEventLogs, hasCompletedBuilding, round2 } from './economyHelpers';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import type { WorldNodeRuntimeState } from './worldTick';

export type VassalTributeRate = 'low' | 'normal' | 'high';

export interface VassalGovernor {
  readonly kind: 'dynasty' | 'retainer';
  readonly id: string;
  readonly name: string;
}

export const VASSAL_RULES = {
  peacefulMinRelations: 80,
  initialConquestLoyalty: 55,
  initialPeacefulLoyalty: 70,
  dynastyGovernorLoyaltyGain: 15,
  dynastyGovernorSeasonalBonus: 4,
  retainerGovernorGarrisonBonus: 10,
  disloyalAlertThreshold: 20,
  rebellionThreshold: 10,
  levyCooldownDays: 45,
  levyLoyaltyPenalty: 10,
  tributeRates: {
    low: { label: 'Низкая (10%)', short: '10%', fraction: 0.1, loyaltyDelta: 8 },
    normal: { label: 'Обычная (20%)', short: '20%', fraction: 0.2, loyaltyDelta: 1 },
    high: { label: 'Высокая (35%)', short: '35%', fraction: 0.35, loyaltyDelta: -12 },
  },
} as const;

export interface VassalActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly summary?: string;
  readonly settlement: SettlementState;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function getVassalLoyalty(node: WorldNodeRuntimeState): number {
  return clamp(node.vassalLoyalty ?? VASSAL_RULES.initialConquestLoyalty, 0, 100);
}

export function getVassalTributeRate(node: WorldNodeRuntimeState): VassalTributeRate {
  return node.tributeRate ?? 'normal';
}

export function canPeacefullyVassalize(
  settlement: SettlementState,
  nodeId: string,
): { readonly ok: boolean; readonly reason?: string } {
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  const node = settlement.worldMap?.nodes[nodeId];
  if (!cfg || !node || cfg.id === 'player_capital') return { ok: false, reason: 'Узел не найден' };
  if (cfg.kind === 'bandit_camp') return { ok: false, reason: 'Лагерь разбойников нельзя сделать вассалом' };
  if (node.vassalized) return { ok: false, reason: 'Узел уже ваш вассал' };
  if (node.relations < VASSAL_RULES.peacefulMinRelations) {
    return { ok: false, reason: `Нужны отношения ≥ ${VASSAL_RULES.peacefulMinRelations}` };
  }
  if (settlement.dynasty?.excommunicated && isChristianNodeFaction(cfg.faction)) {
    return { ok: false, reason: 'Невозможно при Отлучении (Kirchenbann)' };
  }
  if (settlement.settlementTier <= cfg.tier) {
    return { ok: false, reason: `Ваш Тир (${settlement.settlementTier}) должен быть выше Тира узла (${cfg.tier})` };
  }
  return { ok: true };
}

export function vassalizeNodePeacefully(settlement: SettlementState, nodeId: string, dayNumber: number): VassalActionResult {
  const check = canPeacefullyVassalize(settlement, nodeId);
  if (!check.ok || !settlement.worldMap) return { ok: false, reason: check.reason ?? 'Вассализация недоступна', settlement };
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  const node = settlement.worldMap.nodes[nodeId];
  const nextNode: WorldNodeRuntimeState = {
    ...node, vassalized: true, hasTradePact: true,
    vassalLoyalty: VASSAL_RULES.initialPeacefulLoyalty, tributeRate: 'normal', governor: null,
  };
  const summary = `${cfg.name} присягнул на верность и стал вашим вассалом (+10 Престижа).`;
  const nextDynasty = settlement.dynasty
    ? { ...settlement.dynasty, prestige: settlement.dynasty.prestige + 10, peakPrestige: Math.max(settlement.dynasty.peakPrestige, settlement.dynasty.prestige + 10) }
    : settlement.dynasty;
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      dynasty: nextDynasty,
      worldMap: { ...settlement.worldMap, nodes: { ...settlement.worldMap.nodes, [nodeId]: nextNode }, lastReport: summary },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `vas-peace-${dayNumber}-${nodeId}`, day: dayNumber, kind: 'feast', text: summary }]),
    },
  };
}

export function assignVassalGovernor(
  settlement: SettlementState,
  nodeId: string,
  governor: VassalGovernor | null,
  dayNumber: number,
): VassalActionResult {
  const wm = settlement.worldMap;
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  const node = wm?.nodes[nodeId];
  if (!wm || !cfg || !node || !node.vassalized) {
    return { ok: false, reason: 'Узел не является вашим вассалом', settlement };
  }
  if (governor) {
    const busyElsewhere = Object.values(wm.nodes).some(
      (n) => n.id !== nodeId && n.vassalized && n.governor?.id === governor.id,
    );
    if (busyElsewhere) return { ok: false, reason: `${governor.name} уже правит другим вассалом`, settlement };
  }
  const prevGov = node.governor ?? null;
  let loyalty = getVassalLoyalty(node);
  let garrison = node.garrison;
  if (prevGov?.kind === 'dynasty' && governor?.kind !== 'dynasty') {
    loyalty = clamp(loyalty - VASSAL_RULES.dynastyGovernorLoyaltyGain, 0, 100);
  } else if (prevGov?.kind !== 'dynasty' && governor?.kind === 'dynasty') {
    loyalty = clamp(loyalty + VASSAL_RULES.dynastyGovernorLoyaltyGain, 0, 100);
  }
  if (prevGov?.kind === 'retainer' && governor?.kind !== 'retainer') {
    garrison = Math.max(4, garrison - VASSAL_RULES.retainerGovernorGarrisonBonus);
  } else if (prevGov?.kind !== 'retainer' && governor?.kind === 'retainer') {
    garrison += VASSAL_RULES.retainerGovernorGarrisonBonus;
  }
  const nextNode: WorldNodeRuntimeState = { ...node, governor, vassalLoyalty: loyalty, garrison };
  const summary = governor
    ? `${governor.name} назначен наместником в ${cfg.name} (${governor.kind === 'dynasty' ? '+15 лояльность' : '+10 гарнизон'}).`
    : `Наместник отозван из ${cfg.name}.`;
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      worldMap: { ...wm, nodes: { ...wm.nodes, [nodeId]: nextNode }, lastReport: summary },
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `vas-gov-${dayNumber}-${nodeId}`, day: dayNumber, kind: 'trade', text: summary },
      ]),
    },
  };
}

export function setVassalTributeRate(
  settlement: SettlementState,
  nodeId: string,
  rate: VassalTributeRate,
): VassalActionResult {
  const wm = settlement.worldMap;
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  const node = wm?.nodes[nodeId];
  if (!wm || !cfg || !node || !node.vassalized) {
    return { ok: false, reason: 'Узел не является вашим вассалом', settlement };
  }
  const summary = `Дань с ${cfg.name}: ${VASSAL_RULES.tributeRates[rate].label}.`;
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      worldMap: { ...wm, nodes: { ...wm.nodes, [nodeId]: { ...node, tributeRate: rate } }, lastReport: summary },
    },
  };
}

export function callVassalLevy(
  settlement: SettlementState,
  nodeId: string,
  dayNumber: number,
): VassalActionResult {
  const wm = settlement.worldMap;
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  const node = wm?.nodes[nodeId];
  if (!wm || !cfg || !node || !node.vassalized) {
    return { ok: false, reason: 'Узел не является вашим вассалом', settlement };
  }
  const lastDay = node.lastLevyDay ?? null;
  if (lastDay !== null && dayNumber - lastDay < VASSAL_RULES.levyCooldownDays) {
    const left = VASSAL_RULES.levyCooldownDays - (dayNumber - lastDay);
    return { ok: false, reason: `Отряд вассала можно призвать через ${left} дн.`, settlement };
  }
  const levyFighters = Math.max(4, Math.round(node.garrison * 0.65));
  const nextLoyalty = clamp(getVassalLoyalty(node) - VASSAL_RULES.levyLoyaltyPenalty, 0, 100);
  const nextNode: WorldNodeRuntimeState = { ...node, vassalLoyalty: nextLoyalty, lastLevyDay: dayNumber };
  const summary = `Вассал ${cfg.name} выставил отряд (+${levyFighters} бойц. к следующему походу, −10 лояльности).`;
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      worldMap: {
        ...wm,
        nodes: { ...wm.nodes, [nodeId]: nextNode },
        pendingLevyBonus: (wm.pendingLevyBonus ?? 0) + levyFighters,
        lastReport: summary,
      },
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `vas-levy-${dayNumber}-${nodeId}`, day: dayNumber, kind: 'warning', text: summary },
      ]),
    },
  };
}

export function stepVassalsSeasonal(settlement: SettlementState, dayNumber: number): SettlementState {
  const wm = settlement.worldMap;
  if (!wm) return settlement;
  const vassals = Object.values(wm.nodes).filter((n) => n.vassalized);
  if (vassals.length === 0) return settlement;

  const hasMint = hasCompletedBuilding(settlement.buildings, 'mint');
  const seigniorageMult = hasMint ? 1 + TIER5_RULES.mint.seigniorageBonusRate : 1;
  const nextNodes: Record<string, WorldNodeRuntimeState> = { ...wm.nodes };
  const nextRes = { ...settlement.resources };
  const logs: SettlementEventLogEntry[] = [];
  let totalPf = 0;
  let totalSalt = 0;
  let totalSilver = 0;
  let totalIron = 0;
  let totalGrain = 0;
  const rebels: string[] = [];

  for (const node of vassals) {
    const cfg = SAXONY_NODE_BY_ID[node.id];
    if (!cfg) continue;
    const rate = getVassalTributeRate(node);
    const rateCfg = VASSAL_RULES.tributeRates[rate];
    const govBonus = node.governor?.kind === 'dynasty' ? VASSAL_RULES.dynastyGovernorSeasonalBonus : 0;
    const excommPenalty = settlement.dynasty?.excommunicated && isChristianNodeFaction(cfg.faction) ? -10 : 0;
    const nextLoyalty = clamp(getVassalLoyalty(node) + rateCfg.loyaltyDelta + govBonus + excommPenalty, 0, 100);

    if (nextLoyalty < VASSAL_RULES.rebellionThreshold) {
      const nextGarrison = node.governor?.kind === 'retainer'
        ? Math.max(4, node.garrison - VASSAL_RULES.retainerGovernorGarrisonBonus)
        : node.garrison;
      nextNodes[node.id] = { ...node, vassalized: false, vassalLoyalty: 0, governor: null, relations: -80, garrison: nextGarrison };
      rebels.push(cfg.name);
      logs.push({
        id: `vas-rebel-${dayNumber}-${node.id}`,
        day: dayNumber,
        kind: 'warning',
        text: `Мятеж вассала! ${cfg.name} вышел из-под власти (лояльность < 10%) и разорвал присягу!`,
      });
      continue;
    }

    totalPf += Math.max(12, Math.round(node.treasuryPf * rateCfg.fraction * seigniorageMult));
    const goodsMult = rate === 'high' ? 1.3 : rate === 'low' ? 0.75 : 1;
    if (cfg.kind === 'salt_mines') totalSalt += Math.round(14 * goodsMult);
    else if (cfg.kind === 'harz_mines') {
      totalSilver = round2(totalSilver + (rate === 'high' ? 2 : rate === 'low' ? 1 : 1.5));
      totalIron += 10;
    } else totalGrain += Math.round(28 * goodsMult);
    nextNodes[node.id] = { ...node, vassalLoyalty: nextLoyalty, tributeRate: rate };
  }

  nextRes.pfennigs = round2(nextRes.pfennigs + totalPf);
  nextRes.salt = round2(nextRes.salt + totalSalt);
  nextRes.silver = round2(nextRes.silver + totalSilver);
  nextRes.iron = round2(nextRes.iron + totalIron);
  nextRes.grain = round2(nextRes.grain + totalGrain);

  const goodsBits: string[] = [];
  if (totalSalt > 0) goodsBits.push(`+${totalSalt} кг соли`);
  if (totalSilver > 0) goodsBits.push(`+${totalSilver} кг серебра`);
  if (totalIron > 0) goodsBits.push(`+${totalIron} кг железа`);
  if (totalGrain > 0) goodsBits.push(`+${totalGrain} кг зерна`);
  const tributeReport = totalPf > 0
    ? `Сезонная дань вассалов: +${totalPf} пф.${hasMint ? ' (сеньораж +15%)' : ''}${goodsBits.length > 0 ? `, ${goodsBits.join(', ')}` : ''}.`
    : null;
  if (tributeReport) logs.push({ id: `vas-trib-${dayNumber}`, day: dayNumber, kind: 'trade', text: tributeReport });
  const lastReport = rebels.length > 0 ? `Мятеж вассалов: ${rebels.join(', ')}!` : (tributeReport ?? wm.lastReport);

  return {
    ...settlement,
    resources: nextRes,
    worldMap: { ...wm, nodes: nextNodes, lastReport },
    eventLog: logs.length > 0 ? appendEventLogs(settlement.eventLog, logs) : settlement.eventLog,
  };
}

export function getAvailableGovernorCandidates(settlement: SettlementState): {
  readonly dynasty: readonly VassalGovernor[];
  readonly retainers: readonly VassalGovernor[];
} {
  const wm = settlement.worldMap;
  const assignedIds = new Set(
    Object.values(wm?.nodes ?? {}).filter((n) => n.vassalized && n.governor).map((n) => n.governor!.id),
  );
  const dynasty: VassalGovernor[] = [];
  const d = settlement.dynasty;
  if (d) {
    const members = [
      ...(d.spouse?.alive ? [d.spouse] : []),
      ...d.children.filter((c) => c.alive && c.age >= 16 && !c.inClergy),
      ...d.relatives.filter((r) => r.alive && r.age >= 16 && !r.inClergy),
    ];
    for (const m of members) {
      if (!assignedIds.has(m.id)) dynasty.push({ kind: 'dynasty', id: m.id, name: `${m.name} (${m.age} л.)` });
    }
  }
  const retainers: VassalGovernor[] = settlement.villagers
    .filter((v) => !v.isMercenary && (v.estate === 'ministerial' || v.role === 'retainer') && !assignedIds.has(v.id))
    .slice(0, 6)
    .map((v) => ({ kind: 'retainer', id: v.id, name: v.name }));
  return { dynasty, retainers };
}

export function devVassalizeNearestVillage(settlement: SettlementState, dayNumber: number): VassalActionResult {
  const wm = settlement.worldMap;
  if (!wm) return { ok: false, reason: 'Карта мира не инициализирована', settlement };
  const cap = getCapitalNodeCoords(wm);
  const target = SAXONY_NODES.filter(
    (c) => c.id !== 'player_capital' && c.kind !== 'bandit_camp' && !wm.nodes[c.id]?.vassalized,
  ).sort((a, b) => {
    const pA = a.kind === 'village' || a.kind === 'manor' ? 0 : 1;
    const pB = b.kind === 'village' || b.kind === 'manor' ? 0 : 1;
    return pA !== pB ? pA - pB : Math.hypot(a.x - cap.x, a.y - cap.y) - Math.hypot(b.x - cap.x, b.y - cap.y);
  })[0];
  if (!target) return { ok: false, reason: 'Все поселения уже вассалы', settlement };
  const cur = wm.nodes[target.id];
  const nextNode: WorldNodeRuntimeState = {
    ...cur, vassalized: true, hasTradePact: true, relations: Math.max(cur.relations, 85),
    vassalLoyalty: 65, tributeRate: 'normal', governor: null,
  };
  const summary = `DEV: ${target.name} стал вашим вассалом (лояльность 65%, дань 20%).`;
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      worldMap: { ...wm, nodes: { ...wm.nodes, [target.id]: nextNode }, lastReport: summary },
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `dev-vas-${dayNumber}-${target.id}`, day: dayNumber, kind: 'feast', text: summary },
      ]),
    },
  };
}
