import type { SquadStanceId } from '../data/armyConfig';
import {
  BATTLEGROUND_PRESETS,
  EXPEDITION_BATTLE_MAP,
  type BattleTileType,
  type BattlegroundKind,
} from '../data/expeditionBattleConfig';
import { SAXONY_NODE_BY_ID, type SaxonyFactionId, type WorldNodeTier } from '../data/saxonyMapConfig';
import type { SiegeWeaponId } from '../data/siegeConfig';
import { getMountedWarhorsesByFighter } from './cavalryCombat';
import { recordDeserterBattleVictories } from './deserters';
import { appendEventLogs, round2 } from './economyHelpers';
import { capturePrisonersFromBattle } from './prisonersDeep';
import { computeSiegeModifiers } from './siege';
import type { SettlementState } from './settlement';
import type { ExpeditionModeId } from './worldTick';

export interface PendingExpeditionEncounter {
  readonly id: string;
  readonly agentId: string;
  readonly targetNodeId: string;
  readonly targetName: string;
  readonly faction: SaxonyFactionId;
  readonly battlegroundKind: BattlegroundKind;
  readonly enemyCount: number;
  readonly mode: ExpeditionModeId | 'escort';
  readonly squadId: string;
  readonly fighterIds: readonly string[];
  readonly season: 'spring' | 'summer' | 'autumn' | 'winter';
  readonly nodeTier?: WorldNodeTier;
  readonly siegeLoadout?: readonly SiegeWeaponId[];
}

export interface BattleUnit {
  readonly id: string;
  readonly villagerId: string | null;
  readonly name: string;
  readonly side: 'player' | 'enemy';
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly morale: number;
  readonly attack: number;
  readonly defense: number;
  readonly range: number;
  readonly isMounted: boolean;
  readonly hasSwiftMount: boolean;
  readonly hasMightyMount: boolean;
  readonly hasSpear: boolean;
  readonly isNoble: boolean;
  readonly combatSkill: number;
  readonly chargeDistance: number;
  readonly attackCd: number;
  readonly status: 'active' | 'routed' | 'fled' | 'down';
}

export interface ExpeditionBattleState {
  readonly encounter: PendingExpeditionEncounter;
  readonly tiles: readonly (readonly BattleTileType[])[];
  readonly units: readonly BattleUnit[];
  readonly playerStance: SquadStanceId;
  readonly playerRallyPoint: { readonly x: number; readonly y: number } | null;
  readonly abilityCooldownSec: number;
  readonly abilityActiveSec: number;
  readonly paused: boolean;
  readonly elapsedSec: number;
  readonly outcome: 'ongoing' | 'victory' | 'defeat' | 'retreated';
  readonly outcomeReason: string | null;
  readonly log: readonly string[];
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function pickBattlegroundKind(nodeId: string, mode: ExpeditionModeId | 'escort'): BattlegroundKind {
  if (mode === 'escort') return 'steppe_road';
  const cfg = SAXONY_NODE_BY_ID[nodeId];
  if (!cfg) return 'forest_ambush';
  if (cfg.kind === 'bandit_camp') return 'forest_ambush';
  if (cfg.hasRiver && cfg.tier <= 2) return 'river_ford';
  if (cfg.tier >= 2) return 'village_assault';
  return 'steppe_road';
}

export function generateBattlefieldTiles(kind: BattlegroundKind, seed: number): readonly (readonly BattleTileType[])[] {
  const w = EXPEDITION_BATTLE_MAP.width;
  const h = EXPEDITION_BATTLE_MAP.height;
  const grid: BattleTileType[][] = Array.from({ length: h }, () => Array.from({ length: w }, () => 'grass'));

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const r = hash01(seed + x * 17 + y * 31);
      if (kind === 'forest_ambush') {
        if ((y < 5 || y >= h - 5) && r < 0.7) grid[y][x] = 'forest';
        else if (x > 10 && x < w - 10 && r < 0.08) grid[y][x] = 'forest';
        if (Math.abs(y - Math.floor(h / 2)) <= 1 && x < 28) grid[y][x] = 'road';
      } else if (kind === 'river_ford') {
        if (x >= 21 && x <= 25) grid[y][x] = Math.abs(y - Math.floor(h / 2)) <= 3 ? 'mud' : 'water';
        if (Math.abs(y - Math.floor(h / 2)) <= 1) grid[y][x] = 'road';
      } else if (kind === 'village_assault') {
        if (Math.abs(y - Math.floor(h / 2)) <= 1 && x <= 32) grid[y][x] = 'road';
        if (x === 33 && Math.abs(y - Math.floor(h / 2)) > 2 && y > 4 && y < h - 4) grid[y][x] = 'palisade';
      } else {
        if (Math.abs(y - Math.floor(h / 2)) <= 2) grid[y][x] = 'road';
        else if (r < 0.06) grid[y][x] = 'forest';
      }
    }
  }
  return grid;
}

