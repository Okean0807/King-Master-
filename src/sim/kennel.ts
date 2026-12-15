import type { SquadStanceId } from '../data/armyConfig';
import { DOGS_CONFIG, DOG_NAMES, KENNEL_RULES, type DogTypeId } from '../data/dogsConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import { createAnimalRecord, getAnimalTraitBonuses, type AnimalRecord } from './animalBreeding';
import { appendEventLogs, round2 } from './economyHelpers';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';
import type { SquadState } from './squads';

export interface DogInstance {
  readonly id: string;
  readonly type: DogTypeId;
  readonly name: string;
  readonly squadId: string | null;
  readonly hungryDays: number;
}

export interface KennelActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export interface HuntingDogModifiers {
  readonly huntingDogCount: number;
  readonly speedMultiplier: number;
  readonly boarInjuryRiskMultiplier: number;
}

export interface WarDogSquadBonus {
  readonly warDogCount: number;
  readonly combatPowerBonus: number;
  readonly enemyMoralePenaltyPct: number;
  readonly wolfBonusPct: number;
}

export function getKennelCapacity(buildings: readonly BuildingInstance[]): number {
  let count = 0;
  for (const b of buildings) {
    if (b.typeId === 'kennel' && b.status === 'completed') count += 1;
  }
  return count * KENNEL_RULES.capacityPerKennel;
}

