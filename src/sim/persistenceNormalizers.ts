import {
  DEFAULT_SQUAD_TEMPLATES,
  MERCENARY_TEMPLATES,
  SQUAD_STANCES,
  type MercenaryOffer,
  type MercenaryOriginId,
  type SquadStanceId,
} from '../data/armyConfig';
import { BUILDINGS_CONFIG, type BuildingTypeId } from '../data/buildingsConfig';
import type { ReligionId } from '../data/culturesConfig';
import {
  RESOURCE_ORDER,
  STARTING_RESOURCES,
  type ResourceInventory,
} from '../data/resourcesConfig';
import { TRADE_GOOD_ORDER, type TradeGoodId } from '../data/tradeConfig';
import {
  APPEARANCE_PALETTES,
  SKILL_ORDER,
  TRAITS_CONFIG,
  VILLAGER_ROLES,
  type HeadgearId,
  type SocialEstateId,
  type TraitId,
  type VillagerRoleId,
} from '../data/villagersConfig';
import { createMerchantEquipmentStock, normalizeEquipmentStock, normalizeVillagerEquipment } from './armory';
import { clampFieldDimension, type BuildingOrientation } from './buildingPlacement';
import { normalizeVillagerIdentityFields } from './characterProgression';
import { isValidVillagerGenes } from './genetics';
import type { BuildingInstance, DailyEconomySummary, DailyResourceFlows, SettlementEventLogEntry } from './settlement';
import { createInitialSquads, type SquadState } from './squads';
import type { MerchantVisitState } from './trade';
import type { Villager, VillagerActivity, VillagerAppearance, VillagerSkills } from './villagers';

export function isRecord(v: unknown): v is Record<string, unknown> { return typeof v === 'object' && v !== null && !Array.isArray(v); }
export function isFiniteNum(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v); }
export function clampNum(v: unknown, min: number, max: number, fallback: number): number { return isFiniteNum(v) ? Math.max(min, Math.min(max, v)) : fallback; }

export function normalizeResources(raw: unknown): ResourceInventory | null {
  if (!isRecord(raw)) return null;
  const hasAnyCore =
    raw.grain !== undefined || raw.logs !== undefined || raw.firewood !== undefined || raw.pfennigs !== undefined;
  if (!hasAnyCore) return null;

  const out: ResourceInventory = { ...STARTING_RESOURCES };
  for (const key of RESOURCE_ORDER) {
    const val = raw[key];
    if (val === undefined) {
      out[key] = 0;
      continue;
    }
    if (!isFiniteNum(val) || val < 0) return null;
    out[key] = val;
  }
  return out;
}

export function normalizeBuilding(raw: unknown): BuildingInstance | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.typeId !== 'string' ||
    !Object.prototype.hasOwnProperty.call(BUILDINGS_CONFIG, raw.typeId) ||
    !isFiniteNum(raw.x) ||
    !isFiniteNum(raw.y) ||
    !isFiniteNum(raw.width) ||
    !isFiniteNum(raw.height) ||
    (raw.status !== 'completed' && raw.status !== 'under_construction') ||
    !isFiniteNum(raw.progress)
  ) {
    return null;
  }
  const typeId = raw.typeId as BuildingTypeId;
  const cfg = BUILDINGS_CONFIG[typeId];
  const orientation: BuildingOrientation = raw.orientation === 'vertical' ? 'vertical' : 'horizontal';
  const width = typeId === 'field' ? clampFieldDimension(raw.width) : Math.max(1, Math.floor(raw.width));
  const height = typeId === 'field' ? clampFieldDimension(raw.height) : Math.max(1, Math.floor(raw.height));
  return {
    id: raw.id,
    typeId,
    x: Math.floor(raw.x),
    y: Math.floor(raw.y),
    width,
    height,
    orientation,
    label: typeof raw.label === 'string' && raw.label ? raw.label : cfg.name,
    occupants: isFiniteNum(raw.occupants) ? Math.max(0, Math.floor(raw.occupants)) : 0,
    status: raw.status,
    progress: Math.max(0, Math.min(1, raw.progress)),
    ...(isFiniteNum(raw.hp) ? { hp: Math.max(0, raw.hp) } : {}),
    ...(isFiniteNum(raw.maxHp) ? { maxHp: Math.max(1, raw.maxHp) } : {}),
  };
}

