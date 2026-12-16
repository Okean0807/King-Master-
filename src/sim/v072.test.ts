import assert from 'node:assert/strict';
import test from 'node:test';
import { BACKGROUNDS_CONFIG, COMBAT_ABILITY_COOLDOWN_SEC, INJURIES_CONFIG } from '../data/traitsPerksConfig';
import { APP_VERSION, DEFAULT_MAP_SEED } from '../data/worldConfig';
import {
  awardNicknameIfEarned,
  chooseVillagerPerk,
  devGrantXpAndPerkPointAll,
  devInflictTestScarAndInjury,
  stepVillagerProgressionDaily,
} from './characterProgression';
import {
  getSquadAvailableAbility,
  resolveZeroHpSurvival,
  triggerSquadCombatAbility,
} from './combatAbilities';
import { computeFighterCombatProfile, finalizeRaidBattle } from './combatAuto';
import {
  evaluateDeserterWaveArrival,
  findWarringNeighborNode,
  getEffectiveCombatMorale,
  getVillagerUpkeepMultiplier,
  resolveDeserterBandChoice,
  shouldDeserterFleeCombat,
  stepDeserterFlightDaily,
} from './deserters';
import { processDailyProduction } from './economy';
import { SimulationEngine } from './engine';
import { resolveHistoricalEventChoice, triggerHistoricalEvent } from './events';
import { generateWorldMap } from './mapGen';
import { stepArmyWagesDaily } from './mercenaries';
import { deserializeSavePayload } from './persistence';
import { createImmigrantVillager } from './progression';
import { beginManualRaidBattle, spawnRaidState } from './raids';
import { createInitialSettlement, type SettlementState } from './settlement';
import { computeWorkSpeedMultiplier, stepSingleVillagerNeeds } from './villagerNeeds';
import type { Villager } from './villagers';

test('v0.7.2: APP_VERSION is v0.7.2 and all starting + immigrant villagers get deterministic appearance, background, bio & perk points', () => {
  assert.equal(APP_VERSION, 'v2.0.0');
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  const settlement = createInitialSettlement(map);

  assert.equal(settlement.villagers.length, 12);
  for (const v of settlement.villagers) {
    assert.ok(v.backgroundId && v.backgroundId in BACKGROUNDS_CONFIG, `background missing for ${v.id}`);
    assert.ok(v.appearance.hairStyle, `hairStyle missing for ${v.id}`);
    assert.ok(v.appearance.eyeColor, `eyeColor missing for ${v.id}`);
    assert.ok(v.appearance.build, `build missing for ${v.id}`);
    assert.ok((v.biography?.length ?? 0) >= 1, `biography missing for ${v.id}`);
  }
  const uniqueBgs = new Set(settlement.villagers.map((v) => v.backgroundId));
  assert.ok(uniqueBgs.size >= 4, `expected diverse starting backgrounds, got ${uniqueBgs.size}`);

  const imm = createImmigrantVillager(map, settlement.villagers, 99, 42, 0);
  assert.ok(imm.backgroundId && imm.appearance.hairStyle && imm.appearance.build);
});

