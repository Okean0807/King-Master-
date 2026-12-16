import { useState } from 'react';
import {
  SAXONY_FACTIONS,
  SAXONY_NODE_BY_ID,
  SAXONY_REGIONS,
  WORLD_AGENT_RULES,
} from '../data/saxonyMapConfig';
import { SETTLEMENT_TIER_META } from '../sim/progression';
import type { SeasonId } from '../data/worldConfig';
import type { SettlementState } from '../sim/settlement';
import { getNodePriceDistortionLabels } from '../sim/deepTrade';
import { computeExpeditionFoodCostKg, getBusyExpeditionSquadIds } from '../sim/worldAgents';
import {
  canReachByRiver,
  computeOneWayDays,
  getDiplomacyStatus,
  type EnvoyIntentId,
  type ExpeditionModeId,
  type WorldNodeRuntimeState,
  type WorldTradeBuyGood,
} from '../sim/worldTick';
import { formatNodeWeatherSummary } from '../sim/worldWeather';
import { useGameStore } from '../store/gameStore';
import { isNodeAtAiWar } from '../sim/aiWars';
import { getEffectiveNodeIntel } from '../sim/espionage';
import { WorldMapBishopSection } from './WorldMapBishopSection';
import { WorldMapEspionageSection } from './WorldMapEspionageSection';
import { WorldMapVassalSection } from './WorldMapVassalSection';

interface WorldMapNodeCardProps {
  readonly nodeId: string;
  readonly node: WorldNodeRuntimeState;
  readonly settlement: SettlementState;
  readonly season: SeasonId;
  readonly currentDay: number;
  readonly onClose?: () => void;
}

