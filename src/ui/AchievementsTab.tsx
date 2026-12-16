import { ACHIEVEMENTS_CONFIG, ACHIEVEMENT_ORDER } from '../data/achievementsConfig';
import type { SettlementState } from '../sim/settlement';

export function AchievementsTab({ settlement }: { readonly settlement: SettlementState }) {
  const unlocked = settlement.achievements?.unlocked ?? {};
  const count = ACHIEVEMENT_ORDER.filter((id) => unlocked[id] !== undefined).length;

  return (
    <div className="space-y-2.5" data-testid="achievements-tab">
      <div className="inset-slot p-2 flex items-center justify-between text-xs">
        <span className="font-display font-bold text-[#f0d89e]">Вехи и Достижения рода</span>
        <span className="font-mono-num font-bold text-[#9de3ab]" data-testid="achievements-progress">
          {count}/{ACHIEVEMENT_ORDER.length}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {ACHIEVEMENT_ORDER.map((id) => {
          const cfg = ACHIEVEMENTS_CONFIG[id];
          const day = unlocked[id];
          const isUnlocked = day !== undefined;
          return (
            <div
              key={id}
              data-testid={`ach-item-${id}`}
              className={`inset-slot p-2 flex items-start gap-2 ${
                isUnlocked ? '!border-[#7e6432] bg-[#241c11]' : 'opacity-65'
              }`}
            >
              <span className="text-base leading-none shrink-0" aria-hidden="true">
                {isUnlocked ? cfg.icon : '🔒'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-[11px] text-[#f0e2c6] truncate">{cfg.title}</span>
                  {isUnlocked && <span className="text-[10px] font-mono-num text-[#9de3ab] shrink-0">Д.{day}</span>}
                </div>
                <div className="text-[10px] text-[#baa98a] leading-snug">{cfg.description}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