export function createExpeditionBattleState(
  settlement: SettlementState,
  encounter: PendingExpeditionEncounter,
  seed: number,
): ExpeditionBattleState {
  const tiles = generateBattlefieldTiles(encounter.battlegroundKind, seed);
  const mounts = getMountedWarhorsesByFighter(settlement);
  const fighterSet = new Set(encounter.fighterIds);
  const fighters = settlement.villagers.filter((v) => fighterSet.has(v.id));

  const playerUnits: BattleUnit[] = fighters.map((v, i) => {
    const mount = mounts.get(v.id) ?? null;
    const weap = v.equipment.weapon;
    const atk = (weap === 'ulfberht_blade' ? 20 : weap === 'sword' ? 15 : weap === 'sax' ? 11 : weap === 'spear' ? 10 : weap === 'bow' ? 9 : 5) + v.skills.combat * 1.1;
    const def = (v.equipment.armor === 'chainmail' ? 13 : v.equipment.armor === 'gambeson' ? 6 : 1) + v.skills.combat * 0.45;
    return {
      id: `pu-${v.id}`,
      villagerId: v.id,
      name: v.name,
      side: 'player',
      x: 5 + Math.floor(i / 6) * 2,
      y: 10 + (i % 6) * 2.6,
      hp: Math.max(25, v.health),
      maxHp: 100,
      morale: Math.max(55, Math.min(100, v.needs.mood + 10)),
      attack: atk,
      defense: def,
      range: weap === 'bow' ? 6.5 : 1.5,
      isMounted: Boolean(mount),
      hasSwiftMount: Boolean(mount?.hasSwift),
      hasMightyMount: Boolean(mount?.hasMighty),
      hasSpear: weap === 'spear',
      isNoble: v.estate === 'edeling' || v.estate === 'ministerial',
      combatSkill: v.skills.combat,
      chargeDistance: 0,
      attackCd: 0,
      status: 'active',
    };
  });

  const nodeTier = encounter.nodeTier ?? SAXONY_NODE_BY_ID[encounter.targetNodeId]?.tier ?? 2;
  const siegeMods = computeSiegeModifiers(nodeTier, encounter.siegeLoadout ?? []);
  const enemyUnits: BattleUnit[] = Array.from({ length: Math.max(2, encounter.enemyCount) }, (_, i) => {
    const isNoble = i === 0 && encounter.faction !== 'bandits';
    const isArcher = i % 4 === 3;
    const isSpearman = i % 3 === 1;
    const baseDef = isNoble ? 10 : 4;
    return {
      id: `eu-${i + 1}`,
      villagerId: null,
      name: isNoble ? 'Командир гарнизона' : isArcher ? 'Лучник' : 'Боец врага',
      side: 'enemy',
      x: 36 + Math.floor(i / 6) * 2,
      y: 10 + (i % 6) * 2.6,
      hp: isNoble ? 115 : 78,
      maxHp: isNoble ? 115 : 78,
      morale: isNoble ? 88 : encounter.faction === 'bandits' ? 62 : 76,
      attack: isNoble ? 16 : isArcher ? 10 : 12,
      defense: Math.round(baseDef * siegeMods.wallBonusMult),
      range: isArcher ? 6.2 : 1.5,
      isMounted: false,
      hasSwiftMount: false,
      hasMightyMount: false,
      hasSpear: isSpearman,
      isNoble,
      combatSkill: isNoble ? 6 : 3,
      chargeDistance: 0,
      attackCd: 0,
      status: 'active',
    };
  });

  const siegeNote =
    encounter.battlegroundKind === 'village_assault' || nodeTier >= 3
      ? `Осада (${siegeMods.summary})`
      : null;

  return {
    encounter,
    tiles,
    units: [...playerUnits, ...enemyUnits],
    playerStance: 'shieldwall',
    playerRallyPoint: null,
    abilityCooldownSec: 0,
    abilityActiveSec: 0,
    paused: false,
    elapsedSec: 0,
    outcome: 'ongoing',
    outcomeReason: null,
    log: [
      `Бой начался: ${BATTLEGROUND_PRESETS[encounter.battlegroundKind].label}`,
      ...(siegeNote ? [siegeNote] : []),
    ],
  };
}

