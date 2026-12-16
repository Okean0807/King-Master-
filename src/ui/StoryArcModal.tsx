import { STORY_ARCS_CONFIG } from '../data/storyArcsConfig';
import { useGameStore } from '../store/gameStore';
import { VillagerPortrait } from './VillagerPortrait';

export function StoryArcModal() {
  const settlement = useGameStore((s) => s.settlement);
  const resolveStoryArcChoiceAction = useGameStore((s) => s.resolveStoryArcChoiceAction);

  const active = settlement.storyArcState?.activeArc;
  if (!active) return null;

  const cfg = STORY_ARCS_CONFIG[active.arcId];
  const chapter = cfg.chapters[active.chapterIndex];
  const actorA = settlement.villagers.find((v) => v.id === active.actorAId);
  const body = chapter.body
    .replaceAll('{actorA}', active.actorAName)
    .replaceAll('{actorB}', active.actorBName ?? 'сосед');

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090604]/85 p-3"
      role="dialog"
      aria-modal="true"
      data-testid="story-arc-modal"
    >
      <div className="w-full max-w-lg surface-parchment p-4 sm:p-5 space-y-3 text-xs text-[#2a1c12]">
        <div className="flex items-start justify-between gap-3 border-b border-[#9d835b] pb-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {actorA && (
              <VillagerPortrait
                villager={actorA}
                size={52}
                className="rounded-[2px] border border-[#6e5232] shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-bold text-[#8c211d]">
                Глава {active.chapterIndex + 1} из 3 · {cfg.title}
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#2a1c12] mt-0.5">
                {chapter.heading}
              </h2>
            </div>
          </div>
        </div>

        <p className="font-prose text-sm text-[#2e1f14] leading-relaxed">{body}</p>

        <div className="space-y-1.5 pt-1">
          {chapter.choices.map((ch, idx) => (
            <button
              key={ch.label}
              type="button"
              data-testid={`story-arc-choice-${idx}`}
              onClick={() => resolveStoryArcChoiceAction(idx)}
              className="btn-iron-carved w-full text-left px-3 py-2 flex flex-col gap-0.5 cursor-pointer"
            >
              <span className="font-semibold text-[#f5e3b8]">{ch.label}</span>
              <span className="text-[10px] text-[#cbb893]">{ch.consequenceHint}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
