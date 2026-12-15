import { ARMY_RULES } from '../data/armyConfig';
import { ESTATES_CONFIG } from '../data/estatesConfig';
import { SOCIAL_RULES } from '../data/socialConfig';
import type { VillagerRoleId } from '../data/villagersConfig';
import { appendEventLogs, round2 } from './economyHelpers';
import {
  buildSeasonalMercenaryOffers,
  dismissMercenary,
  getMercenaryVillagers,
  getRetainerVillagers,
  hireMercenaryOffer,
  refreshMercenaryOffers,
  stepArmyWagesDaily,
} from './mercenaries';
import type { WorldMap } from './mapGen';
import type { BuildingInstance, SettlementEventLogEntry, SettlementState } from './settlement';
import { disbandMilitiaIntoState, findVillageMilitiaRallyPoint, isMilitiaEligible, syncSquadBannerBearers } from './squads';

export {
  buildSeasonalMercenaryOffers,
  dismissMercenary,
  getMercenaryVillagers,
  getRetainerVillagers,
  hireMercenaryOffer,
  refreshMercenaryOffers,
  stepArmyWagesDaily,
};

export interface ArmyActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly settlement: SettlementState;
}

export interface ArmyWageForecast {
  readonly retainerCount: number;
  readonly mercenaryCount: number;
  readonly retainerSeasonPf: number;
  readonly mercenarySeasonPf: number;
  readonly totalSeasonPf: number;
  readonly nextPaydayPf: number;
}

export function getRetinueCapacity(buildings: readonly BuildingInstance[]): number {
  const garrisonHouses = buildings.filter(
    (b) => b.status === 'completed' && b.typeId === 'garrison_house',
  ).length;
  return ARMY_RULES.retinueBaseCapacity + garrisonHouses * ARMY_RULES.retinuePerGarrisonHouse;
}

export function getSeasonalWageForecast(settlement: SettlementState): ArmyWageForecast {
  const retainers = getRetainerVillagers(settlement.villagers);
  const mercenaries = getMercenaryVillagers(settlement.villagers);
  const retainerSeasonPf = retainers.length * ARMY_RULES.retainerWagePerSeasonPf;
  const mercenarySeasonPf = mercenaries.reduce(
    (acc, m) => acc + (m.mercenaryWagePerSeason || ARMY_RULES.mercenaryWagePerSeasonPf),
    0,
  );
  const totalSeasonPf = round2(retainerSeasonPf + mercenarySeasonPf);
  return {
    retainerCount: retainers.length,
    mercenaryCount: mercenaries.length,
    retainerSeasonPf,
    mercenarySeasonPf,
    totalSeasonPf,
    nextPaydayPf: round2(totalSeasonPf / 3),
  };
}

export function callMilitia(
  settlement: SettlementState,
  dayNumber: number,
  map?: WorldMap,
): ArmyActionResult {
  if (settlement.militiaActive) return { ok: true, settlement };
  const militiaSquad =
    settlement.squads.find((s) => s.id === 'squad-4') ??
    settlement.squads[settlement.squads.length - 1];
  const militiaSquadId = militiaSquad?.id ?? 'squad-4';
  const prevRoles: Record<string, VillagerRoleId> = { ...settlement.militiaPreviousRoles };
  const issuedGear: Record<string, { readonly weapon?: 'spear'; readonly shield?: 'roundShield' }> = {
    ...(settlement.militiaIssuedGear ?? {}),
  };
  const nextStock = { ...settlement.equipmentStock };
  let mustered = 0;

  const nextVillagers = settlement.villagers.map((v) => {
    if (!isMilitiaEligible(v)) return v;
    prevRoles[v.id] = v.role;
    mustered += 1;
    let nextEq = v.equipment;
    if (ESTATES_CONFIG[v.estate].canEquipWeaponsArmor) {
      let issuedW: 'spear' | undefined;
      let issuedS: 'roundShield' | undefined;
      if (!nextEq.weapon && nextStock.spear > 0) {
        nextStock.spear -= 1;
        issuedW = 'spear';
        nextEq = { ...nextEq, weapon: 'spear' };
      }
      if (!nextEq.shield && nextStock.roundShield > 0) {
        nextStock.roundShield -= 1;
        issuedS = 'roundShield';
        nextEq = { ...nextEq, shield: 'roundShield' };
      }
      if (issuedW || issuedS) {
        issuedGear[v.id] = { ...(issuedW ? { weapon: issuedW } : {}), ...(issuedS ? { shield: issuedS } : {}) };
      }
    }
    const targetSquadId =
      v.squadId && settlement.squads.some((s) => s.id === v.squadId) ? v.squadId : militiaSquadId;
    return { ...v, squadId: targetSquadId, equipment: nextEq };
  });

  if (mustered === 0) {
    return {
      ok: false,
      reason: 'Нет свободных фрилингов или латов для созыва ополчения (кнехты не служат)',
      settlement,
    };
  }

  const autoRally =
    militiaSquad && militiaSquad.rallyPoint === null
      ? findVillageMilitiaRallyPoint(settlement.buildings, map)
      : null;

  const nextSquads = settlement.squads.map((sq) => {
    if (sq.id !== militiaSquadId) return sq;
    const nextStance = sq.stance === 'retreat' ? ('shieldwall' as const) : sq.stance;
    if (sq.rallyPoint === null && autoRally) {
      return { ...sq, stance: nextStance, rallyPoint: autoRally, rallyIsVillageDefault: true };
    }
    return { ...sq, stance: nextStance };
  });

  const log: SettlementEventLogEntry = {
    id: `militia-on-${dayNumber}-${mustered}`,
    day: dayNumber,
    kind: 'feast',
    text: `Созвано ополчение (Heerbann): ${mustered} бойцов собираются у знамени.`,
  };
  return {
    ok: true,
    settlement: syncSquadBannerBearers({
      ...settlement,
      militiaActive: true,
      militiaPreviousRoles: prevRoles,
      militiaIssuedGear: issuedGear,
      equipmentStock: nextStock,
      squads: nextSquads,
      villagers: nextVillagers,
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    }),
  };
}