const VALID_HEADGEARS = new Set<HeadgearId>(['none', 'cap', 'hood', 'kerchief', 'fur_cap']);
const VALID_ACTIVITIES = new Set<VillagerActivity>(['sleeping', 'warming', 'building', 'working', 'idle']);

function normalizeAppearance(raw: unknown): VillagerAppearance {
  const a = isRecord(raw) ? raw : {};
  const headgear =
    typeof a.headgear === 'string' && VALID_HEADGEARS.has(a.headgear as HeadgearId)
      ? (a.headgear as HeadgearId)
      : 'none';
  const beardStyle = a.beardStyle === 1 || a.beardStyle === 2 ? a.beardStyle : 0;
  return {
    skinTone: typeof a.skinTone === 'string' ? a.skinTone : APPEARANCE_PALETTES.skinTones[0],
    hairColor: typeof a.hairColor === 'string' ? a.hairColor : APPEARANCE_PALETTES.hairColors[0],
    tunicColor: typeof a.tunicColor === 'string' ? a.tunicColor : APPEARANCE_PALETTES.tunicColors[0],
    cloakColor: typeof a.cloakColor === 'string' ? a.cloakColor : APPEARANCE_PALETTES.cloakColors[0],
    headgear,
    headgearColor: typeof a.headgearColor === 'string' ? a.headgearColor : APPEARANCE_PALETTES.cloakColors[0],
    hasBeard: Boolean(a.hasBeard),
    beardStyle,
  };
}

