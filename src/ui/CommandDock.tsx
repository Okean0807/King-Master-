export type CommandHubId =
  | 'economy'
  | 'realms'
  | 'politics'
  | 'diplomacy'
  | 'trade'
  | 'army';

interface CommandDockProps {
  readonly activeHub: CommandHubId | null;
  readonly onSelectHub: (hub: CommandHubId) => void;
}

const HUBS: ReadonlyArray<{ readonly id: CommandHubId; readonly label: string; readonly icon: string }> = [
  { id: 'economy', label: 'Хозяйство', icon: '⚒' },
  { id: 'realms', label: 'Земли', icon: '🌾' },
  { id: 'politics', label: 'Политика', icon: '👑' },
  { id: 'diplomacy', label: 'Дипломатия', icon: '🧭' },
  { id: 'trade', label: 'Торговля', icon: '⚖' },
  { id: 'army', label: 'Армия', icon: '⚔' },
];

export function CommandDock({ activeHub, onSelectHub }: CommandDockProps) {
  return (
    <nav className="pointer-events-auto panel-wood frame-iron p-[3px] w-full sm:w-auto" aria-label="Командные центры" data-testid="command-dock">
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-[3px] bg-[#14110f] p-[1px] rounded-[1px]">
        {HUBS.map((item) => {
          const isOpen = activeHub === item.id;
          return (
            <button
              key={item.id}
              type="button"
              tabIndex={-1}
              data-testid={`dock-btn-${item.id}`}
              aria-expanded={isOpen}
              onClick={(e) => {
                onSelectHub(item.id);
                e.currentTarget.blur();
              }}
              className={`btn-iron min-h-[44px] sm:min-w-[74px] px-1.5 sm:px-2 flex flex-col items-center justify-center gap-0.5 whitespace-nowrap min-w-0 cursor-pointer ${
                isOpen ? 'btn-iron-active' : ''
              }`}
            >
              <span className="text-sm leading-none" aria-hidden="true">{item.icon}</span>
              <span className="text-[10px] sm:text-[11px] font-semibold leading-none truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
