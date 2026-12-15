import { ARMY_RULES, DEFAULT_SQUAD_TEMPLATES, type SquadStanceId } from '../data/armyConfig';
import { ESTATES_CONFIG } from '../data/estatesConfig';
import { SOCIAL_RULES } from '../data/socialConfig';
import type { CombatAbilityId } from '../data/traitsPerksConfig';
import type { BuildingInstance, SettlementState } from './settlement';
import { computeFighterCombatPower, computeSquadMetrics, type SquadMetrics } from './squadMetrics';
import { isPointPassable, type WorldPoint } from './villagerMovement';
import type { WorldMap } from './mapGen';
import type { Villager } from './villagers';

export { computeFighterCombatPower, computeSquadMetrics, type SquadMetrics };

export interface SquadState {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly stance: SquadStanceId;
  readonly rallyPoint: WorldPoint | null;
  readonly rallyIsVillageDefault?: boolean;
  readonly bannerBearerId?: string | null;
  readonly droppedBannerPos?: WorldPoint | null;
  readonly bannerPickupTimer?: number;
  readonly bannerMoralePenalty?: number;
  readonly abilityCooldownSec?: number;
  readonly activeAbilityId?: CombatAbilityId | null;
  readonly activeAbilityTimerSec?: number;
}

export interface SquadActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export function createInitialSquads(): readonly SquadState[] {
  return DEFAULT_SQUAD_TEMPLATES.slice(0, ARMY_RULES.maxSquads).map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    color: tpl.color,
    stance: tpl.defaultStance,
    rallyPoint: null,
    rallyIsVillageDefault: false,
    bannerBearerId: null,
    droppedBannerPos: null,
    bannerPickupTimer: 0,
    bannerMoralePenalty: 0,
  }));
}

function isInsideBuilding(buildings: readonly BuildingInstance[], wx: number, wy: number): boolean {
  const tx = Math.floor(wx);
  const ty = Math.floor(wy);
  return buildings.some((b) => tx >= b.x && tx < b.x + b.width && ty >= b.y && ty < b.y + b.height);
}

export function findVillageMilitiaRallyPoint(
  buildings: readonly BuildingInstance[],
  map?: WorldMap,
): WorldPoint {
  const mead = buildings.find((b) => b.status === 'completed' && b.typeId === 'mead_hall');
  const shrine = buildings.find((b) => b.status === 'completed' && b.typeId === 'hearth_shrine');
  const speicher = buildings.find((b) => b.status === 'completed' && b.typeId === 'speicher');
  const anchor: WorldPoint = mead
    ? { x: mead.x + mead.width * 0.5, y: mead.y + mead.height + 1.5 }
    : shrine
      ? { x: shrine.x + shrine.width * 0.5, y: shrine.y + shrine.height + 1.5 }
      : speicher
        ? { x: speicher.x + speicher.width * 0.5, y: speicher.y - 1.5 }
        : map
          ? { x: map.landmarks.clearingCenter.x + 0.5, y: map.landmarks.clearingCenter.y + 0.5 }
          : { x: 48.5, y: 48.5 };

  const ax = Math.floor(anchor.x);
  const ay = Math.floor(anchor.y);
  for (let r = 0; r <= 10; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const wx = ax + dx + 0.5;
        const wy = ay + dy + 0.5;
        if (isInsideBuilding(buildings, wx, wy)) continue;
        if (!map || isPointPassable(map, buildings, wx, wy)) return { x: wx, y: wy };
      }
    }
  }
  return anchor;
}

export function disbandMilitiaIntoState(
  settlement: SettlementState,
  squadIdFilter: string | null = null,
): SettlementState {
  const prevRoles = { ...settlement.militiaPreviousRoles };
  const issued = { ...(settlement.militiaIssuedGear ?? {}) };
  const nextStock = { ...settlement.equipmentStock };
  const nextVillagers = settlement.villagers.map((v) => {
    if (v.isMercenary || v.role === 'retainer') return v;
    if (squadIdFilter !== null && v.squadId !== squadIdFilter) return v;
    const prevRole = prevRoles[v.id];
    delete prevRoles[v.id];
    const gear = issued[v.id];
    delete issued[v.id];
    let nextEq = v.equipment;
    if (gear) {
      let weapon = nextEq.weapon;
      let shield = nextEq.shield;
      if (gear.weapon === 'spear' && weapon === 'spear') { weapon = null; nextStock.spear += 1; }
      if (gear.shield === 'roundShield' && shield === 'roundShield') { shield = null; nextStock.roundShield += 1; }
      nextEq = { ...nextEq, weapon, shield };
    }
    return { ...v, role: prevRole ?? v.role, squadId: null, equipment: nextEq };
  });
  const anyMilitiaLeft =
    squadIdFilter !== null &&
    nextVillagers.some((v) => isMilitiaEligible(v) && v.squadId !== null);
  return {
    ...settlement,
    militiaActive: anyMilitiaLeft,
    militiaPreviousRoles: anyMilitiaLeft ? prevRoles : {},
    militiaIssuedGear: anyMilitiaLeft ? issued : {},
    equipmentStock: nextStock,
    villagers: nextVillagers,
  };
}

