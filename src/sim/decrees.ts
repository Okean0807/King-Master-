import { appendEventLogs } from './economyHelpers';
import type { SettlementState } from './settlement';

export type SeasonalDecreeId = 'all_to_harvest' | 'lower_dues' | 'heightened_watch';

export interface DecreeConfig {
  readonly id: SeasonalDecreeId;
  readonly label: string;
  readonly desc: string;
  readonly durationDays: number;
}

export const DECREES_CONFIG: Readonly<Record<SeasonalDecreeId, DecreeConfig>> = {
  all_to_harvest: {
    id: 'all_to_harvest',
    label: 'Все силы на жатву',
    desc: '+25% скорости полевых работ и сбора, но −5 Настроя на 45 дн.',
    durationDays: 45,
  },
  lower_dues: {
    id: 'lower_dues',
    label: 'Снизить оброк',
    desc: '+12 Настроя и +8 лояльности, но −20% сборов пф. на 45 дн.',
    durationDays: 45,
  },
  heightened_watch: {
    id: 'heightened_watch',
    label: 'Усиленный дозор',
    desc: '+20 бдительности контрразведки и +10% защиты на 45 дн.',
    durationDays: 45,
  },
};

export const DECREE_ORDER: readonly SeasonalDecreeId[] = [
  'all_to_harvest',
  'lower_dues',
  'heightened_watch',
];

export interface DecreesState {
  readonly activeDecreeId: SeasonalDecreeId | null;
  readonly activeUntilDay: number;
  readonly lastEnactedDay: number;
}

export function createInitialDecreesState(): DecreesState {
  return { activeDecreeId: null, activeUntilDay: 0, lastEnactedDay: 0 };
}

export function getActiveDecree(
  settlement: SettlementState,
  dayNumber: number,
): SeasonalDecreeId | null {
  const d = settlement.decrees;
  if (!d || !d.activeDecreeId || dayNumber > d.activeUntilDay) return null;
  return d.activeDecreeId;
}

export function enactSeasonalDecree(
  settlement: SettlementState,
  decreeId: SeasonalDecreeId,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const cur = settlement.decrees ?? createInitialDecreesState();
  if (cur.activeDecreeId && dayNumber <= cur.activeUntilDay) {
    return { ok: false, reason: `Уже действует указ «${DECREES_CONFIG[cur.activeDecreeId].label}» до дня ${cur.activeUntilDay}`, settlement };
  }
  const cfg = DECREES_CONFIG[decreeId];
  let villagers = settlement.villagers;
  if (decreeId === 'all_to_harvest') {
    villagers = villagers.map((v) => ({ ...v, needs: { ...v.needs, mood: Math.max(0, v.needs.mood - 5) } }));
  } else if (decreeId === 'lower_dues') {
    villagers = villagers.map((v) => ({ ...v, needs: { ...v.needs, mood: Math.min(100, v.needs.mood + 12) } }));
  }
  return {
    ok: true,
    settlement: {
      ...settlement,
      villagers,
      decrees: { activeDecreeId: decreeId, activeUntilDay: dayNumber + cfg.durationDays, lastEnactedDay: dayNumber },
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `decree-${dayNumber}-${decreeId}`, day: dayNumber, kind: 'trade', text: `Издан сезонный указ: «${cfg.label}» (на ${cfg.durationDays} дн.).` },
      ]),
    },
  };
}

export function getDecreeModifiers(settlement: SettlementState, dayNumber: number) {
  const active = getActiveDecree(settlement, dayNumber);
  return {
    active,
    farmSpeedMult: active === 'all_to_harvest' ? 1.25 : 1,
    taxIncomeMult: active === 'lower_dues' ? 0.8 : 1,
    vigilanceBonus: active === 'heightened_watch' ? 20 : 0,
    defenseBonus: active === 'heightened_watch' ? 0.10 : 0,
  };
}
