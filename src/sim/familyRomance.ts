import { DAYS_PER_YEAR } from '../data/worldConfig';
import { inflictExcommunication } from './bishops';
import { appendEventLogs } from './economyHelpers';
import { hashGeneticsSeed } from './genetics';
import { getRelationshipScore, setRelationshipEdge } from './relationships';
import { getSettlementReligion } from './religion';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import type { Villager } from './villagers';
import { marryCommonersPair, spawnCommonerChild } from './families';

export function stepRomanceAndInfidelityDaily(
  settlement: SettlementState,
  dayNumber: number,
  seed: number,
): SettlementState {
  let rels = { ...(settlement.relationships ?? {}) };
  let villagers = [...settlement.villagers];
  const logs: SettlementEventLogEntry[] = [];
  const genealogy = { ...(settlement.genealogy ?? {}) };

  for (const v of villagers) {
    if (v.age < 17 || v.age > 45 || v.loverId || v.traits.includes('loyal')) continue;
    if (!v.traits.includes('lustful') && !v.traits.includes('deceitful')) continue;
    if ((hashGeneticsSeed(`aff:${seed}:${dayNumber}:${v.id}`) % 18) !== 0) continue;
    const partner = villagers.find(
      (o) => o.id !== v.id && o.gender !== v.gender && o.age >= 17 && o.age <= 45 && !o.loverId && o.id !== v.spouseId,
    );
    if (!partner || getRelationshipScore(rels, v.id, partner.id) < 15) continue;
    rels = setRelationshipEdge(rels, v.id, partner.id, 62, dayNumber, 'lover');
    villagers = villagers.map((item) =>
      item.id === v.id ? { ...item, loverId: partner.id } : item.id === partner.id ? { ...item, loverId: v.id } : item,
    );
    break;
  }

  let exposedName: string | null = null;
  for (const child of villagers) {
    if (!child.isSecretBastard || !child.fatherId || !child.biologicalFatherId) continue;
    if ((hashGeneticsSeed(`exp:${seed}:${dayNumber}:${child.id}`) % 240) !== 0) continue;
    const socialFather = villagers.find((x) => x.id === child.fatherId);
    const mother = villagers.find((x) => x.id === child.motherId);
    if (socialFather && mother) {
      rels = setRelationshipEdge(rels, socialFather.id, mother.id, -65, dayNumber, 'rival');
      rels = setRelationshipEdge(rels, socialFather.id, child.biologicalFatherId, -85, dayNumber, 'blood_enemy');
    }
    villagers = villagers.map((item) => (item.id === child.id ? { ...item, isSecretBastard: false } : item));
    if (genealogy[child.id]) genealogy[child.id] = { ...genealogy[child.id], isSecretBastard: false };
    exposedName = child.name;
    logs.push({ id: `bastard-exp-${dayNumber}-${child.id}`, day: dayNumber, kind: 'warning', text: `Тайна раскрыта: ${child.name} оказался бастардом!` });
    break;
  }

  let next: SettlementState = {
    ...settlement,
    villagers,
    relationships: rels,
    genealogy,
    eventLog: logs.length > 0 ? appendEventLogs(settlement.eventLog, logs) : settlement.eventLog,
  };
  if (exposedName && getSettlementReligion(next) === 'christian' && (next.dynasty?.piety ?? 15) < 50) {
    const year = Math.floor((dayNumber - 1) / DAYS_PER_YEAR) + 1;
    next = inflictExcommunication(next, dayNumber, year, `Позорный скандал с бастардом (${exposedName})`);
  }
  return next;
}

