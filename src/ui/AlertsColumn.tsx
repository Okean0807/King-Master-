import type { HudAlertKind } from '../sim/alerts';
import { useGameStore } from '../store/gameStore';

function AlertGlyph({ kind }: { readonly kind: HudAlertKind }) {
  if (kind === 'death') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path d="M8 2.5V13.5M4.5 6H11.5" stroke="#f29b94" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'merchant') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <circle cx="8" cy="8" r="5.5" fill="#d9a448" stroke="#f5e3be" strokeWidth="1.2" />
        <path d="M8 5V11M6.2 7.2H9.8" stroke="#24190d" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'firewood_winter') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path
          d="M8.5 2C11.5 5.2 12.2 7.8 11.4 10.6C10.8 12.5 9.6 13.8 8 13.8C5.4 13.8 4 11.8 4.4 9.2C4.8 7.1 6.4 5.4 7.2 4.2C7.4 5.5 8.1 6.1 8.5 6.4C8.9 5 8.8 3.6 8.5 2Z"
          fill="#eb8a44"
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
          fill="#f4a261"
        />
        <path
          d="M4.5 6.5C5.2 5 6.5 4.2 8 4.2C9.5 4.2 10.8 5 11.5 6.5"
          stroke="#f4d5a6"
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
        stroke="#e6be76"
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

  return (
    <aside
      className="flex flex-col gap-1 sm:gap-1.5 max-w-[210px] sm:max-w-[245px]"
      aria-label="Слот оповещений"
      data-testid="alerts-slot"
    >
      {alerts.map((alert) => {
        const styleClass =
          alert.severity === 'danger'
            ? 'bg-[#2c1714]/95 border-[#8f4438] text-[#f8dcd6] hover:bg-[#3b1f1a]'
            : alert.severity === 'info'
              ? 'bg-[#262013]/95 border-[#b3863b] text-[#f6e3b9] hover:bg-[#352c1a]'
              : 'bg-[#282014]/95 border-[#80653a] text-[#f5e3be] hover:bg-[#352a1b]';

        return (
          <button
            key={alert.id}
            type="button"
            tabIndex={-1}
            data-testid={`alert-btn-${alert.kind}`}
            onClick={(e) => {
              if (alert.kind === 'merchant') {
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
            className={`pointer-events-auto min-h-[34px] sm:min-h-[38px] flex items-center gap-1.5 sm:gap-2 px-2 py-1 rounded border text-left text-[11px] sm:text-xs font-semibold shadow-[0_4px_12px_rgba(0,0,0,0.45)] transition-colors cursor-pointer ${styleClass}`}
          >
            <AlertGlyph kind={alert.kind} />
            <span className="truncate">{alert.message}</span>
          </button>
        );
      })}
    </aside>
  );
}