export function normalizeVillager(raw: unknown): Villager | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  if (!isFiniteNum(raw.x) || !isFiniteNum(raw.y) || !isRecord(raw.needs)) return null;

  const rawEstate = raw.estate;
  const estate: SocialEstateId =
    rawEstate === 'edeling' ||
    rawEstate === 'friling' ||
    rawEstate === 'lat' ||
    rawEstate === 'knecht' ||
    rawEstate === 'ministerial'
      ? rawEstate
      : 'lat';

  const rawRole = typeof raw.role === 'string' && Object.prototype.hasOwnProperty.call(VILLAGER_ROLES, raw.role)
    ? (raw.role as VillagerRoleId)
    : 'laborer';
  const role: VillagerRoleId = estate === 'edeling' && rawRole === 'laborer' ? 'builder' : rawRole;

  const skills = {} as VillagerSkills;
  const rawSkills = isRecord(raw.skills) ? raw.skills : {};
  for (const s of SKILL_ORDER) {
    skills[s] = clampNum(rawSkills[s], 0, 10, 1);
  }

  const traits: TraitId[] = Array.isArray(raw.traits)
    ? raw.traits.filter(
        (t): t is TraitId => typeof t === 'string' && Object.prototype.hasOwnProperty.call(TRAITS_CONFIG, t),
      )
    : [];

  const n = raw.needs;
  const activity: VillagerActivity =
    typeof raw.activity === 'string' && VALID_ACTIVITIES.has(raw.activity as VillagerActivity)
      ? (raw.activity as VillagerActivity)
      : 'idle';

  const gender = raw.gender === 'female' ? 'female' : 'male';
  const isMercenary = Boolean(raw.isMercenary);
  const identity = normalizeVillagerIdentityFields(raw, raw.id, gender, estate, role, skills, normalizeAppearance(raw.appearance), isMercenary);
  return {
    id: raw.id, name: raw.name, gender, age: clampNum(raw.age, 0, 90, 24), estate, role,
    hasWarmClothes: Boolean(raw.hasWarmClothes), homeId: typeof raw.homeId === 'string' ? raw.homeId : null,
    homeSlot: isFiniteNum(raw.homeSlot) ? Math.max(0, Math.floor(raw.homeSlot)) : 0, traits, skills,
    needs: { hunger: clampNum(n.hunger, 0, 100, 75), warmth: clampNum(n.warmth, 0, 100, 75), energy: clampNum(n.energy, 0, 100, 75), mood: clampNum(n.mood, 0, 100, 75) },
    ...identity,
    x: raw.x, y: raw.y, targetX: isFiniteNum(raw.targetX) ? raw.targetX : raw.x, targetY: isFiniteNum(raw.targetY) ? raw.targetY : raw.y,
    facing: raw.facing === -1 ? -1 : 1, walkPhase: isFiniteNum(raw.walkPhase) ? raw.walkPhase : 0,
    activity, activityLabel: typeof raw.activityLabel === 'string' ? raw.activityLabel : 'Отдых',
    targetBuildingId: typeof raw.targetBuildingId === 'string' ? raw.targetBuildingId : null, isIndoors: Boolean(raw.isIndoors),
    health: clampNum(raw.health, 0, 100, 100), injuredDays: isFiniteNum(raw.injuredDays) ? Math.max(0, Math.floor(raw.injuredDays)) : 0,
    equipment: normalizeVillagerEquipment(raw.equipment), lowMoodDays: isFiniteNum(raw.lowMoodDays) ? Math.max(0, Math.floor(raw.lowMoodDays)) : 0,
    squadId: typeof raw.squadId === 'string' ? raw.squadId : null, isMercenary,
    mercenaryOrigin: typeof raw.mercenaryOrigin === 'string' && Object.prototype.hasOwnProperty.call(MERCENARY_TEMPLATES, raw.mercenaryOrigin) ? (raw.mercenaryOrigin as MercenaryOriginId) : null,
    mercenaryWagePerSeason: isFiniteNum(raw.mercenaryWagePerSeason) ? Math.max(0, raw.mercenaryWagePerSeason) : 0,
    ...(typeof raw.clanId === 'string' ? { clanId: raw.clanId } : {}),
    ...(typeof raw.fatherId === 'string' || raw.fatherId === null ? { fatherId: raw.fatherId } : {}),
    ...(typeof raw.motherId === 'string' || raw.motherId === null ? { motherId: raw.motherId } : {}),
    ...(isValidVillagerGenes(raw.genes) ? { genes: raw.genes } : {}),
    ...(typeof raw.biologicalFatherId === 'string' ? { biologicalFatherId: raw.biologicalFatherId } : {}),
    ...(typeof raw.isBastard === 'boolean' ? { isBastard: raw.isBastard } : {}),
    ...(typeof raw.isSecretBastard === 'boolean' ? { isSecretBastard: raw.isSecretBastard } : {}),
    ...(isFiniteNum(raw.inbreedingCoeff) ? { inbreedingCoeff: raw.inbreedingCoeff } : {}),
    ...(typeof raw.spouseId === 'string' || raw.spouseId === null ? { spouseId: raw.spouseId } : {}),
    ...(typeof raw.loverId === 'string' || raw.loverId === null ? { loverId: raw.loverId } : {}),
    ...(typeof raw.griefDaysLeft !== 'undefined' && isFiniteNum(raw.griefDaysLeft) ? { griefDaysLeft: Math.max(0, Math.floor(raw.griefDaysLeft)) } : {}),
    ...(raw.workPhase === 'to_site' || raw.workPhase === 'working' || raw.workPhase === 'hauling' || raw.workPhase === 'resting'
      ? { workPhase: raw.workPhase }
      : {}),
    ...(isFiniteNum(raw.carriedBatch) ? { carriedBatch: Math.max(0, raw.carriedBatch) } : {}),
    ...(isFiniteNum(raw.workPhaseTimer) ? { workPhaseTimer: Math.max(0, raw.workPhaseTimer) } : {}),
    ...(raw.religion === 'christian' || raw.religion === 'norse_pagan' || raw.religion === 'slavic_pagan'
      ? { religion: raw.religion as ReligionId }
      : {}),
    ...(Array.isArray(raw.memories) ? { memories: raw.memories as Villager['memories'] } : {}),
    ...(isRecord(raw.dream) ? { dream: raw.dream as unknown as Villager['dream'] } : {}),
  };
}

