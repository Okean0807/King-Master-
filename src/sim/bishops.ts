import { RELIGION_RULES, isChristianNodeFaction } from '../data/religionConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID, type SaxonyNodeConfig } from '../data/saxonyMapConfig';
import { getCapitalNodeCoords } from '../data/saxonyStartSites';
import { appendDynastyChronicle, getPrimaryHeir } from './dynastyTypes';
import { appendEventLogs, round2 } from './economyHelpers';
import { spawnRaidState } from './raids';
import type { SeasonId } from '../data/worldConfig';
import type { WorldMap } from './mapGen';
import { adjustRulerPiety, getSettlementReligion, stepReligionDaily, type ReligionActionResult } from './religion';
import type { SettlementState } from './settlement';
import type { WorldNodeRuntimeState } from './worldTick';

export interface BishopricInfo {
  readonly cfg: SaxonyNodeConfig;
  readonly node: WorldNodeRuntimeState;
  readonly distance: number;
}

export function isBishopricNodeConfig(cfg: SaxonyNodeConfig | undefined): boolean {
  return Boolean(cfg && (cfg.isBishopric || cfg.kind === 'bishopric'));
}

export function getBishopricNodesSorted(settlement: SettlementState): readonly BishopricInfo[] {
  const wm = settlement.worldMap;
  if (!wm) return [];
  const cap = getCapitalNodeCoords(wm);
  return SAXONY_NODES.filter((c) => isBishopricNodeConfig(c) && wm.nodes[c.id])
    .map((cfg) => ({
      cfg,
      node: wm.nodes[cfg.id],
      distance: Math.round(Math.hypot(cfg.x - cap.x, cfg.y - cap.y)),
    }))
    .sort((a, b) => a.distance - b.distance);
}

export function donateToBishopric(
  settlement: SettlementState,
  nodeId: string,
  dayNumber: number,
  year: number,
): ReligionActionResult {
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  const wm = settlement.worldMap;
  const node = wm?.nodes[nodeId];
  if (!wm || !cfg || !node || !isBishopricNodeConfig(cfg)) {
    return { ok: false, reason: 'Епископство не найдено', settlement };
  }
  if (getSettlementReligion(settlement) !== 'christian') {
    return { ok: false, reason: 'Пожертвования принимаются только от христианских правителей', settlement };
  }
  const cost = RELIGION_RULES.bishopDonationCostPf;
  if (settlement.resources.pfennigs < cost) {
    return { ok: false, reason: `Нужно ${cost} пф. для пожертвования`, settlement };
  }
  const nextRel = Math.min(100, node.relations + RELIGION_RULES.bishopDonationRelations);
  const summary = `Пожертвование в ${cfg.name} (−${cost} пф.): +${RELIGION_RULES.bishopDonationPiety} Благочестия, +${RELIGION_RULES.bishopDonationRelations} отношений.`;
  let next: SettlementState = {
    ...settlement,
    resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - cost) },
    worldMap: { ...wm, nodes: { ...wm.nodes, [nodeId]: { ...node, relations: nextRel } }, lastReport: summary },
    eventLog: appendEventLogs(settlement.eventLog, [{ id: `bis-don-${dayNumber}-${nodeId}`, day: dayNumber, kind: 'feast', text: summary }]),
  };
  next = adjustRulerPiety(next, RELIGION_RULES.bishopDonationPiety);
  if (next.dynasty) {
    next = {
      ...next,
      dynasty: {
        ...next.dynasty,
        chronicle: appendDynastyChronicle(next.dynasty.chronicle, { id: `chr-don-${dayNumber}-${nodeId}`, year, day: dayNumber, kind: 'event', text: summary }),
      },
    };
  }
  return { ok: true, summary, settlement: next };
}

export function getBishopAidAvailability(
  settlement: SettlementState,
  nodeId: string,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string } {
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  const wm = settlement.worldMap;
  const node = wm?.nodes[nodeId];
  if (!wm || !cfg || !node || !isBishopricNodeConfig(cfg)) {
    return { ok: false, reason: 'Епископство не найдено' };
  }
  if (getSettlementReligion(settlement) !== 'christian') {
    return { ok: false, reason: 'Доступно только христианам' };
  }
  if (settlement.dynasty?.excommunicated) {
    return { ok: false, reason: 'Отлучение: сначала принесите покаяние' };
  }
  const piety = settlement.dynasty?.piety ?? RELIGION_RULES.initialPiety;
  const rel = Math.round(node.relations);
  if (piety < RELIGION_RULES.bishopAidMinPiety || rel < RELIGION_RULES.bishopAidMinRelations) {
    return {
      ok: false,
      reason: `Нужно Благочестие ≥ ${RELIGION_RULES.bishopAidMinPiety} (сейчас ${Math.round(piety)}) и отношения ≥ ${RELIGION_RULES.bishopAidMinRelations} (сейчас ${rel})`,
    };
  }
  const cdUntil = settlement.bishopAidCooldownUntilDay ?? 0;
  if (dayNumber < cdUntil) {
    return { ok: false, reason: `Повторный запрос через ${cdUntil - dayNumber} дн.` };
  }
  return { ok: true };
}

