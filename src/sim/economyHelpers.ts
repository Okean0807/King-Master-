import { PREY_SPECIES, PRODUCTION_RULES, type PreyCarcassConfig } from '../data/recipesConfig';
import { ECONOMY_RULES, type ResourceInventory } from '../data/resourcesConfig';
import { SOCIAL_RULES } from '../data/socialConfig';
import { applyFeastSocialBonus } from './relationships';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';

export interface FeastResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function hasCompletedBuilding(
  buildings: readonly BuildingInstance[],
  typeId: BuildingInstance['typeId'],
): boolean {
  return buildings.some((b) => b.status === 'completed' && b.typeId === typeId);
}

export function selectDeterministicPrey(seed: number): PreyCarcassConfig {
  let totalWeight = 0;
  for (const s of PREY_SPECIES) totalWeight += s.weight;
  const roll = Math.abs((seed * 2654435761) >>> 0) % totalWeight;
  let acc = 0;
  for (const s of PREY_SPECIES) {
    acc += s.weight;
    if (roll < acc) return s;
  }
  return PREY_SPECIES[0];
}

export function butcherCarcass(
  resources: ResourceInventory,
  prey: PreyCarcassConfig,
): void {
  resources.hides = round2(resources.hides + prey.hides);
  resources.furs = round2(resources.furs + prey.furs);
  resources.meatFresh = round2(resources.meatFresh + prey.meatFreshKg);
  resources.offal = round2(resources.offal + prey.offalKg);
  resources.bones = round2(resources.bones + prey.bonesKg);
}

export function appendEventLogs(
  existing: readonly SettlementEventLogEntry[],
  added: readonly SettlementEventLogEntry[],
): readonly SettlementEventLogEntry[] {
  if (added.length === 0) return existing;
  return [...added.slice().reverse(), ...existing].slice(0, 18);
}

function consumeFeastFood(
  state: SettlementState,
  foodCostKg: number,
): ResourceInventory | null {
  let totalAvail = 0;
  for (const foodId of ECONOMY_RULES.foodConsumptionOrder) {
    const stock = state.resources[foodId];
    totalAvail +=
      foodId === 'grain' && state.seedReserveLocked
        ? Math.max(0, stock - state.seedReserveKg)
        : stock;
  }
  if (totalAvail < foodCostKg) return null;

  const nextRes: ResourceInventory = { ...state.resources };
  let rem = foodCostKg;
  for (const foodId of ECONOMY_RULES.foodConsumptionOrder) {
    if (rem <= 0) break;
    const stock = nextRes[foodId];
    const avail =
      foodId === 'grain' && state.seedReserveLocked
        ? Math.max(0, stock - state.seedReserveKg)
        : stock;
    if (avail <= 0) continue;
    const take = Math.min(avail, rem);
    nextRes[foodId] = round2(stock - take);
    rem = round2(rem - take);
  }
  return nextRes;
}

export function holdHearthFeast(
  state: SettlementState,
  currentTotalDay: number,
): FeastResult {
  if (!hasCompletedBuilding(state.buildings, 'hearth_shrine')) {
    return { ok: false, reason: 'Нет достроенного Общего очага', settlement: state };
  }
  const rules = PRODUCTION_RULES.feast;
  if (state.lastFeastDay !== null && currentTotalDay - state.lastFeastDay < rules.cooldownDays) {
    const wait = rules.cooldownDays - (currentTotalDay - state.lastFeastDay);
    return { ok: false, reason: `Пир доступен через ${wait} дн.`, settlement: state };
  }
  const nextRes = consumeFeastFood(state, rules.foodCostKg);
  if (!nextRes) {
    return { ok: false, reason: `Нужно минимум ${rules.foodCostKg} кг еды`, settlement: state };
  }

  const nextVillagers = state.villagers.map((v) => ({
    ...v,
    needs: { ...v.needs, mood: Math.min(100, v.needs.mood + rules.moodBonus) },
  }));
  const entry: SettlementEventLogEntry = {
    id: `feast-${currentTotalDay}`,
    day: currentTotalDay,
    kind: 'feast',
    text: `Пир у общего очага: −${rules.foodCostKg} кг еды, +${rules.moodBonus} Настроя всем жителям`,
  };
  const nextSettlement = applyFeastSocialBonus({
    ...state,
    resources: nextRes,
    villagers: nextVillagers,
    lastFeastDay: currentTotalDay,
    eventLog: appendEventLogs(state.eventLog, [entry]),
  }, SOCIAL_RULES.hearthFeastRelationGain, currentTotalDay);
  return { ok: true, settlement: nextSettlement };
}

export function holdMeadHallGreatFeast(
  state: SettlementState,
  currentTotalDay: number,
): FeastResult {
  if (!hasCompletedBuilding(state.buildings, 'mead_hall')) {
    return { ok: false, reason: 'Нет достроенного Медового зала', settlement: state };
  }
  const rules = PRODUCTION_RULES.greatFeast;
  if (state.lastGreatFeastDay !== null && currentTotalDay - state.lastGreatFeastDay < rules.cooldownDays) {
    const wait = rules.cooldownDays - (currentTotalDay - state.lastGreatFeastDay);
    return { ok: false, reason: `Великий пир доступен через ${wait} дн.`, settlement: state };
  }
  const nextRes = consumeFeastFood(state, rules.foodCostKg);
  if (!nextRes) {
    return { ok: false, reason: `Нужно минимум ${rules.foodCostKg} кг еды`, settlement: state };
  }

  const nextVillagers = state.villagers.map((v) => ({
    ...v,
    needs: { ...v.needs, mood: Math.min(100, v.needs.mood + rules.moodBonus) },
  }));
  const entry: SettlementEventLogEntry = {
    id: `great-feast-${currentTotalDay}`,
    day: currentTotalDay,
    kind: 'feast',
    text: `Великий пир в Медовом зале: −${rules.foodCostKg} кг еды, +${rules.moodBonus} Настроя всей общине!`,
  };
  const nextSettlement = applyFeastSocialBonus({
    ...state,
    resources: nextRes,
    villagers: nextVillagers,
    lastGreatFeastDay: currentTotalDay,
    eventLog: appendEventLogs(state.eventLog, [entry]),
  }, SOCIAL_RULES.greatFeastRelationGain, currentTotalDay);
  return { ok: true, settlement: nextSettlement };
}
