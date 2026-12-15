import type { SquadStanceId } from '../data/armyConfig';
import {
  COMBAT_ABILITIES_CONFIG,
  COMBAT_ABILITY_MIN_SKILL,
  DESERTER_STIGMA_RULES,
  INJURIES_CONFIG,
  type CombatAbilityId,
  type InjuryId,
  type VillagerInjuryRecord,
} from '../data/traitsPerksConfig';
import { appendEventLogs } from './economyHelpers';
import { hasPerk, hashIdentitySeed } from './characterProgression';
import type { SettlementState } from './settlement';
import { getSquadMembers } from './squads';
import type { Villager } from './villagers';

export function getVillagerInjuryMultipliers(v: Villager) {
  let workMult = 1;
  let meleeMult = 1;
  let rangedMult = 1;
  let speedMult = 1;
  let enemyIntimidate = 0;
  for (const inj of v.injuries ?? []) {
    const cfg = INJURIES_CONFIG[inj.id];
    workMult *= cfg.workMult;
    meleeMult *= cfg.meleeMult;
    rangedMult *= cfg.rangedMult;
    speedMult *= cfg.speedMult;
    enemyIntimidate += cfg.enemyMoraleIntimidate;
  }
  return { workMult, meleeMult, rangedMult, speedMult, enemyIntimidate };
}

export function getPerkCombatModifiers(v: Villager, stance: SquadStanceId, isRanged: boolean) {
  let attackMult = 1;
  let blockBonus = 0;
  let armorPenBonus = 0;
  let shieldBreakerBonus = 0;
  if (hasPerk(v, 'shield_wall_master') && stance === 'shieldwall') blockBonus += 0.2;
  if (hasPerk(v, 'shield_breaker') && !isRanged) shieldBreakerBonus += 0.35;
  if (hasPerk(v, 'deadeye') && isRanged) {
    attackMult *= 1.25;
    armorPenBonus += 0.25;
  }
  if (hasPerk(v, 'berserker') && v.health < 50) attackMult *= 1.25;
  return {
    attackMult,
    blockBonus,
    armorPenBonus,
    shieldBreakerBonus,
    steadfast: hasPerk(v, 'steadfast'),
    surviveBonus: hasPerk(v, 'veteran_survivor') ? 0.4 : 0,
    moralePenalty: hasPerk(v, 'deserter') ? DESERTER_STIGMA_RULES.combatMoralePenalty : 0,
  };
}

export function getVillagerCombatAbility(v: Villager, isBannerBearer = false): CombatAbilityId | null {
  if (isBannerBearer) return 'war_cry';
  if (v.skills.combat < COMBAT_ABILITY_MIN_SKILL) return null;
  if (v.equipment.weapon === 'bow') return 'arrow_volley';
  if (
    v.equipment.shield ||
    v.equipment.weapon === 'sax' ||
    v.equipment.weapon === 'sword' ||
    v.equipment.weapon === 'spear'
  ) {
    return 'shield_bash';
  }
  return 'war_cry';
}

export function getSquadAvailableAbility(
  members: readonly Villager[],
  bannerBearerId?: string | null,
): CombatAbilityId | null {
  if (members.length === 0) return null;
  const archers = members.filter(
    (m) => m.equipment.weapon === 'bow' && m.skills.combat >= COMBAT_ABILITY_MIN_SKILL,
  );
  if (archers.length >= Math.max(1, Math.ceil(members.length * 0.5))) return 'arrow_volley';
  if (members.some((m) => m.id === bannerBearerId)) return 'war_cry';
  for (const m of members) {
    const ab = getVillagerCombatAbility(m, false);
    if (ab) return ab;
  }
  return null;
}

export function resolveZeroHpSurvival(
  v: Villager,
  dayNumber: number,
  seed: number,
): { readonly survived: boolean; readonly villager: Villager; readonly injuryId?: InjuryId } {
  const surviveChance = Math.min(0.92, 0.48 + (hasPerk(v, 'veteran_survivor') ? 0.4 : 0));
  const roll = (hashIdentitySeed(`${v.id}:${dayNumber}:${seed}:surv`) % 1000) / 1000;
  if (roll >= surviveChance) return { survived: false, villager: v };

  const existing = new Set((v.injuries ?? []).map((i) => i.id));
  const pool: readonly InjuryId[] = ['facial_scar', 'broken_ribs', 'bad_leg', 'lost_eye', 'maimed_arm'];
  const available = pool.filter((id) => !existing.has(id));
  const pickList = available.length > 0 ? available : pool;
  const injuryId = pickList[hashIdentitySeed(`${v.id}:${seed}:inj`) % pickList.length];
  const cfg = INJURIES_CONFIG[injuryId];
  const nextInjuries: VillagerInjuryRecord[] = [
    ...(v.injuries ?? []).filter((i) => i.id !== injuryId),
    { id: injuryId, acquiredDay: dayNumber, remainingDays: cfg.permanent ? 0 : cfg.healDays },
  ];
  return {
    survived: true,
    injuryId,
    villager: {
      ...v,
      health: 22,
      injuredDays: Math.max(v.injuredDays ?? 0, cfg.permanent ? 4 : cfg.healDays),
      injuries: nextInjuries,
      nickname: v.nickname ?? (injuryId === 'facial_scar' ? 'Стойкий' : null),
      biography: [
        ...(v.biography ?? []).slice(-6),
        `День ${dayNumber}: выжил при 0 HP и получил — ${cfg.label.toLowerCase()}.`,
      ],
    },
  };
}