export function requestBishopAntiPaganAid(
  settlement: SettlementState,
  nodeId: string,
  dayNumber: number,
  year: number,
): ReligionActionResult {
  const avail = getBishopAidAvailability(settlement, nodeId, dayNumber);
  if (!avail.ok) {
    return { ok: false, reason: avail.reason, settlement };
  }
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  const wm = settlement.worldMap!;
  const gold = RELIGION_RULES.bishopAidGoldPf;
  const levy = RELIGION_RULES.bishopAidLevyFighters;
  const summary = `Епископ ${cfg.name} даровал помощь против язычников: +${gold} пф. субсидии и +${levy} всадников к походу!`;
  const nextDynasty = settlement.dynasty
    ? {
        ...settlement.dynasty,
        chronicle: appendDynastyChronicle(settlement.dynasty.chronicle, { id: `chr-aid-${dayNumber}`, year, day: dayNumber, kind: 'event', text: summary }),
      }
    : settlement.dynasty;
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs + gold) },
      bishopAidCooldownUntilDay: dayNumber + RELIGION_RULES.bishopAidCooldownDays,
      worldMap: { ...wm, pendingLevyBonus: (wm.pendingLevyBonus ?? 0) + levy, lastReport: summary },
      dynasty: nextDynasty,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `bis-aid-${dayNumber}`, day: dayNumber, kind: 'feast', text: summary }]),
    },
  };
}

export function sendYoungerSonToAbbey(
  settlement: SettlementState,
  nodeId: string,
  childId: string,
  dayNumber: number,
  year: number,
): ReligionActionResult {
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  const wm = settlement.worldMap;
  const node = wm?.nodes[nodeId];
  const d = settlement.dynasty;
  if (!wm || !cfg || !node || !isBishopricNodeConfig(cfg)) return { ok: false, reason: 'Епископство не найдено', settlement };
  if (!d || d.extinct) return { ok: false, reason: 'Династия не активна', settlement };
  if (getSettlementReligion(settlement) !== 'christian') return { ok: false, reason: 'Доступно только христианам', settlement };
  const primary = getPrimaryHeir(d);
  const son = d.children.find((c) => c.id === childId && c.alive);
  if (!son || son.gender !== 'male') return { ok: false, reason: 'Нужен живой младший сын', settlement };
  if (son.age < RELIGION_RULES.abbotMinAge) return { ok: false, reason: `Сын должен быть старше ${RELIGION_RULES.abbotMinAge} лет`, settlement };
  if (primary?.id === son.id) return { ok: false, reason: 'Нельзя отправить в аббаты старшего наследника', settlement };
  if (son.inClergy) return { ok: false, reason: 'Сын уже в клире', settlement };

  const nextChildren = d.children.map((c) => (c.id === son.id ? { ...c, inClergy: true, mentorPath: 'cleric' as const } : c));
  const summary = `${son.name} направлен в аббатство ${cfg.name} (+${RELIGION_RULES.abbotPietyGain} Благочестия, +${RELIGION_RULES.abbotRelationsGain} отн. с диоцезом).`;
  let next: SettlementState = {
    ...settlement,
    worldMap: { ...wm, nodes: { ...wm.nodes, [nodeId]: { ...node, relations: Math.min(100, node.relations + RELIGION_RULES.abbotRelationsGain) } }, lastReport: summary },
    dynasty: {
      ...d,
      children: nextChildren,
      chronicle: appendDynastyChronicle(d.chronicle, { id: `chr-abb-${dayNumber}-${son.id}`, year, day: dayNumber, kind: 'clergy', text: summary }),
    },
    eventLog: appendEventLogs(settlement.eventLog, [{ id: `bis-abb-${dayNumber}-${son.id}`, day: dayNumber, kind: 'feast', text: summary }]),
  };
  next = adjustRulerPiety(next, RELIGION_RULES.abbotPietyGain);
  return { ok: true, summary, settlement: next };
}