export function isMilitiaEligible(v: Villager): boolean {
  return !v.isMercenary && v.role !== 'retainer' && v.age >= SOCIAL_RULES.adultMinAge && ESTATES_CONFIG[v.estate].canJoinMilitia;
}

export function isMilitiaActiveMember(settlement: SettlementState, v: Villager): boolean {
  if (!settlement.militiaActive || !isMilitiaEligible(v)) return false;
  if (!v.squadId) return true;
  const sq = settlement.squads.find((s) => s.id === v.squadId);
  return sq ? sq.stance !== 'retreat' : true;
}

export function isOnMilitaryDuty(settlement: SettlementState, v: Villager): boolean {
  return v.isMercenary || v.role === 'retainer' || isMilitiaActiveMember(settlement, v);
}

export function getSquadMembers(settlement: SettlementState, squadId: string): readonly Villager[] {
  return settlement.villagers.filter((v) => v.squadId === squadId && isOnMilitaryDuty(settlement, v));
}

export function assignVillagerToSquad(
  settlement: SettlementState,
  villagerId: string,
  squadId: string | null,
): SquadActionResult {
  const v = settlement.villagers.find((item) => item.id === villagerId);
  if (!v) {
    return { ok: false, reason: 'Боец не найден', settlement };
  }
  if (!isOnMilitaryDuty(settlement, v)) {
    return {
      ok: false,
      reason: 'В отряд можно назначить дружинника, наёмника или ополченца при сборе',
      settlement,
    };
  }
  if (squadId !== null && !settlement.squads.some((s) => s.id === squadId)) {
    return { ok: false, reason: 'Отряд не найден', settlement };
  }
  return {
    ok: true,
    settlement: syncSquadBannerBearers({
      ...settlement,
      villagers: settlement.villagers.map((item) =>
        item.id === villagerId ? { ...item, squadId } : item,
      ),
    }),
  };
}

export function selectBestBannerBearer(members: readonly Villager[]): Villager | null {
  if (members.length === 0) return null;
  return members.reduce((best, cur) => {
    const scoreCur = cur.skills.combat * 10 + (cur.role === 'retainer' ? 15 : 0) + (cur.equipment.armor ? 5 : 0);
    const scoreBest = best.skills.combat * 10 + (best.role === 'retainer' ? 15 : 0) + (best.equipment.armor ? 5 : 0);
    return scoreCur > scoreBest ? cur : best;
  });
}

export function syncSquadBannerBearers(settlement: SettlementState): SettlementState {
  let changed = false;
  const nextSquads = settlement.squads.map((sq) => {
    if (sq.droppedBannerPos) return sq;
    const members = getSquadMembers(settlement, sq.id);
    if (members.length === 0) {
      if (sq.bannerBearerId) { changed = true; return { ...sq, bannerBearerId: null }; }
      return sq;
    }
    if (sq.bannerBearerId && members.some((m) => m.id === sq.bannerBearerId)) return sq;
    changed = true;
    return { ...sq, bannerBearerId: selectBestBannerBearer(members)?.id ?? null };
  });
  return changed ? { ...settlement, squads: nextSquads } : settlement;
}

export function setSquadBannerBearer(
  settlement: SettlementState,
  squadId: string,
  villagerId: string,
): SquadActionResult {
  const members = getSquadMembers(settlement, squadId);
  if (!members.some((m) => m.id === villagerId)) {
    return { ok: false, reason: 'Боец не состоит в этом отряде', settlement };
  }
  return {
    ok: true,
    settlement: {
      ...settlement,
      squads: settlement.squads.map((sq) =>
        sq.id === squadId ? { ...sq, bannerBearerId: villagerId, droppedBannerPos: null, bannerPickupTimer: 0 } : sq,
      ),
    },
  };
}

