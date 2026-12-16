import assert from 'node:assert/strict';
import test from 'node:test';
import { DYNASTY_RULES } from '../data/dynastyConfig';
import { APP_VERSION, DAYS_PER_YEAR } from '../data/worldConfig';
import { buildAllSettlementAlerts } from './alerts';
import {
  ageDynastyByOneYear,
  assignChildMentor,
  executeDynastyMarriage,
  getAgeStage,
  getFeudalTitleId,
  getRulerModifiers,
  marryVillageCommoner,
  sendSonToClergy,
  spawnDevHeirState,
  triggerRulerSuccession,
} from './dynasty';
import { SimulationEngine } from './engine';
import { generateWorldMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import { evaluateGameOutcome } from './survival';

test('v0.4.1: APP_VERSION, founder stats, aging (+1 year/180d), age stages and feudal titles', () => {
  assert.equal(APP_VERSION, 'v2.4.0');
  const engine = new SimulationEngine(1, generateWorldMap(842));
  const d0 = engine.getSettlement().dynasty!;
  assert.equal(d0.ruler.estate, 'edeling');
  assert.ok(d0.ruler.age >= 24 && d0.ruler.age <= 28);
  assert.equal(d0.prestige, 20);
  assert.equal(getFeudalTitleId(1, d0.prestige), 'bauermeister');
  assert.equal(getFeudalTitleId(2, 40), 'vogt');
  assert.equal(getFeudalTitleId(3, 80), 'graf');
  assert.equal(getFeudalTitleId(4, 130), 'markgraf');
  assert.equal(getFeudalTitleId(4, 190), 'herzog');

  // Advance 1 full year (180 days) -> ruler ages by +1
  engine.advanceDays(DAYS_PER_YEAR);
  const d1 = engine.getSettlement().dynasty!;
  assert.equal(d1.ruler.age, d0.ruler.age + 1);
  assert.equal(getAgeStage(3), 'infant');
  assert.equal(getAgeStage(10), 'youth');
  assert.equal(getAgeStage(30), 'prime');
  assert.equal(getAgeStage(50), 'mature');
  assert.equal(getAgeStage(65), 'elder');

  // Mature stage (46-60): +15% stewardship, -15% combat stamina, gray hair
  const matureState = { ...d1, ruler: { ...d1.ruler, age: 50, traits: [] } };
  const mods = getRulerModifiers(matureState);
  assert.ok(Math.abs(mods.stewardshipMult - 1.15) < 1e-6);
  assert.ok(Math.abs(mods.combatStaminaMult - 0.85) < 1e-6);
  assert.equal(mods.hasGrayHair, true);
});

test('v0.4.1: Lex Saxonum equal marriage vs mesalliance (dowry, prestige, nobility, illegitimate child)', () => {
  const map = generateWorldMap(842);
  const s0 = new SimulationEngine(1, map).getSettlement();
  const equalCand = s0.dynasty!.candidates.find((c) => c.estate === 'edeling')!;
  assert.ok(equalCand);

  const eq = executeDynastyMarriage(s0, equalCand.id, 1, 5);
  assert.equal(eq.ok, true);
  assert.equal(eq.settlement.dynasty!.prestige, 20 + DYNASTY_RULES.equalMarriagePrestigeGain);
  assert.equal(
    eq.settlement.resources.pfennigs,
    s0.resources.pfennigs - DYNASTY_RULES.equalMarriageCostPf + equalCand.dowryPfennigs,
  );
  assert.ok(eq.settlement.dynasty!.alliedClans.includes(equalCand.clanName));

  // Mesalliance with a village female friling/lat
  const bride = s0.villagers.find((v) => v.gender === 'female' && (v.estate === 'friling' || v.estate === 'lat'))!;
  assert.ok(bride);
  const mes = marryVillageCommoner(s0, bride.id, 1, 6);
  assert.equal(mes.ok, true);
  assert.equal(mes.settlement.dynasty!.prestige, 0); // 20 - 30 clamped to 0
  assert.equal(
    mes.settlement.dynasty!.nobilityRelations,
    DYNASTY_RULES.initialNobilityRelations - DYNASTY_RULES.mesallianceNobilityLoss,
  );

  // Child born in mesalliance gets illegitimate ('неполнородный') flag
  const withChild = spawnDevHeirState(mes.settlement, map.seed, 1, 10);
  assert.equal(withChild.dynasty!.children[0]?.illegitimate, true);
});

test('v0.4.1: child mentoring at age 6, alert, graduation at 16, and clergy exclusion', () => {
  const map = generateWorldMap(842);
  let s = new SimulationEngine(1, map).getSettlement();
  s = { ...s, resources: { ...s.resources, pfennigs: 300 } };
  s = spawnDevHeirState(s, map.seed, 1, 10);
  s = spawnDevHeirState(s, map.seed, 1, 11);

  // Age children to 6 years
  for (let y = 0; y < 6; y += 1) {
    s = ageDynastyByOneYear(s, map.seed, 2 + y, 180 * (y + 1), 'spring');
  }
  const alerts = buildAllSettlementAlerts(s, 'spring', 10);
  assert.ok(alerts.some((a) => a.kind === 'dynasty_mentor'));

  const [son1, son2] = s.dynasty!.children;
  const m1 = assignChildMentor(s, son1.id, 'voevoda', 8, 1200);
  assert.equal(m1.ok, true);
  s = m1.settlement;

  const m2 = assignChildMentor(s, son2.id, 'cleric', 8, 1201);
  assert.equal(m2.ok, true);
  assert.equal(m2.settlement.resources.pfennigs, 300 - DYNASTY_RULES.clericEducationCostPf);
  s = m2.settlement;

  // Send younger son to clergy -> removes from succession and adds +5 Prestige
  const cl = sendSonToClergy(s, son2.id, 8, 1202);
  assert.equal(cl.ok, true);
  s = cl.settlement;
  assert.equal(s.dynasty!.children.find((c) => c.id === son2.id)?.inClergy, true);

  // Age to 16 -> graduation boosts stats & traits
  for (let y = 0; y < 10; y += 1) {
    s = ageDynastyByOneYear(s, map.seed, 9 + y, 1300 + y * 180, 'spring');
  }
  const adultSon1 = s.dynasty!.children.find((c) => c.id === son1.id)!;
  assert.equal(adultSon1.age, 16);
  assert.equal(adultSon1.mentorCompleted, true);
  assert.ok(adultSon1.stats.combat >= 4);
  assert.ok(adultSon1.traits.includes('brave') || adultSon1.traits.includes('stern'));
});

test('v0.4.1: succession (Realteilung & Regency) and Game Over when no legitimate heirs exist', () => {
  const map = generateWorldMap(842);
  const base = new SimulationEngine(1, map).getSettlement();

  // Case A: No heirs -> extinction Game Over
  const deadNoHeir = triggerRulerSuccession(base, 2, 200);
  assert.equal(deadNoHeir.dynasty!.extinct, true);
  const outcome = evaluateGameOutcome(deadNoHeir, 2, 'spring', 200);
  assert.equal(outcome.outcome.status, 'defeat');
  assert.equal(outcome.outcome.status === 'defeat' && outcome.outcome.dynastyExtinct, true);

  // Case B: Minor heir (<16) + widow -> Regency until 16 + Realteilung split for 2nd son
  const equalCand = base.dynasty!.candidates.find((c) => c.estate === 'edeling')!;
  let s = executeDynastyMarriage(base, equalCand.id, 1, 5).settlement;
  s = {
    ...s,
    resources: { ...s.resources, pfennigs: 200 },
    dynasty: s.dynasty ? { ...s.dynasty, nobilityRelations: 50 } : s.dynasty,
  };
  s = spawnDevHeirState(s, map.seed, 1, 10);
  s = spawnDevHeirState(s, map.seed, 1, 11);
  // Age sons to 15
  for (let y = 0; y < 15; y += 1) {
    s = ageDynastyByOneYear(s, map.seed, 2 + y, 180 * (y + 1), 'spring');
  }
  const pfBefore = s.resources.pfennigs;
  const succ = triggerRulerSuccession(s, 17, 2900);
  assert.equal(succ.dynasty!.extinct, false);
  assert.ok(succ.dynasty!.regent !== null);
  assert.equal(succ.dynasty!.ruler.age, 15);
  assert.ok(succ.resources.pfennigs < pfBefore); // Realteilung 15% paid to younger son

  // +1 year -> heir turns 16 -> regency ends
  const afterRegency = ageDynastyByOneYear(succ, map.seed, 18, 3080, 'spring');
  assert.equal(afterRegency.dynasty!.ruler.age, 16);
  assert.equal(afterRegency.dynasty!.regent, null);
});

test('v0.4.1: safe save migration from v0.3.5 payload without dynasty field', () => {
  const engine = new SimulationEngine(1, generateWorldMap(842));
  const payload = engine.exportSaveState();
  const legacyObj = JSON.parse(serializeSavePayload(payload)) as { settlement: Record<string, unknown> };
  delete legacyObj.settlement.dynasty;

  const restored = deserializeSavePayload(JSON.stringify(legacyObj));
  assert.ok(restored !== null);
  assert.ok(restored.settlement.dynasty !== undefined);
  assert.equal(restored.settlement.dynasty!.prestige, 20);
  assert.equal(restored.settlement.dynasty!.ruler.estate, 'edeling');
});
