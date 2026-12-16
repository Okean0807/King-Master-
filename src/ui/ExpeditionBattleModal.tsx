import { useEffect, useRef } from 'react';
import { SQUAD_STANCES, SQUAD_STANCE_ORDER } from '../data/armyConfig';
import { BATTLEGROUND_PRESETS, EXPEDITION_BATTLE_MAP } from '../data/expeditionBattleConfig';
import { renderExpeditionBattleCanvas } from '../render/ExpeditionBattleRenderer';
import { useGameStore } from '../store/gameStore';

export function ExpeditionBattleModal() {
  const settlement = useGameStore((s) => s.settlement);
  const startExpeditionTacticalBattle = useGameStore((s) => s.startExpeditionTacticalBattle);
  const resolveEncounterAutoBattle = useGameStore((s) => s.resolveEncounterAutoBattle);
  const stepExpeditionBattleTick = useGameStore((s) => s.stepExpeditionBattleTick);
  const setExpeditionBattleStance = useGameStore((s) => s.setExpeditionBattleStance);
  const setExpeditionBattleRally = useGameStore((s) => s.setExpeditionBattleRally);
  const toggleExpeditionBattlePause = useGameStore((s) => s.toggleExpeditionBattlePause);
  const triggerExpeditionBattleAbility = useGameStore((s) => s.triggerExpeditionBattleAbility);
  const retreatExpeditionBattle = useGameStore((s) => s.retreatExpeditionBattle);
  const finishExpeditionBattle = useGameStore((s) => s.finishExpeditionBattle);

  const starveSiegeDayAction = useGameStore((s) => s.starveSiegeDayAction);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const encounter = settlement.pendingExpeditionEncounter;
  const battle = settlement.activeExpeditionBattle;

  useEffect(() => {
    if (!battle) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      stepExpeditionBattleTick(dt);
      const latest = useGameStore.getState().settlement.activeExpeditionBattle;
      const canvas = canvasRef.current;
      if (latest && canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) renderExpeditionBattleCanvas(ctx, latest, canvas.width, canvas.height);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [Boolean(battle), stepExpeditionBattleTick]);

  // 1. Encounter choice modal (Tactical vs Auto-Battle vs Starve Siege)
  if (encounter && !battle) {
    const preset = BATTLEGROUND_PRESETS[encounter.battlegroundKind];
    const targetNode = settlement.worldMap?.nodes[encounter.targetNodeId];
    const liveEnemyCount = targetNode ? Math.max(2, targetNode.garrison) : encounter.enemyCount;
    const isFortified = (encounter.nodeTier ?? 1) >= 3;
    return (
      <div
        className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090604]/85 p-3"
        role="dialog" aria-modal="true" data-testid="expedition-encounter-modal"
      >
        <div className="w-full max-w-md panel-wood frame-iron frame-iron-rivets p-4 space-y-3 text-xs text-[#e8dcc4]">
          <h2 className="font-display text-base font-bold text-[#f0cf88]">
            Стычка в походе: {encounter.targetName}
          </h2>
          <p className="text-[#cbb892]">
            Местность: <strong>{preset.label}</strong> · Ваш отряд: {encounter.fighterIds.length} бойцов · Враг: ~{liveEnemyCount} чел.
            {targetNode ? ` · Припасы врага: ${targetNode.foodKg} кг` : ''}
          </p>
          {encounter.siegeLoadout && encounter.siegeLoadout.length > 0 && (
            <div className="text-[11px] text-[#9de3ab]">
              Осадные орудия: {encounter.siegeLoadout.join(', ')}
            </div>
          )}
          <div className={`grid grid-cols-1 ${isFortified ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2`}>
            <button
              type="button" data-testid="encounter-tactical-btn"
              onClick={startExpeditionTacticalBattle}
              className="btn-iron btn-iron-verdant py-2 px-3 font-semibold cursor-pointer"
            >
              Командовать лично (Штурм)
            </button>
            {isFortified && (
              <button
                type="button" data-testid="encounter-starve-btn"
                onClick={() => starveSiegeDayAction(encounter.targetNodeId)}
                className="btn-iron py-2 px-3 font-semibold cursor-pointer"
              >
                Осадить измором (−10 пф.)
              </button>
            )}
            <button
              type="button" data-testid="encounter-autobattle-btn"
              onClick={resolveEncounterAutoBattle}
              className="btn-iron btn-iron-active py-2 px-3 font-semibold cursor-pointer"
            >
              Автобой
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!battle) return null;

  const activePlayers = battle.units.filter((u) => u.side === 'player' && u.status === 'active');
  const activeEnemies = battle.units.filter((u) => u.side === 'enemy' && u.status === 'active');
  const pMorale = activePlayers.length > 0 ? Math.round(activePlayers.reduce((s, u) => s + u.morale, 0) / activePlayers.length) : 0;
  const eMorale = activeEnemies.length > 0 ? Math.round(activeEnemies.reduce((s, u) => s + u.morale, 0) / activeEnemies.length) : 0;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#080503]/90 p-2 sm:p-3"
      role="dialog" aria-modal="true" data-testid="expedition-battle-modal"
    >
      <div className="w-full max-w-4xl max-h-[94dvh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden text-xs text-[#e8dcc4]">
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3 py-2 shrink-0 flex-wrap">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#f0cf88] truncate">
              Тактический бой: {battle.encounter.targetName}
            </h2>
            <p className="text-[10px] text-[#baa98a] font-mono-num">
              Наши: {activePlayers.length} (мораль {pMorale}%) · Враг: {activeEnemies.length} (мораль {eMorale}%)
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button" data-testid="exp-battle-pause-btn"
              onClick={toggleExpeditionBattlePause}
              className={`btn-iron px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${battle.paused ? 'btn-iron-active' : ''}`}
            >
              {battle.paused ? '▶ Продолжить' : '⏸ Пауза'}
            </button>
            <button
              type="button" data-testid="exp-battle-retreat-btn"
              disabled={battle.outcome !== 'ongoing'}
              onClick={retreatExpeditionBattle}
              className="btn-iron btn-iron-crimson px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-45"
            >
              Отступить
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-2.5 space-y-2">
          <canvas
            ref={canvasRef}
            width={720}
            height={420}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const tx = ((e.clientX - rect.left) / rect.width) * EXPEDITION_BATTLE_MAP.width;
              const ty = ((e.clientY - rect.top) / rect.height) * EXPEDITION_BATTLE_MAP.height;
              setExpeditionBattleRally(tx, ty);
            }}
            className="w-full h-auto max-h-[50dvh] rounded-[2px] border border-[#5a4730] cursor-crosshair bg-[#2a3320]"
            data-testid="exp-battle-canvas"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {SQUAD_STANCE_ORDER.map((st) => (
                <button
                  key={st}
                  type="button"
                  data-testid={`exp-stance-${st}`}
                  onClick={() => setExpeditionBattleStance(st)}
                  className={`btn-iron px-2 py-1 text-[11px] cursor-pointer ${battle.playerStance === st ? 'btn-iron-active' : ''}`}
                >
                  {SQUAD_STANCES[st].shortLabel}
                </button>
              ))}
            </div>
            <button
              type="button" data-testid="exp-ability-btn"
              disabled={battle.abilityCooldownSec > 0 || battle.outcome !== 'ongoing'}
              onClick={triggerExpeditionBattleAbility}
              className="btn-iron btn-iron-verdant px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-45"
            >
              {battle.abilityCooldownSec > 0 ? `Клич (${Math.ceil(battle.abilityCooldownSec)}с)` : 'Боевой клич (+25% урон)'}
            </button>
          </div>

          {battle.outcome !== 'ongoing' && (
            <div className="inset-slot p-2.5 bg-[#1b2416] !border-[#70a652] flex flex-col sm:flex-row sm:items-center justify-between gap-2" data-testid="exp-battle-result">
              <div>
                <strong className="text-[#f0cf88]">
                  {battle.outcome === 'victory' ? 'Победа!' : battle.outcome === 'retreated' ? 'Отступление' : 'Поражение'}
                </strong>{' '}
                — {battle.outcomeReason}
              </div>
              <button
                type="button" data-testid="exp-battle-finish-btn"
                onClick={finishExpeditionBattle}
                className="btn-iron btn-iron-verdant px-3 py-1.5 font-semibold cursor-pointer"
              >
                Завершить и вернуться
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
