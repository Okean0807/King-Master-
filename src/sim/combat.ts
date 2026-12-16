import { COMBAT_RULES } from '../data/raidsConfig';
import { getSquadAvailableAbility, resolveZeroHpSurvival, triggerSquadCombatAbility } from './combatAbilities';
import { getCultureWarhorseMult } from './cultureModifiers';
import { shouldDeserterFleeCombat } from './deserters';
import { getAnimalTraitBonuses } from './animalBreeding';
import { getSquadWarDogs } from './kennel';
import type { WorldMap } from './mapGen';
import type { ActiveRaidState, RaidEnemy, RaidProjectile } from './raids';
import type { BuildingInstance, SettlementState } from './settlement';
import { getPfalzDefenseBonus } from './pfalzSeat';
import { getSacrificeMoraleBonus } from './religion';
import { hasCombatBrotherhood } from './relationships';
import { getSquadMembers, isOnMilitaryDuty, selectBestBannerBearer, type SquadState } from './squads';
import { isPointPassable } from './villagerMovement';
import type { Villager } from './villagers';
import {
  computeFighterCombatProfile,
  finalizeRaidBattle,
  getFortificationMaxHp,
  resolveRaidAutoBattle,
  type FighterCombatProfile,
} from './combatAuto';

export { computeFighterCombatProfile, getFortificationMaxHp, resolveRaidAutoBattle, type FighterCombatProfile };

function detRoll(seed: number): number {
  const x = Math.sin(seed * 91.3458 + 14.13) * 47453.5453;
  return x - Math.floor(x);
}

type Mut<T> = { -readonly [K in keyof T]: T[K] };

