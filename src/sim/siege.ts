import { SAXONY_NODE_BY_ID, type WorldNodeTier } from '../data/saxonyMapConfig';
import {
  FORTIFICATION_BY_TIER,
  SIEGE_RULES,
  SIEGE_WEAPONS_CONFIG,
  SIEGE_WEAPON_ORDER,
  type SiegeWeaponId,
} from '../data/siegeConfig';
import { appendEventLogs } from './economyHelpers';
import type { SettlementState } from './settlement';

export interface SiegeBuildJob {
  readonly weaponId: SiegeWeaponId;
  readonly daysRemaining: number;
  readonly totalDays: number;
}

export interface SiegeState {
  readonly stock: Readonly<Record<SiegeWeaponId, number>>;
  readonly activeJob: SiegeBuildJob | null;
}

export interface SiegeModifiersResult {
  readonly wallBonusMult: number;
  readonly effectiveWallPenalty: number;
  readonly attackerLossMult: number;
  readonly lootMult: number;
  readonly breachedByRam: boolean;
  readonly fireIgnited: boolean;
  readonly summary: string;
}

export function createInitialSiegeState(): SiegeState {
  return {
    stock: {
      battering_ram: 0,
      siege_tower: 0,
      fire_carts: 0,
    },
    activeJob: null,
  };
}

export function getSiegeState(settlement: SettlementState): SiegeState {
  return settlement.siegeEquipment ?? createInitialSiegeState();
}

export function canCraftSiegeWeapon(
  settlement: SettlementState,
  weaponId: SiegeWeaponId,
): { readonly ok: boolean; readonly reason?: string } {
  const cfg = SIEGE_WEAPONS_CONFIG[weaponId];
  const st = getSiegeState(settlement);
  if (st.activeJob) {
    return { ok: false, reason: `Уже строится: ${SIEGE_WEAPONS_CONFIG[st.activeJob.weaponId].name}` };
  }
  if (settlement.settlementTier < cfg.minTier) {
    return { ok: false, reason: `Требуется Тир ${cfg.minTier}` };
  }
  const hasWorkshop = settlement.buildings.some(
    (b) =>
      b.status === 'completed' &&
      (b.typeId === 'smithy' || b.typeId === 'armory' || b.typeId === 'river_shipyard'),
  );
  if (!hasWorkshop) {
    return { ok: false, reason: 'Нужна Кузница, Оружейная или Речная верфь' };
  }
  const r = settlement.resources;
  if (r.logs < cfg.costLogs) return { ok: false, reason: `Нужно ${cfg.costLogs} брёвен` };
  if (r.iron < cfg.costIronKg) return { ok: false, reason: `Нужно ${cfg.costIronKg} кг железа` };
  if (cfg.costFatKg > 0 && r.offal < cfg.costFatKg) {
    return { ok: false, reason: `Нужно ${cfg.costFatKg} кг жира/субпр.` };
  }
  if (r.pfennigs < cfg.costPfennigs) return { ok: false, reason: `Нужно ${cfg.costPfennigs} пф.` };
  return { ok: true };
}

export function startSiegeWeaponBuild(
  settlement: SettlementState,
  weaponId: SiegeWeaponId,
  dayNumber: number,
  instant = false,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const check = canCraftSiegeWeapon(settlement, weaponId);
  if (!check.ok && !instant) {
    return { ok: false, reason: check.reason, settlement };
  }
  const cfg = SIEGE_WEAPONS_CONFIG[weaponId];
  const st = getSiegeState(settlement);
  const res = instant
    ? settlement.resources
    : {
        ...settlement.resources,
        logs: Math.round((settlement.resources.logs - cfg.costLogs) * 100) / 100,
        iron: Math.round((settlement.resources.iron - cfg.costIronKg) * 100) / 100,
        offal: Math.round((settlement.resources.offal - cfg.costFatKg) * 100) / 100,
        pfennigs: Math.round((settlement.resources.pfennigs - cfg.costPfennigs) * 100) / 100,
      };
  if (instant) {
    return {
      ok: true,
      settlement: {
        ...settlement,
        resources: res,
        siegeEquipment: {
          ...st,
          stock: { ...st.stock, [weaponId]: (st.stock[weaponId] ?? 0) + 1 },
        },
        eventLog: appendEventLogs(settlement.eventLog, [
          { id: `siege-done-${weaponId}-${dayNumber}`, day: dayNumber, kind: 'craft', text: `Осадное орудие готово: ${cfg.name}.` },
        ]),
      },
    };
  }
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: res,
      siegeEquipment: {
        ...st,
        activeJob: { weaponId, daysRemaining: cfg.buildDays, totalDays: cfg.buildDays },
      },
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `siege-start-${weaponId}-${dayNumber}`, day: dayNumber, kind: 'craft', text: `Начата сборка осадного орудия: ${cfg.name} (${cfg.buildDays} дн.).` },
      ]),
    },
  };
}

