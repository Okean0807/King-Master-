import { SQUAD_STANCES, type SquadStanceId } from '../data/armyConfig';
import { EQUIPMENT_CONFIG } from '../data/equipmentConfig';
import { getAnimalTraitBonuses } from './animalBreeding';
import { getWarDogSquadBonus } from './kennel';
import { getSacrificeMoraleBonus } from './religion';
import type { SettlementState } from './settlement';
import { getSquadMembers, type SquadState } from './squads';
import type { Villager } from './villagers';

export interface SquadMetrics {
  readonly memberCount: number;
  readonly retainerCount: number;
  readonly mercenaryCount: number;
  readonly militiaCount: number;
  readonly warDogCount: number;
  readonly combatPower: number;
  readonly moralePct: number;
  readonly shieldRatePct: number;
  readonly rangedCount: number;
}

export function computeFighterCombatPower(v: Villager, stance: SquadStanceId): number {
  const stanceCfg = SQUAD_STANCES[stance];
  let score = 4 + v.skills.combat * 2.2;
  if (v.estate === 'edeling') score += 5;
  else if (v.estate === 'ministerial') score += 3;
  else if (v.estate === 'friling') score += 1;

  if (v.isMercenary) score += 4;
  else if (v.role === 'retainer') score += 3;

  const weaponCfg = v.equipment.weapon ? EQUIPMENT_CONFIG[v.equipment.weapon] : null;
  if (weaponCfg) {
    const dmg = weaponCfg.damageBonus ?? 0;
    score += weaponCfg.ranged ? dmg * stanceCfg.rangedPowerMultiplier : dmg;
    if (stance === 'shieldwall' && weaponCfg.shieldWallBonus) {
      score += 4;
    }
  }
  const shieldCfg = v.equipment.shield ? EQUIPMENT_CONFIG[v.equipment.shield] : null;
  if (shieldCfg) {
    score += (shieldCfg.blockChancePct ?? 0) * 0.22;
    if (stance === 'shieldwall') score += 3;
  }
  const armorCfg = v.equipment.armor ? EQUIPMENT_CONFIG[v.equipment.armor] : null;
  if (armorCfg) score += (armorCfg.armorPoints ?? 0) * 0.25;
  const helmetCfg = v.equipment.helmet ? EQUIPMENT_CONFIG[v.equipment.helmet] : null;
  if (helmetCfg) score += (helmetCfg.headCritReductionPct ?? 0) * 0.1;

  return score * stanceCfg.powerMultiplier;
}

export function computeSquadMetrics(
  settlement: SettlementState,
  squad: SquadState,
  dayNumber?: number,
): SquadMetrics {
  const members = getSquadMembers(settlement, squad.id);
  const dogBonus = getWarDogSquadBonus(settlement, squad.id, squad.stance);
  if (members.length === 0) {
    return {
      memberCount: 0, retainerCount: 0, mercenaryCount: 0, militiaCount: 0,
      warDogCount: dogBonus.warDogCount,
      combatPower: Math.round(dogBonus.combatPowerBonus),
      moralePct: dogBonus.warDogCount > 0 ? 75 : 0,
      shieldRatePct: 0, rangedCount: 0,
    };
  }

  let retainerCount = 0;
  let mercenaryCount = 0;
  let militiaCount = 0;
  let shieldUsers = 0;
  let rangedCount = 0;
  let powerSum = 0;
  let moodSum = 0;

  const hasGarrison = settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'garrison_house');
  const hasMeadHall = settlement.buildings.some((b) => b.status === 'completed' && b.typeId === 'mead_hall');

  for (const v of members) {
    if (v.isMercenary) mercenaryCount += 1;
    else if (v.role === 'retainer') retainerCount += 1;
    else militiaCount += 1;

    if (v.equipment.shield) shieldUsers += 1;
    if (v.equipment.weapon && EQUIPMENT_CONFIG[v.equipment.weapon].ranged) rangedCount += 1;
    powerSum += computeFighterCombatPower(v, squad.stance);

    let morale = v.needs.mood;
    if (v.isMercenary || v.role === 'retainer') morale += 6;
    if (v.equipment.weapon) morale += 5;
    if (v.isMercenary && settlement.mercenaryUnpaidDays > 0) {
      morale -= settlement.mercenaryUnpaidDays * 15;
    }
    moodSum += Math.max(0, Math.min(100, morale));
  }

  let avgMorale = moodSum / members.length;
  if (hasGarrison) avgMorale += 5;
  if (hasMeadHall) avgMorale += 5;
  if (squad.bannerMoralePenalty) avgMorale -= squad.bannerMoralePenalty;
  avgMorale += getSacrificeMoraleBonus(settlement, dayNumber ?? Math.max(1, settlement.lastDailySummary?.dayProcessed ?? 1));

  const warhorseBonus = squad.id === 'squad-1' ? getAnimalTraitBonuses(settlement.animals).warhorsePower : 0;
  return {
    memberCount: members.length,
    retainerCount,
    mercenaryCount,
    militiaCount,
    warDogCount: dogBonus.warDogCount,
    combatPower: Math.round(powerSum + dogBonus.combatPowerBonus + warhorseBonus),
    moralePct: Math.max(0, Math.min(100, Math.round(avgMorale))),
    shieldRatePct: Math.round((shieldUsers / members.length) * 100),
    rangedCount,
  };
}
