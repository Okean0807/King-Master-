import assert from 'node:assert/strict';
import test from 'node:test';
import { CODEX_ENTRIES } from '../data/codexConfig';
import { APP_VERSION } from '../data/worldConfig';
import { addGravestoneForDeath, startMapRite, stepCommunityRitesDaily } from './communityRites';
import { SimulationEngine } from './engine';
import { generateMap } from './mapGen';
import { deserializeSavePayload, serializeSavePayload } from './persistence';
import type { SettlementState } from './settlement';
import { resolveStoryArcChoice, startStoryArc } from './storyArcs';
import {
  addVillagerMemory,
  assignInitialDream,
  getVillagerMemoryMoodDelta,
  stepVillagerMemoriesAndDreams,
} from './villagerMemory';
import { pickVillagerBark } from './villagerSpeech';

test('v2.4.0: APP_VERSION is v2.4.0 and CODEX_ENTRIES has 12 valid articles', () => {
  assert.equal(APP_VERSION, 'v2.4.0');
  assert.equal(CODEX_ENTRIES.length, 12);
  for (const e of CODEX_ENTRIES) {
    assert.ok(e.id && e.title && e.paragraphs.length >= 2 && e.gameplayTip);
  }
});

test('v2.4.0: villager memories expire, affect mood, and personal dream fulfills with bonus', () => {
  const map = generateMap('river_valley', 940);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();
  const v = s.villagers.find((x) => x.age >= 16)!;

  const withMem = addVillagerMemory(v, 'feast', 10);
  assert.equal(getVillagerMemoryMoodDelta(withMem, 10), 10);
  assert.equal(getVillagerMemoryMoodDelta(withMem, 50), 0);

  const warmDream = { ...assignInitialDream('seed-warm', 22)!, id: 'warm_home' as const, label: 'Построить тёплый дом', description: '...', skillReward: 'craft' as const };
  const readyV = { ...withMem, dream: warmDream, needs: { ...withMem.needs, warmth: 85 } };
  s = {
    ...s,
    resources: { ...s.resources, firewood: 200 },
    villagers: s.villagers.map((x) => (x.id === v.id ? readyV : x)),
  };

  const stepped = stepVillagerMemoriesAndDreams(s, 11);
  const updated = stepped.villagers.find((x) => x.id === v.id)!;
  assert.equal(updated.dream?.fulfilledDay, 11);
  assert.ok((updated.memories ?? []).some((m) => m.id === 'dream_fulfilled'));
  assert.ok(updated.skills.craft > v.skills.craft);
});

test('v2.4.0: pickVillagerBark returns contextual strings without undefined', () => {
  const map = generateMap('river_valley', 941);
  const engine = new SimulationEngine(1, map);
  const s = engine.getSettlement();
  const v = { ...s.villagers[0]!, activity: 'working' as const, needs: { ...s.villagers[0]!.needs, hunger: 15 } };
  const bark = pickVillagerBark(v, s, 'clear', 'spring');
  assert.ok(typeof bark === 'string' && bark.length > 0 && bark.length <= 42);
});

test('v2.4.0: death creates Gravestone and map rites expire cleanly', () => {
  const map = generateMap('river_valley', 942);
  const engine = new SimulationEngine(1, map);
  let s = engine.getSettlement();
  const v = s.villagers[0]!;
  s = addGravestoneForDeath(s, v, map, 920, 'Старость');
  assert.equal(s.gravestones?.length, 1);
  assert.equal(s.gravestones![0]!.villagerName, v.name);

  s = startMapRite(s, 'wedding_feast', 'Свадьба', 80, 80, 15);
  assert.equal(s.activeRites?.length, 1);
  s = stepCommunityRitesDaily(s, 16);
  assert.equal(s.activeRites?.length, 0);
});

test('v2.4.0: 3-chapter story arc updates memory, chronicle, Codex, and migrates v2.3.0 saves', () => {
  const map = generateMap('river_valley', 943);
  const engine = new SimulationEngine(1, map);
  let s: SettlementState = startStoryArc(engine.getSettlement(), 5, 111, 'wandering_monk');
  assert.ok(s.storyArcState?.activeArc);

  for (let ch = 0; ch < 3; ch += 1) {
    const res = resolveStoryArcChoice(s, 0, 5 + ch);
    assert.equal(res.ok, true);
    s = res.settlement;
  }
  assert.equal(s.storyArcState?.activeArc, null);
  assert.ok(s.storyArcState?.completedArcIds.includes('wandering_monk'));
  assert.ok(s.unlockedCodexIds?.includes('monk_chronicles'));

  const raw = serializeSavePayload(engine.exportSaveState());
  const legacy = JSON.parse(raw) as { settlement: Record<string, unknown> };
  delete legacy.settlement.gravestones;
  delete legacy.settlement.activeRites;
  delete legacy.settlement.storyArcState;
  delete legacy.settlement.unlockedCodexIds;
  const migrated = deserializeSavePayload(JSON.stringify(legacy));
  assert.ok(migrated);
  assert.deepEqual(migrated.settlement.gravestones, []);
  assert.deepEqual(migrated.settlement.activeRites, []);
  assert.equal(migrated.settlement.unlockedCodexIds?.length, 6);
});