export function performPublicPenance(
  settlement: SettlementState,
  nodeId: string,
  dayNumber: number,
  year: number,
): ReligionActionResult {
  const d = settlement.dynasty;
  if (!d || !d.excommunicated) return { ok: false, reason: 'На правителе нет Отлучения', settlement };
  const cost = RELIGION_RULES.penanceCostPf;
  if (settlement.resources.pfennigs < cost) return { ok: false, reason: `Нужно ${cost} пф. на покаянный дар`, settlement };
  if (d.prestige < RELIGION_RULES.penancePrestigeCost) {
    return { ok: false, reason: `Нужно ≥ ${RELIGION_RULES.penancePrestigeCost} Престижа`, settlement };
  }
  const wm = settlement.worldMap;
  const targetId = wm?.nodes[nodeId] ? nodeId : 'bremen';
  const cfg = SAXONY_NODE_BY_ID[targetId];
  const node = wm?.nodes[targetId];
  const summary = `Публичное покаяние перед кафедрой ${cfg?.name ?? 'епископа'} (−${cost} пф., −${RELIGION_RULES.penancePrestigeCost} Престижа): Отлучение снято!`;
  const nextNodes = wm && node ? { ...wm.nodes, [targetId]: { ...node, relations: Math.min(100, node.relations + 15) } } : wm?.nodes;
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - cost) },
      worldMap: wm && nextNodes ? { ...wm, nodes: nextNodes, lastReport: summary } : wm,
      dynasty: {
        ...d,
        excommunicated: false,
        prestige: Math.max(0, d.prestige - RELIGION_RULES.penancePrestigeCost),
        chronicle: appendDynastyChronicle(d.chronicle, { id: `chr-pen-${dayNumber}`, year, day: dayNumber, kind: 'event', text: summary }),
      },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `pen-${dayNumber}`, day: dayNumber, kind: 'feast', text: summary }]),
    },
  };
}

export function inflictExcommunication(
  settlement: SettlementState,
  dayNumber: number,
  year: number,
  reason: string,
): SettlementState {
  const d = settlement.dynasty;
  if (!d || d.excommunicated) return settlement;
  let nextWorld = settlement.worldMap;
  if (nextWorld) {
    const nextNodes = { ...nextWorld.nodes };
    for (const [id, n] of Object.entries(nextNodes)) {
      const cfg = SAXONY_NODE_BY_ID[id];
      if (!cfg) continue;
      if (isChristianNodeFaction(cfg.faction)) {
        nextNodes[id] = {
          ...n,
          relations: Math.max(-100, n.relations + RELIGION_RULES.excommChristianRelationsPenalty),
          ...(n.vassalized ? { vassalLoyalty: Math.max(0, (n.vassalLoyalty ?? 55) + RELIGION_RULES.excommVassalLoyaltyPenalty) } : {}),
        };
      }
    }
    nextWorld = { ...nextWorld, nodes: nextNodes };
  }
  const text = `ОТЛУЧЕНИЕ ОТ ЦЕРКВИ (Kirchenbann): ${reason}. Христианские вассалы и князья отвернулись (−30 лояльности, −25 отношений)!`;
  return {
    ...settlement,
    worldMap: nextWorld ? { ...nextWorld, lastReport: text } : nextWorld,
    dynasty: {
      ...d,
      excommunicated: true,
      chronicle: appendDynastyChronicle(d.chronicle, { id: `chr-kban-${dayNumber}`, year, day: dayNumber, kind: 'event', text }),
    },
    eventLog: appendEventLogs(settlement.eventLog, [{ id: `kban-${dayNumber}`, day: dayNumber, kind: 'warning', text }]),
  };
}

export function stepBishopsDaily(
  map: WorldMap,
  settlement: SettlementState,
  dayNumber: number,
  _year: number,
): SettlementState {
  if (!settlement.dynasty?.excommunicated || settlement.activeRaid || settlement.villagers.length < 4) return settlement;
  if (getSettlementReligion(settlement) !== 'christian') return settlement;
  const cd = settlement.bishopPunitiveRaidDay ?? 0;
  if (dayNumber < cd || dayNumber % RELIGION_RULES.bishopPunitiveRaidMinDayCooldown !== 0) return settlement;
  const raidRes = spawnRaidState(map, settlement, 'bandits', dayNumber);
  if (!raidRes.ok || !raidRes.settlement.activeRaid) return settlement;
  const msg = 'Карательный отряд имперского епископа подошёл наказать отлучённого правителя!';
  return {
    ...raidRes.settlement,
    bishopPunitiveRaidDay: dayNumber + RELIGION_RULES.bishopPunitiveRaidMinDayCooldown,
    activeRaid: { ...raidRes.settlement.activeRaid, originLabel: 'Карательный отряд епископа' },
    eventLog: appendEventLogs(raidRes.settlement.eventLog, [{ id: `bis-raid-${dayNumber}`, day: dayNumber, kind: 'warning', text: msg }]),
  };
}

export function stepReligionAndBishopsDaily(
  map: WorldMap,
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  year: number,
  isSeasonRollover: boolean,
): SettlementState {
  const afterRel = stepReligionDaily(settlement, season, dayNumber, isSeasonRollover);
  return stepBishopsDaily(map, afterRel, dayNumber, year);
}
