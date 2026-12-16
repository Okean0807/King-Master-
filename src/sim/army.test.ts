import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS_CONFIG } from '../data/buildingsConfig';
import {
  buildSeasonalMercenaryOffers,
  callMilitia,
  demoteRetainer,
  dismissMercenary,
  dismissMilitia,
  getMercenaryVillagers,
  getRetainerVillagers,
  getRetinueCapacity,
  getSeasonalWageForecast,
  hireMercenaryOffer,
  promoteVillagerToRetainer,
  stepArmyWagesDaily,
  toggleMilitiaMuster,
} from './army';
import { buildAllSettlementAlerts } from './alerts';
import { assembleDevTestRetinueState } from './devTools';
import { processDailyProduction } from './economy';
import { SimulationEngine } from './engine';
import { generateWorldMap } from './mapGen';
import { deserializeSavePayload, SAVE_SCHEMA_VERSION, serializeSavePayload } from './persistence';
import { calculateDailyDemand, createInitialSettlement, type BuildingInstance } from './settlement';
import {
  assignVillagerToSquad,
  clearSquadRallyPoint,
  computeSquadMetrics,
  getFormationSlotPoint,
  setSquadRallyPoint,
  setSquadStance,
} from './squads';
import { stepVillagersAndConstruction } from './villagers';

function makeBuilding(id: string, typeId: BuildingInstance['typeId'], x: number, y: number): BuildingInstance {
  const cfg = BUILDINGS_CONFIG[typeId];
  return { id, typeId, x, y, width: cfg.width, height: cfg.height, label: cfg.name, occupants: 0, status: 'completed', progress: 1 };
}

test('Militia (Heerbann) excludes Knechts, halts peaceful work, eats 1.2 kg/day, and restores previous roles on disband', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const knecht = { ...base.villagers[2], id: 'knecht-m', estate: 'knecht' as const, role: 'woodcutter' as const };
  const state = {
    ...base,
    resources: { ...base.resources, logs: 20, stone: 100, clay: 100, bogOre: 10, tools: 5 },
    villagers: [...base.villagers, knecht],
    population: base.villagers.length + 1,
  };

  const woodBefore = state.villagers.find((v) => v.role === 'woodcutter' && v.estate !== 'knecht')!;
  const mustered = toggleMilitiaMuster(state, 5);
  assert.equal(mustered.ok, true);
  assert.equal(mustered.settlement.militiaActive, true);
  // 12 eligible (8 friling + 3 lat + 1 edeling), 1 knecht stays civilian woodcutter
  assert.equal(mustered.settlement.militiaPreviousRoles[knecht.id], undefined);
  assert.equal(mustered.settlement.militiaPreviousRoles[woodBefore.id], 'woodcutter');

  // Food demand rises to 1.2 kg for active militia + 1.0 kg for knecht = 12 * 1.2 + 1.0 = 15.4
  assert.equal(calculateDailyDemand(mustered.settlement, 'spring').foodKgPerDay, 15.4);

  // During militia muster, non-knecht farmers/smiths/hunters do not produce peaceful goods; knecht woodcutter still works
  const produced = processDailyProduction({
    ...mustered.settlement,
    villagers: mustered.settlement.villagers.filter((v) => v.estate !== 'knecht'),
    population: mustered.settlement.villagers.length - 1,
  }, 'spring', 5, 5);
  assert.equal(produced.dailyFlows.logsDelta, 0);
  assert.equal(produced.dailyFlows.foodProducedKg, 0);

  // Disband restores previous roles cleanly
  const disbanded = toggleMilitiaMuster(mustered.settlement, 6);
  assert.equal(disbanded.ok, true);
  assert.equal(disbanded.settlement.militiaActive, false);
  assert.equal(disbanded.settlement.villagers.find((v) => v.id === woodBefore.id)?.role, 'woodcutter');
  assert.equal(disbanded.settlement.villagers.find((v) => v.id === woodBefore.id)?.squadId, null);
});

