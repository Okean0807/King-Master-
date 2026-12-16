import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_BUILDING_ORDER, BUILDINGS_CONFIG } from '../data/buildingsConfig';
import { RESOURCE_META } from '../data/resourcesConfig';
import { SAXONY_START_SITES, getCapitalNodeCoords, getStartSiteById } from '../data/saxonyStartSites';
import { TIER5_BUILDING_ORDER, TIER5_RULES } from '../data/tier5BuildingsConfig';
import { APP_VERSION } from '../data/worldConfig';
import { buildAllSettlementAlerts } from './alerts';
import { getFeudalTitle, getFeudalTitleId } from './dynastyTypes';
import { resolveHistoricalEventChoice, triggerHistoricalEvent } from './events';
import { generateMap } from './mapGen';
import { deserializeSavePayload, SAVE_SCHEMA_VERSION, serializeSavePayload } from './persistence';
import { createInitialSettlement, type BuildingInstance, type SettlementState } from './settlement';
import { buildRiverBoat, computeCustomsTollPfennigs, getRiverTradeMultiplier } from './tier4';
import {
  addDevSilverState,
  forceUnlockTier5State,
  getMaxRiverBoats,
  getSeigniorageMultiplier,
  getTier5UpgradeStatus,
  mintSilverCoins,
  upgradeSettlementToTier5,
} from './tier5';
import {
  assignVassalGovernor,
  callVassalLevy,
  canPeacefullyVassalize,
  devVassalizeNearestVillage,
  getVassalLoyalty,
  setVassalTributeRate,
  stepVassalsSeasonal,
  vassalizeNodePeacefully,
} from './vassals';
import {
  devCompleteAllWorldAgents,
  dispatchMilitaryExpedition,
  dispatchTradeAgent,
} from './worldAgents';
import { computeOneWayDays } from './worldTick';

function mkBuilding(id: string, typeId: BuildingInstance['typeId'], x: number, y: number): BuildingInstance {
  const cfg = BUILDINGS_CONFIG[typeId];
  return {
    id, typeId, x, y, width: cfg.width, height: cfg.height,
    label: cfg.name, occupants: 0, status: 'completed', progress: 1,
  };
}

function makeBaseSettlement(startSiteId?: string): SettlementState {
  const site = getStartSiteById(startSiteId);
  const map = generateMap(site.biomeId, site.defaultSeed);
  return createInitialSettlement(map, startSiteId);
}

test('v0.5.2: APP_VERSION, silver resource, 4 Tier 5 buildings (33 total), and Saxony start sites', () => {
  assert.equal(APP_VERSION, 'v2.4.0');
  assert.equal(RESOURCE_META.silver.unit, 'кг');
  assert.equal(TIER5_BUILDING_ORDER.length, 4);
  assert.equal(ALL_BUILDING_ORDER.length, 36);
  assert.equal(SAXONY_START_SITES.length, 12);

  const sDefault = makeBaseSettlement();
  const sHarz = makeBaseSettlement('harz_foothills');
  const capDefault = getCapitalNodeCoords(sDefault.worldMap);
  const capHarz = getCapitalNodeCoords(sHarz.worldMap);
  assert.notEqual(capDefault.x, capHarz.x);
  assert.equal(capHarz.x, 940);
  assert.equal(capHarz.y, 1020);
  const daysFromAller = computeOneWayDays('rammelsberg', false, 'summer', sDefault.worldMap);
  const daysFromHarz = computeOneWayDays('rammelsberg', false, 'summer', sHarz.worldMap);
  assert.ok(daysFromHarz < daysFromAller, `Expected ${daysFromHarz} < ${daysFromAller}`);
});