export function normalizeMerchantVisit(raw: unknown): MerchantVisitState | null {
  if (!isRecord(raw) || !isRecord(raw.stockLots)) return null;
  const stockLots = {} as Record<TradeGoodId, number>;
  for (const id of TRADE_GOOD_ORDER) {
    const v = raw.stockLots[id];
    stockLots[id] = isFiniteNum(v) && v >= 0 ? v : 0;
  }
  const channel = raw.channel === 'river' ? 'river' : 'overland';
  const equipmentStock = isRecord(raw.equipmentStock)
    ? normalizeEquipmentStock(raw.equipmentStock)
    : createMerchantEquipmentStock(channel);
  return {
    channel,
    visitKey: typeof raw.visitKey === 'string' ? raw.visitKey : `${channel}-visit`,
    arrivalDayOfYear: isFiniteNum(raw.arrivalDayOfYear) ? raw.arrivalDayOfYear : 1,
    departDayOfYear: isFiniteNum(raw.departDayOfYear) ? raw.departDayOfYear : 5,
    daysRemaining: isFiniteNum(raw.daysRemaining) ? Math.max(0, raw.daysRemaining) : 1,
    isWinterSled: Boolean(raw.isWinterSled),
    pfennigs: isFiniteNum(raw.pfennigs) ? Math.max(0, raw.pfennigs) : 200,
    cargoCapacityKg: isFiniteNum(raw.cargoCapacityKg) ? Math.max(100, raw.cargoCapacityKg) : 350,
    cargoUsedKg: isFiniteNum(raw.cargoUsedKg) ? Math.max(0, raw.cargoUsedKg) : 0,
    stockLots,
    equipmentStock,
  };
}

export function normalizeDailyFlows(raw: unknown): DailyResourceFlows {
  const f = isRecord(raw) ? raw : {};
  return {
    grainDeltaKg: isFiniteNum(f.grainDeltaKg) ? f.grainDeltaKg : 0,
    foodProducedKg: isFiniteNum(f.foodProducedKg) ? f.foodProducedKg : 0,
    firewoodProducedKg: isFiniteNum(f.firewoodProducedKg) ? f.firewoodProducedKg : 0,
    logsDelta: isFiniteNum(f.logsDelta) ? f.logsDelta : 0,
    ironDeltaKg: isFiniteNum(f.ironDeltaKg) ? f.ironDeltaKg : 0,
    hidesAndFursDelta: isFiniteNum(f.hidesAndFursDelta) ? f.hidesAndFursDelta : 0,
  };
}

export function normalizeDailySummary(raw: unknown): DailyEconomySummary | null {
  if (!isRecord(raw) || !isFiniteNum(raw.dayProcessed)) return null;
  return {
    dayProcessed: raw.dayProcessed,
    foodConsumedKg: isFiniteNum(raw.foodConsumedKg) ? raw.foodConsumedKg : 0,
    foodDeficitKg: isFiniteNum(raw.foodDeficitKg) ? raw.foodDeficitKg : 0,
    firewoodConsumedKg: isFiniteNum(raw.firewoodConsumedKg) ? raw.firewoodConsumedKg : 0,
    firewoodDeficitKg: isFiniteNum(raw.firewoodDeficitKg) ? raw.firewoodDeficitKg : 0,
    spoiledKg: isFiniteNum(raw.spoiledKg) ? raw.spoiledKg : 0,
  };
}

const VALID_LOG_KINDS = new Set<SettlementEventLogEntry['kind']>(['hunt', 'farm', 'craft', 'trade', 'feast', 'warning']);

export function normalizeEventLog(raw: unknown): SettlementEventLogEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: SettlementEventLogEntry[] = [];
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.text !== 'string') continue;
    const kind = typeof item.kind === 'string' && VALID_LOG_KINDS.has(item.kind as SettlementEventLogEntry['kind'])
      ? (item.kind as SettlementEventLogEntry['kind'])
      : 'warning';
    out.push({ id: item.id, day: isFiniteNum(item.day) ? item.day : 1, kind, text: item.text });
  }
  return out;
}