test('v0.7.2: Peaceful & combat perks unlock, apply real work/wear/cold/combat modifiers, and award nicknames', () => {
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  let s = createInitialSettlement(map);
  s = devGrantXpAndPerkPointAll(s, 5);

  // Pick a villager with nickname cleared so golden_hands awards 'Златорукий'
  const cleanTarget: Villager = {
    ...s.villagers[1],
    nickname: null,
    skills: { farming: 3, craft: 4, hunting: 2, smithing: 2, combat: 2 },
    perkPoints: 1,
    perks: [],
  };
  const sReady: SettlementState = {
    ...s,
    villagers: s.villagers.map((v) => (v.id === cleanTarget.id ? cleanTarget : v)),
  };

  const picked = chooseVillagerPerk(sReady, cleanTarget.id, 'golden_hands', 5);
  assert.equal(picked.ok, true);
  const updated = picked.settlement.villagers.find((v) => v.id === cleanTarget.id)!;
  assert.ok(updated.perks?.includes('golden_hands'));
  assert.equal(updated.nickname, 'Златорукий', 'golden_hands awards Златорукий nickname');

  // Verify golden_hands -40% tool wear vs baseline
  const workerBase: Villager = { ...updated, role: 'woodcutter', perks: [], isMercenary: false, squadId: null };
  const workerGolden: Villager = { ...workerBase, perks: ['golden_hands'] };
  const sBase = processDailyProduction({ ...s, villagers: [workerBase], toolWearAccumulator: 0 }, 'summer', 60, 60);
  const sGold = processDailyProduction({ ...s, villagers: [workerGolden], toolWearAccumulator: 0 }, 'summer', 60, 60);
  assert.ok(sGold.toolWearAccumulator < sBase.toolWearAccumulator, 'golden_hands reduces tool wear');

  // Verify iron_constitution -50% cold drain
  const nPlain = stepSingleVillagerNeeds(workerBase, 'winter', 'working', false, true, false, false, 0.25, 0, 1, 1, 'snowstorm', false);
  const nIron = stepSingleVillagerNeeds(
    { ...workerBase, perks: ['iron_constitution'] },
    'winter', 'working', false, true, false, false, 0.25, 0, 1, 1, 'snowstorm', false,
  );
  assert.ok(nIron.warmth > nPlain.warmth, 'iron_constitution halves cold warmth loss');

  // Verify born_leader aura +10% to nearby villager
  const neighbor: Villager = { ...s.villagers[2], x: workerBase.x + 2, y: workerBase.y, perks: [] };
  const leader: Villager = { ...workerBase, perks: ['born_leader'] };
  const multAlone = computeWorkSpeedMultiplier(neighbor, [neighbor]);
  const multWithLeader = computeWorkSpeedMultiplier(neighbor, [neighbor, leader]);
  assert.ok(multWithLeader > multAlone, 'born_leader boosts nearby villager work speed');

  // Verify combat perks: shield_wall_master, deadeye, berserker
  const fighterPlain: Villager = {
    ...workerBase,
    health: 35,
    equipment: { weapon: 'bow', shield: 'roundShield', armor: 'gambeson', helmet: null },
  };
  const profPlain = computeFighterCombatProfile(fighterPlain, 'shieldwall', false, 0, false);
  const profPerks = computeFighterCombatProfile(
    { ...fighterPlain, perks: ['shield_wall_master', 'deadeye', 'berserker'] },
    'shieldwall', false, 0, false,
  );
  assert.ok(profPerks.blockChance >= profPlain.blockChance + 0.19, 'shield_wall_master adds +20% block');
  assert.ok(profPerks.attack > profPlain.attack * 1.4, 'deadeye + berserker boost attack at <50% HP');
  assert.equal(profPerks.armorPenBonus, 0.25, 'deadeye adds +25% armor pen');
});

test('v0.7.2: Active squad combat abilities trigger real battle effects and respect 30s cooldown', () => {
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  let s = createInitialSettlement(map);
  s = {
    ...s,
    villagers: s.villagers.map((v, i) =>
      i < 2
        ? { ...v, role: 'retainer', squadId: 'squad-1', skills: { ...v.skills, combat: 6 }, needs: { ...v.needs, mood: 60 } }
        : v,
    ),
    squads: s.squads.map((sq) => (sq.id === 'squad-1' ? { ...sq, bannerBearerId: s.villagers[0].id } : sq)),
  };

  const spawned = spawnRaidState(map, s, 'bandits', 20);
  assert.equal(spawned.ok, true);
  const battle = beginManualRaidBattle(spawned.settlement);
  assert.equal(battle.ok, true);

  const sqMembers = battle.settlement.villagers.filter((v) => v.squadId === 'squad-1');
  const ab = getSquadAvailableAbility(sqMembers, battle.settlement.squads[0].bannerBearerId);
  assert.equal(ab, 'war_cry');

  const nearRaid = {
    ...battle.settlement.activeRaid!,
    enemyMorale: 80,
    enemies: battle.settlement.activeRaid!.enemies.map((e) => ({
      ...e,
      x: sqMembers[0].x + 2,
      y: sqMembers[0].y + 1,
    })),
  };
  const readyState: SettlementState = { ...battle.settlement, activeRaid: nearRaid };
  const cast = triggerSquadCombatAbility(readyState, 'squad-1', 20);
  assert.equal(cast.ok, true);
  assert.equal(cast.abilityId, 'war_cry');

  const afterSq = cast.settlement.squads.find((sq) => sq.id === 'squad-1')!;
  assert.equal(afterSq.abilityCooldownSec, COMBAT_ABILITY_COOLDOWN_SEC);
  assert.ok(cast.settlement.villagers[0].needs.mood >= 80, 'war_cry boosts ally morale by +20');
  assert.ok(cast.settlement.activeRaid!.enemyMorale <= 68, 'war_cry lowers enemy morale by -12');

  const secondCast = triggerSquadCombatAbility(cast.settlement, 'squad-1', 20);
  assert.equal(secondCast.ok, false, 'ability cannot fire while on 30s cooldown');
});