export function triggerSquadCombatAbility(
  settlement: SettlementState,
  squadId: string,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly abilityId?: CombatAbilityId; readonly settlement: SettlementState } {
  const raid = settlement.activeRaid;
  if (!raid || raid.phase !== 'battle') {
    return { ok: false, reason: 'Боевые способности доступны только во время боя', settlement };
  }
  const sq = settlement.squads.find((s) => s.id === squadId);
  if (!sq) return { ok: false, reason: 'Отряд не найден', settlement };
  if ((sq.abilityCooldownSec ?? 0) > 0.1) {
    return { ok: false, reason: `Перезарядка: ${Math.ceil(sq.abilityCooldownSec ?? 0)}с`, settlement };
  }
  const members = getSquadMembers(settlement, squadId);
  const abilityId = getSquadAvailableAbility(members, sq.bannerBearerId);
  if (!abilityId) {
    return { ok: false, reason: 'Нужен знаменосец или боец с Боем ≥ 5', settlement };
  }
  const cfg = COMBAT_ABILITIES_CONFIG[abilityId];
  const centerX = members.reduce((s, m) => s + m.x, 0) / Math.max(1, members.length);
  const centerY = members.reduce((s, m) => s + m.y, 0) / Math.max(1, members.length);

  let nextEnemies = raid.enemies;
  let nextVillagers = settlement.villagers;
  let nextEnemyMorale = raid.enemyMorale;

  if (abilityId === 'war_cry') {
    const memberIds = new Set(members.map((m) => m.id));
    nextVillagers = settlement.villagers.map((v) =>
      memberIds.has(v.id) ? { ...v, needs: { ...v.needs, mood: Math.min(100, v.needs.mood + 20) } } : v,
    );
    const hasCloseEnemy = raid.enemies.some((e) => Math.hypot(e.x - centerX, e.y - centerY) <= 14);
    if (hasCloseEnemy) {
      nextEnemyMorale = Math.max(0, nextEnemyMorale - 12);
      if (nextEnemyMorale < 15) {
        nextEnemies = raid.enemies.map((e) => ({ ...e, routing: true }));
      }
    }
  } else if (abilityId === 'shield_bash') {
    let hitAny = false;
    nextEnemies = raid.enemies.map((e) => {
      const dist = Math.hypot(e.x - centerX, e.y - centerY);
      if (dist > 4.2) return e;
      hitAny = true;
      return {
        ...e,
        hp: Math.max(1, e.hp - 12),
        attackCooldown: Math.max(e.attackCooldown, cfg.durationSec),
      };
    });
    if (hitAny) nextEnemyMorale = Math.max(0, nextEnemyMorale - 8);
  }

  const nextSquads = settlement.squads.map((s) =>
    s.id !== squadId
      ? s
      : {
          ...s,
          bannerMoralePenalty: abilityId === 'war_cry' ? 0 : s.bannerMoralePenalty,
          abilityCooldownSec: cfg.cooldownSec,
          activeAbilityId: abilityId,
          activeAbilityTimerSec: cfg.durationSec,
        },
  );

  return {
    ok: true,
    abilityId,
    settlement: {
      ...settlement,
      villagers: nextVillagers,
      squads: nextSquads,
      activeRaid: { ...raid, enemies: nextEnemies, enemyMorale: nextEnemyMorale },
      eventLog: appendEventLogs(settlement.eventLog, [
        {
          id: `ability-${dayNumber}-${squadId}-${Math.round(raid.elapsedSec * 10)}`,
          day: dayNumber,
          kind: 'feast',
          text: `${cfg.icon} ${sq.name}: применена способность «${cfg.label}»!`,
        },
      ]),
    },
  };
}
