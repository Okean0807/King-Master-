import { SAXONY_NODE_BY_ID } from '../data/saxonyMapConfig';
import { inflictExcommunication } from './bishops';
import { round2 } from './economyHelpers';
import { adjustRulerPiety, getSettlementReligion } from './religion';
import type { SettlementState } from './settlement';
import type { Villager } from './villagers';

export interface ReligiousEventOutcome {
  readonly handled: boolean;
  readonly ok: boolean;
  readonly reason?: string;
  readonly summary: string;
  readonly settlement: SettlementState;
}

export function resolveReligiousEventChoice(
  settlement: SettlementState,
  choiceId: string,
  dayNumber: number,
  year: number,
): ReligiousEventOutcome {
  let next = settlement;
  const rulerRel = getSettlementReligion(next);
  const res = { ...next.resources };
  let villagers: readonly Villager[] = next.villagers;
  let worldMap = next.worldMap;
  let summary = '';

  const bumpBishops = (delta: number) => {
    if (!worldMap) return;
    const nodes = { ...worldMap.nodes };
    for (const [id, n] of Object.entries(nodes)) {
      const cfg = SAXONY_NODE_BY_ID[id];
      if (cfg && (cfg.isBishopric || cfg.faction === 'bishoprics')) {
        nodes[id] = { ...n, relations: Math.max(-100, Math.min(100, n.relations + delta)) };
      }
    }
    worldMap = { ...worldMap, nodes };
  };

  switch (choiceId) {
    case 'destroy_shrine': {
      let converted = 0;
      villagers = villagers.map((v) => {
        if (v.religion && v.religion !== 'christian') {
          if (converted < 3) {
            converted += 1;
            return { ...v, religion: 'christian' as const, needs: { ...v.needs, mood: Math.max(5, v.needs.mood - 10) } };
          }
          return { ...v, needs: { ...v.needs, mood: Math.max(5, v.needs.mood - 10) } };
        }
        return v;
      });
      next = adjustRulerPiety({ ...next, villagers }, 15);
      summary = 'Капище сожжено, упорные крещены: +15 Благочестия, −10 Настроя язычникам.';
      break;
    }
    case 'tolerate_shrine':
      villagers = villagers.map((v) => ({ ...v, needs: { ...v.needs, mood: Math.min(100, v.needs.mood + 8) } }));
      next = adjustRulerPiety({ ...next, villagers }, -10);
      summary = 'Правитель закрыл глаза на лесной алтарь: +8 Настроя в деревне, −10 Благочестия.';
      break;
    case 'join_old_rites':
      next = adjustRulerPiety({ ...next, sacrificeMoraleUntilDay: Math.max(next.sacrificeMoraleUntilDay ?? 0, dayNumber + 10) }, -15);
      bumpBishops(-15);
      next = { ...next, worldMap };
      summary = 'Тайный обряд укрепил дух дружины (+10 дн. морали), но −15 Благочестия и недовольство епископов.';
      break;
    case 'sponsor_preacher': {
      if (res.pfennigs < 30) return { handled: true, ok: false, reason: 'Нужно 30 пф.', summary: '', settlement };
      res.pfennigs = round2(res.pfennigs - 30);
      let conv = 0;
      villagers = villagers.map((v) => {
        if (conv < 2 && v.religion && v.religion !== rulerRel) {
          conv += 1;
          return { ...v, religion: rulerRel };
        }
        return v;
      });
      next = adjustRulerPiety({ ...next, resources: res, villagers }, 15);
      summary = `Проповедник одарён (−30 пф.): +15 Благочестия, обращено жителей: ${conv}.`;
      break;
    }
    case 'feed_and_listen': {
      const totalMeat = res.meatFresh + res.meatSalted + res.flour;
      if (totalMeat < 15 && res.grain < 15) return { handled: true, ok: false, reason: 'Нужно 15 кг припасов', summary: '', settlement };
      if (res.meatFresh >= 15) res.meatFresh = round2(res.meatFresh - 15);
      else if (res.flour >= 15) res.flour = round2(res.flour - 15);
      else res.grain = round2(Math.max(0, res.grain - 15));
      villagers = villagers.map((v) => ({ ...v, needs: { ...v.needs, mood: Math.min(100, v.needs.mood + 5) } }));
      next = adjustRulerPiety({ ...next, resources: res, villagers }, 6);
      summary = 'Странник накормлен (−15 кг еды): +6 Благочестия, +5 Настроя.';
      break;
    }
    case 'expel_preacher':
      next = adjustRulerPiety(next, -8);
      summary = 'Проповедника выпроводили за ворота (−8 Благочестия).';
      break;
    case 'pay_bishop_demand':
      if (res.pfennigs < 70) return { handled: true, ok: false, reason: 'Нужно 70 пф.', summary: '', settlement };
      res.pfennigs = round2(res.pfennigs - 70);
      bumpBishops(12);
      next = adjustRulerPiety({ ...next, resources: res, worldMap }, 14);
      summary = 'Десятина выплачена послу епископа (−70 пф.): +14 Благочестия, +12 отн. с диоцезами.';
      break;
    case 'send_grain_tithe': {
      const avail = Math.max(0, res.grain - (next.seedReserveLocked ? next.seedReserveKg : 0));
      if (avail < 120) return { handled: true, ok: false, reason: 'Недостаточно зерна сверх семенного резерва (нужно 120 кг)', summary: '', settlement };
      res.grain = round2(res.grain - 120);
      bumpBishops(6);
      next = adjustRulerPiety({ ...next, resources: res, worldMap }, 8);
      summary = 'Послу отправлено 120 кг зерна: +8 Благочестия, +6 отношений с епископствами.';
      break;
    }
    case 'refuse_bishop_demand':
      bumpBishops(-20);
      next = { ...next, worldMap };
      if (rulerRel === 'christian' && (next.dynasty?.piety ?? 15) < 40) {
        next = inflictExcommunication(next, dayNumber, year, 'Отказ выплатить десятину послу епископа');
        summary = 'Отказ послу вызвал гнев кафедры и Отлучение от церкви (Kirchenbann)!';
      } else {
        next = adjustRulerPiety(next, -12);
        summary = 'Вы отказали послу епископа (−20 отн. с диоцезами, −12 Благочестия).';
      }
      break;
    default:
      return { handled: false, ok: false, summary: '', settlement };
  }

  return { handled: true, ok: true, summary, settlement: next };
}