test('v0.7.2: 0-HP survival records permanent scar/temporary injury, heals temp injuries daily, and migrates v0.7.1.3 saves', () => {
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  const s = createInitialSettlement(map);
  const vet: Villager = { ...s.villagers[0], perks: ['veteran_survivor'], skills: { ...s.villagers[0].skills, combat: 6 } };

  let survivedCount = 0;
  let survivedExample: Villager = vet;
  for (let seed = 1; seed <= 25; seed += 1) {
    const res = resolveZeroHpSurvival(vet, 15, seed);
    if (res.survived) {
      survivedCount += 1;
      survivedExample = res.villager;
    }
  }
  assert.ok(survivedCount >= 15, `veteran_survivor should survive most 0-HP rolls, survived ${survivedCount}/25`);
  assert.ok((survivedExample.injuries?.length ?? 0) >= 1, 'survivor acquires a scar or injury');
  assert.ok(survivedExample.biography!.some((line) => line.includes('выжил при 0 HP')), 'biography logs survival');

  // Temporary injury heals over days while permanent facial_scar remains forever
  const injVillager: Villager = {
    ...vet,
    injuries: [
      { id: 'facial_scar', acquiredDay: 10, remainingDays: 0 },
      { id: 'broken_ribs', acquiredDay: 10, remainingDays: 2 },
    ],
  };
  let cur: SettlementState = { ...s, villagers: [injVillager] };
  cur = stepVillagerProgressionDaily(cur, 11);
  assert.equal(cur.villagers[0].injuries?.length, 2, 'broken_ribs still healing on day 11');
  cur = stepVillagerProgressionDaily(cur, 12);
  assert.deepEqual(
    cur.villagers[0].injuries?.map((i) => i.id),
    ['facial_scar'],
    'broken_ribs heals after remainingDays reaches 0 while permanent facial_scar stays',
  );
  assert.equal(INJURIES_CONFIG.facial_scar.permanent, true);

  // DEV scar/injury helper & nickname
  const devInj = devInflictTestScarAndInjury(s, 14);
  assert.ok(devInj.villagerId);
  const injuredV = devInj.settlement.villagers.find((v) => v.id === devInj.villagerId)!;
  assert.ok(injuredV.injuries?.some((i) => i.id === 'facial_scar'));
  const wolfSlayer = awardNicknameIfEarned({ ...s.villagers[2], nickname: null, killsCount: 3 }, 20);
  assert.equal(wolfSlayer.nickname, 'Волкобой');

  // v0.7.1.3 save migration (legacy villagers without v0.7.2 fields)
  const engine = new SimulationEngine(1, map);
  const raw = JSON.parse(JSON.stringify(engine.exportSaveState())) as Record<string, unknown>;
  const rawS = raw.settlement as Record<string, unknown>;
  rawS.villagers = (rawS.villagers as Array<Record<string, unknown>>).map((v) => {
    const copy = { ...v };
    delete copy.backgroundId;
    delete copy.perks;
    delete copy.perkPoints;
    delete copy.injuries;
    delete copy.nickname;
    delete copy.biography;
    delete copy.clanId;
    delete copy.fatherId;
    delete copy.motherId;
    delete copy.genes;
    const app = { ...(copy.appearance as Record<string, unknown>) };
    delete app.hairStyle;
    delete app.eyeColor;
    delete app.build;
    copy.appearance = app;
    return copy;
  });
  delete rawS.clans;
  delete rawS.genealogy;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated, 'v0.7.1.3 save migrates cleanly to v0.7.2');
  assert.ok(migrated.settlement.villagers[0].backgroundId, 'migrated villager receives deterministic backgroundId');
  assert.ok(migrated.settlement.villagers[0].appearance.hairStyle, 'migrated villager receives hairStyle');
  assert.ok(Array.isArray(migrated.settlement.villagers[0].perks), 'migrated villager receives perks array');
  assert.ok(migrated.settlement.villagers[0].genes && migrated.settlement.villagers[0].clanId, 'migrated villager receives genes & clanId');
  assert.ok(Object.keys(migrated.settlement.clans ?? {}).length > 0 && Object.keys(migrated.settlement.genealogy ?? {}).length > 0, 'legacy migration builds clans & genealogy');
});

