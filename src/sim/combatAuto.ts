import type { CultureId } from '../data/culturesConfig';
import type { SquadStanceId } from '../data/armyConfig';
import type { EquipmentItemId } from '../data/equipmentConfig';
import { COMBAT_RULES, RAIDS_CONFIG } from '../data/raidsConfig';
import { SOCIAL_RULES } from '../data/socialConfig';
import { TIER4_RULES } from '../data/tier4BuildingsConfig';
import { getPerkCombatModifiers, getVillagerInjuryMultipliers } from './combatAbilities';
import { getCultureRaidLootMult, getCultureShieldwallBlockBonus, getCultureWarhorseMult, getCultureWeaponAttackMult } from './cultureModifiers';
import { recordDeserterBattleVictories, shouldDeserterFleeCombat } from './deserters';
import { appendEventLogs, round2 } from './economyHelpers';
import { returnVillagerEquipmentToStock } from './estates';
import { hasRareGeneticTrait } from './genetics';
import { recordClanBatchEvents } from './geneticsRegistry';
import { getAnimalTraitBonuses } from './animalBreeding';
import { getSquadWarDogs } from './kennel';
import type { ActiveRaidState, BattleReport } from './raids';
import { getSacrificeMoraleBonus } from './religion';
import { applyDeathSocialGrief, hasCombatBrotherhood } from './relationships';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';
import { isOnMilitaryDuty, syncSquadBannerBearers } from './squads';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';
import { getWatchtowerEffects } from './watchtower';
import { capturePrisonersFromBattle } from './prisonersDeep';
import { applyRaidOutcomeVassalEffect } from './vassalPlayer';

export interface FighterCombatProfile {
  readonly attack: number;
  readonly defense: number;
  readonly range: number;
  readonly isRanged: boolean;
  readonly blockChance: number;
  readonly critReduction: number;
  readonly incomingDamageMult: number;
  readonly armorPenBonus: number;
  readonly shieldBreakerBonus: number;
  readonly steadfast: boolean;
  readonly enemyIntimidate: number;
  readonly moralePenalty: number;
  readonly moraleBonus: number;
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
  brotherhoodActive = false,
  culture: CultureId = 'saxon',
  extraMoraleBonus = 0,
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
  if (brotherhoodActive) defense *= SOCIAL_RULES.brotherhoodDefenseMult;

