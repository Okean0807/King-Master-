import {
  NavBuildIcon,
  NavChronicleIcon,
  NavCourtIcon,
  NavRealmsIcon,
  NavWarPeaceIcon,
} from './icons/MedievalNavIcons';

export type CommandHubId =
  | 'build'
  | 'court'
  | 'realms'
  | 'war'
  | 'chronicle';

interface CommandDockProps {
  readonly activeHub: CommandHubId | null;
  readonly onSelectHub: (hub: CommandHubId) => void;
}

const HUBS: ReadonlyArray<{
  readonly id: CommandHubId;
  readonly label: string;
  readonly Icon: ({ className }: { readonly className?: string }) => React.JSX.Element;
}> = [
  { id: 'build', label: 'Стройка', Icon: NavBuildIcon },
  { id: 'court', label: 'Люди', Icon: NavCourtIcon },
  { id: 'realms', label: 'Владения', Icon: NavRealmsIcon },
  { id: 'war', label: 'Война', Icon: NavWarPeaceIcon },
  { id: 'chronicle', label: 'Хроника', Icon: NavChronicleIcon },
];

export function CommandDock({ activeHub, onSelectHub }: CommandDockProps) {
  return (
    <nav
      className="pointer-events-auto surface-oak p-[3px] w-full sm:w-auto"
      aria-label="Командные центры"
      data-testid="command-dock"
    >
      <div className="grid grid-cols-5 gap-[3px] bg-[#14100c] p-[2px] rounded-[2px]">
        {HUBS.map(({ id, label, Icon }) => {
          const isOpen = activeHub === id;
          return (
            <button
              key={id}
              type="button"
              tabIndex={-1}
              data-testid={`dock-btn-${id}`}
              aria-expanded={isOpen}
              onClick={(e) => {
                onSelectHub(id);
                e.currentTarget.blur();
              }}
              className={`btn-iron-carved min-h-[44px] sm:min-w-[78px] px-1 sm:px-2 flex flex-col items-center justify-center gap-0.5 whitespace-nowrap min-w-0 cursor-pointer ${
                isOpen ? 'btn-iron-carved-active' : ''
              }`}
            >
              <Icon className="w-4 h-4 text-[#e5be75]" />
              <span className="font-display text-[10px] sm:text-[11px] font-bold leading-none truncate max-w-full">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
