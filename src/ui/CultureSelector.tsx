import { CULTURES_CONFIG, CULTURE_ICONS, CULTURE_ORDER, type CultureId } from '../data/culturesConfig';

interface CultureSelectorProps {
  readonly selectedCulture: CultureId;
  readonly onSelectCulture: (id: CultureId) => void;
}

export function CultureSelector({ selectedCulture, onSelectCulture }: CultureSelectorProps) {
  return (
    <div className="space-y-1.5" data-testid="culture-selector">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-display font-bold uppercase tracking-wider text-[#c89b4b]">
          Народ / Культура поселения
        </span>
        <span className="text-[10px] font-mono-num text-[#baa98a]">
          {CULTURES_CONFIG[selectedCulture].titles.bauermeister} · {CULTURES_CONFIG[selectedCulture].religionLabel}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
        {CULTURE_ORDER.map((id) => {
          const cfg = CULTURES_CONFIG[id];
          const active = id === selectedCulture;
          return (
            <button
              key={id}
              type="button"
              tabIndex={-1}
              data-testid={`culture-opt-${id}`}
              aria-pressed={active}
              onClick={() => onSelectCulture(id)}
              className={`btn-iron p-2 text-left cursor-pointer flex flex-col gap-0.5 ${
                active
                  ? '!bg-[#2a2013] !border-[#d7a44a] shadow-[inset_0_0_0_1px_rgba(232,184,96,0.55)]'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-display text-xs font-bold text-[#f4e5c3] truncate">
                  {CULTURE_ICONS[id]} {cfg.name}
                </span>
                {active && (
                  <span className="w-2 h-2 rounded-full bg-[#e2bc63] shrink-0" aria-hidden="true" />
                )}
              </div>
              <p className="text-[10px] text-[#89be63] leading-tight">{cfg.pros}</p>
              <p className="text-[10px] text-[#de8a78] leading-tight">{cfg.cons}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