test('v0.7.2 deserters: stigma applies -20 morale, -50% upkeep, flight risk, and redeems after 3 victories into Искупивший', () => {
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  const base = createInitialSettlement(map);
  const deserter: Villager = {
    ...base.villagers[0],
    role: 'retainer',
    squadId: 'squad-1',
    nickname: null,
    perks: ['deserter'],
    deserterWinsWithoutFlee: 0,
    needs: { ...base.villagers[0].needs, mood: 60 },
  };
  const regular: Villager = { ...deserter, id: 'villager-reg', perks: [] };

  // -20 morale penalty & early flee on casualties
  const profDes = computeFighterCombatProfile(deserter, 'shieldwall', false, 0, false);
  const profReg = computeFighterCombatProfile(regular, 'shieldwall', false, 0, false);
  assert.equal(profDes.moralePenalty, 20);
  assert.equal(profReg.moralePenalty, 0);
  assert.equal(getEffectiveCombatMorale(deserter), 40);
  assert.equal(shouldDeserterFleeCombat(deserter, 0, true), true);
  assert.equal(shouldDeserterFleeCombat(regular, 0, true), false);

  // -50% upkeep cost on payday
  assert.equal(getVillagerUpkeepMultiplier(deserter), 0.5);
  const sRegPay = stepArmyWagesDaily({ ...base, villagers: [regular], resources: { ...base.resources, pfennigs: 100 } }, 15, false, 1);
  const sDesPay = stepArmyWagesDaily({ ...base, villagers: [deserter], resources: { ...base.resources, pfennigs: 100 } }, 15, false, 1);
  const regCost = 100 - sRegPay.resources.pfennigs;
  const desCost = 100 - sDesPay.resources.pfennigs;
  assert.ok(regCost > 0 && Math.abs(desCost - regCost * 0.5) < 0.05, `expected half upkeep: reg=${regCost}, des=${desCost}`);

  // Flight risk when mood < 25%
  const lowMoodDes: Villager = { ...deserter, needs: { ...deserter.needs, mood: 18 } };
  const afterFlight = stepDeserterFlightDaily({ ...base, villagers: [lowMoodDes, base.villagers[1]] }, 16, false, 0.05);
  assert.equal(afterFlight.villagers.length, 1, 'deserter flees when mood < 25% and roll succeeds');

  // 3 victories without fleeing remove stigma and award «Искупивший»
  let cur: SettlementState = { ...base, villagers: [deserter, base.villagers[1]] };
  const dummyRaid = spawnRaidState(map, cur, 'bandits', 20).settlement.activeRaid!;
  // Fled battle should NOT count toward redemption
  cur = finalizeRaidBattle(cur, dummyRaid, 'manual', 'victory', 20, 3, 1, new Set(), new Set(), [], new Set([deserter.id]));
  assert.equal(cur.villagers[0].deserterWinsWithoutFlee, 0);
  assert.ok(cur.villagers[0].perks?.includes('deserter'));
  // 3 clean victories redeem the deserter
  for (let b = 1; b <= 3; b += 1) {
    cur = finalizeRaidBattle(cur, dummyRaid, 'manual', 'victory', 20 + b, 4, 0, new Set(), new Set(), [], new Set());
  }
  const redeemed = cur.villagers.find((v) => v.id === deserter.id)!;
  assert.equal(redeemed.perks?.includes('deserter'), false, 'stigma removed after 3 clean victories');
  assert.equal(redeemed.nickname, 'Искупивший', 'nickname Искупивший awarded on redemption');
});

