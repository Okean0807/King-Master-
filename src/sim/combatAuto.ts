import type { SquadStanceId } from '../data/armyConfig';
import type { EquipmentItemId } from '../data/equipmentConfig';
import { COMBAT_RULES, RAIDS_CONFIG } from '../data/raidsConfig';
import { TIER4_RULES } from '../data/tier4BuildingsConfig';
import { appendEventLogs, round2 } from './economyHelpers';
import { returnVillagerEquipmentToStock } from './estates';
import { getSquadWarDogs } from './kennel';
import type { ActiveRaidState, BattleReport } from './raids';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';
import { isOnMilitaryDuty, syncSquadBannerBearers } from './squads';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';
import { getWatchtowerEffects } from './watchtower';

export interface FighterCombatProfile {
  readonly attack: number;
  readonly defense: number;
  readonly range: number;
  readonly isRanged: boolean;
  readonly blockChance: number;
  readonly critReduction: number;
  readonly incomingDamageMult: number;
}

export function getFortificationMaxHp(typeId: BuildingInstance['typeId']): number {
  if (typeId === 'palisade') return COMBAT_RULES.fortificationMaxHp.palisade;
  if (typeId === 'gate') return COMBAT_RULES.fortificationMaxHp.gate;
  if (typeId === 'stone_wall') return COMBAT_RULES.fortificationMaxHp.stone_wall;
  if (typeId === 'bergfried') return COMBAT_RULES.fortificationMaxHp.bergfried;
  return 0;
}

export function computeFighterCombatProfile(
  v: Villager,
  stance: SquadStanceId,
  inWatchtower: boolean | 'watchtower' | 'bergfried',
  warDogCount: number,
  againstWolves: boolean,
): FighterCombatProfile {
  const eq = v.equipment;
  const weaponAtkMap: Readonly<Record<string, number>> = COMBAT_RULES.weaponAttack;
  const armorDefMap: Readonly<Record<string, number>> = COMBAT_RULES.armorDefense;
  let attack = (weaponAtkMap[eq.weapon ?? 'none'] ?? COMBAT_RULES.weaponAttack.none) + v.skills.combat * 1.1;
  if (againstWolves && eq.weapon === 'spear') attack *= COMBAT_RULES.spearVsWolfMultiplier;
  if (stance === 'charge') attack *= 1.25;
  else if (stance === 'shieldwall') attack *= 0.92;
  else if (stance === 'volley' && eq.weapon === 'bow') attack *= 1.3;
  if (warDogCount > 0) {
    const dogPerFighter = Math.min(2, warDogCount * 0.45);
    const dogMult = (againstWolves ? COMBAT_RULES.warDogWolfMultiplier : 1) * (stance === 'charge' ? COMBAT_RULES.warDogChargeMultiplier : 1);
    attack += dogPerFighter * COMBAT_RULES.warDogBaseAttack * 0.45 * dogMult;
  }

  let defense = (armorDefMap[eq.armor ?? 'none'] ?? COMBAT_RULES.armorDefense.none) + v.skills.combat * 0.45;
  if (stance === 'shieldwall') defense += 6;
  else if (stance === 'charge') defense = Math.max(1, defense - 2);

  const isInTower = Boolean(inWatchtower);
  const isBergfried = inWatchtower === 'bergfried';
  const isRanged = eq.weapon === 'bow' || isInTower;
  const baseRange = isRanged ? COMBAT_RULES.watchtowerRangeBase : 1.35;
  const rangeBonus = isBergfried ? TIER4_RULES.bergfried.rangeBonus : COMBAT_RULES.watchtowerRangeBonus;
  const dmgRed = isBergfried ? TIER4_RULES.bergfried.incomingDamageReduction : COMBAT_RULES.watchtowerIncomingDamageReduction;
  const range = isInTower ? baseRange * (1 + rangeBonus) : baseRange;
  const blockChance = eq.shield === 'roundShield' ? COMBAT_RULES.shieldBlockChance : 0;
  const critReduction = eq.helmet === 'helmet' ? COMBAT_RULES.helmetCritReduction : 0;
  const incomingDamageMult = isInTower ? 1 - dmgRed : 1;
  return { attack, defense, range, isRanged, blockChance, critReduction, incomingDamageMult };
}