export function WorldMapNodeCard({
  nodeId,
  node,
  settlement,
  season,
  currentDay,
  onClose,
}: WorldMapNodeCardProps) {
  const sendWorldTradeAgent = useGameStore((s) => s.sendWorldTradeAgent);
  const sendWorldEnvoy = useGameStore((s) => s.sendWorldEnvoy);
  const sendWorldExpedition = useGameStore((s) => s.sendWorldExpedition);

  const [buyGood, setBuyGood] = useState<WorldTradeBuyGood>('salt');
  const [selectedSquadId, setSelectedSquadId] = useState<string>(settlement.squads[0]?.id ?? 'squad-1');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const cfg = SAXONY_NODE_BY_ID[nodeId];
  if (!cfg) return null;

  const isCapital = cfg.id === 'player_capital';
  const isWinter = season === 'winter';
  const faction = SAXONY_FACTIONS[cfg.faction];
  const region = SAXONY_REGIONS[cfg.region];
  const diplo = getDiplomacyStatus(node);
  const intel = getEffectiveNodeIntel(settlement.worldMap, nodeId, currentDay);
  const hasIntel = isCapital || intel.level === 'scouted';
  const isUnknown = !isCapital && intel.level === 'unknown';
  const foodQuality = node.foodKg < 180 ? 'мало' : node.foodKg < 450 ? 'средне' : 'много';
  const riverReachable = canReachByRiver(nodeId);
  const landDays = computeOneWayDays(nodeId, false, season, settlement.worldMap);
  const riverDays = computeOneWayDays(nodeId, true, season, settlement.worldMap);
  const busySquads = getBusyExpeditionSquadIds(settlement);
  const weatherInfo = formatNodeWeatherSummary(node, season);

  const squadFightersCount = (squadId: string) =>
    settlement.villagers.filter((v) => (v.role === 'retainer' || v.isMercenary) && v.squadId === squadId).length;
  const chosenFighters = squadFightersCount(selectedSquadId);
  const expCost = computeExpeditionFoodCostKg(Math.max(1, chosenFighters), nodeId, season, settlement.worldMap);

  const runAction = (res: { ok: boolean; reason?: string }, okText: string) => {
    setFeedback({ ok: res.ok, text: res.ok ? okText : (res.reason ?? 'Действие недоступно') });
  };

  const titleName = isCapital
    ? `${SETTLEMENT_TIER_META[settlement.settlementTier].shortLabel} (${settlement.dynasty?.houseName ?? 'Ваш род'})`
    : cfg.name;
  const displayTier = isCapital ? settlement.settlementTier : cfg.tier;

  const approxRange = (val: number) => `~${Math.max(1, Math.round(val * 0.75))}–${Math.round(val * 1.3)}`;

  return (
    <div className="panel-wood frame-iron rounded p-2.5 flex flex-col gap-2 text-xs text-[#e8d9b8] overflow-y-auto shadow-2xl" data-testid="world-map-node-card">
      <div className="flex items-start justify-between gap-2 border-b border-[#5b442b] pb-1.5">
        <div className="min-w-0">
          <div className="font-serif font-bold text-sm text-[#f5d98e] truncate">{titleName}</div>
          <div className="text-[11px] text-[#cbb892]">
            Тир {displayTier} · {cfg.historicalName} · {region.label} {cfg.hasRiver ? '· у реки' : ''}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold border border-black/40" style={{ backgroundColor: `${faction.color}33`, color: '#f8ebd0' }}>
            {faction.label}
          </span>
          {onClose && (
            <button type="button" data-testid="wm-card-close-btn" aria-label="Скрыть карточку поселения" onClick={onClose} className="btn-iron min-w-[26px] min-h-[26px] flex items-center justify-center text-sm leading-none cursor-pointer">×</button>
          )}
        </div>
      </div>

      <p className="text-[11px] text-[#d9c8a3] leading-snug">{cfg.summary}</p>

      <div
        data-testid="wm-node-weather"
        className={`flex items-center gap-1.5 rounded px-2 py-1 text-[11px] border ${
          weatherInfo.tone === 'flood'
            ? 'bg-[#142a38] border-[#4f8eb0] text-[#cdeeff]'
            : weatherInfo.tone === 'fire'
              ? 'bg-[#3b1c15] border-[#c45b33] text-[#ffd7be]'
              : weatherInfo.tone === 'drought'
                ? 'bg-[#362613] border-[#b88238] text-[#f7dca4]'
                : weatherInfo.tone === 'snow'
                  ? 'bg-[#1f2c3a] border-[#6d94b8] text-[#dceeff]'
                  : weatherInfo.tone === 'rain'
                    ? 'bg-[#192530] border-[#4b6d88] text-[#c0ddf2]'
                    : 'bg-black/25 border-[#493622] text-[#d8c8a4]'
        }`}
      >
        <span aria-hidden="true">{weatherInfo.icon}</span>
        <span className="font-medium leading-tight">{weatherInfo.text}</span>
      </div>
      {getNodePriceDistortionLabels(settlement, nodeId).length > 0 && (
        <div className="flex flex-wrap gap-1" data-testid="wm-price-distortions">
          {getNodePriceDistortionLabels(settlement, nodeId).map((lbl) => (
            <span key={lbl} className="px-1.5 py-0.5 rounded bg-[#3b1c15] border border-[#c45b33] text-[10px] font-semibold text-[#ffd7be]">
              {lbl}
            </span>
          ))}
        </div>
      )}

      {!isCapital && isNodeAtAiWar(settlement, nodeId) && (
        <div className="bg-[#381a15] border border-[#9b4837] rounded px-2 py-1.5 flex items-center justify-between gap-1.5 text-[11px]" data-testid="wm-ai-war-box">
          <span className="text-[#ffb9a8] truncate">⚔ Война с {isNodeAtAiWar(settlement, nodeId)!.attackerNodeId === nodeId ? isNodeAtAiWar(settlement, nodeId)!.defenderName : isNodeAtAiWar(settlement, nodeId)!.attackerName}</span>
          <button type="button" data-testid="wm-support-war-btn" onClick={() => runAction(useGameStore.getState().supportAiWarAction(nodeId), `Отправлена поддержка ${cfg.name}`)} className="btn-iron px-2 py-0.5 text-[10px] shrink-0 cursor-pointer">Поддержать (40 пф.)</button>
        </div>
      )}
      {!isCapital && (
        <WorldMapBishopSection cfg={cfg} settlement={settlement} onFeedback={(ok, text) => setFeedback({ ok, text })} />
      )}
      {!isCapital && (
        <WorldMapVassalSection nodeId={nodeId} node={node} settlement={settlement} currentDay={currentDay} onFeedback={(ok, text) => setFeedback({ ok, text })} />
      )}

      {!isCapital && (
        <div className="flex items-center justify-between bg-black/25 rounded px-2 py-1 border border-[#4a3723]">
          <span className="text-[11px] text-[#c7b38b]">Отношения:</span>
          <span className="font-semibold" style={{ color: diplo.color }}>
            {diplo.label} ({node.relations >= 0 ? `+${node.relations}` : node.relations})
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5 bg-black/20 rounded p-1.5 border border-[#493622] text-[11px]" data-testid="wm-node-stats">
        <div>
          <span className="text-[#b8a27b]">Население:</span>{' '}
          <strong className="text-[#f3e3bd]">{hasIntel ? `${node.population} чел.` : isUnknown ? '?' : approxRange(node.population)}</strong>
        </div>
        <div>
          <span className="text-[#b8a27b]">Достаток:</span>{' '}
          <strong className="text-[#f3e3bd]">{hasIntel ? `${node.prosperity}/100` : '?'}</strong>
        </div>
        <div>
          <span className="text-[#b8a27b]">Гарнизон:</span>{' '}
          <strong className="text-[#f3e3bd]">{hasIntel ? `${node.garrison} бойц.` : isUnknown ? '?' : approxRange(node.garrison)}</strong>
        </div>
        <div>
          <span className="text-[#b8a27b]">Казна:</span>{' '}
          <strong className="text-[#f3e3bd]">{hasIntel ? `${node.treasuryPf} пф.` : '?'}</strong>
        </div>
        <div className="col-span-2 flex items-center justify-between text-[10px] text-[#b8a27b] pt-0.5 border-t border-[#3b2c1c]">
          <span>
            {hasIntel
              ? isCapital
                ? `Провиант: ${node.foodKg} кг`
                : `Данные от дн. ${intel.lastUpdatedDay} · Еда: ${node.foodKg} кг`
              : isUnknown
                ? 'Туман войны — отправьте лазутчика (15 пф.)'
                : `Слухи (дн. ${intel.lastUpdatedDay}) · Еда: ${foodQuality}`}
          </span>
        </div>
      </div>

      {!isCapital && cfg.faction !== 'bandits' && (
        <div className="bg-black/25 rounded p-1.5 border border-[#493622] flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#e8cf90]">Торговля ({landDays} дн. сушей)</span>
            <span className="text-[10px] text-[#cbb892]">
              Соль {cfg.saltBuyPricePf} · Жел. {cfg.ironBuyPricePf}{cfg.kind === 'harz_mines' ? ' · Серебро 120 пф.' : ' пф.'}
            </span>
          </div>
          <div className="flex gap-1">
            {([
              ['salt', 'Соль'],
              ['iron', 'Железо'],
              ...(cfg.kind === 'harz_mines' ? ([['silver', 'Серебро']] as const) : []),
              ['sell_grain', weatherInfo.foodPriceMult > 1 ? `Зерно ×${weatherInfo.foodPriceMult.toFixed(1)}` : 'Зерно'],
              ['none', 'Меха'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-testid={`wm-buy-${id}`}
                onClick={() => setBuyGood(id)}
                className={`flex-1 py-0.5 px-1 rounded text-[10px] border cursor-pointer ${
                  buyGood === id
                    ? 'bg-[#6b4f26] border-[#d8b158] text-[#fff2c8]'
                    : 'bg-black/30 border-[#4b3824] text-[#cbb892]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="wm-send-caravan"
              onClick={() => runAction(sendWorldTradeAgent(nodeId, false, buyGood), `Обоз отправлен в ${cfg.name}`)}
              className="btn-iron py-1 px-2 text-[11px] rounded"
            >
              Обоз ({landDays} дн.)
            </button>
            <button
              type="button"
              data-testid="wm-send-boat"
              disabled={!riverReachable || isWinter}
              onClick={() => runAction(sendWorldTradeAgent(nodeId, true, buyGood), `Речная ладья вышла к ${cfg.name}`)}
              className="btn-iron py-1 px-2 text-[11px] rounded disabled:opacity-45"
              title={isWinter ? 'Зимой реки скованы льдом' : '2.5× скорость, 3× груз'}
            >
              {isWinter ? 'Лёд на реках' : riverReachable ? `Ладья (${riverDays} дн., 3×)` : 'Нет реки'}
            </button>
          </div>
        </div>
      )}

      {!isCapital && faction.canDiplomacy && (
        <button
          type="button"
          data-testid="wm-send-envoy"
          onClick={() => {
            const intent: EnvoyIntentId =
              node.relations < -15 ? 'peace' : !node.hasTradePact ? 'trade_pact' : !node.hasAlliance && node.relations >= 25 ? 'alliance' : 'improve';
            runAction(sendWorldEnvoy(nodeId, intent), `Посол направлен в ${cfg.name}`);
          }}
          className="btn-iron py-1 px-2 text-[11px] rounded"
        >
          {node.relations < -15
            ? `Мир (${WORLD_AGENT_RULES.envoyCostPfennigs} пф.)`
            : !node.hasTradePact
              ? `Пакт (${WORLD_AGENT_RULES.envoyCostPfennigs} пф.)`
              : !node.hasAlliance && node.relations >= 25
                ? `Союз (${WORLD_AGENT_RULES.envoyCostPfennigs} пф.)`
                : `Посол (${WORLD_AGENT_RULES.envoyCostPfennigs} пф.)`}
        </button>
      )}
      {!isCapital && (
        <WorldMapEspionageSection
          nodeId={nodeId}
          settlement={settlement}
          currentDay={currentDay}
          onFeedback={(ok, text) => setFeedback({ ok, text })}
        />
      )}

      {!isCapital && (
        <div className="bg-black/25 rounded p-1.5 border border-[#593228] flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#e69a8a]">Военный поход</span>
            <span className="text-[10px] text-[#cbb892]">
              Провиант: {expCost.foodKg} кг{isWinter ? ' (×1.35 зима)' : ''}
            </span>
          </div>
          <select
            value={selectedSquadId}
            onChange={(e) => setSelectedSquadId(e.target.value)}
            className="bg-[#231910] border border-[#5a432b] rounded px-1.5 py-1 text-[11px] text-[#f0e0bd]"
          >
            {settlement.squads.map((sq) => {
              const cnt = squadFightersCount(sq.id);
              const busy = busySquads.has(sq.id);
              return (
                <option key={sq.id} value={sq.id}>
                  {sq.name} ({cnt} бойц.{busy ? ' · в походе' : ''})
                </option>
              );
            })}
          </select>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="wm-send-raid"
              onClick={() =>
                runAction(
                  sendWorldExpedition(nodeId, selectedSquadId, 'raid' as ExpeditionModeId),
                  `Отряд выступил на ${cfg.name}`,
                )
              }
              className="btn-iron py-1 px-2 text-[11px] rounded border-[#8f3f32]"
            >
              {cfg.kind === 'bandit_camp' ? 'Зачистить лагерь' : 'Набег'}
            </button>
            {cfg.kind !== 'bandit_camp' && (
              <button
                type="button"
                data-testid="wm-send-subjugate"
                disabled={node.vassalized}
                onClick={() =>
                  runAction(
                    sendWorldExpedition(nodeId, selectedSquadId, 'subjugate'),
                    `Поход на подчинение ${cfg.name} начат`,
                  )
                }
                className="btn-iron py-1 px-2 text-[11px] rounded disabled:opacity-45"
              >
                {node.vassalized ? 'Уже вассал' : 'Подчинить'}
              </button>
            )}
          </div>
        </div>
      )}

      {feedback && (
        <div
          data-testid="wm-action-feedback"
          className={`rounded px-2 py-1 text-[11px] border ${
            feedback.ok
              ? 'bg-[#1f3522] border-[#4d8554] text-[#c7f0cc]'
              : 'bg-[#3d1f1c] border-[#964238] text-[#f7c1b8]'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
}