export function finalizeExpeditionBattle(
  settlement: SettlementState,
  battle: ExpeditionBattleState,
  dayNumber: number,
  seed: number,
): SettlementState {
  const won = battle.outcome === 'victory';
  const unitByVillager = new Map(
    battle.units.filter((u) => u.villagerId).map((u) => [u.villagerId!, u]),
  );

  let nextVillagers = settlement.villagers
    .filter((v) => {
      const u = unitByVillager.get(v.id);
      return !u || u.status !== 'down';
    })
    .map((v) => {
      const u = unitByVillager.get(v.id);
      if (!u) return v;
      const wounded = u.hp < 55;
      return {
        ...v,
        health: Math.max(25, Math.round(u.hp)),
        injuredDays: wounded ? 4 : v.injuredDays,
        skills: won ? { ...v.skills, combat: Math.min(10, v.skills.combat + 0.25) } : v.skills,
      };
    });

  let next: SettlementState = {
    ...settlement,
    villagers: nextVillagers,
    population: nextVillagers.length,
    activeExpeditionBattle: null,
    pendingExpeditionEncounter: null,
  };

  if (won) {
    const fledIds = new Set(
      battle.units
        .filter((u) => u.side === 'player' && u.villagerId && (u.status === 'fled' || u.status === 'routed'))
        .map((u) => u.villagerId!),
    );
    const redeemed = recordDeserterBattleVictories(
      next.villagers,
      new Set(battle.encounter.fighterIds),
      fledIds,
      dayNumber,
    );
    next = {
      ...next,
      villagers: redeemed.villagers,
      eventLog: appendEventLogs(next.eventLog, redeemed.logs),
    };
    const defeatedEnemies = battle.units
      .filter((u) => u.side === 'enemy' && (u.status === 'down' || u.status === 'fled' || u.status === 'routed'))
      .map((u) => ({ combatSkill: u.combatSkill, isNoble: u.isNoble, routed: u.status !== 'down' }));
    next = capturePrisonersFromBattle(
      next,
      defeatedEnemies,
      battle.encounter.faction,
      battle.encounter.targetName,
      dayNumber,
      seed,
    ).settlement;

    const lootPf = Math.max(45, battle.encounter.enemyCount * 14);
    next = {
      ...next,
      resources: { ...next.resources, pfennigs: round2(next.resources.pfennigs + lootPf) },
      eventLog: appendEventLogs(next.eventLog, [
        { id: `exp-win-${dayNumber}`, day: dayNumber, kind: 'trade', text: `Победа у ${battle.encounter.targetName}! Добыча +${lootPf} пф. (${battle.outcomeReason ?? 'враг разбит'}).` },
      ]),
    };
  } else {
    const lossMsg = battle.outcome === 'retreated'
      ? `Организованное отступление у ${battle.encounter.targetName}: бойцы сохранены, обоз утрачен.`
      : `Поражение у ${battle.encounter.targetName}.`;
    next = {
      ...next,
      eventLog: appendEventLogs(next.eventLog, [
        { id: `exp-loss-${dayNumber}`, day: dayNumber, kind: 'warning', text: lossMsg },
      ]),
    };
  }
  return next;
}
