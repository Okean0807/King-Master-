import type { HudAlertKind } from '../sim/alerts';
import { useGameStore } from '../store/gameStore';

function AlertGlyph({ kind, isFlood }: { readonly kind: HudAlertKind; readonly isFlood?: boolean }) {
  if (kind === 'disaster' && isFlood) {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path
          d="M2 7.5C3.5 6 5 6 6.5 7.5C8 9 9.5 9 11 7.5C12 6.5 13 6.5 14 7.5M2 11C3.5 9.5 5 9.5 6.5 11C8 12.5 9.5 12.5 11 11C12 10 13 10 14 11"
          stroke="#72c2f1"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }
  if (kind === 'death' || kind === 'raid_active' || kind === 'raid_warning') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path
          d={kind === 'death' ? 'M8 2.5V13.5M4.5 6H11.5' : 'M3 13L13 3M9.5 3H13V6.5M3.5 9.5L6.5 12.5'}
          stroke={kind === 'raid_warning' ? '#f0c44d' : '#e47262'}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    );
  }
  if (kind === 'dynasty_mentor' || kind === 'vassal_disloyal') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path
          d="M2.5 11.5L3.8 5.2L6.8 8L8 4L9.2 8L12.2 5.2L13.5 11.5H2.5Z"
          fill={kind === 'vassal_disloyal' ? '#e46254' : '#d7ad5c'}
          stroke="#24190e"
          strokeWidth="0.9"
        />
      </svg>
    );
  }
  if (kind === 'settler') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <circle cx="8" cy="5.2" r="2.6" fill="#a9d888" />
        <path
          d="M3.5 13.2C3.8 10.4 5.6 9 8 9C10.4 9 12.2 10.4 12.5 13.2"
          fill="#6f9e4c"
        />
      </svg>
    );
  }
  if (kind === 'merchant') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <circle cx="8" cy="8" r="5.5" fill="#c89b4b" stroke="#f0e2c6" strokeWidth="1.2" />
        <path d="M8 5V11M6.2 7.2H9.8" stroke="#1e150e" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'firewood_winter' || kind === 'disaster') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path
          d="M8.5 2C11.5 5.2 12.2 7.8 11.4 10.6C10.8 12.5 9.6 13.8 8 13.8C5.4 13.8 4 11.8 4.4 9.2C4.8 7.1 6.4 5.4 7.2 4.2C7.4 5.5 8.1 6.1 8.5 6.4C8.9 5 8.8 3.6 8.5 2Z"
          fill={kind === 'disaster' ? '#f0a642' : '#e28743'}
        />
      </svg>
    );
  }
  if (kind === 'frost_harvest' || kind === 'cold') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path
          d="M8 2V14M3 5L13 11M13 5L3 11"
          stroke="#9bd4f5"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'hungry') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path
          d="M2.5 8.5H13.5C13.5 11.4 11.1 13.5 8 13.5C4.9 13.5 2.5 11.4 2.5 8.5Z"
          fill="#df9857"
        />
        <path
          d="M4.5 6.5C5.2 5 6.5 4.2 8 4.2C9.5 4.2 10.8 5 11.5 6.5"
          stroke="#f0e2c6"
          strokeWidth="1.3"
          fill="none"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        d="M2.5 8L8 3.2L13.5 8M4.5 7.5V13H11.5V7.5"
        stroke="#c89b4b"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AlertsColumn() {
  const alerts = useGameStore((s) => s.alerts);
  const focusVillager = useGameStore((s) => s.focusVillager);
  const focusBuilding = useGameStore((s) => s.focusBuilding);
  const openTradePanel = useGameStore((s) => s.openTradePanel);
  const toggleWarehouse = useGameStore((s) => s.toggleWarehouse);
  const toggleDynastyModal = useGameStore((s) => s.toggleDynastyModal);
  const toggleWorldMap = useGameStore((s) => s.toggleWorldMap);
  const focusActiveRaid = useGameStore((s) => s.focusActiveRaid);
  const openEmergencyFood = useGameStore((s) => s.openEmergencyFood);
  const openDisasterModal = useGameStore((s) => s.openDisasterModal);
  const settlement = useGameStore((s) => s.settlement);
  const isFloodActive = settlement.environment?.activeDisaster?.id === 'flood';

  return (
    <aside
      className="flex flex-col gap-1 sm:gap-1.5 max-w-[215px] sm:max-w-[250px]"
      aria-label="Слот оповещений"
      data-testid="alerts-slot"
    >
      {alerts.map((alert) => {
        const variantClass =
          alert.severity === 'danger'
            ? 'btn-iron-crimson text-[#f7dcd6]'
            : alert.severity === 'info'
              ? 'border-[#8c6223] border-t-[#c89b4b] bg-[#2a2115] text-[#f4e4c2]'
              : 'border-[#6b5332] border-t-[#9d7a46] bg-[#271f15] text-[#f0e2c6]';

        return (
          <button
            key={alert.id}
            type="button"
            tabIndex={-1}
            data-testid={`alert-btn-${alert.kind}`}
            onClick={(e) => {
              if (alert.kind === 'raid_active') {
                focusActiveRaid();
              } else if (alert.kind === 'disaster') {
                openDisasterModal();
              } else if (alert.kind === 'hungry') {
                openEmergencyFood();
              } else if (alert.kind === 'vassal_disloyal') {
                toggleWorldMap();
              } else if (alert.kind === 'dynasty_mentor') {
                toggleDynastyModal();
              } else if (alert.kind === 'merchant') {
                openTradePanel();
              } else if (alert.kind === 'firewood_winter' || alert.kind === 'death') {
                toggleWarehouse();
              } else if (alert.kind === 'frost_harvest' && alert.buildingId) {
                focusBuilding(alert.buildingId);
              } else if (alert.villagerId) {
                focusVillager(alert.villagerId);
              }
              e.currentTarget.blur();
            }}
            className={`pointer-events-auto btn-iron min-h-[34px] sm:min-h-[38px] flex items-center gap-1.5 sm:gap-2 px-2 py-1 text-left text-[11px] sm:text-xs font-semibold cursor-pointer ${variantClass}`}
          >
            <AlertGlyph kind={alert.kind} isFlood={isFloodActive} />
            <span className="truncate">{alert.message}</span>
          </button>
        );
      })}
    </aside>
  );
}