test('v0.7.2 deserters: warring Saxony region triggers marauder raid or gate event with 3 choices', () => {
  const map = generateWorldMap(DEFAULT_MAP_SEED);
  const base = createInitialSettlement(map);

  const warring = findWarringNeighborNode(base);
  assert.ok(warring, 'Saxony map has hostile/warring neighboring region');

  const waveRaid = evaluateDeserterWaveArrival(base, 14, 101, { arrivalRoll: 0.1, variantRoll: 0.2 });
  assert.equal(waveRaid.outcome, 'marauder_raid');
  assert.ok(waveRaid.nextDeserterWaveDay >= 24 && waveRaid.nextDeserterWaveDay <= 29, 'next wave in 10-15 days');

  const waveGate = evaluateDeserterWaveArrival(base, 14, 101, { arrivalRoll: 0.1, variantRoll: 0.8 });
  assert.equal(waveGate.outcome, 'gate_event');

  // Variant A: Marauder raid has better gear than bandits and low starting morale
  const desRaid = spawnRaidState(map, base, 'deserters', 14).settlement.activeRaid!;
  const banRaid = spawnRaidState(map, base, 'bandits', 14).settlement.activeRaid!;
  assert.ok(desRaid.enemies.length >= 2 && desRaid.enemies.length <= 4);
  assert.ok(desRaid.enemyMorale < banRaid.enemyMorale, 'deserter marauders start with lower morale');
  assert.ok(desRaid.enemies[0].attack > banRaid.enemies[0].attack, 'deserter marauders have better equipment/attack');

  // Variant B: Gate event with 3 choices
  const withEvent = triggerHistoricalEvent(base, 'summer', 15, 'deserter_band');
  assert.equal(withEvent.activeEvent?.eventId, 'deserter_band');

  // Choice 1: Accept deserters -> +2-3 fighters with combat 4-6, weapon, deserter stigma, -5 prestige
  const prestigeBefore = withEvent.dynasty!.prestige;
  const accepted = resolveHistoricalEventChoice(map, withEvent, 'accept_deserters', 15, 1);
  assert.equal(accepted.ok, true);
  const added = accepted.settlement.villagers.slice(withEvent.villagers.length);
  assert.ok(added.length >= 2 && added.length <= 3);
  for (const f of added) {
    assert.ok(f.skills.combat >= 4 && f.skills.combat <= 6, `expected combat 4..6, got ${f.skills.combat}`);
    assert.ok(f.equipment.weapon, 'recruited deserter has basic weapon');
    assert.ok(f.perks?.includes('deserter'), 'recruited deserter carries deserter stigma');
  }
  assert.equal(accepted.settlement.dynasty!.prestige, Math.max(0, prestigeBefore - 5));

  // Choice 2: Disarm -> trophy equipment or skirmish
  const disarmedPeace = resolveDeserterBandChoice(map, withEvent, 'disarm_deserters', 15, 0.8);
  assert.equal(disarmedPeace.spawnDeserterRaid, false);
  const stockBefore = Object.values(withEvent.equipmentStock).reduce((a, b) => a + b, 0);
  const stockAfter = Object.values(disarmedPeace.equipmentStock).reduce((a, b) => a + b, 0);
  assert.ok(stockAfter - stockBefore >= 1 && stockAfter - stockBefore <= 2, 'disarming yields 1-2 equipment trophies');
  const disarmedFight = resolveDeserterBandChoice(map, withEvent, 'disarm_deserters', 15, 0.1);
  assert.equal(disarmedFight.spawnDeserterRaid, true, 'failed disarm triggers skirmish');

  // Choice 3: Handover / Execute -> +10 prestige and +10 neighbor count relations
  const handed = resolveHistoricalEventChoice(map, withEvent, 'handover_deserters', 15, 1);
  assert.equal(handed.ok, true);
  assert.equal(handed.settlement.dynasty!.prestige, prestigeBefore + 10);
  assert.equal(handed.settlement.dynasty!.nobilityRelations, withEvent.dynasty!.nobilityRelations + 10);
});