test('Retinue (Gefolgschaft) enforces estate/capacity limits, 1.5 kg food, and 20 pf/season (every 15d)', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const edeling = base.villagers.find((v) => v.estate === 'edeling')!;
  const frilings = base.villagers.filter((v) => v.estate === 'friling');
  const lat = base.villagers.find((v) => v.estate === 'lat')!;

  assert.equal(getRetinueCapacity(base.buildings), 2);
  assert.equal(promoteVillagerToRetainer(base, lat.id, 1).ok, false);

  const r1 = promoteVillagerToRetainer(base, edeling.id, 1);
  assert.equal(r1.ok, true);
  const r2 = promoteVillagerToRetainer(r1.settlement, frilings[0].id, 1);
  assert.equal(r2.ok, true);
  // 3rd exceeds base capacity 2
  assert.equal(promoteVillagerToRetainer(r2.settlement, frilings[1].id, 1).ok, false);

  // Adding Garrison House increases capacity by +8 -> 10
  const withGarrison = {
    ...r2.settlement,
    resources: { ...r2.settlement.resources, pfennigs: 100 },
    buildings: [...r2.settlement.buildings, makeBuilding('garrison-1', 'garrison_house', 38, 42)],
  };
  assert.equal(getRetinueCapacity(withGarrison.buildings), 10);
  const r3 = promoteVillagerToRetainer(withGarrison, frilings[1].id, 1);
  assert.equal(r3.ok, true);
  assert.equal(getRetainerVillagers(r3.settlement.villagers).length, 3);

  // 3 retainers * 1.5 kg + 9 civilians * 1.0 kg = 13.5 kg/day
  assert.equal(calculateDailyDemand(r3.settlement, 'spring').foodKgPerDay, 13.5);
  assert.equal(getSeasonalWageForecast(r3.settlement).retainerSeasonPf, 60);

  // Day 15 payday deducts 60 / 3 = 20 пф.
  const paid = stepArmyWagesDaily(r3.settlement, 15, false, 1);
  assert.equal(paid.resources.pfennigs, 80);

  // Demote back to peaceful role
  const demoted = demoteRetainer(paid, frilings[1].id, 'smith', 16);
  assert.equal(demoted.ok, true);
  assert.equal(demoted.settlement.villagers.find((v) => v.id === frilings[1].id)?.role, 'smith');
});

test('Mercenaries unlock Danes with River Pier, hire/dismiss cleanly, and desert with 10% treasury after 3 unpaid days', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);

  const noPierOffers = buildSeasonalMercenaryOffers(base.buildings, 1);
  assert.equal(noPierOffers.some((o) => o.origin === 'dane_vikings'), false);

  const withPierBuildings = [...base.buildings, makeBuilding('pier-1', 'river_pier', map.landmarks.portSite.x, map.landmarks.portSite.y)];
  const pierOffers = buildSeasonalMercenaryOffers(withPierBuildings, 2);
  const daneOffer = pierOffers.find((o) => o.origin === 'dane_vikings');
  assert.ok(daneOffer);

  const ready = {
    ...base,
    buildings: withPierBuildings,
    mercenaryOffers: pierOffers,
    resources: { ...base.resources, pfennigs: 600 },
  };
  const hired = hireMercenaryOffer(map, ready, daneOffer.id, 10, 'squad-2');
  assert.equal(hired.ok, true);
  const mercs = getMercenaryVillagers(hired.settlement.villagers);
  assert.equal(mercs.length, daneOffer.fighterCount);
  assert.equal(mercs[0].equipment.armor, 'chainmail');

  // Simulate unpaid payday on Day 15 (treasury = 0) -> triggers red alert, then 3 days -> desertion taking 10% treasury if replenished
  let unpaid = { ...hired.settlement, resources: { ...hired.settlement.resources, pfennigs: 0 } };
  unpaid = stepArmyWagesDaily(unpaid, 15, false, 2);
  assert.equal(unpaid.mercenaryUnpaidDays, 1);
  const alerts = buildAllSettlementAlerts(unpaid, 'spring', 15);
  assert.equal(alerts.some((a) => a.kind === 'mercenary_unpaid' && a.severity === 'danger'), true);

  // Day 16 (2/3)
  unpaid = stepArmyWagesDaily(unpaid, 16, false, 2);
  assert.equal(unpaid.mercenaryUnpaidDays, 2);

  // Give 20 pf (< debt) on Day 17 (3/3) -> mercenaries desert taking 10% of 20 = 2 pf.
  unpaid = stepArmyWagesDaily({ ...unpaid, resources: { ...unpaid.resources, pfennigs: 20 } }, 17, false, 2);
  assert.equal(getMercenaryVillagers(unpaid.villagers).length, 0);
  assert.equal(unpaid.resources.pfennigs, 18);
  assert.equal(unpaid.mercenaryUnpaidDays, 0);

  // Hire and manual dismiss check
  const slavOffer = ready.mercenaryOffers.find((o) => o.origin === 'slav_spears')!;
  const hiredSlav = hireMercenaryOffer(map, ready, slavOffer.id, 20, 'squad-1');
  assert.equal(hiredSlav.ok, true);
  const oneMerc = getMercenaryVillagers(hiredSlav.settlement.villagers)[0];
  const dismissed = dismissMercenary(hiredSlav.settlement, oneMerc.id, 21);
  assert.equal(dismissed.ok, true);
  assert.equal(getMercenaryVillagers(dismissed.settlement.villagers).length, slavOffer.fighterCount - 1);
});

