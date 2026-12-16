import {
  COURT_OFFICES,
  COURT_OFFICE_ORDER,
  COURT_RULES,
  type CourtOfficeId,
} from '../data/courtConfig';
import { appendEventLogs, round2 } from './economyHelpers';
import { applyCourtQuartersDailyLoyalty, evaluateAdvisorQuarters } from './courtQuarters';
import { getSettlementReligion } from './religion';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';

export interface CourtAdvisorEntry {
  readonly officeId: CourtOfficeId;
  readonly villagerId: string;
  readonly name: string;
  readonly loyalty: number;
  readonly appointedDay: number;
}

export interface CourtState {
  readonly advisors: Readonly<Partial<Record<CourtOfficeId, CourtAdvisorEntry>>>;
}

export interface CourtBonuses {
  readonly marshalMoraleBonus: number;
  readonly marshalUpkeepMult: number;
  readonly stewardFairIncomeMult: number;
  readonly stewardSpoilageMult: number;
  readonly spymasterVigilanceDelta: number;
  readonly spymasterMissionBonus: number;
  readonly chaplainPietyPerSeason: number;
  readonly chaplainBishopBonus: number;
  readonly disloyalOffices: readonly CourtOfficeId[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function createInitialCourtState(): CourtState {
  return { advisors: {} };
}

export function getEligibleCourtCandidates(
  settlement: SettlementState,
  officeId: CourtOfficeId,
): readonly Villager[] {
  const court = settlement.court ?? createInitialCourtState();
  const occupiedByOther = new Set<string>();
  for (const oid of COURT_OFFICE_ORDER) {
    if (oid === officeId) continue;
    const adv = court.advisors[oid];
    if (adv) occupiedByOther.add(adv.villagerId);
  }
  return settlement.villagers.filter((v) => {
    if (v.age < 16 || v.estate === 'knecht' || v.isMercenary || occupiedByOther.has(v.id)) return false;
    if (officeId === 'chaplain') return v.role === 'priest' || v.estate === 'edeling' || v.skills.craft >= 3;
    return true;
  });
}

export function getCourtBonuses(settlement: SettlementState): CourtBonuses {
  const court = settlement.court ?? createInitialCourtState();
  const vById = new Map(settlement.villagers.map((v) => [v.id, v]));
  const disloyalOffices: CourtOfficeId[] = [];

  let marshalMoraleBonus = 0;
  let marshalUpkeepMult = 1;
  let stewardFairIncomeMult = 1;
  let stewardSpoilageMult = 1;
  let spymasterVigilanceDelta = 0;
  let spymasterMissionBonus = 0;
  let chaplainPietyPerSeason = 0;
  let chaplainBishopBonus = 0;

  const factorFor = (adv: CourtAdvisorEntry | undefined): number => {
    if (!adv || !vById.has(adv.villagerId)) return 0;
    if (adv.loyalty < COURT_RULES.lowLoyaltyThreshold) {
      disloyalOffices.push(adv.officeId);
      return 0.5;
    }
    return 1;
  };

  const mAdv = court.advisors.marshal;
  const mFactor = factorFor(mAdv);
  if (mFactor > 0 && mAdv) {
    const v = vById.get(mAdv.villagerId)!;
    const qMult = 1 + evaluateAdvisorQuarters(settlement, 'marshal').efficiencyBonus;
    marshalMoraleBonus = (0.10 + Math.min(0.05, Math.max(0, v.skills.combat - 2) * 0.01)) * mFactor * qMult;
    marshalUpkeepMult = 1 - COURT_RULES.marshalUpkeepDiscount * mFactor * qMult;
  }

  const stAdv = court.advisors.steward;
  const stFactor = factorFor(stAdv);
  if (stFactor > 0 && stAdv) {
    const v = vById.get(stAdv.villagerId)!;
    const qMult = 1 + evaluateAdvisorQuarters(settlement, 'steward').efficiencyBonus;
    const skillBonus = Math.min(0.04, Math.max(0, Math.max(v.skills.craft, v.skills.farming) - 3) * 0.01);
    stewardFairIncomeMult = 1 + (COURT_RULES.stewardFairIncomeBonus + skillBonus) * stFactor * qMult;
    stewardSpoilageMult = 1 - COURT_RULES.stewardSpoilageReduction * stFactor * qMult;
  }

  const spAdv = court.advisors.spymaster;
  const spFactor = factorFor(spAdv);
  if (spFactor > 0 && spAdv) {
    const v = vById.get(spAdv.villagerId)!;
    const qMult = 1 + evaluateAdvisorQuarters(settlement, 'spymaster').efficiencyBonus;
    const skillPart = Math.min(5, Math.max(0, v.skills.hunting - 2));
    spymasterVigilanceDelta =
      spFactor < 1
        ? COURT_RULES.lowLoyaltyCounterIntelPenalty
        : Math.round((COURT_RULES.spymasterVigilanceBonus + skillPart) * spFactor * qMult);
    spymasterMissionBonus = COURT_RULES.spymasterMissionChanceBonus * spFactor * qMult;
  }

  const chAdv = court.advisors.chaplain;
  const chFactor = factorFor(chAdv);
  if (chFactor > 0 && chAdv) {
    const qMult = 1 + evaluateAdvisorQuarters(settlement, 'chaplain').efficiencyBonus;
    chaplainPietyPerSeason = Math.max(1, Math.round(COURT_RULES.chaplainPietyPerSeason * chFactor * qMult));
    chaplainBishopBonus = Math.round(COURT_RULES.chaplainBishopRelationsBonus * chFactor * qMult);
  }

  return {
    marshalMoraleBonus,
    marshalUpkeepMult,
    stewardFairIncomeMult,
    stewardSpoilageMult,
    spymasterVigilanceDelta,
    spymasterMissionBonus,
    chaplainPietyPerSeason,
    chaplainBishopBonus,
    disloyalOffices,
  };
}

export function appointCourtAdvisor(
  settlement: SettlementState,
  officeId: CourtOfficeId,
  villagerId: string,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const cfg = COURT_OFFICES[officeId];
  if (settlement.settlementTier < cfg.minTier) {
    return { ok: false, reason: `Должность «${cfg.label}» открывается с Тира ${cfg.minTier}`, settlement };
  }
  const v = settlement.villagers.find((item) => item.id === villagerId);
  if (!v) return { ok: false, reason: 'Житель не найден', settlement };
  if (v.estate === 'knecht' || v.isMercenary) {
    return { ok: false, reason: 'Нельзя назначить кнехта или наёмника в Ближний круг', settlement };
  }

  const court = settlement.court ?? createInitialCourtState();
  const nextAdvisors: Partial<Record<CourtOfficeId, CourtAdvisorEntry>> = { ...court.advisors };
  for (const oid of COURT_OFFICE_ORDER) {
    if (nextAdvisors[oid]?.villagerId === villagerId) delete nextAdvisors[oid];
  }
  const baseLoyalty = clamp(
    Math.round(COURT_RULES.initialLoyalty + (v.needs.mood - 60) * 0.3 + Math.min(15, (settlement.dynasty?.prestige ?? 0) * 0.15)),
    20,
    95,
  );
  nextAdvisors[officeId] = {
    officeId,
    villagerId: v.id,
    name: v.name,
    loyalty: baseLoyalty,
    appointedDay: dayNumber,
  };
  const text = `${v.name} назначен на должность «${cfg.label}» (лояльность ${baseLoyalty}%).`;
  return {
    ok: true,
    settlement: {
      ...settlement,
      court: { advisors: nextAdvisors },
      eventLog: appendEventLogs(settlement.eventLog, [{ id: `court-app-${dayNumber}-${officeId}`, day: dayNumber, kind: 'trade', text }]),
    },
  };
}

export function dismissCourtAdvisor(
  settlement: SettlementState,
  officeId: CourtOfficeId,
): { readonly ok: boolean; readonly settlement: SettlementState } {
  const court = settlement.court ?? createInitialCourtState();
  if (!court.advisors[officeId]) return { ok: false, settlement };
  const nextAdvisors: Partial<Record<CourtOfficeId, CourtAdvisorEntry>> = { ...court.advisors };
  delete nextAdvisors[officeId];
  return { ok: true, settlement: { ...settlement, court: { advisors: nextAdvisors } } };
}

export function rewardCourtAdvisor(
  settlement: SettlementState,
  officeId: CourtOfficeId,
  dayNumber: number,
): { readonly ok: boolean; readonly reason?: string; readonly settlement: SettlementState } {
  const court = settlement.court ?? createInitialCourtState();
  const adv = court.advisors[officeId];
  if (!adv) return { ok: false, reason: 'Должность не занята', settlement };
  if (settlement.resources.pfennigs < COURT_RULES.giftCostPf) {
    return { ok: false, reason: `Нужно ${COURT_RULES.giftCostPf} пф.`, settlement };
  }
  const nextLoyalty = clamp(adv.loyalty + COURT_RULES.giftLoyaltyGain, 0, 100);
  return {
    ok: true,
    settlement: {
      ...settlement,
      resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs - COURT_RULES.giftCostPf) },
      court: { advisors: { ...court.advisors, [officeId]: { ...adv, loyalty: nextLoyalty } } },
      eventLog: appendEventLogs(settlement.eventLog, [
        { id: `court-gift-${dayNumber}-${officeId}`, day: dayNumber, kind: 'feast', text: `Советнику ${adv.name} пожалована награда (+${COURT_RULES.giftLoyaltyGain}% лояльности).` },
      ]),
    },
  };
}

