import { createEmptyVillagerEquipment } from '../data/equipmentConfig';
import { RAIDS_CONFIG } from '../data/raidsConfig';
import { APPEARANCE_PALETTES } from '../data/villagersConfig';
import { appendEventLogs, round2 } from './economyHelpers';
import { syncSettlementNewcomerGenetics } from './geneticsRegistry';
import type { WorldMap } from './mapGen';
import type { RaidActionResult } from './raids';
import type { SettlementEventLogEntry, SettlementState } from './settlement';
import { syncSquadBannerBearers } from './squads';
import { reassignHomesAndSyncOccupants, type Villager } from './villagers';

const PRISONER_NAMES = ['Рагнар', 'Ульф', 'Торстен', 'Бьорн', 'Свен', 'Гуннар', 'Харальд', 'Кнут'] as const;

export function beginManualRaidBattle(settlement: SettlementState): RaidActionResult {
  if (!settlement.activeRaid) return { ok: false, reason: 'Нет активного набега', settlement };
  const synced = syncSquadBannerBearers(settlement);
  return {
    ok: true,
    settlement: { ...synced, activeRaid: { ...settlement.activeRaid, phase: 'battle' } },
  };
}

export function resolveRaidPrisoners(
  map: WorldMap,
  settlement: SettlementState,
  action: 'ransom' | 'knecht',
  dayNumber: number,
): RaidActionResult {
  const report = settlement.lastBattleReport;
  if (!report || report.prisonersCount <= 0 || report.prisonersResolved) {
    return { ok: false, reason: 'Нет пленных для решения', settlement };
  }
  const cfg = RAIDS_CONFIG[report.type];
  if (action === 'ransom') {
    const gain = report.prisonersCount * cfg.prisonerRansomPf;
    const log: SettlementEventLogEntry = {
      id: `prisoners-ransom-${dayNumber}-${report.raidId}`,
      day: dayNumber,
      kind: 'trade',
      text: `Пленные (${report.prisonersCount} чел.) отпущены за выкуп: +${gain} пф.`,
    };
    return {
      ok: true,
      settlement: {
        ...settlement,
        resources: { ...settlement.resources, pfennigs: round2(settlement.resources.pfennigs + gain) },
        lastBattleReport: { ...report, prisonersResolved: true },
        eventLog: appendEventLogs(settlement.eventLog, [log]),
      },
    };
  }

  const center = map.landmarks.clearingCenter;
  const newKnechts: Villager[] = [];
  for (let i = 0; i < report.prisonersCount; i += 1) {
    const idx = settlement.villagers.length + i;
    newKnechts.push({
      id: `knecht-prisoner-${dayNumber}-${i}-${settlement.villagers.length}`,
      name: PRISONER_NAMES[idx % PRISONER_NAMES.length],
      gender: 'male',
      age: 22 + (idx % 12),
      estate: 'knecht',
      role: 'laborer',
      hasWarmClothes: false,
      homeId: null,
      homeSlot: 0,
      traits: ['hardy'],
      skills: { farming: 2, craft: 2, hunting: 1, smithing: 1, combat: 3 },
      needs: { hunger: 65, warmth: 70, energy: 75, mood: 45 },
      appearance: {
        skinTone: APPEARANCE_PALETTES.skinTones[idx % APPEARANCE_PALETTES.skinTones.length],
        hairColor: APPEARANCE_PALETTES.hairColors[idx % APPEARANCE_PALETTES.hairColors.length],
        tunicColor: '#5e5548',
        cloakColor: '#3f3830',
        headgear: 'none',
        headgearColor: '#4c4237',
        hasBeard: true,
        beardStyle: 1,
      },
      x: center.x + 0.5 + (i - 1) * 0.7,
      y: center.y + 0.5,
      targetX: center.x + 0.5,
      targetY: center.y + 0.5,
      facing: 1,
      walkPhase: 0,
      activity: 'idle',
      activityLabel: 'Пленный кнехт',
      targetBuildingId: null,
      isIndoors: false,
      health: 85,
      injuredDays: 0,
      equipment: createEmptyVillagerEquipment(),
      lowMoodDays: 0,
      squadId: null,
      isMercenary: false,
      mercenaryOrigin: null,
      mercenaryWagePerSeason: 0,
    });
  }
  const synced = reassignHomesAndSyncOccupants([...settlement.villagers, ...newKnechts], settlement.buildings);
  const log: SettlementEventLogEntry = {
    id: `prisoners-knecht-${dayNumber}-${report.raidId}`,
    day: dayNumber,
    kind: 'warning',
    text: `Пленные (${report.prisonersCount} чел.) обращены в кнехтов на хозяйственные работы.`,
  };
  return {
    ok: true,
    settlement: syncSettlementNewcomerGenetics({
      ...settlement,
      population: synced.villagers.length,
      villagers: synced.villagers,
      buildings: synced.buildings,
      lastBattleReport: { ...report, prisonersResolved: true },
      eventLog: appendEventLogs(settlement.eventLog, [log]),
    }, map.seed, dayNumber),
  };
}

export function dismissBattleReport(settlement: SettlementState): SettlementState {
  if (!settlement.lastBattleReport) return settlement;
  return { ...settlement, lastBattleReport: null };
}
