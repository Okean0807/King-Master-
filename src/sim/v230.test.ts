import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_VERSION } from '../data/worldConfig';
import { formAiMarriageAlliance, getNodeMarriageAllies } from './aiAlliances';
import { appointCourtAdvisor, getCourtBonuses } from './court';
import { resolveCourtPlotDecision, triggerCourtPlot } from './courtIntrigue';
import { applyCourtQuartersDailyLoyalty, assignAdvisorToRoom, evaluateAdvisorQuarters } from './courtQuarters';
import { enactImperialClaim, getDucalInfluence } from './ducalInfluence';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { applyBlueprint, instantCompleteModularBuild } from './modularActions';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { getPfalzDefenseBonus, isRoomSuitableForSeat, relocateSeatOfPower } from './pfalzSeat';
import type { SettlementState } from './settlement';

test('v2.3.0: APP_VERSION is v2.3.0', () => {
  assert.equal(APP_VERSION, 'v2.3.0');
});

test('v2.3.0: advisor on Tier 2+ without private quarters loses loyalty; noble_chambers grants bonus', () => {
  const map = generateMap('river_valley', 910);
  const engine = new SimulationEngine(1, map);
  let s: SettlementState = {
    ...engine.getSettlement(),
    settlementTier: 2,
    resources: { ...engine.getSettlement().resources, logs: 400, clay: 400, stone: 400, iron: 50, hides: 20, pfennigs: 500 },
  };
  const v = s.villagers.find((x) => x.age >= 16 && x.estate !== 'knecht')!;
  s = appointCourtAdvisor(s, 'marshal', v.id, 5).settlement;

  // Without quarters -> humiliating_quarters & loyalty drops
  const qBad = evaluateAdvisorQuarters(s, 'marshal');
  assert.equal(qBad.status, 'humiliating_quarters');
  assert.ok(qBad.dailyLoyaltyDelta < 0);
  const beforeLoy = s.court!.advisors.marshal!.loyalty;
  const afterDrop = applyCourtQuartersDailyLoyalty(s);
  assert.ok(afterDrop.court!.advisors.marshal!.loyalty < beforeLoy);

  // Build advisor_6x6 noble_chambers and assign it -> decent_chambers & loyalty rises + efficiency bonus
  const ox = map.landmarks.clearingCenter.x - 10;
  const oy = map.landmarks.clearingCenter.y + 8;
  const bpRes = applyBlueprint(afterDrop, map, 'advisor_6x6', ox, oy);
  assert.equal(bpRes.ok, true);
  const done = instantCompleteModularBuild(bpRes.settlement, map).settlement;
  const chamber = done.modularRooms!.find((r) => r.roomType === 'noble_chambers')!;
  assert.ok(chamber);

  const assigned = assignAdvisorToRoom(done, 'marshal', chamber.id).settlement;
  const qGood = evaluateAdvisorQuarters(assigned, 'marshal');
  assert.ok(qGood.status === 'decent_chambers' || qGood.status === 'stone_rug_chambers');
  assert.ok(qGood.dailyLoyaltyDelta > 0);
  assert.ok(qGood.efficiencyBonus >= 0.1);
  assert.ok(getCourtBonuses(assigned).marshalMoraleBonus > getCourtBonuses(afterDrop).marshalMoraleBonus);
});