export function stepSiegeWorkshopDaily(settlement: SettlementState, dayNumber: number): SettlementState {
  const st = settlement.siegeEquipment;
  if (!st?.activeJob) return settlement;
  const rem = st.activeJob.daysRemaining - 1;
  if (rem > 0) {
    return {
      ...settlement,
      siegeEquipment: {
        ...st,
        activeJob: { ...st.activeJob, daysRemaining: rem },
      },
    };
  }
  const wId = st.activeJob.weaponId;
  const cfg = SIEGE_WEAPONS_CONFIG[wId];
  return {
    ...settlement,
    siegeEquipment: {
      stock: { ...st.stock, [wId]: (st.stock[wId] ?? 0) + 1 },
      activeJob: null,
    },
    eventLog: appendEventLogs(settlement.eventLog, [
      { id: `siege-fin-${wId}-${dayNumber}`, day: dayNumber, kind: 'craft', text: `Осадное орудие собрано: ${cfg.name}.` },
    ]),
  };
}

export function computeSiegeModifiers(
  nodeTier: WorldNodeTier,
  siegeLoadout: readonly SiegeWeaponId[],
  saboteursOpenGates = false,
): SiegeModifiersResult {
  const fort = FORTIFICATION_BY_TIER[nodeTier];
  let wallReduction = saboteursOpenGates ? 0.25 : 0;
  let lossReduction = 0;
  let lootPenalty = 0;
  let breachedByRam = false;
  let fireIgnited = false;

  for (const wId of siegeLoadout) {
    const cfg = SIEGE_WEAPONS_CONFIG[wId];
    if (wId === 'battering_ram') {
      wallReduction += cfg.wallPenaltyReduction;
      lossReduction += cfg.attackerLossReduction;
      breachedByRam = true;
    } else if (wId === 'siege_tower') {
      wallReduction += cfg.wallPenaltyReduction;
      lossReduction += cfg.attackerLossReduction;
    } else if (wId === 'fire_carts') {
      wallReduction += fort.isStone ? cfg.wallPenaltyReduction * 0.35 : cfg.wallPenaltyReduction;
      lossReduction += cfg.attackerLossReduction;
      lootPenalty += cfg.lootPenalty;
      fireIgnited = true;
    }
  }

  const clampedWallRed = Math.min(0.9, wallReduction);
  const effectiveWallPenalty = Math.max(0, fort.defenseBonusWithoutSiege * (1 - clampedWallRed));
  const attackerLossMult = Math.max(0.45, 1 - Math.min(0.45, lossReduction));
  const lootMult = Math.max(0.75, 1 - lootPenalty);
  const parts: string[] = [];
  if (breachedByRam) parts.push('таран пробил ворота');
  if (siegeLoadout.includes('siege_tower')) parts.push('осадная башня на стенах');
  if (fireIgnited) parts.push('поджог укреплений');
  return {
    wallBonusMult: 1 + effectiveWallPenalty,
    effectiveWallPenalty,
    attackerLossMult,
    lootMult,
    breachedByRam,
    fireIgnited,
    summary: parts.length > 0 ? parts.join(', ') : `без осадных орудий (+${Math.round(effectiveWallPenalty * 100)}% защита стен)`,
  };
}