export function devMarryAndBirthCommoners(
  settlement: SettlementState,
  year: number,
  dayNumber: number,
  seed: number,
): SettlementState {
  let cur = settlement;
  let husband: Villager | undefined = cur.villagers.find((v) => v.gender === 'male' && v.spouseId);
  let wife: Villager | undefined = husband ? cur.villagers.find((v) => v.id === husband?.spouseId) : undefined;
  if (!husband || !wife) {
    const m = cur.villagers.find((v) => v.gender === 'male' && !v.spouseId && !v.isMercenary && v.age >= 15);
    const w = cur.villagers.find((v) => v.gender === 'female' && !v.spouseId && !v.isMercenary && v.age >= 15 && v.id !== m?.id);
    if (!m || !w) return cur;
    cur = { ...cur, relationships: setRelationshipEdge(cur.relationships, m.id, w.id, 78, dayNumber) };
    cur = marryCommonersPair(cur, m.id, w.id, dayNumber);
    husband = cur.villagers.find((v) => v.id === m.id);
    wife = cur.villagers.find((v) => v.id === w.id);
  }
  if (!husband || !wife || !husband.genes || !wife.genes) return cur;
  return spawnCommonerChild(cur, wife, husband, husband, year, dayNumber, seed + dayNumber).settlement;
}

export function devTriggerInfidelityEvent(
  settlement: SettlementState,
  year: number,
  dayNumber: number,
  seed: number,
): SettlementState {
  let cur = settlement;
  const secretBastard = cur.villagers.find((v) => v.isSecretBastard && v.fatherId && v.biologicalFatherId);
  if (secretBastard && secretBastard.fatherId && secretBastard.biologicalFatherId) {
    let rels = { ...(cur.relationships ?? {}) };
    if (secretBastard.motherId) rels = setRelationshipEdge(rels, secretBastard.fatherId, secretBastard.motherId, -65, dayNumber, 'rival');
    rels = setRelationshipEdge(rels, secretBastard.fatherId, secretBastard.biologicalFatherId, -85, dayNumber, 'blood_enemy');
    const genealogy = { ...(cur.genealogy ?? {}) };
    if (genealogy[secretBastard.id]) genealogy[secretBastard.id] = { ...genealogy[secretBastard.id], isSecretBastard: false };
    let exposed: SettlementState = {
      ...cur,
      villagers: cur.villagers.map((v) => (v.id === secretBastard.id ? { ...v, isSecretBastard: false } : v)),
      relationships: rels,
      genealogy,
      eventLog: appendEventLogs(cur.eventLog, [{ id: `dev-exp-${dayNumber}`, day: dayNumber, kind: 'warning', text: `[DEV] Тайна раскрыта: ${secretBastard.name} оказался бастардом!` }]),
    };
    if (getSettlementReligion(exposed) === 'christian' && (exposed.dynasty?.piety ?? 15) < 50) {
      exposed = inflictExcommunication(exposed, dayNumber, year, `Позорный скандал с бастардом (${secretBastard.name})`);
    }
    return exposed;
  }

  let husband = cur.villagers.find((v) => v.gender === 'male' && v.spouseId);
  let wife = husband ? cur.villagers.find((v) => v.id === husband?.spouseId) : undefined;
  if (!husband || !wife) {
    const m = cur.villagers.find((v) => v.gender === 'male' && !v.spouseId && v.age >= 17);
    const w = cur.villagers.find((v) => v.gender === 'female' && !v.spouseId && v.age >= 17);
    if (!m || !w) return cur;
    cur = marryCommonersPair(cur, m.id, w.id, dayNumber);
    husband = cur.villagers.find((v) => v.id === m.id);
    wife = cur.villagers.find((v) => v.id === w.id);
  }
  const lover = cur.villagers.find((v) => v.gender === 'male' && v.id !== husband?.id && v.age >= 17 && v.genes);
  if (!husband || !wife || !lover || !wife.genes || !lover.genes) return cur;
  const rels = setRelationshipEdge(cur.relationships, wife.id, lover.id, 66, dayNumber, 'lover');
  cur = {
    ...cur,
    relationships: rels,
    villagers: cur.villagers.map((v) => (v.id === wife!.id ? { ...v, loverId: lover.id } : v.id === lover.id ? { ...v, loverId: wife!.id } : v)),
  };
  return spawnCommonerChild(cur, wife, husband, lover, year, dayNumber, seed + 77).settlement;
}
