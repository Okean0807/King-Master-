import type { SquadStanceId } from '../data/armyConfig';
import { CAVALRY_COMBAT_RULES } from '../data/expeditionBattleConfig';
import type { AnimalRecord } from './animalBreeding';
import type { SettlementState } from './settlement';

export interface MountedHorseInfo {
  readonly animalId: string;
  readonly hasSwift: boolean;
  readonly hasMighty: boolean;
  readonly speedMultiplier: number;
}

export interface CavalryChargeResult {
  readonly isCharge: boolean;
  readonly damageMultiplier: number;
  readonly moraleShock: number;
  readonly counterDamageToRider: number;
}

export function getMountedWarhorsesByFighter(
  settlement: SettlementState,
): ReadonlyMap<string, MountedHorseInfo> {
  const warhorses: AnimalRecord[] = (settlement.animals ?? []).filter(
    (a) => a.species === 'warhorse' && a.stage !== 'young',
  );
  const result = new Map<string, MountedHorseInfo>();
  if (warhorses.length === 0) return result;

  const retainers = settlement.villagers
    .filter((v) => v.role === 'retainer' && !v.isMercenary)
    .sort((a, b) => b.skills.combat - a.skills.combat);

  const count = Math.min(warhorses.length, retainers.length);
  for (let i = 0; i < count; i += 1) {
    const horse = warhorses[i];
    const hasSwift = horse.traits.includes('swift');
    const hasMighty = horse.traits.includes('mighty');
    const speedMultiplier =
      1 +
      CAVALRY_COMBAT_RULES.baseSpeedBonus +
      (hasSwift ? CAVALRY_COMBAT_RULES.swiftTraitSpeedBonus : 0);
    result.set(retainers[i].id, {
      animalId: horse.id,
      hasSwift,
      hasMighty,
      speedMultiplier,
    });
  }
  return result;
}

export function isFighterMounted(settlement: SettlementState, villagerId: string): boolean {
  return getMountedWarhorsesByFighter(settlement).has(villagerId);
}

export function computeCavalryChargeEffect(
  mount: MountedHorseInfo | null,
  chargeDistanceTiles: number,
  targetStance: SquadStanceId,
  targetHasSpear: boolean,
): CavalryChargeResult {
  if (!mount) {
    return { isCharge: false, damageMultiplier: 1, moraleShock: 0, counterDamageToRider: 0 };
  }
  const hasMomentum = chargeDistanceTiles >= CAVALRY_COMBAT_RULES.chargeMinDistanceTiles;
  if (!hasMomentum) {
    return { isCharge: false, damageMultiplier: 1, moraleShock: 0, counterDamageToRider: 0 };
  }

  // Counter-mechanic: dense Shieldwall with spears nullifies charge bonus & inflicts counter damage
  if (targetStance === 'shieldwall' && targetHasSpear) {
    return {
      isCharge: false,
      damageMultiplier: 0.75,
      moraleShock: 0,
      counterDamageToRider: CAVALRY_COMBAT_RULES.spearShieldwallCounterDamage,
    };
  }

  // Charge against infantry not in shieldwall
  const chargeBonus =
    CAVALRY_COMBAT_RULES.chargeDamageBonus +
    (mount.hasMighty ? CAVALRY_COMBAT_RULES.mightyTraitDamageBonus : 0);
  const vsNonShieldwall = targetStance !== 'shieldwall';
  return {
    isCharge: true,
    damageMultiplier: vsNonShieldwall ? 1 + chargeBonus : 1.15,
    moraleShock: vsNonShieldwall ? CAVALRY_COMBAT_RULES.chargeMoraleShock : 5,
    counterDamageToRider: 0,
  };
}
