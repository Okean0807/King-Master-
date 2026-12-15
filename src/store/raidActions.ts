import { playSound } from '../audio/soundEngine';
import type { RaidTypeId } from '../data/raidsConfig';
import type { PerkId } from '../data/traitsPerksConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { chooseVillagerPerk } from '../sim/characterProgression';
import { triggerSquadCombatAbility } from '../sim/combatAbilities';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

type StoreSet = (
  partial: Partial<GameStoreState> | ((state: GameStoreState) => Partial<GameStoreState>),
) => void;
type StoreGet = () => GameStoreState;

export type RaidStoreActions = Pick<
  GameStoreState,
  | 'setSquadBannerBearer'
  | 'triggerDevRaid'
  | 'beginManualRaidBattle'
  | 'resolveRaidAutoBattle'
  | 'resolveRaidPrisoners'
  | 'dismissBattleReport'
  | 'focusActiveRaid'
  | 'chooseVillagerPerk'
  | 'triggerSquadCombatAbility'
>;

export function createRaidActions(set: StoreSet, get: StoreGet): RaidStoreActions {
  const syncAfterRaid = (persist = true): void => {
    const { engine } = get();
    const cal = engine.getCalendar();
    const nextSettlement = engine.getSettlement();
    const savedAt = persist && writeSaveToStorage(engine.exportSaveState()) ? Date.now() : get().lastSavedAt;
    set({
      calendar: cal,
      settlement: nextSettlement,
      speed: engine.getSpeed(),
      lastSavedAt: savedAt,
      alerts: buildAllSettlementAlerts(nextSettlement, cal.season, cal.dayOfYear),
    });
  };

  return {
    setSquadBannerBearer: (squadId, villagerId): ActionResult => {
      const res = get().engine.setSquadBannerBearer(squadId, villagerId);
      if (res.ok) syncAfterRaid(true);
      return { ok: res.ok, reason: res.reason };
    },

    triggerDevRaid: (type: RaidTypeId): ActionResult => {
      const res = get().engine.spawnRaid(type);
      if (!res.ok) return { ok: false, reason: res.reason };
      const sp = res.settlement.activeRaid?.spawnPoint;
      playSound('raidHorn');
      syncAfterRaid(false);
      set((s) => ({
        devPanelOpen: false,
        activeMenu: null,
        warehouseOpen: false,
        settingsOpen: false,
        pendingCenterTarget: sp ? { x: Math.floor(sp.x), y: Math.floor(sp.y) } : s.pendingCenterTarget,
        cameraActionSeq: sp ? s.cameraActionSeq + 1 : s.cameraActionSeq,
      }));
      return { ok: true };
    },

    beginManualRaidBattle: (): ActionResult => {
      const res = get().engine.beginManualRaidBattle();
      if (!res.ok) return { ok: false, reason: res.reason };
      const sp = res.settlement.activeRaid?.spawnPoint;
      syncAfterRaid(false);
      if (sp) {
        set((s) => ({
          pendingCenterTarget: { x: Math.floor(sp.x), y: Math.floor(sp.y) },
          cameraActionSeq: s.cameraActionSeq + 1,
        }));
      }
      return { ok: true };
    },

    resolveRaidAutoBattle: (): ActionResult => {
      const res = get().engine.resolveRaidAutoBattle();
      if (res.ok) syncAfterRaid(true);
      return { ok: res.ok, reason: res.reason };
    },

    resolveRaidPrisoners: (action): ActionResult => {
      const res = get().engine.resolveRaidPrisoners(action);
      if (res.ok) {
        if (action === 'ransom') playSound('coinTrade');
        syncAfterRaid(true);
      }
      return { ok: res.ok, reason: res.reason };
    },

    dismissBattleReport: () => {
      get().engine.dismissBattleReport();
      syncAfterRaid(true);
    },

    focusActiveRaid: () => {
      const sp = get().engine.getSettlement().activeRaid?.spawnPoint;
      if (!sp) return;
      set((s) => ({
        pendingCenterTarget: { x: Math.floor(sp.x), y: Math.floor(sp.y) },
        cameraActionSeq: s.cameraActionSeq + 1,
      }));
    },

    chooseVillagerPerk: (villagerId: string, perkId: PerkId): ActionResult => {
      let result: ActionResult = { ok: false, reason: 'Не удалось изучить перк' };
      get().engine.applySettlementTransform((s, cal) => {
        const res = chooseVillagerPerk(s, villagerId, perkId, cal.totalDaysElapsed + 1);
        result = { ok: res.ok, reason: res.reason };
        return res.settlement;
      });
      if (result.ok) {
        playSound('buildComplete');
        syncAfterRaid(true);
      }
      return result;
    },

    triggerSquadCombatAbility: (squadId: string): ActionResult => {
      let result: ActionResult = { ok: false, reason: 'Способность недоступна' };
      get().engine.applySettlementTransform((s, cal) => {
        const res = triggerSquadCombatAbility(s, squadId, cal.totalDaysElapsed + 1);
        result = { ok: res.ok, reason: res.reason };
        return res.settlement;
      });
      if (result.ok) {
        playSound('raidHorn');
        syncAfterRaid(false);
      }
      return result;
    },
  };
}