export function finalizeRaidBattle(
  settlement: SettlementState,
  raid: ActiveRaidState,
  mode: 'manual' | 'auto',
  outcome: 'victory' | 'defeat',
  dayNumber: number,
  enemiesDefeated: number,
  enemiesRouted: number,
  deadIds: ReadonlySet<string>,
  woundedIds: ReadonlySet<string>,
  phases: readonly string[],
): SettlementState {
  const cfg = RAIDS_CONFIG[raid.type];
  let nextStock = { ...settlement.equipmentStock };
  const nextResources = { ...settlement.resources };
  const deadNames: string[] = [...raid.playerDeadNames];
  const woundedNames: string[] = [...raid.playerWoundedNames];

  const survivors: Villager[] = [];
  for (const v of settlement.villagers) {
    if (deadIds.has(v.id)) {
      deadNames.push(v.name);
      nextStock = returnVillagerEquipmentToStock(nextStock, v);
      continue;
    }
    if (woundedIds.has(v.id)) {
      woundedNames.push(v.name);
      survivors.push({ ...v, health: Math.max(45, Math.round(v.health)), injuredDays: COMBAT_RULES.injuredDaysOnWound });
      continue;
    }
    survivors.push(v);
  }

  let lootPfennigs = 0;
  let lootHides = 0;
  const lootEquipment: EquipmentItemId[] = [];
  let prisonersCount = 0;

  if (outcome === 'victory') {
    lootPfennigs = enemiesDefeated * cfg.pfennigsPerEnemy;
    lootHides = enemiesDefeated * cfg.hidesPerEnemy;
    nextResources.pfennigs = round2(nextResources.pfennigs + lootPfennigs);
    nextResources.hides = Math.round(nextResources.hides + lootHides);
    if (cfg.lootEquipmentPool.length > 0 && enemiesDefeated >= 2) {
      const drops = Math.min(3, Math.floor(enemiesDefeated / 3) + 1);
      for (let i = 0; i < drops; i += 1) {
        const item = cfg.lootEquipmentPool[(dayNumber + i) % cfg.lootEquipmentPool.length];
        nextStock[item] = (nextStock[item] ?? 0) + 1;
        lootEquipment.push(item);
      }
    }
    if (cfg.canCapturePrisoners && enemiesDefeated + enemiesRouted >= 2) {
      prisonersCount = Math.max(1, Math.min(4, Math.floor((enemiesDefeated + enemiesRouted) / 3)));
    }
  } else {
    nextResources.pfennigs = round2(Math.max(0, nextResources.pfennigs - raid.lootedPfennigs));
    nextResources.grain = round2(Math.max(0, nextResources.grain - raid.lootedGrainKg));
  }

  const syncedHousing = reassignHomesAndSyncOccupants(survivors, settlement.buildings);
  const cleanedSquads = settlement.squads.map((sq) => ({
    ...sq,
    droppedBannerPos: null,
    bannerPickupTimer: 0,
    bannerMoralePenalty: 0,
  }));
  const report: BattleReport = {
    raidId: raid.id,
    type: raid.type,
    mode,
    outcome,
    day: dayNumber,
    enemiesTotal: raid.initialEnemyCount,
    enemiesDefeated,
    enemiesRouted,
    playerDeadNames: Array.from(new Set(deadNames)),
    playerWoundedNames: Array.from(new Set(woundedNames)),
    lootPfennigs,
    lootHides,
    lootEquipment,
    lostPfennigs: outcome === 'defeat' ? raid.lootedPfennigs : 0,
    lostGrainKg: outcome === 'defeat' ? raid.lootedGrainKg : 0,
    prisonersCount,
    prisonersResolved: prisonersCount === 0,
    phases,
  };
  const log: SettlementEventLogEntry = {
    id: `battle-end-${dayNumber}-${raid.id}`,
    day: dayNumber,
    kind: outcome === 'victory' ? 'feast' : 'warning',
    text:
      outcome === 'victory'
        ? `Победа над «${cfg.title}» (${enemiesDefeated} повержено, ${enemiesRouted} бежало).`
        : `Поражение в набеге «${cfg.title}» (потеряно ${raid.lootedPfennigs} пф., ${raid.lootedGrainKg} кг зерна).`,
  };

  return syncSquadBannerBearers({
    ...settlement,
    population: syncedHousing.villagers.length,
    villagers: syncedHousing.villagers,
    buildings: syncedHousing.buildings,
    resources: nextResources,
    equipmentStock: nextStock,
    squads: cleanedSquads,
    activeRaid: null,
    lastBattleReport: report,
    stats: { ...settlement.stats, deathsCount: settlement.stats.deathsCount + deadIds.size },
    eventLog: appendEventLogs(settlement.eventLog, [log]),
  });
}

