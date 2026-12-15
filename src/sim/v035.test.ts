import assert from 'node:assert/strict';
import test from 'node:test';
import { COMBAT_RULES, RAIDS_CONFIG } from '../data/raidsConfig';
import { APP_VERSION } from '../data/worldConfig';
import { computeFighterCombatProfile, stepActiveRaidCombat } from './combat';
import { assembleDevTestRetinueState, forceUnlockTier3State } from './devTools';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { beginManualRaidBattle, pickScheduledRaidType, resolveRaidPrisoners, spawnRaidState, stepDailyRaidScheduler } from './raids';
import { computeSquadMetrics, setSquadBannerBearer } from './squads';
import { computeWorkSpeedMultiplier } from './villagerNeeds';
import { stepVillagersAndConstruction } from './villagers';

test('v0.3.5: APP_VERSION, raid season rules (no Danes in winter), and Watchtower 1-day early warning', () => {
  assert.equal(APP_VERSION, 'v0.5.1.1');
  assert.equal(RAIDS_CONFIG.danes.winterAllowed, false);
  for (let seed = 1; seed <= 20; seed += 1) {
    assert.notEqual(pickScheduledRaidType(3, 'winter', seed), 'danes');
  }

  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  engine.applySettlementTransform((s) => {
    const t3 = forceUnlockTier3State(s, 1);
    const wt = {
      id: 'wt-1',
      typeId: 'watchtower' as const,
      x: 42,
      y: 42,
      width: 2,
      height: 2,
      label: 'Сторожевая вышка',
      occupants: 0,
      status: 'completed' as const,
      progress: 1,
    };
    return {
      ...t3,
      buildings: [...t3.buildings, wt],
      watchtowerGarrisons: { 'wt-1': [t3.villagers[0].id] },
      nextRaidDay: 22,
    };
  });

  const day22 = stepDailyRaidScheduler(map, engine.getSettlement(), 'spring', 22);
  assert.equal(day22.raidArrived, false);
  assert.ok(day22.settlement.pendingRaidWarning, 'Watchtower archer should warn 1 day before arrival');
  assert.equal(day22.settlement.pendingRaidWarning.arrivalDay, 23);

  const day23 = stepDailyRaidScheduler(map, day22.settlement, 'spring', 23);
  assert.equal(day23.raidArrived, true);
  assert.ok(day23.settlement.activeRaid);
  assert.equal(day23.settlement.activeRaid.phase, 'alert');
});

test('v0.3.5: living Banner Bearer auto-selection, manual swap, and fallen banner penalty/recovery', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  engine.applySettlementTransform((s) => assembleDevTestRetinueState(forceUnlockTier3State(s, 1), 1));
  const afterSpawn = spawnRaidState(map, engine.getSettlement(), 'bandits', 10).settlement;
  const sq1 = afterSpawn.squads.find((s) => s.id === 'squad-1')!;
  assert.ok(sq1.bannerBearerId, 'Non-empty squad should auto-assign a living Banner Bearer');

  const members = afterSpawn.villagers.filter((v) => v.squadId === 'squad-1');
  const other = members.find((m) => m.id !== sq1.bannerBearerId)!;
  const swapped = setSquadBannerBearer(afterSpawn, 'squad-1', other.id);
  assert.equal(swapped.ok, true);
  assert.equal(swapped.settlement.squads.find((s) => s.id === 'squad-1')?.bannerBearerId, other.id);

  // Simulate dropped banner morale penalty and 2s recovery
  const battleReady = beginManualRaidBattle(swapped.settlement).settlement;
  const withDropped = {
    ...battleReady,
    squads: battleReady.squads.map((s) =>
      s.id === 'squad-1'
        ? { ...s, bannerBearerId: null, droppedBannerPos: { x: other.x, y: other.y }, bannerPickupTimer: COMBAT_RULES.bannerPickupSeconds, bannerMoralePenalty: COMBAT_RULES.bannerFallMoralePenalty }
        : s,
    ),
  };
  const droppedMetrics = computeSquadMetrics(withDropped, withDropped.squads.find((s) => s.id === 'squad-1')!);
  const normalMetrics = computeSquadMetrics(battleReady, battleReady.squads.find((s) => s.id === 'squad-1')!);
  assert.ok(droppedMetrics.moralePct < normalMetrics.moralePct, 'Fallen banner must penalize squad morale');

  const recovered = stepActiveRaidCombat(map, withDropped, 2.2, 10).settlement;
  const sqAfter = recovered.squads.find((s) => s.id === 'squad-1')!;
  assert.equal(sqAfter.droppedBannerPos, null);
  assert.ok(sqAfter.bannerBearerId, 'Nearest living squad member picks up fallen banner after ~2s');
});

test('v0.3.5: civilians take shelter indoors during active raid while fighters deploy', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  engine.applySettlementTransform((s) => spawnRaidState(map, s, 'wolves', 12).settlement);
  const stepped = stepVillagersAndConstruction(map, engine.getSettlement(), 'autumn', 0.35, 1.5, 12);
  const sheltering = stepped.villagers.filter(
    (v) => v.activityLabel.includes('укрыт') || v.isIndoors,
  );
  assert.ok(sheltering.length >= 8, 'Civilians should shelter inside Langhaus/Mead Hall during a raid');
});

