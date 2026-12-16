import type { CourtOfficeId } from '../data/courtConfig';
import {
  INTRIGUE_RULES,
  type CourtPlotDecisionId,
  type CourtPlotType,
} from '../data/intrigueConfig';
import type { SeasonId } from '../data/worldConfig';
import { computeCounterIntelVigilance } from './counterIntel';
import { evaluateAdvisorQuarters } from './courtQuarters';
import { appendDynastyChronicle } from './dynastyTypes';
import { appendEventLogs, round2 } from './economyHelpers';
import type { PrisonerRecord } from './prisonersDeep';
import type { SettlementState } from './settlement';

export interface CourtPlotRecord {
  readonly id: string;
  readonly type: CourtPlotType;
  readonly plotterKind: 'advisor' | 'vassal';
  readonly plotterName: string;
  readonly officeId?: CourtOfficeId;
  readonly villagerId?: string;
  readonly nodeId?: string;
  readonly title: string;
  readonly description: string;
  readonly discovered: boolean;
  readonly dayCreated: number;
}

export interface CourtIntrigueState {
  readonly activePlot: CourtPlotRecord | null;
  readonly nextPlotCheckDay: number;
  readonly defensePenaltyUntilDay: number;
  readonly totalPlotsResolved: number;
}

function detRoll(seed: number, salt: number): number {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createInitialCourtIntrigueState(): CourtIntrigueState {
  return {
    activePlot: null,
    nextPlotCheckDay: 28,
    defensePenaltyUntilDay: 0,
    totalPlotsResolved: 0,
  };
}

export function getCourtIntrigue(settlement: SettlementState): CourtIntrigueState {
  return settlement.courtIntrigue ?? createInitialCourtIntrigueState();
}

export function triggerCourtPlot(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  seed: number,
  forcedAdvisorOffice?: CourtOfficeId,
): SettlementState {
  const st = getCourtIntrigue(settlement);
  const court = settlement.court ?? { advisors: {} };
  const disloyalAdvisors = Object.values(court.advisors).filter(
    (a): a is NonNullable<typeof a> => Boolean(a && a.loyalty < INTRIGUE_RULES.disloyalThreshold),
  );
  const forcedAdv = forcedAdvisorOffice ? court.advisors[forcedAdvisorOffice] : undefined;
  const targetAdv = forcedAdv ?? disloyalAdvisors[0];

  const wm = settlement.worldMap;
  const disloyalVassal = !targetAdv && wm
    ? Object.values(wm.nodes).find((n) => n.vassalized && (n.vassalLoyalty ?? 55) < INTRIGUE_RULES.disloyalThreshold)
    : undefined;

  if (!targetAdv && !disloyalVassal) return settlement;

  const roll = detRoll(seed + dayNumber, 71);
  const type: CourtPlotType =
    settlement.settlementTier >= INTRIGUE_RULES.usurpMinTier && roll > 0.68
      ? 'usurp_attempt'
      : roll > 0.34
        ? 'leak_secrets'
        : 'embezzlement';

  const spymasterBonus = court.advisors.spymaster && court.advisors.spymaster.loyalty >= 30 ? 22 : 0;
  const vigilance = computeCounterIntelVigilance(settlement, dayNumber);
  const discoverChance = Math.min(0.85, (vigilance + spymasterBonus) / 130);
  const discovered = detRoll(seed + dayNumber * 3, 19) < discoverChance;

  const plotterName = targetAdv ? targetAdv.name : `Вассал (${disloyalVassal!.id})`;
  const titleMap: Record<CourtPlotType, string> = {
    embezzlement: 'Хищение казны',
    leak_secrets: 'Слив тайн врагу',
    usurp_attempt: 'Заговор против власти',
  };

  let next = settlement;
  let desc = '';
  if (discovered) {
    desc = `Тайная стража перехватила переписку: ${plotterName} готовил «${titleMap[type]}». Ущерб предотвращён!`;
  } else if (type === 'embezzlement') {
    const stolenPf = Math.min(
      Math.floor(settlement.resources.pfennigs),
      Math.round(INTRIGUE_RULES.embezzleMinPf + detRoll(seed, dayNumber) * (INTRIGUE_RULES.embezzleMaxPf - INTRIGUE_RULES.embezzleMinPf)),
    );
    next = {
      ...next,
      resources: {
        ...next.resources,
        pfennigs: round2(Math.max(0, next.resources.pfennigs - stolenPf)),
        grain: round2(Math.max(0, next.resources.grain - 15)),
      },
    };
    desc = `${plotterName} тайно вывел из казны ${stolenPf} пф. и 15 кг зерна, прежде чем схема вскрылась.`;
  } else if (type === 'leak_secrets') {
    next = {
      ...next,
      courtIntrigue: { ...st, defensePenaltyUntilDay: dayNumber + INTRIGUE_RULES.leakDurationDays },
    };
    desc = `${plotterName} передал планы укреплений врагам: бдительность и оборона ослаблены на ${INTRIGUE_RULES.leakDurationDays} дн.`;
  } else {
    if (next.dynasty) {
      next = {
        ...next,
        dynasty: { ...next.dynasty, prestige: Math.max(0, next.dynasty.prestige - 8) },
      };
    }
    desc = `${plotterName} организовал мятеж: заговорщики схвачены, но смута ударила по авторитету рода (−8 Престижа).`;
  }

  const interval = INTRIGUE_RULES.minIntervalDays + detRoll(seed + 9, dayNumber) * (INTRIGUE_RULES.maxIntervalDays - INTRIGUE_RULES.minIntervalDays);
  const quartersRisk = targetAdv ? evaluateAdvisorQuarters(settlement, targetAdv.officeId).plotRiskMultiplier : 1;
  const mult = (season === 'winter' ? INTRIGUE_RULES.winterIntervalMult : 1) / quartersRisk;
  const nextCheck = dayNumber + Math.max(10, Math.round(interval * mult));

  const plot: CourtPlotRecord = {
    id: `plot-${dayNumber}-${type}`,
    type,
    plotterKind: targetAdv ? 'advisor' : 'vassal',
    plotterName,
    ...(targetAdv ? { officeId: targetAdv.officeId, villagerId: targetAdv.villagerId } : {}),
    ...(disloyalVassal ? { nodeId: disloyalVassal.id } : {}),
    title: titleMap[type],
    description: desc,
    discovered,
    dayCreated: dayNumber,
  };

  return {
    ...next,
    courtIntrigue: {
      ...(next.courtIntrigue ?? st),
      activePlot: plot,
      nextPlotCheckDay: nextCheck,
    },
    eventLog: appendEventLogs(next.eventLog, [
      { id: `log-${plot.id}`, day: dayNumber, kind: 'warning', text: `${discovered ? 'Раскрыт заговор' : 'Придворный заговор'}: ${plot.title} (${plotterName}).` },
    ]),
  };
}

export function stepCourtIntrigueDaily(
  settlement: SettlementState,
  season: SeasonId,
  dayNumber: number,
  seed: number,
): SettlementState {
  if (settlement.settlementTier < INTRIGUE_RULES.minTier) return settlement;
  const st = getCourtIntrigue(settlement);
  if (st.activePlot || dayNumber < st.nextPlotCheckDay) return settlement;
  return triggerCourtPlot(settlement, season, dayNumber, seed);
}

export function resolveCourtPlotDecision(
  settlement: SettlementState,
  decision: CourtPlotDecisionId,
  dayNumber: number,
  seed = 104729,
): { readonly ok: boolean; readonly reason?: string; readonly summary: string; readonly settlement: SettlementState } {
  const st = getCourtIntrigue(settlement);
  const plot = st.activePlot;
  if (!plot) return { ok: false, reason: 'Нет активного заговора', summary: 'Нет активного заговора', settlement };

  if (decision === 'hush_bribe' && settlement.resources.pfennigs < INTRIGUE_RULES.hushCostPf) {
    return { ok: false, reason: `Нужно ${INTRIGUE_RULES.hushCostPf} пф.`, summary: 'Не хватает пфеннигов', settlement };
  }

  let next = settlement;
  const court = next.court ?? { advisors: {} };
  const nextAdvisors = { ...court.advisors };
  let summary = '';

  if (decision === 'imprison') {
    if (plot.officeId) delete nextAdvisors[plot.officeId];
    const prisoner: PrisonerRecord = {
      id: `pris-plot-${dayNumber}`,
      name: plot.plotterName,
      culture: 'saxon',
      combatSkill: 3,
      isNoble: true,
      faction: 'saxon_counts',
      capturedDay: dayNumber,
      estimatedRansomPf: 120,
      sourceNodeName: 'Двор поселения',
    };
    const nextPrestigeImp = Math.max(0, (next.dynasty?.prestige ?? 0) + INTRIGUE_RULES.imprisonPrestigeBonus);
    next = {
      ...next,
      court: { advisors: nextAdvisors },
      prisoners: [...(next.prisoners ?? []), prisoner],
      dynasty: next.dynasty
        ? {
            ...next.dynasty,
            prestige: nextPrestigeImp,
            peakPrestige: Math.max(next.dynasty.peakPrestige, nextPrestigeImp),
            chronicle: appendDynastyChronicle(next.dynasty.chronicle, {
              id: `chr-imp-${dayNumber}`,
              year: Math.floor((dayNumber - 1) / 180) + 1,
              day: dayNumber,
              kind: 'event',
              text: `Заговорщик ${plot.plotterName} брошен в темницу (+${INTRIGUE_RULES.imprisonPrestigeBonus} Престижа).`,
            }),
          }
        : next.dynasty,
    };
    summary = `${plot.plotterName} брошен в темницу (+${INTRIGUE_RULES.imprisonPrestigeBonus} Престижа, −${INTRIGUE_RULES.imprisonEstatePenalty} отн. с сословием).`;
  } else if (decision === 'banish') {
    if (plot.officeId) delete nextAdvisors[plot.officeId];
    const nextVillagers = plot.villagerId ? next.villagers.filter((v) => v.id !== plot.villagerId) : next.villagers;
    next = {
      ...next,
      court: { advisors: nextAdvisors },
      villagers: nextVillagers,
      population: nextVillagers.length,
    };
    summary = `${plot.plotterName} изгнан из удела без волнений в народе.`;
  } else if (decision === 'thing_trial') {
    const win = detRoll(seed + dayNumber, 53) >= 0.5;
    if (win) {
      if (plot.officeId) delete nextAdvisors[plot.officeId];
      next = {
        ...next,
        court: { advisors: nextAdvisors },
        resources: { ...next.resources, pfennigs: round2(next.resources.pfennigs + INTRIGUE_RULES.thingSuccessBonusPf) },
      };
      summary = `Суд схода (Thing) признал вину ${plot.plotterName}: штраф +${INTRIGUE_RULES.thingSuccessBonusPf} пф. в казну.`;
    } else {
      for (const [oid, adv] of Object.entries(nextAdvisors)) {
        if (adv) nextAdvisors[oid as CourtOfficeId] = { ...adv, loyalty: Math.max(0, adv.loyalty - INTRIGUE_RULES.thingFailLoyaltyPenalty) };
      }
      next = { ...next, court: { advisors: nextAdvisors } };
      summary = `Сход оправдал ${plot.plotterName}: советники недовольны (−${INTRIGUE_RULES.thingFailLoyaltyPenalty}% лояльности).`;
    }
  } else {
    if (plot.officeId && nextAdvisors[plot.officeId]) {
      const adv = nextAdvisors[plot.officeId]!;
      nextAdvisors[plot.officeId] = { ...adv, loyalty: Math.min(100, adv.loyalty + INTRIGUE_RULES.hushLoyaltyBonus) };
    }
    next = {
      ...next,
      court: { advisors: nextAdvisors },
      resources: { ...next.resources, pfennigs: round2(next.resources.pfennigs - INTRIGUE_RULES.hushCostPf) },
    };
    summary = `Дело замято за ${INTRIGUE_RULES.hushCostPf} пф. (+${INTRIGUE_RULES.hushLoyaltyBonus}% лояльности).`;
  }

  return {
    ok: true,
    summary,
    settlement: {
      ...next,
      courtIntrigue: {
        ...st,
        activePlot: null,
        totalPlotsResolved: st.totalPlotsResolved + 1,
      },
      eventLog: appendEventLogs(next.eventLog, [{ id: `plot-res-${dayNumber}`, day: dayNumber, kind: 'warning', text: summary }]),
    },
  };
}

export function normalizeCourtIntrigueState(raw: unknown): CourtIntrigueState {
  if (!raw || typeof raw !== 'object') return createInitialCourtIntrigueState();
  const r = raw as Record<string, unknown>;
  return {
    activePlot: null,
    nextPlotCheckDay: typeof r.nextPlotCheckDay === 'number' && Number.isFinite(r.nextPlotCheckDay) ? Math.max(1, Math.floor(r.nextPlotCheckDay)) : 28,
    defensePenaltyUntilDay: typeof r.defensePenaltyUntilDay === 'number' && Number.isFinite(r.defensePenaltyUntilDay) ? Math.max(0, Math.floor(r.defensePenaltyUntilDay)) : 0,
    totalPlotsResolved: typeof r.totalPlotsResolved === 'number' && Number.isFinite(r.totalPlotsResolved) ? Math.max(0, Math.floor(r.totalPlotsResolved)) : 0,
  };
}