function nextDogId(dogs: readonly DogInstance[]): { id: string; ordinal: number } {
  let maxNum = 0;
  for (const d of dogs) {
    if (d.id.startsWith('dog-')) {
      const n = Number.parseInt(d.id.slice(4), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  const ordinal = maxNum + 1;
  return { id: `dog-${ordinal}`, ordinal };
}

function pickDogName(type: DogTypeId, ordinal: number): string {
  const pool = DOG_NAMES[type];
  const base = pool[(ordinal - 1) % pool.length];
  const cycle = Math.floor((ordinal - 1) / pool.length);
  return cycle > 0 ? `${base} ${cycle + 1}` : base;
}

export function buyDog(
  settlement: SettlementState,
  type: DogTypeId,
  dayNumber: number,
): KennelActionResult {
  const capacity = getKennelCapacity(settlement.buildings);
  if (capacity <= 0) return { ok: false, reason: 'Сначала постройте Псарню (Тир 2)', settlement };
  if (settlement.dogs.length >= capacity) {
    return { ok: false, reason: `Псарня заполнена (${settlement.dogs.length}/${capacity})`, settlement };
  }
  const cfg = DOGS_CONFIG[type];
  if (settlement.resources.pfennigs < cfg.pricePfennigs) {
    return { ok: false, reason: `Недостаточно пфеннигов (нужно ${cfg.pricePfennigs} пф.)`, settlement };
  }
  const { id, ordinal } = nextDogId(settlement.dogs);
  const dog: DogInstance = {
    id,
    type,
    name: pickDogName(type, ordinal),
    squadId: null,
    hungryDays: 0,
  };
  const log: SettlementEventLogEntry = {
    id: `dog-buy-${dayNumber}-${id}`,
    day: dayNumber,
    kind: 'trade',
    text: `Псарня: куплена ${cfg.name.toLowerCase()} «${dog.name}» (−${cfg.pricePfennigs} пф.).`,
  };
  const dogRec = createAnimalRecord(id, 'dog', ordinal % 2 === 0 ? 'female' : 'male', 'adult', dayNumber * 19 + ordinal, {
    dogRole: type, name: dog.name, squadId: null, trainingTarget: type,
  });
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - cfg.pricePfennigs) },
      dogs: [...settlement.dogs, dog],
      animals: [...(settlement.animals ?? []), dogRec],
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function releaseDog(
  settlement: SettlementState,
  dogId: string,
  dayNumber: number,
): KennelActionResult {
  const target = settlement.dogs.find((d) => d.id === dogId);
  if (!target) return { ok: false, reason: 'Собака не найдена', settlement };
  const log: SettlementEventLogEntry = {
    id: `dog-release-${dayNumber}-${dogId}`,
    day: dayNumber,
    kind: 'craft',
    text: `Псарня: пёс «${target.name}» отпущен из своры.`,
  };
  return {
    ok: true,
    settlement: {
      ...settlement,
      dogs: settlement.dogs.filter((d) => d.id !== dogId),
      animals: (settlement.animals ?? []).filter((a) => a.id !== dogId),
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    },
  };
}

export function assignWarDogToSquad(
  settlement: SettlementState,
  dogId: string,
  squadId: string | null,
): KennelActionResult {
  const target = settlement.dogs.find((d) => d.id === dogId);
  if (!target) return { ok: false, reason: 'Собака не найдена', settlement };
  if (target.type !== 'war') {
    return { ok: false, reason: 'В отряд можно приписать только боевого волкодава', settlement };
  }
  if (squadId !== null && !settlement.squads.some((s) => s.id === squadId)) {
    return { ok: false, reason: 'Отряд не найден', settlement };
  }
  return {
    ok: true,
    settlement: {
      ...settlement,
      dogs: settlement.dogs.map((d) => (d.id === dogId ? { ...d, squadId } : d)),
      animals: (settlement.animals ?? []).map((a) => (a.id === dogId ? { ...a, squadId } : a)),
    },
  };
}

export function getHuntingDogModifiers(dogs: readonly DogInstance[], animals?: readonly AnimalRecord[]): HuntingDogModifiers {
  const huntingDogCount = dogs.filter((d) => d.type === 'hunting').length;
  const trackerBonusPct = animals ? getAnimalTraitBonuses(animals).trackerCount * 25 : 0;
  const bonusPct = Math.min(
    KENNEL_RULES.huntingMaxSpeedBonusPct + 35,
    huntingDogCount * KENNEL_RULES.huntingSpeedBonusPct + trackerBonusPct,
  );
  return {
    huntingDogCount,
    speedMultiplier: round2(1 + bonusPct / 100),
    boarInjuryRiskMultiplier:
      huntingDogCount > 0 ? round2(1 - KENNEL_RULES.boarInjuryRiskReductionPct / 100) : 1,
  };
}

export function getSquadWarDogs(settlement: SettlementState, squadId: string): readonly DogInstance[] {
  return settlement.dogs.filter((d) => d.type === 'war' && d.squadId === squadId);
}

export function getWarDogSquadBonus(
  settlement: SettlementState,
  squadId: string,
  stance: SquadStanceId,
): WarDogSquadBonus {
  const warDogs = getSquadWarDogs(settlement, squadId);
  const warDogIds = new Set(warDogs.map((d) => d.id));
  const sqAnimals = (settlement.animals ?? []).filter((a) => warDogIds.has(a.id));
  const traits = getAnimalTraitBonuses(sqAnimals);
  const warDogCount = warDogs.length;
  const perDog =
    KENNEL_RULES.warDogBaseCombatPower + (stance === 'charge' ? KENNEL_RULES.warDogChargeBonusPower : 0);
  return {
    warDogCount,
    combatPowerBonus: warDogCount * perDog,
    enemyMoralePenaltyPct: warDogCount * KENNEL_RULES.warDogEnemyMoralePenaltyPct + traits.fierceCount * 15,
    wolfBonusPct: warDogCount > 0 ? KENNEL_RULES.warDogWolfBonusPct + traits.wolfhoundCount * 100 : 0,
  };
}

export function stepKennelDaily(
  dogs: readonly DogInstance[],
  resources: ResourceInventory,
  dayNumber: number,
): { readonly dogs: readonly DogInstance[]; readonly meatConsumedKg: number; readonly logs: readonly SettlementEventLogEntry[] } {
  if (dogs.length === 0) return { dogs, meatConsumedKg: 0, logs: [] };
  let meatConsumedKg = 0;
  let hungryCount = 0;

  const nextDogs = dogs.map((dog) => {
    let need = DOGS_CONFIG[dog.type].meatPerDayKg;
    for (const foodId of KENNEL_RULES.foodOrder) {
      if (need <= 0) break;
      const avail = resources[foodId];
      if (avail <= 0) continue;
      const eaten = round2(Math.min(avail, need));
      resources[foodId] = round2(Math.max(0, avail - eaten));
      meatConsumedKg = round2(meatConsumedKg + eaten);
      need = round2(Math.max(0, need - eaten));
    }
    const fed = need <= 0.01;
    if (!fed) hungryCount += 1;
    return { ...dog, hungryDays: fed ? 0 : dog.hungryDays + 1 };
  });

  const logs: SettlementEventLogEntry[] = [];
  if (hungryCount > 0 && dayNumber % 3 === 0) {
    logs.push({
      id: `dogs-hungry-${dayNumber}`,
      day: dayNumber,
      kind: 'warning',
      text: `Псарня: не хватает мяса/субпродуктов для собак (${hungryCount} шт. голодают).`,
    });
  }
  return { dogs: nextDogs, meatConsumedKg, logs };
}

export function addDevKennelDogsState(
  settlement: SettlementState,
  dayNumber: number,
): { readonly settlement: SettlementState; readonly addedCount: number; readonly reason?: string } {
  const capacity = getKennelCapacity(settlement.buildings);
  if (capacity <= 0) return { settlement, addedCount: 0, reason: 'Сначала постройте Псарню (Тир 2)' };
  const freeSlots = Math.max(0, capacity - settlement.dogs.length);
  if (freeSlots <= 0) {
    return { settlement, addedCount: 0, reason: `Псарня заполнена (${settlement.dogs.length}/${capacity})` };
  }
  const template: readonly DogTypeId[] = ['hunting', 'hunting', 'war', 'war'];
  const nextDogs = [...settlement.dogs];
  const nextAnimals = [...(settlement.animals ?? [])];
  let addedCount = 0;
  for (const type of template) {
    if (addedCount >= freeSlots) break;
    const { id, ordinal } = nextDogId(nextDogs);
    const name = pickDogName(type, ordinal);
    const squadId = type === 'war' ? 'squad-1' : null;
    nextDogs.push({ id, type, name, squadId, hungryDays: 0 });
    nextAnimals.push(createAnimalRecord(id, 'dog', ordinal % 2 === 0 ? 'female' : 'male', 'adult', dayNumber + ordinal, { dogRole: type, name, squadId, trainingTarget: type }));
    addedCount += 1;
  }
  const log: SettlementEventLogEntry = {
    id: `dev-dogs-${dayNumber}-${nextDogs.length}`,
    day: dayNumber,
    kind: 'craft',
    text: `[DEV] Псарня: добавлено +${addedCount} собак (охотн. и боев., всего ${nextDogs.length}/${capacity}).`,
  };
  return {
    addedCount,
    settlement: { ...settlement, dogs: nextDogs, animals: nextAnimals, eventLog: appendEventLogs(settlement.eventLog, [log]) },
  };
}

export function normalizeDogs(raw: unknown, squads: readonly SquadState[]): readonly DogInstance[] {
  if (!Array.isArray(raw)) return [];
  const validSquads = new Set(squads.map((s) => s.id));
  const out: DogInstance[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
    const r = item as Record<string, unknown>;
    const type: DogTypeId = r.type === 'war' ? 'war' : 'hunting';
    const id = typeof r.id === 'string' && r.id ? r.id : `dog-${i + 1}`;
    const name = typeof r.name === 'string' && r.name ? r.name : pickDogName(type, i + 1);
    const squadId =
      type === 'war' && typeof r.squadId === 'string' && validSquads.has(r.squadId) ? r.squadId : null;
    const hungryDays =
      typeof r.hungryDays === 'number' && Number.isFinite(r.hungryDays) ? Math.max(0, Math.floor(r.hungryDays)) : 0;
    out.push({ id, type, name, squadId, hungryDays });
  }
  return out;
}