test('Squad banners, stances, combat metrics, marching formation, DEV test retinue, and v0.3.1 save migration work', () => {
  const map = generateWorldMap(842);
  const engine = new SimulationEngine(1, map);
  const assembled = assembleDevTestRetinueState(engine.getSettlement(), 5);
  assert.equal(getRetainerVillagers(assembled.villagers).length, 4);

  const sq1 = assembled.squads[0];
  const mShield = computeSquadMetrics(assembled, sq1);
  assert.equal(mShield.memberCount, 4);
  assert.ok(mShield.combatPower > 50);
  assert.ok(mShield.moralePct > 50);

  // Cannot place banner in the river
  const riverTile = { x: map.landmarks.portSite.x + 5, y: map.landmarks.portSite.y };
  assert.equal(setSquadRallyPoint(map, assembled, sq1.id, riverTile.x + 0.5, riverTile.y + 0.5).ok, false);

  // Place banner on passable clearing near center
  const rally = { x: map.landmarks.clearingCenter.x + 4.5, y: map.landmarks.clearingCenter.y + 4.5 };
  const placed = setSquadRallyPoint(map, assembled, sq1.id, rally.x, rally.y);
  assert.equal(placed.ok, true);

  // Step movement -> squad fighters march toward their formation slots
  const vBefore = placed.settlement.villagers.find((v) => v.squadId === sq1.id)!;
  const targetSlot = getFormationSlotPoint(map, placed.settlement.buildings, rally, 'shieldwall', 0, 4);
  const distBefore = Math.hypot(vBefore.x - targetSlot.x, vBefore.y - targetSlot.y);
  const movedState = stepVillagersAndConstruction(map, placed.settlement, 'spring', 0.4, 2, 5);
  const vAfter = movedState.villagers.find((v) => v.id === vBefore.id)!;
  const distAfter = Math.hypot(vAfter.x - targetSlot.x, vAfter.y - targetSlot.y);
  assert.ok(distAfter < distBefore);

  // Retreat clears banner
  const retreated = setSquadStance(movedState, sq1.id, 'retreat');
  assert.equal(retreated.ok, true);
  assert.equal(retreated.settlement.squads[0].rallyPoint, null);

  // Clear banner directly & reassign squad
  const rePlaced = setSquadRallyPoint(map, retreated.settlement, sq1.id, rally.x, rally.y).settlement;
  assert.equal(clearSquadRallyPoint(rePlaced, sq1.id).settlement.squads[0].rallyPoint, null);
  assert.equal(assignVillagerToSquad(rePlaced, vBefore.id, 'squad-2').settlement.villagers.find((v) => v.id === vBefore.id)?.squadId, 'squad-2');

  // Migrate v0.3.1 save missing all v0.3.2 army fields
  const rawSave = JSON.parse(
    serializeSavePayload({
      version: SAVE_SCHEMA_VERSION,
      savedAtIso: '2026-01-01T00:00:00.000Z',
      mapSeed: map.seed,
      totalTicks: 1200,
      lastProcessedDay: 0,
      lastMealSlot: 0,
      speed: 1,
      settlement: engine.getSettlement(),
    }),
  );
  delete rawSave.settlement.militiaActive;
  delete rawSave.settlement.militiaPreviousRoles;
  delete rawSave.settlement.squads;
  delete rawSave.settlement.mercenaryOffers;
  delete rawSave.settlement.mercenaryUnpaidDays;
  delete rawSave.settlement.mercenaryDebtPfennigs;
  delete rawSave.settlement.villagers[0].squadId;
  delete rawSave.settlement.villagers[0].isMercenary;
  const restored = deserializeSavePayload(JSON.stringify(rawSave));
  assert.ok(restored);
  assert.equal(restored.settlement.militiaActive, false);
  assert.equal(restored.settlement.squads.length, 4);
  assert.ok(restored.settlement.mercenaryOffers.length >= 2);
  assert.equal(restored.settlement.villagers[0].squadId, null);
  assert.equal(restored.settlement.villagers[0].isMercenary, false);
});