export function stepCourtDaily(
  settlement: SettlementState,
  dayNumber: number,
  isSeasonRollover: boolean,
): SettlementState {
  const court = settlement.court;
  if (!court) return settlement;

  const vById = new Map(settlement.villagers.map((v) => [v.id, v]));
  let changed = false;
  const nextAdvisors: Partial<Record<CourtOfficeId, CourtAdvisorEntry>> = {};

  for (const oid of COURT_OFFICE_ORDER) {
    const adv = court.advisors[oid];
    if (!adv) continue;
    const v = vById.get(adv.villagerId);
    if (!v) {
      changed = true;
      continue;
    }
    let nextLoy = adv.loyalty;
    if (dayNumber % 5 === 0) {
      const moodDelta = v.needs.mood < 40 ? -2 : v.needs.mood > 75 ? 1 : 0;
      const prestigeDelta = (settlement.dynasty?.prestige ?? 0) >= 50 ? 1 : 0;
      nextLoy = clamp(adv.loyalty + moodDelta + prestigeDelta, 0, 100);
      if (nextLoy !== adv.loyalty) changed = true;
    }
    nextAdvisors[oid] = nextLoy !== adv.loyalty ? { ...adv, loyalty: nextLoy } : adv;
  }

  let next = changed ? { ...settlement, court: { advisors: nextAdvisors } } : settlement;
  if (isSeasonRollover) {
    const bonuses = getCourtBonuses(next);
    if (bonuses.chaplainPietyPerSeason > 0 && next.dynasty) {
      const curPiety = next.dynasty.piety ?? (getSettlementReligion(next) === 'christian' ? 15 : 10);
      next = { ...next, dynasty: { ...next.dynasty, piety: clamp(curPiety + bonuses.chaplainPietyPerSeason, 0, 200) } };
    }
  }
  return applyCourtQuartersDailyLoyalty(next);
}
