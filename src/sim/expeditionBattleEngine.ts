import { CAVALRY_COMBAT_RULES, EXPEDITION_BATTLE_MAP } from '../data/expeditionBattleConfig';
import { computeCavalryChargeEffect } from './cavalryCombat';
import type { BattleUnit, ExpeditionBattleState } from './expeditionBattle';

type MutUnit = { -readonly [K in keyof BattleUnit]: BattleUnit[K] };

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function stepExpeditionBattle(
  battle: ExpeditionBattleState,
  dtSec: number,
): ExpeditionBattleState {
  if (battle.paused || battle.outcome !== 'ongoing' || dtSec <= 0) return battle;

  const dt = Math.min(0.1, dtSec);
  const w = EXPEDITION_BATTLE_MAP.width;
  const units: MutUnit[] = battle.units.map((u) => ({ ...u }));
  const logs = [...battle.log];
  const abilityActiveSec = Math.max(0, battle.abilityActiveSec - dt);
  const abilityCooldownSec = Math.max(0, battle.abilityCooldownSec - dt);

  for (const u of units) {
    if (u.status === 'down' || u.status === 'fled') continue;
    u.attackCd = Math.max(0, u.attackCd - dt);

    // Check rout threshold
    if (u.status === 'active' && u.morale <= 15) {
      u.status = 'routed';
      logs.unshift(`${u.name} обратился в бегство!`);
    }

    // Routed units flee toward their home edge
    if (u.status === 'routed') {
      const fleeX = u.side === 'player' ? 0 : w - 1;
      const dir = fleeX > u.x ? 1 : -1;
      const speed = (u.isMounted ? 5.2 : 3.4) * dt;
      u.x = clamp(u.x + dir * speed, 0, w - 1);
      if ((u.side === 'player' && u.x <= 0.6) || (u.side === 'enemy' && u.x >= w - 1.6)) {
        u.status = 'fled';
      }
      continue;
    }

    const targets = units.filter((t) => t.side !== u.side && t.status === 'active');
    if (targets.length === 0) continue;

    let nearest = targets[0];
    let nearestDist = Math.hypot(nearest.x - u.x, nearest.y - u.y);
    for (let i = 1; i < targets.length; i += 1) {
      const d = Math.hypot(targets[i].x - u.x, targets[i].y - u.y);
      if (d < nearestDist) {
        nearest = targets[i];
        nearestDist = d;
      }
    }

    const stance = u.side === 'player' ? battle.playerStance : 'shieldwall';
    const rally = u.side === 'player' ? battle.playerRallyPoint : null;
    const goalX = stance === 'retreat' ? 0.5 : rally && nearestDist > u.range + 2 ? rally.x : nearest.x;
    const goalY = stance === 'retreat' ? u.y : rally && nearestDist > u.range + 2 ? rally.y : nearest.y;
    const goalDist = Math.hypot(goalX - u.x, goalY - u.y);

    if (nearestDist > u.range || stance === 'retreat') {
      const baseSpeed = stance === 'charge' ? 3.8 : 2.8;
      const cavMult = u.isMounted ? (1 + CAVALRY_COMBAT_RULES.baseSpeedBonus + (u.hasSwiftMount ? CAVALRY_COMBAT_RULES.swiftTraitSpeedBonus : 0)) : 1;
      const step = Math.min(goalDist, baseSpeed * cavMult * dt);
      if (goalDist > 0.05) {
        u.x = clamp(u.x + ((goalX - u.x) / goalDist) * step, 0.5, w - 1.5);
        u.y = clamp(u.y + ((goalY - u.y) / goalDist) * step, 0.5, EXPEDITION_BATTLE_MAP.height - 1.5);
        u.chargeDistance += step;
      }
    }

    if (nearestDist <= u.range && u.attackCd <= 0 && stance !== 'retreat') {
      const targetStance = nearest.side === 'player' ? battle.playerStance : 'shieldwall';
      const mountInfo = u.isMounted
        ? { animalId: 'wh', hasSwift: u.hasSwiftMount, hasMighty: u.hasMightyMount, speedMultiplier: 1.6 }
        : null;
      const charge = computeCavalryChargeEffect(mountInfo, u.chargeDistance, targetStance, nearest.hasSpear);
      const abilityMult = u.side === 'player' && abilityActiveSec > 0 ? 1.25 : 1;
      const rawDmg = Math.max(3, u.attack * charge.damageMultiplier * abilityMult - nearest.defense * 0.45);
      nearest.hp = Math.max(0, nearest.hp - rawDmg);
      nearest.morale = clamp(nearest.morale - (4 + charge.moraleShock), 0, 100);
      if (charge.counterDamageToRider > 0) {
        u.hp = Math.max(0, u.hp - charge.counterDamageToRider);
      }
      u.chargeDistance = 0;
      u.attackCd = 1.0;

      if (nearest.hp <= 0) {
        nearest.status = 'down';
        for (const ally of units) {
          if (ally.side === nearest.side && ally.status === 'active') {
            ally.morale = clamp(ally.morale - 8, 0, 100);
          }
        }
      }
      if (u.hp <= 0) u.status = 'down';
    }
  }

  // Evaluate victory / defeat by 0 HP or full rout/flee
  const activeOrRoutedPlayers = units.filter((u) => u.side === 'player' && (u.status === 'active' || u.status === 'routed'));
  const activePlayers = units.filter((u) => u.side === 'player' && u.status === 'active');
  const activeEnemies = units.filter((u) => u.side === 'enemy' && u.status === 'active');
  const routedEnemies = units.filter((u) => u.side === 'enemy' && u.status === 'routed');

  let outcome: ExpeditionBattleState['outcome'] = 'ongoing';
  let outcomeReason: string | null = null;

  if (activeEnemies.length === 0 && routedEnemies.length === 0) {
    outcome = 'victory';
    outcomeReason = units.some((u) => u.side === 'enemy' && u.status === 'fled')
      ? 'враг бежал с поля боя'
      : 'все враги повержены';
  } else if (activeOrRoutedPlayers.length === 0 || (activePlayers.length === 0 && activeEnemies.length > 0)) {
    outcome = 'defeat';
    outcomeReason = 'отряд разбит или бежал';
  }

  return {
    ...battle,
    units,
    abilityCooldownSec,
    abilityActiveSec,
    elapsedSec: battle.elapsedSec + dt,
    outcome,
    outcomeReason,
    log: logs.slice(0, 12),
  };
}

export function triggerOrganizedRetreat(battle: ExpeditionBattleState): ExpeditionBattleState {
  if (battle.outcome !== 'ongoing') return battle;
  return {
    ...battle,
    playerStance: 'retreat',
    outcome: 'retreated',
    outcomeReason: 'организованное отступление (выжившие спасены)',
    log: ['Дан приказ на организованное отступление!', ...battle.log].slice(0, 12),
  };
}

export function triggerBattleAbility(battle: ExpeditionBattleState): ExpeditionBattleState {
  if (battle.outcome !== 'ongoing' || battle.abilityCooldownSec > 0) return battle;
  return {
    ...battle,
    abilityActiveSec: 8,
    abilityCooldownSec: 20,
    units: battle.units.map((u) =>
      u.side === 'player' && u.status === 'active' ? { ...u, morale: clamp(u.morale + 15, 0, 100) } : u,
    ),
    log: ['Боевой клич! +25% урона и +15 морали на 8 сек.', ...battle.log].slice(0, 12),
  };
}