test('callMilitia auto-assigns squad-4 & village rallyPoint, issues spare spears/shields, marches units, and dismissMilitia restores roles', () => {
  const map = generateWorldMap(842);
  const base = createInitialSettlement(map);
  const prepared = {
    ...base,
    equipmentStock: { ...base.equipmentStock, spear: 3, roundShield: 2 },
    villagers: base.villagers.map((v, idx) =>
      idx === 1 ? { ...v, role: 'woodcutter' as const, x: map.landmarks.clearingCenter.x - 13, y: map.landmarks.clearingCenter.y + 1 } : v,
    ),
  };

  // callMilitia assigns eligible villagers to squad-4, auto-places village rallyPoint, and issues spare spears/shields
  const mustered = callMilitia(prepared, 5, map);
  assert.equal(mustered.ok, true);
  assert.equal(mustered.settlement.militiaActive, true);
  assert.equal(mustered.settlement.equipmentStock.spear, 0);
  assert.equal(mustered.settlement.equipmentStock.roundShield, 0);

  const sq4 = mustered.settlement.squads.find((s) => s.id === 'squad-4')!;
  assert.ok(sq4.rallyPoint !== null);
  assert.equal(sq4.rallyIsVillageDefault, true);
  assert.equal(sq4.stance, 'shieldwall');

  const tracked = mustered.settlement.villagers[1];
  assert.equal(tracked.squadId, 'squad-4');
  assert.equal(tracked.equipment.weapon, 'spear');
  assert.equal(tracked.equipment.shield, 'roundShield');

  // Step simulation ticks -> villager marches directly toward rally formation slot
  const distStart = Math.hypot(tracked.x - sq4.rallyPoint.x, tracked.y - sq4.rallyPoint.y);
  let simState = mustered.settlement;
  for (let i = 0; i < 10; i += 1) {
    simState = stepVillagersAndConstruction(map, simState, 'spring', 0.4, 0.5, 5);
  }
  const movedTracked = simState.villagers.find((v) => v.id === tracked.id)!;
  const distAfterMarch = Math.hypot(movedTracked.x - sq4.rallyPoint.x, movedTracked.y - sq4.rallyPoint.y);
  assert.ok(distAfterMarch < distStart - 2);
  assert.ok(movedTracked.targetX !== tracked.x || movedTracked.targetY !== tracked.y);

  // Moving the banner & switching stance to charge redirects militia immediately
  const newBanner = { x: map.landmarks.clearingCenter.x + 8.5, y: map.landmarks.clearingCenter.y + 4.5 };
  const movedBanner = setSquadRallyPoint(map, simState, 'squad-4', newBanner.x, newBanner.y);
  assert.equal(movedBanner.ok, true);
  assert.equal(movedBanner.settlement.squads.find((s) => s.id === 'squad-4')?.rallyIsVillageDefault, false);
  const charged = setSquadStance(movedBanner.settlement, 'squad-4', 'charge').settlement;
  const distToNewBefore = Math.hypot(movedTracked.x - newBanner.x, movedTracked.y - newBanner.y);
  const marchedToNew = stepVillagersAndConstruction(map, charged, 'spring', 0.45, 2, 5);
  const afterNew = marchedToNew.villagers.find((v) => v.id === tracked.id)!;
  const distToNewAfter = Math.hypot(afterNew.x - newBanner.x, afterNew.y - newBanner.y);
  assert.ok(distToNewAfter < distToNewBefore - 1);

  // dismissMilitia restores original role, clears squadId, and returns temporary spears/shields to stock
  const dismissed = dismissMilitia(marchedToNew, 6);
  assert.equal(dismissed.ok, true);
  assert.equal(dismissed.settlement.militiaActive, false);
  assert.equal(dismissed.settlement.equipmentStock.spear, 3);
  assert.equal(dismissed.settlement.equipmentStock.roundShield, 2);
  const restoredTracked = dismissed.settlement.villagers.find((v) => v.id === tracked.id)!;
  assert.equal(restoredTracked.role, 'woodcutter');
  assert.equal(restoredTracked.squadId, null);
  assert.equal(restoredTracked.equipment.weapon, null);

  // Ordering 'retreat' on squad-4 while mustered also cleanly disbands militia & returns temporary gear
  const reMustered = callMilitia(dismissed.settlement, 7, map).settlement;
  const retreated = setSquadStance(reMustered, 'squad-4', 'retreat');
  assert.equal(retreated.ok, true);
  assert.equal(retreated.settlement.militiaActive, false);
  assert.equal(retreated.settlement.equipmentStock.spear, 3);
  assert.equal(retreated.settlement.villagers.find((v) => v.id === tracked.id)?.role, 'woodcutter');
});