export function resolveRaidAutoBattle(
  settlement: SettlementState,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const raid = settlement.activeRaid;
  if (!raid) return { ok: false, reason: 'Нет активного набега', settlement };

  const againstWolves = raid.type === 'wolves';
  const wt = getWatchtowerEffects(settlement);
  const garrisonIds = new Set(Object.values(settlement.watchtowerGarrisons).flat());
  const squadById = new Map(settlement.squads.map((s) => [s.id, s]));
  const defenders = settlement.villagers.filter((v) => isOnMilitaryDuty(settlement, v) || garrisonIds.has(v.id));
  const palisadeCount = settlement.buildings.filter((b) => b.status === 'completed' && (b.typeId === 'palisade' || b.typeId === 'gate')).length;
  const stoneWallCount = settlement.buildings.filter((b) => b.status === 'completed' && b.typeId === 'stone_wall').length;
  const fortScore = palisadeCount + stoneWallCount * 4 + wt.completedBergfrieds * 6;
  const totalWarDogs = settlement.dogs.filter((d) => d.type === 'war').length;

  let rangedPlayerPower = wt.garrisonedArchers * 15 * (1 + wt.garrisonRangeBonusPct / 100);
  for (const v of defenders) {
    const sq = v.squadId ? squadById.get(v.squadId) : null;
    if (v.equipment.weapon === 'bow') {
      rangedPlayerPower += computeFighterCombatProfile(v, sq?.stance ?? 'volley', garrisonIds.has(v.id), 0, againstWolves).attack;
    }
  }
  const enemyArchers = raid.enemies.filter((e) => e.isRanged).length;
  const phase1Kills = Math.min(Math.floor(raid.enemies.length * 0.45), Math.floor(rangedPlayerPower / 24));
  const phase1Text = `1. Обстрел: стрелки и башни (${wt.garrisonedArchers} гарн.) сняли ${phase1Kills} врагов; ответный обстрел (${enemyArchers} лучн.).`;

  let playerMelee = fortScore * 4.5 + totalWarDogs * COMBAT_RULES.warDogBaseAttack * (againstWolves ? COMBAT_RULES.warDogWolfMultiplier : 1.15);
  let playerDefense = fortScore * 3;
  for (const v of defenders) {
    const sq = v.squadId ? squadById.get(v.squadId) : null;
    const dogs = sq ? getSquadWarDogs(settlement, sq.id).length : 0;
    const prof = computeFighterCombatProfile(v, sq?.stance ?? 'shieldwall', garrisonIds.has(v.id), dogs, againstWolves);
    playerMelee += prof.attack * (1 + prof.blockChance * 0.35);
    playerDefense += prof.defense * (1 + prof.critReduction * 0.25);
  }
  const remainingAfterVolley = Math.max(1, raid.enemies.length - phase1Kills);
  const avgEnemyAtk = raid.enemies.reduce((s, e) => s + e.attack, 0) / Math.max(1, raid.enemies.length);
  const avgEnemyDef = raid.enemies.reduce((s, e) => s + e.defense, 0) / Math.max(1, raid.enemies.length);
  const enemyForce = remainingAfterVolley * (avgEnemyAtk + avgEnemyDef * 0.65);
  const playerForce = playerMelee + playerDefense * 0.65 + rangedPlayerPower * 0.35;
  const ratio = playerForce / Math.max(1, enemyForce);
  const victory = defenders.length > 0 && ratio >= 0.85;

  const phase2Text = victory
    ? `2. Сшибка: строй, броня и укрепления (${palisadeCount} секц., ${totalWarDogs} псов) переломили натиск врага (перевес ${ratio.toFixed(2)}×).`
    : `2. Сшибка: враг прорвал оборону (соотношение сил ${ratio.toFixed(2)}×).`;

  const enemiesDefeated = victory
    ? Math.max(phase1Kills + 1, Math.min(raid.enemies.length, Math.round(raid.enemies.length * Math.min(0.82, 0.45 + ratio * 0.2))))
    : Math.min(raid.enemies.length - 1, Math.max(phase1Kills, Math.floor(raid.enemies.length * ratio * 0.45)));
  const enemiesRouted = victory ? Math.max(0, raid.enemies.length - enemiesDefeated) : 0;
  const phase3Text = victory
    ? `3. Мораль: боевой дух врага рухнул (<15%) — ${enemiesRouted} бежали с поля боя.`
    : `3. Мораль: защитники отступили, налётчики ушли с добычей.`;

  const deadIds = new Set<string>();
  const woundedIds = new Set<string>();
  const casualtyPool = defenders.filter((v) => !garrisonIds.has(v.id));
  const woundCount = Math.min(casualtyPool.length, Math.max(victory && ratio > 1.8 ? 0 : 1, Math.round(casualtyPool.length * (victory ? Math.max(0.08, 0.35 / Math.max(0.8, ratio)) : 0.45))));
  const deathCount = victory && ratio >= 1.35 ? 0 : Math.min(Math.max(0, casualtyPool.length - 1), Math.floor(woundCount * (victory ? 0.25 : 0.4)));
  for (let i = 0; i < casualtyPool.length; i += 1) {
    if (i < deathCount) deadIds.add(casualtyPool[i].id);
    else if (i < deathCount + woundCount) woundedIds.add(casualtyPool[i].id);
  }

  const lootedPf = victory ? 0 : Math.min(Math.round(settlement.resources.pfennigs * 0.3), raid.enemies.length * 14);
  const lootedGrain = victory ? 0 : Math.min(Math.round(settlement.resources.grain * 0.25), raid.enemies.length * 18);
  const next = finalizeRaidBattle(
    settlement,
    { ...raid, lootedPfennigs: lootedPf, lootedGrainKg: lootedGrain },
    'auto',
    victory ? 'victory' : 'defeat',
    dayNumber,
    enemiesDefeated,
    enemiesRouted,
    deadIds,
    woundedIds,
    [phase1Text, phase2Text, phase3Text],
  );
  return { ok: true, settlement: next };
}