test('v0.5.2: Peaceful vassalization, governor bonuses, seasonal tribute with Mint seigniorage, and levy call', () => {
  let s = makeBaseSettlement();
  s = {
    ...s,
    settlementTier: 3,
    worldMap: {
      ...s.worldMap!,
      nodes: {
        ...s.worldMap!.nodes,
        rethen: { ...s.worldMap!.nodes.rethen, relations: 85 },
        luneburg: { ...s.worldMap!.nodes.luneburg, relations: 85, vassalized: true, vassalLoyalty: 65, tributeRate: 'normal' },
        rammelsberg: { ...s.worldMap!.nodes.rammelsberg, relations: 85, vassalized: true, vassalLoyalty: 65, tributeRate: 'normal' },
      },
    },
  };

  assert.equal(canPeacefullyVassalize(s, 'rethen').ok, true);
  const vRes = vassalizeNodePeacefully(s, 'rethen', 50);
  assert.equal(vRes.ok, true);
  s = vRes.settlement;
  assert.equal(s.worldMap!.nodes.rethen.vassalized, true);
  assert.equal(getVassalLoyalty(s.worldMap!.nodes.rethen), 70);

  // Assign retainer governor (+10 garrison)
  const retVillager = s.villagers[0];
  const gBefore = s.worldMap!.nodes.rethen.garrison;
  const govRes = assignVassalGovernor(s, 'rethen', { kind: 'retainer', id: retVillager.id, name: retVillager.name }, 51);
  assert.equal(govRes.ok, true);
  s = govRes.settlement;
  assert.equal(s.worldMap!.nodes.rethen.garrison, gBefore + 10);

  // Assign dynasty governor (+15 loyalty) to luneburg
  const dGov = assignVassalGovernor(s, 'luneburg', { kind: 'dynasty', id: 'child-test', name: 'Бруно' }, 52);
  assert.equal(dGov.ok, true);
  s = dGov.settlement;
  assert.equal(getVassalLoyalty(s.worldMap!.nodes.luneburg), 80);

  // Seasonal tribute with Mint (+15% seigniorage) yields pfennigs + salt + silver + iron + grain
  const sWithMint: SettlementState = {
    ...s,
    buildings: [...s.buildings, mkBuilding('b-mint', 'mint', 30, 30)],
  };
  assert.equal(getSeigniorageMultiplier(sWithMint), 1.15);
  const pfBefore = sWithMint.resources.pfennigs;
  const saltBefore = sWithMint.resources.salt;
  const silverBefore = sWithMint.resources.silver;
  const grainBefore = sWithMint.resources.grain;
  const afterTrib = stepVassalsSeasonal(sWithMint, 46);
  assert.ok(afterTrib.resources.pfennigs > pfBefore);
  assert.ok(afterTrib.resources.salt > saltBefore);
  assert.ok(afterTrib.resources.silver > silverBefore);
  assert.ok(afterTrib.resources.grain > grainBefore);

  // Call vassal levy (-10 loyalty, adds pendingLevyBonus, blocked on cooldown)
  const loyBefore = getVassalLoyalty(afterTrib.worldMap!.nodes.rethen);
  const levy1 = callVassalLevy(afterTrib, 'rethen', 50);
  assert.equal(levy1.ok, true);
  assert.ok((levy1.settlement.worldMap!.pendingLevyBonus ?? 0) >= 4);
  assert.equal(getVassalLoyalty(levy1.settlement.worldMap!.nodes.rethen), loyBefore - 10);
  assert.equal(callVassalLevy(levy1.settlement, 'rethen', 60).ok, false);
});