test('v0.3.5: Watchtower & War Dog bonuses, phased Auto-Battle, injury penalty (-35%), and prisoner ransom/knecht', () => {
  const map = generateMap('river_valley', 842);
  const engine = new SimulationEngine(1, map);
  engine.applySettlementTransform((s) => assembleDevTestRetinueState(forceUnlockTier3State(s, 1), 1));
  const s0 = engine.getSettlement();
  const sampleFighter = s0.villagers.find((v) => v.role === 'retainer')!;

  const baseProf = computeFighterCombatProfile(sampleFighter, 'shieldwall', false, 0, true);
  const towerProf = computeFighterCombatProfile(sampleFighter, 'shieldwall', true, 0, true);
  const dogProf = computeFighterCombatProfile(sampleFighter, 'charge', false, 2, true);
  assert.ok(towerProf.range > baseProf.range * 1.3, 'Watchtower grants +35% range');
  assert.equal(towerProf.incomingDamageMult, 0.5, 'Watchtower grants -50% incoming damage');
  assert.ok(dogProf.attack > baseProf.attack, 'War dogs boost attack against wolves & in charge');

  // Auto-battle against bandits with strong retinue + militia
  engine.toggleMilitia();
  const spawned = engine.spawnRaid('bandits');
  assert.equal(spawned.ok, true);
  assert.equal(engine.getSpeed(), 0, 'Raid arrival auto-pauses game');

  const autoRes = engine.resolveRaidAutoBattle();
  assert.equal(autoRes.ok, true);
  const report = autoRes.settlement.lastBattleReport;
  assert.ok(report);
  assert.equal(report.mode, 'auto');
  assert.equal(report.outcome, 'victory');
  assert.equal(report.phases.length, 3, 'Auto-battle reports 3 phases (Обстрел -> Сшибка -> Мораль)');
  assert.ok(report.lootPfennigs > 0);
  assert.ok(report.prisonersCount > 0, 'Victory over bandits yields prisoners');

  // Test ransom branch
  const pfBefore = autoRes.settlement.resources.pfennigs;
  const ransomed = resolveRaidPrisoners(map, autoRes.settlement, 'ransom', 10);
  assert.equal(ransomed.ok, true);
  assert.ok(ransomed.settlement.resources.pfennigs > pfBefore);
  assert.equal(ransomed.settlement.lastBattleReport?.prisonersResolved, true);

  // Test knecht conversion branch
  const popBefore = autoRes.settlement.villagers.length;
  const enslaved = resolveRaidPrisoners(map, autoRes.settlement, 'knecht', 10);
  assert.equal(enslaved.ok, true);
  assert.equal(enslaved.settlement.villagers.length, popBefore + report.prisonersCount);
  assert.ok(enslaved.settlement.villagers.slice(popBefore).every((v) => v.estate === 'knecht'));

  // Injured villager penalty (-35%) and daily healing
  const healthySpeed = computeWorkSpeedMultiplier({ ...sampleFighter, injuredDays: 0 });
  const injuredSpeed = computeWorkSpeedMultiplier({ ...sampleFighter, injuredDays: 5 });
  assert.ok(injuredSpeed < healthySpeed * 0.7, 'Injured villager works at -35% speed');
  const healed1 = stepDailyRaidScheduler(map, { ...s0, nextRaidDay: 99, villagers: [{ ...sampleFighter, injuredDays: 5 }] }, 'spring', 2);
  assert.equal(healed1.settlement.villagers[0].injuredDays, 4);
});

test('v0.3.5: safe save migration from v0.3.4 payload without raid/injury/bearer fields', () => {
  const map = generateMap('deep_forest', 1204);
  const engine = new SimulationEngine(1, map);
  const raw = JSON.parse(serializeSavePayload(engine.exportSaveState())) as Record<string, unknown>;
  const rawS = raw.settlement as Record<string, unknown>;
  delete rawS.activeRaid;
  delete rawS.pendingRaidWarning;
  delete rawS.lastBattleReport;
  delete rawS.nextRaidDay;
  for (const v of rawS.villagers as Record<string, unknown>[]) {
    delete v.injuredDays;
  }
  for (const sq of rawS.squads as Record<string, unknown>[]) {
    delete sq.bannerBearerId;
    delete sq.droppedBannerPos;
  }

  const restored = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(restored);
  assert.equal(restored.settlement.activeRaid, null);
  assert.equal(restored.settlement.pendingRaidWarning, null);
  assert.equal(restored.settlement.lastBattleReport, null);
  assert.ok((restored.settlement.nextRaidDay ?? 0) >= 18);
  assert.equal(restored.settlement.villagers[0].injuredDays, 0);
  assert.equal(restored.settlement.squads[0].bannerBearerId, null);
});
