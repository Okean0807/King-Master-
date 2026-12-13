import { LIVESTOCK_RULES } from '../data/livestockConfig';
import { PRODUCTION_RULES } from '../data/recipesConfig';
import type { ResourceInventory } from '../data/resourcesConfig';
import type { SeasonId } from '../data/worldConfig';
import { hasCompletedBuilding, round2 } from './economyHelpers';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import type { Villager } from './villagers';

export interface Tier2CraftStepResult {
  readonly villagers: readonly Villager[];
  readonly charcoalPitProgress: number;
  readonly logs: readonly SettlementEventLogEntry[];
}

export function stepTier2CraftBuildings(
  state: SettlementState,
  res: ResourceInventory,
  villagersIn: readonly Villager[],
  season: SeasonId,
  dayNumber: number,
  dailyFirewoodDemandKg: number,
): Tier2CraftStepResult {
  let villagers = villagersIn;
  let charcoalProgress = state.charcoalPitProgress;
  const logs: SettlementEventLogEntry[] = [];
  const rules = PRODUCTION_RULES;

  // 1. Mill (Mühle): automatically grinds grain above seed reserve into flour (up to 40 kg/day)
  if (hasCompletedBuilding(state.buildings, 'mill')) {
    const grainAvailable = state.seedReserveLocked
      ? Math.max(0, res.grain - state.seedReserveKg)
      : res.grain;
    const toMill = round2(Math.min(grainAvailable, rules.mill.maxGrainMilledPerDayKg));
    if (toMill >= 1) {
      const flourOut = round2(toMill * rules.mill.flourPerGrainRatio);
      res.grain = round2(res.grain - toMill);
      res.flour = round2(res.flour + flourOut);
      logs.push({
        id: `mill-${dayNumber}`,
        day: dayNumber,
        kind: 'craft',
        text: `Мельница: смолото ${Math.round(toMill)} кг зерна в ${Math.round(flourOut)} кг муки`,
      });
    }
  }

  // 2. Charcoal Pit (Meiler): 3-day burn cycle (400 kg firewood -> 120 kg charcoal)
  if (hasCompletedBuilding(state.buildings, 'charcoal_pit')) {
    const cp = rules.charcoalPit;
    const safeReserve = Math.max(cp.minFirewoodReserveKg, dailyFirewoodDemandKg * 2);
    if (charcoalProgress === 0 && res.firewood >= cp.firewoodInKg + safeReserve) {
      res.firewood = round2(res.firewood - cp.firewoodInKg);
      charcoalProgress = 1;
      logs.push({
        id: `meiler-start-${dayNumber}`,
        day: dayNumber,
        kind: 'craft',
        text: `Углежогная яма: заложено ${cp.firewoodInKg} кг дров на выжигание угля (${cp.cycleDays} дн.)`,
      });
    } else if (charcoalProgress > 0) {
      charcoalProgress += 1;
      if (charcoalProgress >= cp.cycleDays) {
        res.charcoal = round2(res.charcoal + cp.charcoalOutKg);
        charcoalProgress = 0;
        logs.push({
          id: `meiler-done-${dayNumber}`,
          day: dayNumber,
          kind: 'craft',
          text: `Углежогная яма: получено +${cp.charcoalOutKg} кг древесного угля`,
        });
      }
    }
  }

  // 3. Tannery & Weaver (Gerberei & Weberei):
  // - 1 large hide -> 2 leather/day
  // - Weaves up to 4 m cloth/day in warm seasons (spring, summer, autumn)
  // - Year-round (including winter!) wool weaving: 1 kg wool -> 2 m cloth
  // - Fast warm clothes tailoring: 1 leather + 2 m cloth -> 1 warmClothes (up to 2 villagers/day)
  if (hasCompletedBuilding(state.buildings, 'tannery_weaver')) {
    const tw = rules.tanneryWeaver;
    if (res.hides >= tw.hidesInPerDay) {
      res.hides = round2(res.hides - tw.hidesInPerDay);
      res.leather = round2(res.leather + tw.leatherOutPerHide);
      logs.push({
        id: `tannery-${dayNumber}`,
        day: dayNumber,
        kind: 'craft',
        text: `Кожевня: выделано +${tw.leatherOutPerHide} шт. кожи (−${tw.hidesInPerDay} шкура)`,
      });
    }

    if (season !== 'winter') {
      res.cloth = round2(res.cloth + tw.clothWeavePerDayM);
    }

    if (res.wool >= 0.5) {
      const woolUsed = round2(Math.min(res.wool, LIVESTOCK_RULES.maxWoolProcessedPerDayKg));
      const clothFromWool = round2(woolUsed * LIVESTOCK_RULES.woolToClothRatio);
      res.wool = round2(res.wool - woolUsed);
      res.cloth = round2(res.cloth + clothFromWool);
      logs.push({
        id: `wool-weave-${dayNumber}`,
        day: dayNumber,
        kind: 'craft',
        text: `Ткацкая: из ${woolUsed} кг шерсти соткано +${clothFromWool} м сукна`,
      });
    }

    let tailoredToday = 0;
    while (
      tailoredToday < tw.maxFastTailorPerDay &&
      res.leather >= tw.tailorLeatherIn &&
      res.cloth >= tw.tailorClothInM
    ) {
      const unclothedIdx = villagers.findIndex((v) => !v.hasWarmClothes);
      if (unclothedIdx < 0) break;
      res.leather = round2(res.leather - tw.tailorLeatherIn);
      res.cloth = round2(res.cloth - tw.tailorClothInM);
      const recipient = villagers[unclothedIdx];
      villagers = villagers.map((v, i) => (i === unclothedIdx ? { ...v, hasWarmClothes: true } : v));
      res.warmClothes = villagers.filter((v) => v.hasWarmClothes).length;
      tailoredToday += 1;
      logs.push({
        id: `weaver-tailor-${dayNumber}-${recipient.id}`,
        day: dayNumber,
        kind: 'craft',
        text: `Ткацкая: ${recipient.name} получил тёплый кафтан (−1 кожа, −2 м сукна)`,
      });
    }
  }

  return {
    villagers,
    charcoalPitProgress: charcoalProgress,
    logs,
  };
}
