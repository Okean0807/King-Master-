import { NOBLE_VISIT_RULES } from '../data/courtConfig';
import { SAXONY_NODES, type SaxonyFactionId } from '../data/saxonyMapConfig';
import type { SeasonId } from '../data/worldConfig';
import { appendEventLogs, round2 } from './economyHelpers';
import { findGuestNobleRoom } from './courtQuarters';
import { adjustDucalInfluence } from './ducalInfluence';
import type { SettlementState } from './settlement';
import { createInitialWorldMapState } from './worldTick';

export interface PendingNobleVisit {
  readonly id: string;
  readonly guestName: string;
  readonly guestTitle: string;
  readonly sourceNodeId: string;
  readonly sourceNodeName: string;
  readonly faction: SaxonyFactionId;
  readonly arrivalDay: number;
}

export interface NobleVisitsState {
  readonly nextVisitDay: number;
  readonly pendingVisit: PendingNobleVisit | null;
}

const GUEST_POOL = [
  { name: 'Граф Бруно фон Штаде', title: 'Граф приграничья' },
  { name: 'Епископ Адальдаг', title: 'Посланник епархии' },
  { name: 'Фогт Экберт', title: 'Наместник герцога' },
  { name: 'Ярл Торстейн', title: 'Северный воевода' },
] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function detRoll(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt, 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function createInitialNobleVisitsState(): NobleVisitsState {
  return {
    nextVisitDay: NOBLE_VISIT_RULES.minIntervalDays,
    pendingVisit: null,
  };
}

export function createNobleVisitEvent(
  _settlement: SettlementState,
  dayNumber: number,
  seed: number,
): PendingNobleVisit {
  const candidates = SAXONY_NODES.filter((c) => c.id !== 'player_capital' && c.kind !== 'bandit_camp');
  const idx = Math.floor(detRoll(seed + dayNumber, 71) * candidates.length);
  const node = candidates[Math.min(candidates.length - 1, idx)];
  const g = GUEST_POOL[(dayNumber + idx) % GUEST_POOL.length];
  return {
    id: `visit-${dayNumber}-${node.id}`,
    guestName: g.name,
    guestTitle: g.title,
    sourceNodeId: node.id,
    sourceNodeName: node.name,
    faction: node.faction,
    arrivalDay: dayNumber,
  };
}

export function stepNobleVisitsDaily(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  seed: number,
): SettlementState {
  if (settlement.settlementTier < NOBLE_VISIT_RULES.minTier) return settlement;
  const nv = settlement.nobleVisits ?? createInitialNobleVisitsState();
  if (nv.pendingVisit || dayNumber < nv.nextVisitDay) return settlement;

  const baseInterval =
    NOBLE_VISIT_RULES.minIntervalDays +
    detRoll(seed, dayNumber) * (NOBLE_VISIT_RULES.maxIntervalDays - NOBLE_VISIT_RULES.minIntervalDays);
  const mult = season === 'winter' ? NOBLE_VISIT_RULES.winterIntervalMult : 1;
  const nextDay = dayNumber + Math.max(12, Math.round(baseInterval * mult));
  const visit = createNobleVisitEvent(settlement, dayNumber, seed);

  return {
    ...settlement,
    nobleVisits: { nextVisitDay: nextDay, pendingVisit: visit },
    eventLog: appendEventLogs(settlement.eventLog, [
      { id: `nv-arr-${dayNumber}`, day: dayNumber, kind: 'feast', text: `К воротам прибыл знатный гость: ${visit.guestName} (${visit.sourceNodeName}).` },
    ]),
  };
}

export function resolveNobleVisitChoice(
  settlement: SettlementState,
  choice: 'feast' | 'modest' | 'refuse',
  includeGift: boolean,
  dayNumber: number,
  seed = 104729,
): { readonly ok: boolean; readonly reason?: string; readonly summary?: string; readonly settlement: SettlementState } {
  const nv = settlement.nobleVisits ?? createInitialNobleVisitsState();
  const visit = nv.pendingVisit;
  if (!visit) return { ok: false, reason: 'Нет активного визита', settlement };

  const wm = settlement.worldMap ?? createInitialWorldMapState(seed);
  const node = wm.nodes[visit.sourceNodeId];
  const r = { ...settlement.resources };
  let relDelta = 0;
  let prestigeDelta = 0;
  let tradePactGranted = false;
  let text = '';

  if (choice === 'feast') {
    const totalFood = r.grain + r.meatSalted + r.meatFresh;
    const totalDrink = r.ale + r.wine;
    if (totalFood < NOBLE_VISIT_RULES.feastFoodKg || totalDrink < NOBLE_VISIT_RULES.feastDrinkL) {
      return { ok: false, reason: `Нужно ${NOBLE_VISIT_RULES.feastFoodKg} кг еды и ${NOBLE_VISIT_RULES.feastDrinkL} л эля/вина`, settlement };
    }
    let foodLeft: number = NOBLE_VISIT_RULES.feastFoodKg;
    for (const k of ['meatSalted', 'grain', 'meatFresh'] as const) {
      const take = Math.min(r[k], foodLeft);
      r[k] = round2(r[k] - take);
      foodLeft = round2(foodLeft - take);
    }
    const wineTake = Math.min(r.wine, NOBLE_VISIT_RULES.feastDrinkL);
    r.wine = round2(r.wine - wineTake);
    const aleTake = Math.min(r.ale, round2(NOBLE_VISIT_RULES.feastDrinkL - wineTake));
    r.ale = round2(r.ale - aleTake);

    let giftUsed = false;
    if (includeGift) {
      if (r.frisian_cloth >= NOBLE_VISIT_RULES.feastGiftCloth) {
        r.frisian_cloth = round2(r.frisian_cloth - NOBLE_VISIT_RULES.feastGiftCloth);
        giftUsed = true;
      } else if (r.furs >= NOBLE_VISIT_RULES.feastGiftFurs) {
        r.furs = round2(r.furs - NOBLE_VISIT_RULES.feastGiftFurs);
        giftUsed = true;
      }
    }
    relDelta = giftUsed ? NOBLE_VISIT_RULES.feastRelGainWithGift : NOBLE_VISIT_RULES.feastRelGainBase;
    prestigeDelta = NOBLE_VISIT_RULES.feastPrestigeGain;
    tradePactGranted = Boolean(node && !node.hasTradePact && detRoll(seed + dayNumber, 97) > 0.35);
    text = `Пышный пир для ${visit.guestName}: отношения +${relDelta}, Престиж +${prestigeDelta}${tradePactGranted ? ', подписан торговый пакт!' : '.'}`;
  } else if (choice === 'modest') {
    const totalFood = r.grain + r.meatSalted + r.meatFresh;
    if (totalFood < NOBLE_VISIT_RULES.modestFoodKg) {
      return { ok: false, reason: `Нужно ${NOBLE_VISIT_RULES.modestFoodKg} кг еды`, settlement };
    }
    let foodLeft: number = NOBLE_VISIT_RULES.modestFoodKg;
    for (const k of ['grain', 'meatSalted', 'meatFresh'] as const) {
      const take = Math.min(r[k], foodLeft);
      r[k] = round2(r[k] - take);
      foodLeft = round2(foodLeft - take);
    }
    relDelta = NOBLE_VISIT_RULES.modestRelGain;
    prestigeDelta = NOBLE_VISIT_RULES.modestPrestigeGain;
    text = `Скромный приём для ${visit.guestName}: отношения +${relDelta}, Престиж +${prestigeDelta}.`;
  } else {
    relDelta = NOBLE_VISIT_RULES.refuseRelPenalty;
    text = `Гостю ${visit.guestName} отказано в приёме (отношения ${relDelta}).`;
  }

  const nextNodes = node
    ? {
        ...wm.nodes,
        [visit.sourceNodeId]: {
          ...node,
          relations: clamp(node.relations + relDelta, -100, 100),
          hasTradePact: node.hasTradePact || tradePactGranted,
        },
      }
    : wm.nodes;

  const guestRoom = choice !== 'refuse' ? findGuestNobleRoom(settlement) : null;
  const roomPrestigeBonus = choice !== 'refuse' && guestRoom ? 10 : 0;
  const roomNote =
    choice === 'refuse'
      ? ''
      : guestRoom
        ? ` Гость размещён в «${guestRoom.name}» (+8 Влияния, +10 Престижа).`
        : ' Гость пожаловался на тесноту выселка.';
  const finalText = `${text}${roomNote}`;

  const d = settlement.dynasty;
  const nextPrestige = Math.max(0, (d?.prestige ?? 0) + prestigeDelta + roomPrestigeBonus);
  let nextOut: SettlementState = {
    ...settlement,
    resources: r,
    dynasty: d ? { ...d, prestige: nextPrestige, peakPrestige: Math.max(d.peakPrestige, nextPrestige) } : d,
    worldMap: { ...wm, nodes: nextNodes },
    nobleVisits: { ...nv, pendingVisit: null },
    eventLog: appendEventLogs(settlement.eventLog, [{ id: `nv-res-${dayNumber}`, day: dayNumber, kind: choice === 'refuse' ? 'warning' : 'feast', text: finalText }]),
  };
  if (choice === 'feast') nextOut = adjustDucalInfluence(nextOut, 8);
  if (choice !== 'refuse' && guestRoom) nextOut = adjustDucalInfluence(nextOut, 8);
  return { ok: true, summary: finalText, settlement: nextOut };
}

export function devTriggerNobleVisit(settlement: SettlementState, dayNumber: number): SettlementState {
  const nv = settlement.nobleVisits ?? createInitialNobleVisitsState();
  return {
    ...settlement,
    nobleVisits: { ...nv, pendingVisit: createNobleVisitEvent(settlement, dayNumber, dayNumber * 19 + 7) },
  };
}
