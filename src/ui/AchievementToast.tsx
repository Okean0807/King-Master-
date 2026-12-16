import { ACHIEVEMENTS_CONFIG } from '../data/achievementsConfig';
import { useGameStore } from '../store/gameStore';

export function AchievementToast() {
  const toastId = useGameStore((s) => s.settlement.achievements?.recentToastId);
  const dismiss = useGameStore((s) => s.dismissAchievementToastAction);

  if (!toastId) return null;
  const cfg = ACHIEVEMENTS_CONFIG[toastId];
  if (!cfg) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-28 sm:bottom-16 right-2 z-30 max-w-xs panel-wood frame-iron rounded p-2.5 shadow-2xl flex items-start gap-2 text-xs text-[#efe2c4]"
      data-testid="achievement-toast"
    >
      <span className="text-lg leading-none shrink-0" aria-hidden="true">{cfg.icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wider text-[#d8b158] font-semibold">Веха рода открыта</div>
        <div className="font-display font-bold text-[#f5e3b8] truncate">{cfg.title}</div>
        <div className="text-[11px] text-[#cbb892] leading-snug">{cfg.description}</div>
      </div>
      <button
        type="button"
        aria-label="Скрыть уведомление"
        data-testid="achievement-toast-close"
        onClick={dismiss}
        className="pointer-events-auto btn-iron px-1.5 py-0.5 text-xs leading-none cursor-pointer shrink-0"
      >
        ×
      </button>
    </div>
  );
}