test('v0.5.2: High tribute lowers loyalty, triggers disloyal HUD alert (<20%), and rebels (<10%)', () => {
  let s = makeBaseSettlement();
  const devRes = devVassalizeNearestVillage(s, 10);
  assert.equal(devRes.ok, true);
  s = devRes.settlement;
  const vId = Object.values(s.worldMap!.nodes).find((n) => n.vassalized)!.id;

  // Set high tribute rate & low loyalty -> alert triggers at < 20%
  s = setVassalTributeRate(s, vId, 'high').settlement;
  s = {
    ...s,
    worldMap: {
      ...s.worldMap!,
      nodes: { ...s.worldMap!.nodes, [vId]: { ...s.worldMap!.nodes[vId], vassalLoyalty: 15 } },
    },
  };
  const alerts = buildAllSettlementAlerts(s, 'summer', 30);
  assert.ok(alerts.some((a) => a.kind === 'vassal_disloyal'), 'Expected vassal_disloyal HUD alert');

  // Seasonal tick with high tribute (-12 loyalty) pushes 15 -> 3 < 10 => rebellion!
  const afterReb = stepVassalsSeasonal(s, 91);
  assert.equal(afterReb.worldMap!.nodes[vId].vassalized, false);
  assert.equal(afterReb.worldMap!.nodes[vId].relations, -80);
});

test('v0.5.2: Tier 4 -> Tier 5 upgrade checklist, Mint smelting, Guild Port boats, Pfalz Herzog title, Cathedral -50% plague', () => {
  let s = makeBaseSettlement();
  const extraVillagers = Array.from({ length: 36 - s.villagers.length }, (_, i) => ({
    ...s.villagers[0],
    id: `v-t5-${i}`,
    name: `Горожанин ${i}`,
  }));
  s = {
    ...s,
    settlementTier: 4,
    villagers: [...s.villagers, ...extraVillagers],
    population: 36,
    dynasty: { ...s.dynasty!, prestige: 85 },
    resources: { ...s.resources, pfennigs: 1300, charcoal: 60, logs: 60, cloth: 20, iron: 20 },
    buildings: [
      ...s.buildings,
      mkBuilding('b-berg', 'bergfried', 32, 32),
      mkBuilding('b-ch', 'church', 36, 32),
      mkBuilding('b-cust', 'customs_post', 40, 32),
    ],
  };

  assert.equal(getTier5UpgradeStatus(s).canUpgrade, false);
  s = devVassalizeNearestVillage(s, 20).settlement;
  assert.equal(getTier5UpgradeStatus(s).canUpgrade, true);
  const up = upgradeSettlementToTier5(s, 21);
  assert.equal(up.ok, true);
  assert.equal(up.settlement.settlementTier, 5);
  assert.equal(up.settlement.resources.pfennigs, 700);

  // Add silver + Mint -> 1 kg silver + 20 kg charcoal -> +180 pfennigs
  s = addDevSilverState(up.settlement, 5, 22);
  assert.equal(s.resources.silver, 5);
  s = { ...s, buildings: [...s.buildings, mkBuilding('b-mint', 'mint', 28, 28)] };
  const mintRes = mintSilverCoins(s, 23);
  assert.equal(mintRes.ok, true);
  assert.equal(mintRes.settlement.resources.silver, 4);
  assert.equal(mintRes.settlement.resources.charcoal, 40);
  assert.equal(mintRes.settlement.resources.pfennigs, 700 + TIER5_RULES.mint.pfennigsOutput);

  // Customs toll gets +15% seigniorage with Mint
  assert.ok(computeCustomsTollPfennigs(mintRes.settlement, 1000) > computeCustomsTollPfennigs(up.settlement, 1000));

  // Guild Port boosts river trade +50% and raises boat cap to 10
  const sPort: SettlementState = {
    ...mintRes.settlement,
    riverBoatsCount: 6,
    buildings: [...mintRes.settlement.buildings, mkBuilding('b-gport', 'guild_port', 20, 20)],
  };
  assert.equal(getMaxRiverBoats(sPort), 10);
  assert.ok(getRiverTradeMultiplier(sPort) >= 2.99);
  const boat7 = buildRiverBoat(sPort, 24);
  assert.equal(boat7.ok, true);
  assert.equal(boat7.settlement.riverBoatsCount, 7);

  // Pfalz unlocks Herzog title immediately
  assert.equal(getFeudalTitleId(5, 85, true), 'herzog');
  assert.ok(getFeudalTitle(5, 85, true).label.includes('Герцог'));

  // Cathedral reduces winter_plague sickness duration & damage by 50%
  const mapEvt = generateMap('river_valley', 1001);
  const basePlague = triggerHistoricalEvent(up.settlement, 'winter', 150, 'winter_plague');
  const noCathRes = resolveHistoricalEventChoice(mapEvt, basePlague, 'pray_only', 150, 2);
  const withCathBase = triggerHistoricalEvent(
    { ...up.settlement, buildings: [...up.settlement.buildings, mkBuilding('b-cath', 'cathedral', 24, 24)] },
    'winter',
    150,
    'winter_plague',
  );
  const withCathRes = resolveHistoricalEventChoice(mapEvt, withCathBase, 'pray_only', 150, 2);
  assert.ok((withCathRes.settlement.villagers[0].injuredDays ?? 0) < (noCathRes.settlement.villagers[0].injuredDays ?? 0));
  assert.ok(withCathRes.settlement.villagers[0].health > noCathRes.settlement.villagers[0].health);
});

