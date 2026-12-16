import { SAXONY_NODE_BY_ID, WORLD_AGENT_RULES } from '../data/saxonyMapConfig';
import type { SeasonId } from '../data/worldConfig';
import { biomeHasNavigableWater } from './buildingBiomeRules';
import type { SettlementState } from './settlement';
import { canReachByRiver, computeOneWayDays, type WorldTradeBuyGood } from './worldTick';

export interface TradeAgentPreview {
  readonly ok: boolean;
  readonly reason?: string;
  readonly targetName: string;
  readonly viaRiver: boolean;
  readonly travelDays: number;
  readonly costPf: number;
  readonly sentFurs: number;
  readonly sentHides: number;
  readonly sentGrainKg: number;
  readonly expectedGainLabel: string;
}

const BUY_LABELS: Readonly<Record<WorldTradeBuyGood, string>> = {
  salt: 'Соль',
  iron: 'Железо',
  silver: 'Серебро',
  sell_grain: 'Пфенниги за зерно',
  none: 'Пфенниги за меха/шкуры',
};

export function previewTradeAgent(
  settlement: SettlementState,
  targetNodeId: string,
  viaRiver: boolean,
  buyGood: WorldTradeBuyGood,
  season: SeasonId,
): TradeAgentPreview {
  const cfg = SAXONY_NODE_BY_ID[targetNodeId];
  const wm = settlement.worldMap;
  const node = wm?.nodes[targetNodeId];
  if (!cfg || !node || cfg.id === 'player_capital') {
    return {
      ok: false,
      reason: 'Выберите чужое поселение',
      targetName: cfg?.name ?? targetNodeId,
      viaRiver,
      travelDays: 0,
      costPf: 0,
      sentFurs: 0,
      sentHides: 0,
      sentGrainKg: 0,
      expectedGainLabel: '—',
    };
  }
  const travelDays = computeOneWayDays(targetNodeId, viaRiver, season, wm) * 2;
  if (cfg.faction === 'bandits' || node.relations <= -40) {
    return {
      ok: false,
      reason: 'Торговля невозможна при враждебных отношениях',
      targetName: cfg.name,
      viaRiver,
      travelDays,
      costPf: 0,
      sentFurs: 0,
      sentHides: 0,
      sentGrainKg: 0,
      expectedGainLabel: '—',
    };
  }
  if (viaRiver) {
    if (!biomeHasNavigableWater(settlement.biomeId ?? 'river_valley')) {
      return {
        ok: false,
        reason: 'В безречном крае нет выхода к реке или морю',
        targetName: cfg.name,
        viaRiver,
        travelDays,
        costPf: 0,
        sentFurs: 0,
        sentHides: 0,
        sentGrainKg: 0,
        expectedGainLabel: '—',
      };
    }
    if (season === 'winter') {
      return {
        ok: false,
        reason: 'Зимой реки скованы льдом — ладьи не выходят в плавание',
        targetName: cfg.name,
        viaRiver,
        travelDays,
        costPf: 0,
        sentFurs: 0,
        sentHides: 0,
        sentGrainKg: 0,
        expectedGainLabel: '—',
      };
    }
    if (!canReachByRiver(targetNodeId)) {
      return {
        ok: false,
        reason: 'Этот узел не связан с речной или морской сетью',
        targetName: cfg.name,
        viaRiver,
        travelDays,
        costPf: 0,
        sentFurs: 0,
        sentHides: 0,
        sentGrainKg: 0,
        expectedGainLabel: '—',
      };
    }
    const boats = settlement.riverBoatsCount ?? 0;
    const busyBoats = (wm?.agents ?? []).filter((a) => a.viaRiver).length;
    if (boats <= 0) {
      return {
        ok: false,
        reason: 'Нужна речная ладья (постройте на Речной верфи Тира 4)',
        targetName: cfg.name,
        viaRiver,
        travelDays,
        costPf: 0,
        sentFurs: 0,
        sentHides: 0,
        sentGrainKg: 0,
        expectedGainLabel: '—',
      };
    }
    if (busyBoats >= boats) {
      return {
        ok: false,
        reason: 'Все речные ладьи уже в плавании',
        targetName: cfg.name,
        viaRiver,
        travelDays,
        costPf: 0,
        sentFurs: 0,
        sentHides: 0,
        sentGrainKg: 0,
        expectedGainLabel: '—',
      };
    }
  }

  const cargoMult = viaRiver ? WORLD_AGENT_RULES.riverBoatCargoMult : 1;
  const sellingGrain = buyGood === 'sell_grain';
  const maxUnits = WORLD_AGENT_RULES.caravanBaseSellFurs * cargoMult;
  const sentFurs = sellingGrain ? 0 : Math.min(Math.floor(settlement.resources.furs), maxUnits);
  const sentHides = sellingGrain
    ? 0
    : Math.min(Math.floor(settlement.resources.hides), Math.max(0, maxUnits - sentFurs));
  const availGrain = settlement.seedReserveLocked
    ? Math.max(0, Math.floor(settlement.resources.grain - settlement.seedReserveKg))
    : Math.floor(settlement.resources.grain);
  const sentGrainKg = sellingGrain ? Math.min(availGrain, 80 * cargoMult) : 0;

  const buyQty = buyGood === 'none' || sellingGrain ? 0 : WORLD_AGENT_RULES.caravanBaseBuyKg * cargoMult;
  const discount = node.hasTradePact ? 0.85 : 1;
  const neededBudget =
    buyGood === 'none' || sellingGrain
      ? 0
      : buyGood === 'silver'
        ? Math.round((viaRiver ? 3 : 2) * 120 * discount)
        : Math.max(
            10,
            Math.round(
              (buyQty / 10) *
                (buyGood === 'salt' ? cfg.saltBuyPricePf : cfg.ironBuyPricePf) *
                discount,
            ),
          );
  const costPf = Math.min(Math.floor(settlement.resources.pfennigs), neededBudget);
  const expectedGainLabel =
    buyGood === 'none'
      ? `~${sentFurs * 18 + sentHides * 12} пф. выручки`
      : buyGood === 'sell_grain'
        ? `~${Math.round((sentGrainKg / 10) * 14)} пф. за зерно`
        : buyGood === 'silver'
          ? `~${viaRiver ? 3 : 2} кг серебра`
          : `~${buyQty} кг (${BUY_LABELS[buyGood]})`;

  return {
    ok: true,
    targetName: cfg.name,
    viaRiver,
    travelDays,
    costPf,
    sentFurs,
    sentHides,
    sentGrainKg,
    expectedGainLabel,
  };
}