export function normalizeSquads(raw: unknown): readonly SquadState[] {
  const defaults = createInitialSquads();
  if (!Array.isArray(raw)) return defaults;
  const byId = new Map<string, Record<string, unknown>>();
  for (const item of raw) {
    if (isRecord(item) && typeof item.id === 'string') byId.set(item.id, item);
  }
  return DEFAULT_SQUAD_TEMPLATES.map((tpl) => {
    const r = byId.get(tpl.id);
    if (!r) return defaults.find((d) => d.id === tpl.id)!;
    const stance: SquadStanceId =
      typeof r.stance === 'string' && Object.prototype.hasOwnProperty.call(SQUAD_STANCES, r.stance)
        ? (r.stance as SquadStanceId)
        : tpl.defaultStance;
    const rallyPoint =
      isRecord(r.rallyPoint) && isFiniteNum(r.rallyPoint.x) && isFiniteNum(r.rallyPoint.y)
        ? { x: r.rallyPoint.x, y: r.rallyPoint.y }
        : null;
    return {
      id: tpl.id,
      name: typeof r.name === 'string' && r.name ? r.name : tpl.name,
      color: typeof r.color === 'string' && r.color ? r.color : tpl.color,
      stance,
      rallyPoint,
      rallyIsVillageDefault: rallyPoint !== null && Boolean(r.rallyIsVillageDefault),
      bannerBearerId: typeof r.bannerBearerId === 'string' ? r.bannerBearerId : null,
      droppedBannerPos:
        isRecord(r.droppedBannerPos) && isFiniteNum(r.droppedBannerPos.x) && isFiniteNum(r.droppedBannerPos.y)
          ? { x: r.droppedBannerPos.x, y: r.droppedBannerPos.y }
          : null,
      bannerPickupTimer: isFiniteNum(r.bannerPickupTimer) ? Math.max(0, r.bannerPickupTimer) : 0,
      bannerMoralePenalty: isFiniteNum(r.bannerMoralePenalty) ? Math.max(0, r.bannerMoralePenalty) : 0,
    };
  });
}

export function normalizeMercenaryOffers(raw: unknown): readonly MercenaryOffer[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: MercenaryOffer[] = [];
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.origin !== 'string') continue;
    if (!Object.prototype.hasOwnProperty.call(MERCENARY_TEMPLATES, item.origin)) continue;
    const origin = item.origin as MercenaryOriginId;
    const tpl = MERCENARY_TEMPLATES[origin];
    const count = isFiniteNum(item.fighterCount) ? Math.max(1, Math.floor(item.fighterCount)) : tpl.squadSizeMin;
    out.push({
      id: item.id,
      origin,
      title: typeof item.title === 'string' ? item.title : tpl.title,
      fighterCount: count,
      advancePfennigs: isFiniteNum(item.advancePfennigs) ? Math.max(0, item.advancePfennigs) : count * tpl.advancePerFighterPf,
      wagePerSeasonPfennigs: isFiniteNum(item.wagePerSeasonPfennigs) ? Math.max(0, item.wagePerSeasonPfennigs) : count * tpl.wagePerSeasonPerFighterPf,
      summary: typeof item.summary === 'string' ? item.summary : tpl.summary,
      hired: Boolean(item.hired),
    });
  }
  return out.length > 0 ? out : null;
}

export function normalizeMilitiaPreviousRoles(raw: unknown): Readonly<Record<string, VillagerRoleId>> {
  if (!isRecord(raw)) return {};
  const out: Record<string, VillagerRoleId> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(VILLAGER_ROLES, v)) {
      out[k] = v as VillagerRoleId;
    }
  }
  return out;
}

export function normalizeMilitiaIssuedGear(
  raw: unknown,
): Readonly<Record<string, { readonly weapon?: 'spear'; readonly shield?: 'roundShield' }>> {
  if (!isRecord(raw)) return {};
  const out: Record<string, { readonly weapon?: 'spear'; readonly shield?: 'roundShield' }> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!isRecord(v)) continue;
    const weapon = v.weapon === 'spear' ? ('spear' as const) : undefined;
    const shield = v.shield === 'roundShield' ? ('roundShield' as const) : undefined;
    if (weapon || shield) out[k] = { ...(weapon ? { weapon } : {}), ...(shield ? { shield } : {}) };
  }
  return out;
}