  const isInTower = Boolean(inWatchtower);
  const isBergfried = inWatchtower === 'bergfried';
  const isRanged = eq.weapon === 'bow' || isInTower;
  const perkMod = getPerkCombatModifiers(v, stance, isRanged);
  const injMod = getVillagerInjuryMultipliers(v);
  const geneticAtkMult = !isRanged && hasRareGeneticTrait(v.genes, 'bogatyr') ? 1.15 : isRanged && hasRareGeneticTrait(v.genes, 'sharp_eye') ? 1.15 : 1;
  attack = Math.max(1, attack * perkMod.attackMult * geneticAtkMult * getCultureWeaponAttackMult(culture, eq.weapon) * (isRanged ? injMod.rangedMult : injMod.meleeMult));
  const baseRange = isRanged ? COMBAT_RULES.watchtowerRangeBase : 1.35;
  const rangeBonus = isBergfried ? TIER4_RULES.bergfried.rangeBonus : COMBAT_RULES.watchtowerRangeBonus;
  const dmgRed = isBergfried ? TIER4_RULES.bergfried.incomingDamageReduction : COMBAT_RULES.watchtowerIncomingDamageReduction;
  const range = isInTower ? baseRange * (1 + rangeBonus) : baseRange;
  const baseBlock = eq.shield === 'roundShield' ? COMBAT_RULES.shieldBlockChance : 0;
  const blockChance = Math.min(0.85, baseBlock + perkMod.blockBonus + getCultureShieldwallBlockBonus(culture, stance));
  const critReduction = eq.helmet === 'helmet' ? COMBAT_RULES.helmetCritReduction : 0;
  const incomingDamageMult = isInTower ? 1 - dmgRed : 1;
  return {
    attack, defense, range, isRanged, blockChance, critReduction, incomingDamageMult,
    armorPenBonus: perkMod.armorPenBonus,
    shieldBreakerBonus: perkMod.shieldBreakerBonus,
    steadfast: perkMod.steadfast,
    enemyIntimidate: injMod.enemyIntimidate,
    moralePenalty: perkMod.moralePenalty,
    moraleBonus: (brotherhoodActive ? SOCIAL_RULES.brotherhoodMoraleBonus : 0) + extraMoraleBonus,
  };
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
  fledIds: ReadonlySet<string> = new Set(),
): SettlementState {
  const cfg = RAIDS_CONFIG[raid.type];
  let nextStock = { ...settlement.equipmentStock };
  const nextResources = { ...settlement.resources };
  const deadNames: string[] = [...raid.playerDeadNames];
  const woundedNames: string[] = [...raid.playerWoundedNames];

  const deadVillagers: Villager[] = [];
  const survivors: Villager[] = [];
  for (const v of settlement.villagers) {
    if (deadIds.has(v.id)) {
      deadNames.push(v.name);
      deadVillagers.push(v);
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
    const lootMult = getCultureRaidLootMult(settlement.culture);
    lootPfennigs = Math.round(enemiesDefeated * cfg.pfennigsPerEnemy * lootMult);
    lootHides = Math.round(enemiesDefeated * cfg.hidesPerEnemy * lootMult);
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

  const garrisonIdsEnd = new Set(Object.values(settlement.watchtowerGarrisons).flat());
  const participantIds = new Set(
    survivors.filter((v) => isOnMilitaryDuty(settlement, v) || garrisonIdsEnd.has(v.id)).map((v) => v.id),
  );
  const redeemed = outcome === 'victory'
    ? recordDeserterBattleVictories(survivors, participantIds, fledIds, dayNumber)
    : { villagers: survivors, logs: [] };
  const syncedHousing = reassignHomesAndSyncOccupants(redeemed.villagers, settlement.buildings);
  const cleanedSquads = settlement.squads.map((sq) => ({
    ...sq,
    droppedBannerPos: null,
    bannerPickupTimer: 0,
    bannerMoralePenalty: 0,
    abilityCooldownSec: 0,
    activeAbilityId: null,
    activeAbilityTimerSec: 0,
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

  let afterBattle = syncSquadBannerBearers({
    ...settlement, population: syncedHousing.villagers.length, villagers: syncedHousing.villagers, buildings: syncedHousing.buildings,
    resources: nextResources, equipmentStock: nextStock, squads: cleanedSquads, activeRaid: null, lastBattleReport: report,
    stats: { ...settlement.stats, deathsCount: settlement.stats.deathsCount + deadIds.size, raidsRepelled: (settlement.stats.raidsRepelled ?? 0) + (outcome === 'victory' ? 1 : 0) },
    eventLog: appendEventLogs(settlement.eventLog, [log, ...redeemed.logs]),
  });
  if (prisonersCount > 0) {
    const faction = raid.type === 'danes' ? 'danes' : 'bandits';
    const cap = Array.from({ length: prisonersCount }, () => ({ combatSkill: 3, isNoble: false, routed: true }));
    afterBattle = capturePrisonersFromBattle(afterBattle, cap, faction, cfg.title, dayNumber, dayNumber * 13).settlement;
  }
  afterBattle = applyRaidOutcomeVassalEffect(afterBattle, raid.type, outcome, afterBattle.villagers.some((v) => isOnMilitaryDuty(afterBattle, v)), dayNumber);
  if (deadVillagers.length === 0) return afterBattle;
  const withChronicle = recordClanBatchEvents(
    afterBattle,
    deadVillagers.map((dv) => ({
      villager: dv,
      line: `День ${dayNumber}: ${dv.name} пал в бою (${cfg.title}).`,
      deathInfo: { dayNumber, cause: `Пал в бою (${cfg.title})` },
    })),
  );
  return applyDeathSocialGrief(withChronicle, deadVillagers, dayNumber);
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

  const membersBySquad = new Map<string, Villager[]>();
  for (const v of defenders) {
    if (!v.squadId) continue;
    const list = membersBySquad.get(v.squadId) ?? [];
    list.push(v);
    membersBySquad.set(v.squadId, list);
  }
  let rangedPlayerPower = wt.garrisonedArchers * 15 * (1 + wt.garrisonRangeBonusPct / 100);
  for (const v of defenders) {
    const sq = v.squadId ? squadById.get(v.squadId) : null;
    const bro = sq ? hasCombatBrotherhood(v, membersBySquad.get(sq.id) ?? [], settlement.relationships) : false;
    if (v.equipment.weapon === 'bow') {
      rangedPlayerPower += computeFighterCombatProfile(v, sq?.stance ?? 'volley', garrisonIds.has(v.id), 0, againstWolves, bro, settlement.culture).attack;
    }
  }
  const enemyArchers = raid.enemies.filter((e) => e.isRanged).length;
  const phase1Kills = Math.min(Math.floor(raid.enemies.length * 0.45), Math.floor(rangedPlayerPower / 24));
  const phase1Text = `1. Обстрел: стрелки и башни (${wt.garrisonedArchers} гарн.) сняли ${phase1Kills} врагов; ответный обстрел (${enemyArchers} лучн.).`;

  const animalBonuses = getAnimalTraitBonuses(settlement.animals);
  const chargeBoost = settlement.squads.some((s) => s.stance === 'charge') ? 1.25 : 1;
  const dogTraitMult = againstWolves && animalBonuses.wolfhoundCount > 0 ? 1.5 : 1;
  let playerMelee =
    fortScore * 4.5 +
    totalWarDogs * COMBAT_RULES.warDogBaseAttack * (againstWolves ? COMBAT_RULES.warDogWolfMultiplier : 1.15) * dogTraitMult +
    animalBonuses.warhorsePower * getCultureWarhorseMult(settlement.culture) * chargeBoost;
  let playerDefense = fortScore * 3 + animalBonuses.warhorseCount * 4;
  const fledIds = new Set<string>();
  const sacrificeBonus = getSacrificeMoraleBonus(settlement, dayNumber);
  for (const v of defenders) {
    const sq = v.squadId ? squadById.get(v.squadId) : null;
    const dogs = sq ? getSquadWarDogs(settlement, sq.id).length : 0;
    const bro = sq ? hasCombatBrotherhood(v, membersBySquad.get(sq.id) ?? [], settlement.relationships) : false;
    const prof = computeFighterCombatProfile(v, sq?.stance ?? 'shieldwall', garrisonIds.has(v.id), dogs, againstWolves, bro, settlement.culture, sacrificeBonus);
    const deserterFled = shouldDeserterFleeCombat(v, (sq?.bannerMoralePenalty ?? 0) - prof.moraleBonus, true);
    if (deserterFled) fledIds.add(v.id);
    const netMorale = prof.moraleBonus - prof.moralePenalty;
    const moraleFactor = deserterFled ? 0.55 : netMorale > 0 ? 1.05 : netMorale < 0 ? 0.88 : 1;
    playerMelee += prof.attack * (1 + prof.blockChance * 0.35) * moraleFactor;
    playerDefense += prof.defense * (1 + prof.critReduction * 0.25) * moraleFactor;
  }
  const remainingAfterVolley = Math.max(1, raid.enemies.length - phase1Kills);
  const avgEnemyAtk = raid.enemies.reduce((s, e) => s + e.attack, 0) / Math.max(1, raid.enemies.length);
  const avgEnemyDef = raid.enemies.reduce((s, e) => s + e.defense, 0) / Math.max(1, raid.enemies.length);
  const enemyMoraleFactor = (raid.type === 'deserters' ? 0.78 : 1) * Math.max(0.75, 1 - animalBonuses.fierceCount * 0.08);
  const enemyForce = remainingAfterVolley * (avgEnemyAtk + avgEnemyDef * 0.65) * enemyMoraleFactor;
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
  const casualtyPool = defenders.filter((v) => !garrisonIds.has(v.id) && !fledIds.has(v.id));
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
    fledIds,
  );
  return { ok: true, settlement: next };
}