export function stepActiveRaidCombat(
  map: WorldMap,
  settlement: SettlementState,
  dtSimSec: number,
  dayNumber: number,
): { readonly settlement: SettlementState; readonly battleEnded: boolean } {
  const raid = settlement.activeRaid;
  if (!raid || raid.phase !== 'battle' || dtSimSec <= 0) {
    return { settlement, battleEnded: false };
  }

  const againstWolves = raid.type === 'wolves';
  const garrisonTowerType = new Map<string, 'watchtower' | 'bergfried'>();
  for (const [bId, ids] of Object.entries(settlement.watchtowerGarrisons)) {
    const b = settlement.buildings.find((item) => item.id === bId);
    const tType = b?.typeId === 'bergfried' ? 'bergfried' : 'watchtower';
    for (const id of ids) garrisonTowerType.set(id, tType);
  }
  const garrisonIds = new Set(garrisonTowerType.keys());
  const squadById = new Map<string, SquadState>(settlement.squads.map((s) => [s.id, s]));
  const speicher = settlement.buildings.find((b) => b.typeId === 'speicher' && b.status === 'completed');
  const villageGoal = speicher
    ? { x: speicher.x + speicher.width * 0.5, y: speicher.y + speicher.height * 0.5 }
    : { x: map.landmarks.clearingCenter.x + 0.5, y: map.landmarks.clearingCenter.y + 0.5 };

  let nextVillagers: Mut<Villager>[] = settlement.villagers.map((v) => ({ ...v }));
  const villagerById = new Map(nextVillagers.map((v) => [v.id, v]));
  let nextBuildings: Mut<BuildingInstance>[] = settlement.buildings.map((b) => ({ ...b }));
  let nextSquads: SquadState[] = settlement.squads.map((sq) => ({ ...sq }));
  let nextEnemies: Mut<RaidEnemy>[] = raid.enemies.map((e) => ({ ...e }));
  const nextProjectiles: RaidProjectile[] = raid.projectiles
    .map((p) => ({ ...p, progress: p.progress + dtSimSec * 3.4 }))
    .filter((p) => p.progress < 1);
  let enemyMorale = raid.enemyMorale;
  let lootedPfennigs = raid.lootedPfennigs;
  let lootedGrainKg = raid.lootedGrainKg;
  const deadIds = new Set<string>();
  const woundedIds = new Set<string>();
  const fledIds = new Set<string>();
  const seedBase = Math.floor((raid.elapsedSec + dtSimSec) * 100) + dayNumber * 37;

  // 1. Update fallen banners pickup timers (2s pickup by nearest living member)
  nextSquads = nextSquads.map((sq) => {
    const members = nextVillagers.filter((v) => v.squadId === sq.id && v.health > 0 && isOnMilitaryDuty(settlement, v));
    if (sq.droppedBannerPos && members.length > 0) {
      const nextTimer = Math.max(0, (sq.bannerPickupTimer ?? COMBAT_RULES.bannerPickupSeconds) - dtSimSec);
      if (nextTimer <= 0) {
        const bearer = selectBestBannerBearer(members);
        return { ...sq, bannerBearerId: bearer?.id ?? null, droppedBannerPos: null, bannerPickupTimer: 0, bannerMoralePenalty: 0 };
      }
      return { ...sq, bannerPickupTimer: nextTimer };
    }
    if (!sq.bannerBearerId && members.length > 0) {
      return { ...sq, bannerBearerId: selectBestBannerBearer(members)?.id ?? null };
    }
    return sq;
  });

  // 1b. Tick squad ability cooldowns & AI auto-cast in critical combat moments
  nextSquads = nextSquads.map((sq) => {
    const cd = Math.max(0, (sq.abilityCooldownSec ?? 0) - dtSimSec);
    const activeTimer = Math.max(0, (sq.activeAbilityTimerSec ?? 0) - dtSimSec);
    return { ...sq, abilityCooldownSec: cd, activeAbilityTimerSec: activeTimer, activeAbilityId: activeTimer > 0 ? sq.activeAbilityId : null };
  });
  for (const sq of nextSquads) {
    if ((sq.abilityCooldownSec ?? 0) > 0 || nextEnemies.length === 0) continue;
    const members = getSquadMembers({ ...settlement, villagers: nextVillagers, squads: nextSquads }, sq.id);
    const ab = getSquadAvailableAbility(members, sq.bannerBearerId);
    if (!ab) continue;
    const avgMood = members.reduce((s, m) => s + m.needs.mood, 0) / Math.max(1, members.length);
    const closeEnemy = nextEnemies.some((e) => e.hp > 0 && members.some((m) => Math.hypot(e.x - m.x, e.y - m.y) <= (ab === 'arrow_volley' ? 9 : 4.2)));
    if ((ab === 'war_cry' && (avgMood < 68 || closeEnemy)) || ((ab === 'shield_bash' || ab === 'arrow_volley') && closeEnemy)) {
      const triggered = triggerSquadCombatAbility({ ...settlement, villagers: nextVillagers, squads: nextSquads, activeRaid: { ...raid, enemies: nextEnemies, enemyMorale } }, sq.id, dayNumber);
      if (triggered.ok && triggered.settlement.activeRaid) {
        nextSquads = [...triggered.settlement.squads];
        nextEnemies = triggered.settlement.activeRaid.enemies.map((e) => ({ ...e }));
        nextVillagers = triggered.settlement.villagers.map((v) => ({ ...v }));
        enemyMorale = triggered.settlement.activeRaid.enemyMorale;
      }
    }
  }

  // 2. Defenders & Watchtower archers attack enemies
  const animalBonuses = getAnimalTraitBonuses(settlement.animals);
  const totalWarDogs = settlement.dogs.filter((d) => d.type === 'war').length;
  const isDeserterRaid = raid.type === 'deserters';
  if ((totalWarDogs > 0 || animalBonuses.fierceCount > 0) && nextEnemies.length > 0) {
    enemyMorale = Math.max(0, enemyMorale - (totalWarDogs + animalBonuses.fierceCount * 0.75) * COMBAT_RULES.warDogMoraleDrainPerSec * dtSimSec * (isDeserterRaid ? 0.85 : 0.45));
  }
  const hasPlayerLosses = raid.playerDeadNames.length > 0 || raid.playerWoundedNames.length > 0;

  for (let i = 0; i < nextVillagers.length; i += 1) {
    const v = nextVillagers[i];
    if (v.health <= 0) continue;
    const towerType = garrisonTowerType.get(v.id);
    if (!towerType && !isOnMilitaryDuty(settlement, v)) continue;
    const sq = v.squadId ? squadById.get(v.squadId) : null;
    if (!towerType && shouldDeserterFleeCombat(v, sq?.bannerMoralePenalty ?? 0, hasPlayerLosses)) {
      fledIds.add(v.id);
      const dx = villageGoal.x - v.x;
      const dy = villageGoal.y - v.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.5) { v.x += (dx / dist) * Math.min(dist, 2.8 * dtSimSec); v.y += (dy / dist) * Math.min(dist, 2.8 * dtSimSec); }
      continue;
    }
    const dogs = sq ? getSquadWarDogs(settlement, sq.id).length : 0;
    const sqMembers = sq ? nextVillagers.filter((m) => m.squadId === sq.id && m.health > 0) : [];
    const bro = sq ? hasCombatBrotherhood(v, sqMembers, settlement.relationships) : false;
    const prof = computeFighterCombatProfile(v, sq?.stance ?? 'shieldwall', towerType ?? false, dogs, againstWolves, bro, settlement.culture, getSacrificeMoraleBonus(settlement, dayNumber));
    let nearest: Mut<RaidEnemy> | null = null;
    let nearestDist = Infinity;
    for (const e of nextEnemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - v.x, e.y - v.y);
      if (d < nearestDist) { nearestDist = d; nearest = e; }
    }
    if (!nearest || nearestDist > prof.range) continue;

    const volleyBoost = prof.isRanged && sq?.activeAbilityId === 'arrow_volley' && (sq.activeAbilityTimerSec ?? 0) > 0 ? 1.85 : 1;
    const mountBoost = !prof.isRanged && (v.role === 'retainer' || v.estate === 'edeling') ? 1 + Math.min(0.45, animalBonuses.warhorsePower * getCultureWarhorseMult(settlement.culture) * 0.015) : 1;
    const effectiveDef = Math.max(0, nearest.defense * (1 - prof.armorPenBonus));
    const shieldBreakMult = !prof.isRanged && nearest.defense >= 4 ? 1 + prof.shieldBreakerBonus : 1;
    const dps = (prof.attack * 1.15 * volleyBoost * shieldBreakMult * mountBoost) / Math.max(1, effectiveDef * 0.25 + 1);
    const prevHp = nearest.hp;
    nearest.hp = Math.max(0, nearest.hp - dps * dtSimSec);
    if (prof.enemyIntimidate > 0) enemyMorale = Math.max(0, enemyMorale - prof.enemyIntimidate * dtSimSec * 0.35);
    if (prof.isRanged && detRoll(seedBase + i * 13) < dtSimSec * 1.1 * volleyBoost) {
      nextProjectiles.push({
        id: `p-f-${seedBase}-${i}`,
        fromX: v.x, fromY: v.y, toX: nearest.x, toY: nearest.y, progress: 0,
        color: volleyBoost > 1 ? '#ffe394' : '#f2d38a', isEnemy: false,
      });
    }
    if (prevHp > 0 && nearest.hp <= 0) {
      nextVillagers[i].killsCount = (nextVillagers[i].killsCount ?? 0) + 1;
      if (nearest.isLeader) enemyMorale = Math.max(0, enemyMorale - 22);
    }
  }

  // 3. Enemies move, attack fortifications or defenders, or rout
  const casualtiesRatio = 1 - nextEnemies.filter((e) => e.hp > 0).length / Math.max(1, raid.initialEnemyCount);
  const casualtyThreshold = isDeserterRaid ? 0.2 : COMBAT_RULES.casualtyMoraleThreshold;
  if (casualtiesRatio >= casualtyThreshold) {
    enemyMorale = Math.max(0, enemyMorale - dtSimSec * (isDeserterRaid ? 12.5 : 7.5));
  }
  const shouldRout = enemyMorale < COMBAT_RULES.routMoraleThreshold;

  for (let i = 0; i < nextEnemies.length; i += 1) {
    const e = nextEnemies[i];
    if (e.hp <= 0) continue;
    e.routing = e.routing || shouldRout;
    e.attackCooldown = Math.max(0, e.attackCooldown - dtSimSec);

    if (e.routing) {
      const dx = raid.spawnPoint.x - e.x;
      const dy = raid.spawnPoint.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.35) {
        const step = Math.min(dist, e.speed * 1.2 * dtSimSec);
        e.x += (dx / dist) * step;
        e.y += (dy / dist) * step;
        e.facing = dx >= 0 ? 1 : -1;
      }
      continue;
    }

    let targetV: Mut<Villager> | null = null;
    let targetDist = Infinity;
    for (const v of nextVillagers) {
      if (v.health <= 0 || v.isIndoors) continue;
      if (!isOnMilitaryDuty(settlement, v) && !garrisonIds.has(v.id)) continue;
      const d = Math.hypot(v.x - e.x, v.y - e.y);
      if (d < targetDist) { targetDist = d; targetV = v; }
    }

    const wall = nextBuildings.find(
      (b) => b.status === 'completed' && (b.typeId === 'palisade' || b.typeId === 'gate' || b.typeId === 'stone_wall') &&
        (b.hp ?? getFortificationMaxHp(b.typeId)) > 0 &&
        Math.hypot(b.x + b.width * 0.5 - e.x, b.y + b.height * 0.5 - e.y) <= 1.75,
    );

    if (wall && (!targetV || targetDist > e.range)) {
      if (e.attackCooldown <= 0) {
        const maxHp = wall.maxHp ?? getFortificationMaxHp(wall.typeId);
        const curHp = wall.hp ?? maxHp;
        wall.maxHp = maxHp;
        wall.hp = Math.max(0, curHp - e.attack * 1.4);
        e.attackCooldown = e.attackIntervalSec;
      }
      continue;
    }

    if (targetV && targetDist <= e.range) {
      if (e.attackCooldown <= 0) {
        const sq = targetV.squadId ? squadById.get(targetV.squadId) : null;
        const sqMembers = sq ? nextVillagers.filter((m) => m.squadId === sq.id && m.health > 0) : [];
        const bro = sq ? hasCombatBrotherhood(targetV, sqMembers, settlement.relationships) : false;
        const prof = computeFighterCombatProfile(targetV, sq?.stance ?? 'shieldwall', garrisonTowerType.get(targetV.id) ?? false, 0, againstWolves, bro);
        const blocked = detRoll(seedBase + i * 29) < prof.blockChance;
        if (!blocked) {
          const isCrit = detRoll(seedBase + i * 47) < 0.18;
          const critMult = isCrit ? 1 + 0.8 * (1 - prof.critReduction) : 1;
          const pfalzDefMult = 1 - getPfalzDefenseBonus(settlement);
          const dmg = Math.max(2, (e.attack * critMult - prof.defense * 0.45) * prof.incomingDamageMult * pfalzDefMult);
          targetV.health = Math.max(0, targetV.health - dmg);
          woundedIds.add(targetV.id);
          if (targetV.health <= 0) {
            const surv = resolveZeroHpSurvival(targetV, dayNumber, seedBase + i * 17);
            if (surv.survived) {
              Object.assign(targetV, surv.villager);
            } else {
              deadIds.add(targetV.id);
            }
            if (!surv.survived && sq && sq.bannerBearerId === targetV.id) {
              const penalty = prof.steadfast ? 0 : COMBAT_RULES.bannerFallMoralePenalty;
              nextSquads = nextSquads.map((s) =>
                s.id === sq.id
                  ? { ...s, bannerBearerId: null, droppedBannerPos: { x: targetV.x, y: targetV.y }, bannerPickupTimer: COMBAT_RULES.bannerPickupSeconds, bannerMoralePenalty: penalty }
                  : s,
              );
            }
          }
        }
        if (e.isRanged) {
          nextProjectiles.push({
            id: `p-e-${seedBase}-${i}`,
            fromX: e.x, fromY: e.y, toX: targetV.x, toY: targetV.y, progress: 0,
            color: '#e66c58', isEnemy: true,
          });
        }
        e.attackCooldown = e.attackIntervalSec;
      }
    } else {
      const dest = targetV ? { x: targetV.x, y: targetV.y } : villageGoal;
      const dx = dest.x - e.x;
      const dy = dest.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.4) {
        const step = Math.min(dist, e.speed * dtSimSec);
        const nx = e.x + (dx / dist) * step;
        const ny = e.y + (dy / dist) * step;
        if (isPointPassable(map, nextBuildings.filter((b) => (b.hp ?? 1) > 0), nx, ny)) {
          e.x = nx;
          e.y = ny;
        }
        e.facing = dx >= 0 ? 1 : -1;
      } else if (!targetV && !e.isWolf) {
        lootedPfennigs = Math.min(Math.round(settlement.resources.pfennigs * 0.35), lootedPfennigs + 6);
        lootedGrainKg = Math.min(Math.round(settlement.resources.grain * 0.25), lootedGrainKg + 8);
        e.routing = true;
      }
    }
  }

  nextBuildings = nextBuildings.filter((b) => b.hp === undefined || b.hp > 0);
  const aliveEnemies = nextEnemies.filter((e) => e.hp > 0);
  const routedEscaped = aliveEnemies.filter((e) => e.routing && Math.hypot(e.x - raid.spawnPoint.x, e.y - raid.spawnPoint.y) < 1.8).length;
  const activeRemaining = aliveEnemies.filter((e) => !(e.routing && Math.hypot(e.x - raid.spawnPoint.x, e.y - raid.spawnPoint.y) < 1.8));
  const livingDefenders = nextVillagers.filter((v) => v.health > 0 && (isOnMilitaryDuty(settlement, v) || garrisonIds.has(v.id))).length;

  const nextRaid: ActiveRaidState = {
    ...raid,
    enemies: activeRemaining,
    enemyMorale: Math.round(enemyMorale),
    projectiles: nextProjectiles,
    elapsedSec: raid.elapsedSec + dtSimSec,
    lootedPfennigs,
    lootedGrainKg,
    playerDeadNames: [...raid.playerDeadNames, ...Array.from(deadIds).map((id) => villagerById.get(id)?.name ?? '')].filter(Boolean),
    playerWoundedNames: [...raid.playerWoundedNames, ...Array.from(woundedIds).map((id) => villagerById.get(id)?.name ?? '')].filter(Boolean),
  };

  if (activeRemaining.length === 0 || (livingDefenders === 0 && (lootedPfennigs > 0 || raid.elapsedSec > 18))) {
    const victory = activeRemaining.length === 0 && lootedPfennigs === 0;
    const defeated = Math.max(0, raid.initialEnemyCount - routedEscaped);
    const finalized = finalizeRaidBattle(
      { ...settlement, villagers: nextVillagers, buildings: nextBuildings, squads: nextSquads },
      nextRaid,
      'manual',
      victory ? 'victory' : 'defeat',
      dayNumber,
      defeated,
      routedEscaped,
      deadIds,
      woundedIds,
      [
        `Бой на локальной карте длился ${Math.max(1, Math.round(nextRaid.elapsedSec))} сек.`,
        `Повержено врагов: ${defeated}, обратилось в бегство: ${routedEscaped}.`,
      ],
      fledIds,
    );
    return { settlement: finalized, battleEnded: true };
  }

  return {
    settlement: { ...settlement, villagers: nextVillagers, buildings: nextBuildings, squads: nextSquads, activeRaid: nextRaid },
    battleEnded: false,
  };
}