export function applySiegeStarvationDay(
  settlement: SettlementState,
  targetNodeId: string,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly summary: string; readonly settlement: SettlementState } {
  const wm = settlement.worldMap;
  const node = wm?.nodes[targetNodeId];
  const cfg = SAXONY_NODE_BY_ID[targetNodeId];
  if (!wm || !node || !cfg) {
    return { ok: false, reason: 'Узел не найден', summary: 'Узел не найден', settlement };
  }
  if (settlement.resources.pfennigs < SIEGE_RULES.starvationCostPf) {
    return { ok: false, reason: `Нужно ${SIEGE_RULES.starvationCostPf} пф. на содержание осадного лагеря`, summary: 'Не хватает пфеннигов', settlement };
  }
  const foodLoss = Math.max(SIEGE_RULES.starvationMinFoodLossKg, Math.round(node.foodKg * SIEGE_RULES.starvationNodeFoodLossRatio));
  const nextFoodKg = Math.max(0, Math.round(node.foodKg - foodLoss));
  const garLoss = nextFoodKg <= 20 ? SIEGE_RULES.starvationGarrisonLoss + 1 : SIEGE_RULES.starvationGarrisonLoss;
  const nextGar = Math.max(2, node.garrison - garLoss);
  const summary = `Осада измором ${cfg.name}: припасы врага −${foodLoss} кг (ост. ${nextFoodKg} кг), гарнизон −${node.garrison - nextGar} (ост. ${nextGar}).`;
  return {
    ok: true,
    summary,
    settlement: {
      ...settlement,
      resources: {
        ...settlement.resources,
        pfennigs: Math.round((settlement.resources.pfennigs - SIEGE_RULES.starvationCostPf) * 100) / 100,
      },
      worldMap: {
        ...wm,
        nodes: {
          ...wm.nodes,
          [targetNodeId]: { ...node, foodKg: nextFoodKg, garrison: nextGar },
        },
        lastReport: summary,
      },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `siege-starve-${targetNodeId}-${dayNumber}`, day: dayNumber, kind: 'warning', text: summary }]),
    },
  };
}

export function attemptSortieBurnEnemyRam(
  settlement: SettlementState,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly summary: string; readonly settlement: SettlementState } {
  const warn = settlement.pendingRaidWarning;
  const active = settlement.activeRaid;
  const hasWarnRam = Boolean(warn?.hasSiegeRam && !warn.ramBurned);
  const hasActiveRam = Boolean(active?.hasSiegeRam && !active.ramBurned);
  if (!hasWarnRam && !hasActiveRam) {
    return { ok: false, reason: 'У врага нет активного тарана', summary: 'У врага нет активного тарана', settlement };
  }
  const retainers = settlement.villagers.filter((v) => v.role === 'retainer' || v.isMercenary);
  if (retainers.length < 2) {
    return { ok: false, reason: 'Для вылазки нужно минимум 2 дружинника', summary: 'Не хватает дружинников', settlement };
  }
  const msg = 'Ночная вылазка удалась: дружинники сожгли вражеский таран до пролома ворот!';
  return {
    ok: true,
    summary: msg,
    settlement: {
      ...settlement,
      pendingRaidWarning: warn ? { ...warn, ramBurned: true } : warn,
      activeRaid: active ? { ...active, ramBurned: true } : active,
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `sortie-ram-${dayNumber}`, day: dayNumber, kind: 'warning', text: msg }]),
    },
  };
}

export function consumeSiegeLoadoutFromStock(
  settlement: SettlementState,
  loadout: readonly SiegeWeaponId[],
): SiegeState {
  const st = getSiegeState(settlement);
  const nextStock = { ...st.stock };
  for (const wId of SIEGE_WEAPON_ORDER) {
    if (loadout.includes(wId) && nextStock[wId] > 0) {
      nextStock[wId] -= 1;
    }
  }
  return { ...st, stock: nextStock };
}

export function normalizeSiegeState(raw: unknown): SiegeState {
  if (!raw || typeof raw !== 'object') return createInitialSiegeState();
  const r = raw as Record<string, unknown>;
  const rawStock = (r.stock && typeof r.stock === 'object' ? r.stock : {}) as Record<string, unknown>;
  const n = (k: SiegeWeaponId) => (typeof rawStock[k] === 'number' && Number.isFinite(rawStock[k]) ? Math.max(0, Math.floor(rawStock[k] as number)) : 0);
  const rawJob = r.activeJob && typeof r.activeJob === 'object' ? (r.activeJob as Record<string, unknown>) : null;
  const wId = rawJob?.weaponId;
  const validJob =
    rawJob && (wId === 'battering_ram' || wId === 'siege_tower' || wId === 'fire_carts')
      ? {
          weaponId: wId as SiegeWeaponId,
          daysRemaining: typeof rawJob.daysRemaining === 'number' ? Math.max(1, Math.floor(rawJob.daysRemaining)) : 1,
          totalDays: typeof rawJob.totalDays === 'number' ? Math.max(1, Math.floor(rawJob.totalDays)) : 2,
        }
      : null;
  return {
    stock: {
      battering_ram: n('battering_ram'),
      siege_tower: n('siege_tower'),
      fire_carts: n('fire_carts'),
    },
    activeJob: validJob,
  };
}