export function setSquadStance(
  settlement: SettlementState,
  squadId: string,
  stance: SquadStanceId,
): SquadActionResult {
  const idx = settlement.squads.findIndex((s) => s.id === squadId);
  if (idx < 0) return { ok: false, reason: 'Отряд не найден', settlement };
  const prev = settlement.squads[idx];
  const nextSquad: SquadState = {
    ...prev,
    stance,
    rallyPoint: stance === 'retreat' ? null : prev.rallyPoint,
    rallyIsVillageDefault: stance === 'retreat' ? false : prev.rallyIsVillageDefault,
  };
  let nextState: SettlementState = {
    ...settlement,
    squads: settlement.squads.map((s) => (s.id === squadId ? nextSquad : s)),
  };
  if (squadId === 'squad-4' && stance === 'retreat' && settlement.militiaActive) {
    nextState = disbandMilitiaIntoState(nextState, 'squad-4');
  }
  return { ok: true, settlement: nextState };
}

export function setSquadRallyPoint(
  map: WorldMap,
  settlement: SettlementState,
  squadId: string,
  wx: number,
  wy: number,
): SquadActionResult {
  const sq = settlement.squads.find((s) => s.id === squadId);
  if (!sq) return { ok: false, reason: 'Отряд не найден', settlement };
  if (!Number.isFinite(wx) || !Number.isFinite(wy) || !isPointPassable(map, settlement.buildings, wx, wy)) {
    return {
      ok: false,
      reason: 'Нельзя поставить знамя на непроходимом месте (река, частокол или край карты)',
      settlement,
    };
  }
  const rallyPoint = { x: Math.round(wx * 10) / 10, y: Math.round(wy * 10) / 10 };
  const nextStance: SquadStanceId = sq.stance === 'retreat' ? 'shieldwall' : sq.stance;
  return {
    ok: true,
    settlement: {
      ...settlement,
      squads: settlement.squads.map((s) =>
        s.id === squadId ? { ...s, stance: nextStance, rallyPoint, rallyIsVillageDefault: false } : s,
      ),
    },
  };
}

export function clearSquadRallyPoint(
  settlement: SettlementState,
  squadId: string,
): SquadActionResult {
  if (!settlement.squads.some((s) => s.id === squadId)) {
    return { ok: false, reason: 'Отряд не найден', settlement };
  }
  return {
    ok: true,
    settlement: {
      ...settlement,
      squads: settlement.squads.map((s) =>
        s.id === squadId ? { ...s, rallyPoint: null, rallyIsVillageDefault: false } : s,
      ),
    },
  };
}

export function getFormationSlotPoint(
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  rallyPoint: WorldPoint,
  stance: SquadStanceId,
  indexInSquad: number,
  totalInSquad: number,
): WorldPoint {
  if (totalInSquad <= 1) return rallyPoint;
  let ox = 0;
  let oy = 0;

  if (stance === 'shieldwall') {
    const cols = Math.min(5, totalInSquad);
    const col = indexInSquad % cols;
    const row = Math.floor(indexInSquad / cols);
    ox = (col - (cols - 1) / 2) * 0.85;
    oy = 0.75 + row * 0.85;
  } else if (stance === 'charge') {
    const row = Math.floor((Math.sqrt(1 + 8 * indexInSquad) - 1) / 2);
    const rowStart = (row * (row + 1)) / 2;
    const posInRow = indexInSquad - rowStart;
    ox = (posInRow - row * 0.5) * 0.9;
    oy = 0.7 + row * 0.85;
  } else if (stance === 'volley') {
    const cols = Math.min(6, totalInSquad);
    const col = indexInSquad % cols;
    const row = Math.floor(indexInSquad / cols);
    ox = (col - (cols - 1) / 2) * 1.35;
    oy = 0.9 + row * 1.15;
  } else {
    const angle = (indexInSquad / totalInSquad) * Math.PI * 2;
    ox = Math.cos(angle) * 1.15;
    oy = Math.sin(angle) * 1.15;
  }

  const candidate = { x: rallyPoint.x + ox, y: rallyPoint.y + oy };
  return isPointPassable(map, buildings, candidate.x, candidate.y) && !isInsideBuilding(buildings, candidate.x, candidate.y)
    ? candidate
    : rallyPoint;
}

export function getBearerRelativeSlotPoint(
  map: WorldMap,
  buildings: readonly BuildingInstance[],
  anchor: WorldPoint,
  stance: SquadStanceId,
  member: Villager,
  slotIndex: number,
  totalFollowers: number,
): WorldPoint {
  if (totalFollowers <= 0) return anchor;
  const isArcher = member.equipment.weapon === 'bow';
  const rowBias = isArcher ? 1.55 : member.equipment.shield || member.equipment.weapon === 'spear' ? -0.65 : 0.4;
  const base = getFormationSlotPoint(map, buildings, anchor, stance, slotIndex, totalFollowers);
  const candidate = { x: base.x, y: anchor.y + (base.y - anchor.y) * 0.65 + rowBias };
  return isPointPassable(map, buildings, candidate.x, candidate.y) && !isInsideBuilding(buildings, candidate.x, candidate.y)
    ? candidate
    : base;
}
