import { playSound } from '../audio/soundEngine';
import type { FleetVesselId } from '../data/fleetConfig';
import type { SiegeWeaponId } from '../data/siegeConfig';
import { buildAllSettlementAlerts } from '../sim/alerts';
import { buildFleetVessel } from '../sim/riverFleet';
import { applySiegeStarvationDay, attemptSortieBurnEnemyRam, startSiegeWeaponBuild } from '../sim/siege';
import { writeSaveToStorage } from './saveStorage';
import type { ActionResult, GameStoreState } from './storeHelpers';

export interface SiegeFleetSlice {
  readonly buildSiegeWeaponAction: (weaponId: SiegeWeaponId) => ActionResult;
  readonly buildFleetVesselAction: (vesselId: FleetVesselId) => ActionResult;
  readonly starveSiegeDayAction: (targetNodeId: string) => ActionResult;
  readonly sortieBurnEnemyRamAction: () => ActionResult;
  readonly devGrantSiegeAndFleet: () => void;
  readonly devTriggerStoneBurgSiege: () => ActionResult;
}

type SetFn = (partial: Partial<GameStoreState> | ((s: GameStoreState) => Partial<GameStoreState>)) => void;
type GetFn = () => GameStoreState;

export function createSiegeFleetActions(set: SetFn, get: GetFn): SiegeFleetSlice {
  const syncAfter = () => {
    const { engine } = get();
    const cal = engine.getCalendar();
    const settlement = engine.getSettlement();
    writeSaveToStorage(engine.exportSaveState());
    set({ settlement, calendar: cal, alerts: buildAllSettlementAlerts(settlement, cal.season, cal.dayOfYear) });
  };

  return {
    buildSiegeWeaponAction: (weaponId) => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = startSiegeWeaponBuild(s, weaponId, day, false);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) {
        playSound('forge_anvil');
        syncAfter();
      }
      return out;
    },

    buildFleetVesselAction: (vesselId) => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = buildFleetVessel(s, vesselId, day, false);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) {
        playSound('build_complete');
        syncAfter();
      }
      return out;
    },

    starveSiegeDayAction: (targetNodeId) => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = applySiegeStarvationDay(s, targetNodeId, day);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) {
        playSound('war_horn');
        syncAfter();
      }
      return out;
    },

    sortieBurnEnemyRamAction: () => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Недоступно' };
      engine.applySettlementTransform((s) => {
        const res = attemptSortieBurnEnemyRam(s, day);
        out = { ok: res.ok, reason: res.reason };
        return res.ok ? res.settlement : s;
      });
      if (out.ok) {
        playSound('war_cry');
        syncAfter();
      }
      return out;
    },

    devGrantSiegeAndFleet: () => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      engine.applySettlementTransform((s) => {
        let cur = startSiegeWeaponBuild(s, 'battering_ram', day, true).settlement;
        cur = buildFleetVessel(cur, 'trade_barge', day, true).settlement;
        return cur;
      });
      playSound('build_complete');
      syncAfter();
    },

    devTriggerStoneBurgSiege: () => {
      const { engine } = get();
      const day = engine.getCalendar().totalDaysElapsed + 1;
      let out: ActionResult = { ok: false, reason: 'Нет бойцов' };
      engine.applySettlementTransform((s) => {
        const fighters = s.villagers.filter((v) => v.role === 'retainer' || v.isMercenary);
        if (fighters.length === 0) return s;
        out = { ok: true };
        return {
          ...s,
          pendingExpeditionEncounter: {
            id: `dev-siege-${day}`,
            agentId: `dev-agent-${day}`,
            targetNodeId: 'magdeburg',
            targetName: 'Магдебург (Каменный бург)',
            faction: 'saxony_duke',
            battlegroundKind: 'village_assault',
            enemyCount: 14,
            mode: 'subjugate',
            squadId: fighters[0].squadId ?? 'squad-1',
            fighterIds: fighters.map((f) => f.id),
            season: engine.getCalendar().season,
            nodeTier: 4,
            siegeLoadout: (s.siegeEquipment?.stock.battering_ram ?? 0) > 0 ? ['battering_ram'] : [],
          },
        };
      });
      if (out.ok) {
        playSound('war_horn');
        syncAfter();
      }
      return out;
    },
  };
}