test('v0.5.2: Harz silver trade and expedition consume pendingLevyBonus; safe migration of v0.5.1.1 & Tier 5 saves', () => {
  let s = makeBaseSettlement('harz_foothills');
  s = {
    ...s,
    resources: { ...s.resources, pfennigs: 500, grain: 300, meatFresh: 200 },
    villagers: s.villagers.map((v, i) => (i < 4 ? { ...v, role: 'retainer', squadId: 'squad-1' } : v)),
  };

  // Buy silver at Rammelsberg (Harz)
  const tr = dispatchTradeAgent(s, 'rammelsberg', false, 'silver', 'summer', 30);
  assert.equal(tr.ok, true);
  const afterTrade = devCompleteAllWorldAgents(tr.settlement, 'summer', 40, 1);
  assert.ok(afterTrade.resources.silver > 0, 'Expected silver purchased from Harz mines');

  // Pending levy bonus is attached to military expedition and cleared from reserve
  const withLevy: SettlementState = {
    ...afterTrade,
    worldMap: { ...afterTrade.worldMap!, pendingLevyBonus: 5 },
  };
  const exp = dispatchMilitaryExpedition(withLevy, 'heide_bandits', 'squad-1', 'raid', 'summer', 41);
  assert.equal(exp.ok, true);
  assert.equal(exp.settlement.worldMap!.pendingLevyBonus, 0);
  assert.equal(exp.settlement.worldMap!.agents[0].levyBonusFighters, 5);

  // Safe migration of legacy v0.5.1.1 save and Tier 5 round-trip
  const t5 = forceUnlockTier5State(devVassalizeNearestVillage(s, 10).settlement, 11);
  const raw = JSON.parse(
    serializeSavePayload({
      version: SAVE_SCHEMA_VERSION,
      savedAtIso: '2026-01-01T00:00:00.000Z',
      mapSeed: 1420,
      biomeId: 'rocky_foothills',
      totalTicks: 1000,
      lastProcessedDay: 45,
      lastMealSlot: 0,
      speed: 1,
      settlement: t5,
    }),
  );
  const loadedT5 = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(loadedT5);
  assert.equal(loadedT5.settlement.settlementTier, 5);
  assert.equal(loadedT5.settlement.worldMap?.capitalSiteId, 'harz_foothills');

  // Simulate legacy v0.5.1.1 payload missing silver & capitalCoords
  delete raw.settlement.resources.silver;
  delete raw.settlement.worldMap.capitalSiteId;
  delete raw.settlement.worldMap.capitalCoords;
  raw.settlement.settlementTier = 4;
  const migrated = deserializeSavePayload(JSON.stringify(raw));
  assert.ok(migrated);
  assert.equal(migrated.settlement.resources.silver, 0);
  assert.ok(migrated.settlement.worldMap?.capitalCoords);
});