test('v2.3.0: relocating seat to stone Pfalz on Castle Hill awards Prestige, Influence, defense & preserves lower town', () => {
  const map = generateMap('river_valley', 911);
  const engine = new SimulationEngine(1, map);
  const hill = map.castleHillBounds!;
  assert.ok(hill, 'Castle Hill bounds must exist on 160x160 map');

  let s: SettlementState = {
    ...engine.getSettlement(),
    settlementTier: 3,
    resources: { ...engine.getSettlement().resources, stone: 1500, clay: 600, iron: 100, hides: 40, logs: 200, pfennigs: 500 },
  };
  const initialBuildingCount = s.buildings.length;
  const ox = hill.x + 2;
  const oy = hill.y + 2;
  const bpRes = applyBlueprint(s, map, 'pfalz_core_14x10', ox, oy);
  assert.equal(bpRes.ok, true, bpRes.reason);
  s = instantCompleteModularBuild(bpRes.settlement, map).settlement;

  const throneRoom = s.modularRooms!.find((r) => isRoomSuitableForSeat(r));
  assert.ok(throneRoom, 'Pfalz blueprint must produce a suitable throne room');

  const prePrestige = s.dynasty?.prestige ?? 0;
  const preInf = getDucalInfluence(s).influence;
  const rel = relocateSeatOfPower(s, map, throneRoom.id, 10);
  assert.equal(rel.ok, true);

  assert.equal(rel.settlement.pfalzSeat?.seatRoomId, throneRoom.id);
  assert.equal(rel.settlement.pfalzSeat?.isOnCastleHill, true);
  assert.equal(rel.settlement.buildings.length, initialBuildingCount, 'Lower town buildings must remain intact');
  assert.equal(getPfalzDefenseBonus(rel.settlement), 0.15);
  assert.ok((rel.settlement.dynasty?.prestige ?? 0) >= prePrestige + 15);
  assert.ok(getDucalInfluence(rel.settlement).influence >= preInf + 10);
});

test('v2.3.0: CourtPlot triggers and resolves cleanly across all 4 decisions', () => {
  const map = generateMap('river_valley', 912);
  const engine = new SimulationEngine(1, map);
  const base: SettlementState = {
    ...engine.getSettlement(),
    settlementTier: 3,
    resources: { ...engine.getSettlement().resources, pfennigs: 200 },
  };
  const v = base.villagers.find((x) => x.age >= 16 && x.estate !== 'knecht')!;
  const withAdv = appointCourtAdvisor(base, 'steward', v.id, 2).settlement;
  const disloyal: SettlementState = {
    ...withAdv,
    court: {
      advisors: {
        ...withAdv.court!.advisors,
        steward: { ...withAdv.court!.advisors.steward!, loyalty: 15 },
      },
    },
  };

  for (const decision of ['imprison', 'banish', 'thing_trial', 'hush_bribe'] as const) {
    const plotted = triggerCourtPlot(disloyal, 'winter', 40, 123, 'steward');
    assert.ok(plotted.courtIntrigue?.activePlot, `Plot should trigger before ${decision}`);
    const resolved = resolveCourtPlotDecision(plotted, decision, 41, 777);
    assert.equal(resolved.ok, true);
    assert.equal(resolved.settlement.courtIntrigue?.activePlot, null);
  }
});

test('v2.3.0: ducalInfluence claim, AI marriage alliance, and v2.2.0 -> v2.3.0 migration', () => {
  const map = generateMap('river_valley', 913);
  const engine = new SimulationEngine(1, map);
  let s: SettlementState = {
    ...engine.getSettlement(),
    resources: { ...engine.getSettlement().resources, pfennigs: 300 },
    ducalInfluence: { influence: 60, royalProtectionUntilDay: 0 },
  };
  const claimRes = enactImperialClaim(s, 'bremen', 12);
  assert.equal(claimRes.ok, true);
  assert.ok(claimRes.settlement.playerClaims?.includes('bremen'));

  s = formAiMarriageAlliance(claimRes.settlement, 14, 999);
  assert.ok((s.worldMap?.aiAlliances?.length ?? 0) >= 1);
  const al = s.worldMap!.aiAlliances![0]!;
  assert.ok(getNodeMarriageAllies(s.worldMap, al.nodeAId).some((x) => x.id === al.nodeBId));

  // Migration v2.2.0 -> v2.3.0
  const raw = serializeSavePayload(engine.exportSaveState());
  const legacy = JSON.parse(raw) as { settlement: Record<string, unknown> };
  delete legacy.settlement.pfalzSeat;
  delete legacy.settlement.advisorRooms;
  const migrated = deserializeSavePayload(JSON.stringify(legacy));
  assert.ok(migrated);
  assert.equal(migrated.settlement.pfalzSeat?.seatRoomId, null);
  assert.deepEqual(migrated.settlement.advisorRooms, {});
});