export function dismissMilitia(
  settlement: SettlementState,
  dayNumber: number,
): ArmyActionResult {
  const disbanded = disbandMilitiaIntoState(settlement);
  const nextSquads = disbanded.squads.map((sq) =>
    sq.id === 'squad-4'
      ? { ...sq, stance: 'retreat' as const, rallyPoint: null, rallyIsVillageDefault: false }
      : sq,
  );
  const log: SettlementEventLogEntry = {
    id: `militia-off-${dayNumber}`,
    day: dayNumber,
    kind: 'craft',
    text: 'Ополчение распущено: жители вернулись к мирным работам.',
  };
  return {
    ok: true,
    settlement: syncSquadBannerBearers({
      ...disbanded,
      squads: nextSquads,
      eventLog: appendEventLogs(disbanded.eventLog, [log]),
    }),
  };
}

export function toggleMilitiaMuster(
  settlement: SettlementState,
  dayNumber: number,
  map?: WorldMap,
): ArmyActionResult {
  return settlement.militiaActive
    ? dismissMilitia(settlement, dayNumber)
    : callMilitia(settlement, dayNumber, map);
}

export function promoteVillagerToRetainer(
  settlement: SettlementState,
  villagerId: string,
  dayNumber: number,
  targetSquadId = 'squad-1',
): ArmyActionResult {
  const v = settlement.villagers.find((item) => item.id === villagerId);
  if (!v) return { ok: false, reason: 'Житель не найден', settlement };
  if (v.age < SOCIAL_RULES.adultMinAge) return { ok: false, reason: `В дружину принимаются жители с ${SOCIAL_RULES.adultMinAge} лет`, settlement };
  if (v.isMercenary) return { ok: false, reason: 'Наёмник уже состоит на жалованье', settlement };
  if (v.role === 'retainer') return { ok: false, reason: `${v.name} уже в дружине`, settlement };
  if (!ESTATES_CONFIG[v.estate].canJoinRetinue) {
    return {
      ok: false,
      reason: `Сословие «${ESTATES_CONFIG[v.estate].label}» не может вступить в постоянную дружину`,
      settlement,
    };
  }
  const cap = getRetinueCapacity(settlement.buildings);
  const current = getRetainerVillagers(settlement.villagers).length;
  if (current >= cap) {
    return {
      ok: false,
      reason: `Лимит дружины заполнен (${current}/${cap}). Постройте Дом дружины (+8 мест)`,
      settlement,
    };
  }
  const nextPrev = { ...settlement.militiaPreviousRoles };
  delete nextPrev[v.id];
  const squadExists = settlement.squads.some((s) => s.id === targetSquadId);
  const log: SettlementEventLogEntry = {
    id: `retainer-add-${dayNumber}-${v.id}`,
    day: dayNumber,
    kind: 'feast',
    text: `${v.name} принят в постоянную дружину (${ARMY_RULES.retainerWagePerSeasonPf} пф./сезон).`,
  };
  return {
    ok: true,
    settlement: syncSquadBannerBearers({
      ...settlement,
      militiaPreviousRoles: nextPrev,
      villagers: settlement.villagers.map((item) =>
        item.id === villagerId
          ? { ...item, role: 'retainer', squadId: squadExists ? targetSquadId : item.squadId ?? 'squad-1' }
          : item,
      ),
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    }),
  };
}

export function demoteRetainer(
  settlement: SettlementState,
  villagerId: string,
  nextRole: VillagerRoleId,
  dayNumber: number,
): ArmyActionResult {
  const v = settlement.villagers.find((item) => item.id === villagerId);
  if (!v || v.isMercenary || v.role !== 'retainer') {
    return { ok: false, reason: 'Боец не состоит в дружине поселения', settlement };
  }
  const requested = nextRole === 'retainer' ? 'laborer' : nextRole;
  const safeRole: VillagerRoleId = v.estate === 'edeling' && requested === 'laborer' ? 'builder' : requested;
  const log: SettlementEventLogEntry = {
    id: `retainer-rem-${dayNumber}-${v.id}`,
    day: dayNumber,
    kind: 'craft',
    text: `${v.name} выведен из дружины и направлен на мирный труд.`,
  };
  return {
    ok: true,
    settlement: syncSquadBannerBearers({
      ...settlement,
      villagers: settlement.villagers.map((item) =>
        item.id === villagerId
          ? {
              ...item,
              role: safeRole,
              squadId: settlement.militiaActive && ESTATES_CONFIG[item.estate].canJoinMilitia ? 'squad-4' : null,
            }
          : item,
      ),
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    }),
  };
}
