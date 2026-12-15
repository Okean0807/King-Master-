import type { EquipmentItemId, VillagerEquipment } from '../data/equipmentConfig';
import { SAXONY_NODES, SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { DESERTER_STIGMA_RULES, type PerkId } from '../data/traitsPerksConfig';
import { APPEARANCE_PALETTES, SAXON_MALE_NAMES } from '../data/villagersConfig';
import { createVillagerIdentityBundle, hasPerk, hashIdentitySeed } from './characterProgression';
import { appendEventLogs } from './economyHelpers';
import type { WorldMap } from './mapGen';
import { nextVillagerOrdinal } from './progression';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';
import { computeNodeDistance, type WorldMapState } from './worldTick';

export function hasDeserterStigma(v: Villager): boolean {
  return hasPerk(v, 'deserter');
}

export function getVillagerUpkeepMultiplier(v: Villager): number {
  return hasDeserterStigma(v) ? DESERTER_STIGMA_RULES.upkeepMultiplier : 1;
}

export function getEffectiveCombatMorale(v: Villager, bannerPenalty = 0): number {
  const stigmaPenalty = hasDeserterStigma(v) ? DESERTER_STIGMA_RULES.combatMoralePenalty : 0;
  return Math.max(0, Math.round(v.needs.mood - stigmaPenalty - bannerPenalty));
}

export function shouldDeserterFleeCombat(
  v: Villager,
  bannerPenalty: number,
  hasCasualtiesOrWounded: boolean,
): boolean {
  if (!hasDeserterStigma(v)) return false;
  if (!hasCasualtiesOrWounded && v.health >= 65) return false;
  return getEffectiveCombatMorale(v, bannerPenalty) < 45;
}

export function recordDeserterBattleVictories(
  villagers: readonly Villager[],
  participantIds: ReadonlySet<string>,
  fledIds: ReadonlySet<string>,
  dayNumber: number,
): { readonly villagers: readonly Villager[]; readonly logs: readonly SettlementEventLogEntry[] } {
  const logs: SettlementEventLogEntry[] = [];
  let changed = false;
  const nextVillagers = villagers.map((v) => {
    if (!hasDeserterStigma(v) || !participantIds.has(v.id)) return v;
    if (fledIds.has(v.id)) return v;
    changed = true;
    const wins = (v.deserterWinsWithoutFlee ?? 0) + 1;
    if (wins >= DESERTER_STIGMA_RULES.victoriesToRedeem) {
      const nextPerks = (v.perks ?? []).filter((p) => p !== 'deserter');
      const nick = DESERTER_STIGMA_RULES.redeemedNickname;
      logs.push({
        id: `deserter-redeem-${dayNumber}-${v.id}`,
        day: dayNumber,
        kind: 'feast',
        text: `${v.name} выстоял в 3 победных боях без бегства: клеймо «Дезертир» снято, присвоено прозвище «${nick}»!`,
      });
      return {
        ...v,
        perks: nextPerks,
        deserterWinsWithoutFlee: wins,
        nickname: nick,
        biography: [
          ...(v.biography ?? []).slice(-6),
          `День ${dayNumber}: смыл клеймо дезертира в 3 победах и получил прозвище «${nick}».`,
        ],
      };
    }
    return { ...v, deserterWinsWithoutFlee: wins };
  });
  return { villagers: changed ? nextVillagers : villagers, logs };
}

export function evaluateDeserterDailyFlight(
  v: Villager,
  unpaidWages: boolean,
  dayNumber: number,
  forcedRoll?: number,
): boolean {
  if (!hasDeserterStigma(v)) return false;
  const atRisk = v.needs.mood < DESERTER_STIGMA_RULES.lowMoodDesertionThreshold || unpaidWages;
  if (!atRisk) return false;
  const roll = forcedRoll ?? (hashIdentitySeed(`${v.id}:deserter-flight:${dayNumber}`) % 1000) / 1000;
  return roll < DESERTER_STIGMA_RULES.dailyDesertionChance;
}

export function stepDeserterFlightDaily(
  settlement: SettlementState,
  dayNumber: number,
  retainerWagesUnpaid = false,
  forcedRoll?: number,
): SettlementState {
  if (settlement.villagers.length <= 1) return settlement;
  const kept: Villager[] = [];
  const fledNames: string[] = [];
  for (const v of settlement.villagers) {
    const unpaid =
      (v.isMercenary && settlement.mercenaryUnpaidDays > 0) ||
      (!v.isMercenary && v.role === 'retainer' && retainerWagesUnpaid);
    if (kept.length + (settlement.villagers.length - kept.length - fledNames.length) > 1 && evaluateDeserterDailyFlight(v, unpaid, dayNumber, forcedRoll)) {
      fledNames.push(v.name);
      continue;
    }
    kept.push(v);
  }
  if (fledNames.length === 0) return settlement;
  const synced = reassignHomesAndSyncOccupants(kept, settlement.buildings);
  const logs: SettlementEventLogEntry[] = fledNames.map((name, i) => ({
    id: `deserter-fled-${dayNumber}-${i}`,
    day: dayNumber,
    kind: 'warning',
    text: `${name} (клеймо «Дезертир») дезертировал из-за низкого настроя или задержки жалованья!`,
  }));
  return {
    ...settlement,
    population: synced.villagers.length,
    villagers: synced.villagers,
    buildings: synced.buildings,
    eventLog: appendEventLogs(settlement.eventLog, logs),
  };
}

export interface WarringNeighborInfo {
  readonly id: string;
  readonly name: string;
  readonly distance: number;
}

export function findWarringNeighborNode(settlement: SettlementState): WarringNeighborInfo | null {
  const wm = settlement.worldMap;
  if (!wm) return null;
  const activeExpTargets = new Set(wm.agents.filter((a) => a.type === 'expedition').map((a) => a.targetNodeId));
  let best: WarringNeighborInfo | null = null;
  for (const cfg of SAXONY_NODES) {
    if (cfg.id === 'player_capital' || cfg.kind === 'bandit_camp') continue;
    const node = wm.nodes[cfg.id];
    if (!node || node.vassalized || node.hasAlliance) continue;
    const dist = computeNodeDistance('player_capital', cfg.id, wm);
    if (dist > 760) continue;
    const isWarring = node.relations <= -15 || activeExpTargets.has(cfg.id);
    if (!isWarring) continue;
    if (!best || dist < best.distance) best = { id: cfg.id, name: cfg.name, distance: dist };
  }
  return best;
}

export function findNearestNeighborCountNode(worldMap?: WorldMapState): WarringNeighborInfo | null {
  if (!worldMap) return null;
  let best: WarringNeighborInfo | null = null;
  for (const cfg of SAXONY_NODES) {
    if (cfg.id === 'player_capital' || cfg.kind === 'bandit_camp') continue;
    const dist = computeNodeDistance('player_capital', cfg.id, worldMap);
    if (!best || dist < best.distance) best = { id: cfg.id, name: cfg.name, distance: dist };
  }
  return best;
}

export interface DeserterWaveCheckResult {
  readonly outcome: 'none' | 'marauder_raid' | 'gate_event';
  readonly nextDeserterWaveDay: number;
  readonly neighbor: WarringNeighborInfo | null;
}

export function evaluateDeserterWaveArrival(
  settlement: SettlementState,
  dayNumber: number,
  seed: number,
  forced?: { readonly arrivalRoll?: number; readonly variantRoll?: number },
): DeserterWaveCheckResult {
  const dueDay = settlement.worldMap?.nextDeserterWaveDay ?? 12;
  if (dayNumber < dueDay || settlement.activeRaid || settlement.activeEvent || settlement.villagers.length === 0) {
    return { outcome: 'none', nextDeserterWaveDay: dueDay, neighbor: null };
  }
  const span = DESERTER_STIGMA_RULES.waveIntervalMaxDays - DESERTER_STIGMA_RULES.waveIntervalMinDays + 1;
  const nextDue = dayNumber + DESERTER_STIGMA_RULES.waveIntervalMinDays + (hashIdentitySeed(`dw-int:${dayNumber}:${seed}`) % span);
  const neighbor = findWarringNeighborNode(settlement);
  if (!neighbor) return { outcome: 'none', nextDeserterWaveDay: nextDue, neighbor: null };

  const arrivalRoll = forced?.arrivalRoll ?? (hashIdentitySeed(`dw-arr:${dayNumber}:${seed}`) % 1000) / 1000;
  if (arrivalRoll >= DESERTER_STIGMA_RULES.waveArrivalChance) {
    return { outcome: 'none', nextDeserterWaveDay: nextDue, neighbor };
  }
  const variantRoll = forced?.variantRoll ?? (hashIdentitySeed(`dw-var:${dayNumber}:${seed}`) % 1000) / 1000;
  return {
    outcome: variantRoll < 0.5 ? 'marauder_raid' : 'gate_event',
    nextDeserterWaveDay: nextDue,
    neighbor,
  };
}

export function createRecruitedDeserters(
  map: WorldMap,
  settlement: SettlementState,
  dayNumber: number,
): readonly Villager[] {
  const h0 = hashIdentitySeed(`des-band:${dayNumber}:${settlement.villagers.length}`);
  const count = 2 + (h0 % 2); // 2-3 fighters
  const startOrd = nextVillagerOrdinal(settlement.villagers);
  const anchor = map.landmarks.roadCenter;
  const gearPresets: readonly VillagerEquipment[] = [
    { weapon: 'spear', shield: 'roundShield', armor: 'gambeson', helmet: null },
    { weapon: 'sax', shield: 'roundShield', armor: null, helmet: null },
    { weapon: 'bow', shield: null, armor: null, helmet: null },
  ];
  const squadId = settlement.squads.some((s) => s.id === 'squad-1') ? 'squad-1' : settlement.squads[0]?.id ?? null;
  const added: Villager[] = [];
  for (let i = 0; i < count; i += 1) {
    const ord = startOrd + i;
    const h = hashIdentitySeed(`des-v:${dayNumber}:${ord}`);
    const id = `villager-${ord}`;
    const combatSkill = 4 + (h % 3); // 4..6
    const baseSkills = { farming: 1, craft: 1 + (h % 2), hunting: 2 + (h % 2), smithing: 1, combat: combatSkill };
    const baseAppearance = {
      skinTone: APPEARANCE_PALETTES.skinTones[ord % APPEARANCE_PALETTES.skinTones.length],
      hairColor: APPEARANCE_PALETTES.hairColors[ord % APPEARANCE_PALETTES.hairColors.length],
      tunicColor: '#5b392e',
      cloakColor: '#4a2b24',
      headgear: 'none' as const,
      headgearColor: '#4c3e32',
      hasBeard: true,
      beardStyle: (ord % 3) as 0 | 1 | 2,
    };
    const identity = createVillagerIdentityBundle(id, 'male', 'friling', 'retainer', baseSkills, baseAppearance, false);
    const perks: readonly PerkId[] = ['deserter'];
    const clampedCombat = Math.max(4, Math.min(6, identity.skills.combat));
    const x = Math.max(2, Math.min(map.width - 3, anchor.x + (i % 2) * 0.9));
    const y = Math.max(2, Math.min(map.height - 3, anchor.y + Math.floor(i / 2) * 0.9));
    added.push({
      id,
      name: SAXON_MALE_NAMES[(ord + i * 3) % SAXON_MALE_NAMES.length],
      gender: 'male',
      age: 24 + (h % 13),
      estate: 'friling',
      role: 'retainer',
      hasWarmClothes: gearPresets[i % gearPresets.length].armor === 'gambeson',
      homeId: null,
      homeSlot: 0,
      traits: ['hardy'],
      needs: { hunger: 72, warmth: 75, energy: 78, mood: 64 },
      ...identity,
      skills: { ...identity.skills, combat: clampedCombat },
      perks,
      deserterWinsWithoutFlee: 0,
      biography: [
        ...identity.biography,
        `День ${dayNumber}: бежал с чужой распри и поступил на службу с клеймом «Дезертир».`,
      ],
      x, y, targetX: x, targetY: y, facing: 1, walkPhase: ord * 0.4,
      activity: 'idle', activityLabel: 'Дезертир на службе', targetBuildingId: null, isIndoors: false,
      health: 95,
      equipment: gearPresets[i % gearPresets.length],
      lowMoodDays: 0, squadId, isMercenary: false, mercenaryOrigin: null, mercenaryWagePerSeason: 0,
    });
  }
  return added;
}

export function resolveDeserterBandChoice(
  map: WorldMap,
  settlement: SettlementState,
  choiceId: 'accept_deserters' | 'disarm_deserters' | 'handover_deserters',
  dayNumber: number,
  forcedDisarmRoll?: number,
): {
  readonly villagers: readonly Villager[];
  readonly equipmentStock: SettlementState['equipmentStock'];
  readonly worldMap: SettlementState['worldMap'];
  readonly prestigeDelta: number;
  readonly nobilityDelta: number;
  readonly spawnDeserterRaid: boolean;
  readonly summary: string;
} {
  if (choiceId === 'accept_deserters') {
    const added = createRecruitedDeserters(map, settlement, dayNumber);
    return {
      villagers: [...settlement.villagers, ...added],
      equipmentStock: settlement.equipmentStock,
      worldMap: settlement.worldMap,
      prestigeDelta: -5,
      nobilityDelta: 0,
      spawnDeserterRaid: false,
      summary: `Приняты ${added.length} беглых бойца (${added.map((v) => v.name).join(', ')}) с клеймом «Дезертир» (−5 Престижа).`,
    };
  }
  if (choiceId === 'disarm_deserters') {
    const roll = forcedDisarmRoll ?? (hashIdentitySeed(`disarm:${dayNumber}:${settlement.villagers.length}`) % 100) / 100;
    if (roll < 0.35) {
      return {
        villagers: settlement.villagers,
        equipmentStock: settlement.equipmentStock,
        worldMap: settlement.worldMap,
        prestigeDelta: 0,
        nobilityDelta: 0,
        spawnDeserterRaid: true,
        summary: 'Дезертиры отказались сложить оружие — у ворот вспыхнула стычка!',
      };
    }
    const pool: readonly EquipmentItemId[] = ['spear', 'sax', 'roundShield', 'gambeson'];
    const lootCount = 1 + (hashIdentitySeed(`disarm-loot:${dayNumber}`) % 2); // 1-2
    const nextStock = { ...settlement.equipmentStock };
    const picked: EquipmentItemId[] = [];
    for (let i = 0; i < lootCount; i += 1) {
      const item = pool[(dayNumber + i) % pool.length];
      nextStock[item] = (nextStock[item] ?? 0) + 1;
      picked.push(item);
    }
    return {
      villagers: settlement.villagers,
      equipmentStock: nextStock,
      worldMap: settlement.worldMap,
      prestigeDelta: 0,
      nobilityDelta: 0,
      spawnDeserterRaid: false,
      summary: `Дезертиры разоружены и прогнаны: в оружейную добавлено ${picked.length} ед. снаряжения.`,
    };
  }
  const neighbor = findNearestNeighborCountNode(settlement.worldMap);
  let nextWorldMap = settlement.worldMap;
  if (neighbor && nextWorldMap && nextWorldMap.nodes[neighbor.id]) {
    const targetNode = nextWorldMap.nodes[neighbor.id];
    nextWorldMap = {
      ...nextWorldMap,
      nodes: {
        ...nextWorldMap.nodes,
        [neighbor.id]: { ...targetNode, relations: Math.min(100, targetNode.relations + 10) },
      },
    };
  }
  const countName = neighbor ? SAXONY_NODE_BY_ID[neighbor.id]?.name ?? neighbor.name : 'соседний граф';
  return {
    villagers: settlement.villagers,
    equipmentStock: settlement.equipmentStock,
    worldMap: nextWorldMap,
    prestigeDelta: 10,
    nobilityDelta: 10,
    spawnDeserterRaid: false,
    summary: `Дезертиры выданы сеньору (${countName}): +10 Престижа, +10 отношений с соседним графом.`,
  };
}
