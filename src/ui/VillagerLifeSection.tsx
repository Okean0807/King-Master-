import type { Villager } from '../sim/villagers';

export function VillagerLifeSection({
  villager,
  dayNumber,
}: {
  readonly villager: Villager;
  readonly dayNumber: number;
}) {
  const memories = (villager.memories ?? []).filter((m) => m.expiresOnDay >= dayNumber);
  const dream = villager.dream;

  if (memories.length === 0 && !dream) return null;

  return (
    <div className="space-y-1.5" data-testid="villager-life-section">
      {dream && (
        <div className="inset-slot p-2 space-y-0.5">
          <div className="flex items-center justify-between gap-1 text-[10.5px]">
            <span className="font-display font-bold text-[#e5be75]">Мечта: {dream.label}</span>
            <span className={dream.fulfilledDay !== undefined ? 'text-[#87d68d] font-semibold' : 'text-[#a89779]'}>
              {dream.fulfilledDay !== undefined ? 'Исполнена' : 'В сердце'}
            </span>
          </div>
          <p className="text-[10px] text-[#baa684] leading-snug">{dream.description}</p>
        </div>
      )}

      {memories.length > 0 && (
        <div className="inset-slot p-2 space-y-1">
          <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
            На уме ({memories.length})
          </div>
          <div className="flex flex-wrap gap-1">
            {memories.map((m) => (
              <span
                key={m.id}
                className={`text-[10px] px-1.5 py-0.5 rounded-[2px] border ${
                  m.moodDelta >= 0
                    ? 'bg-[#1c2a1b] border-[#456a42] text-[#a9e4a6]'
                    : 'bg-[#2c1918] border-[#6e3834] text-[#f09b92]'
                }`}
              >
                {m.label} ({m.moodDelta >= 0 ? `+${m.moodDelta}` : m.moodDelta})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
