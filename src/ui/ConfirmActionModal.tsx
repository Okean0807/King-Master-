export interface ConfirmActionModalProps {
  readonly open: boolean;
  readonly title: string;
  readonly lines: readonly string[];
  readonly confirmLabel: string;
  readonly confirmVariant?: 'active' | 'verdant' | 'crimson';
  readonly testId?: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ConfirmActionModal({
  open,
  title,
  lines,
  confirmLabel,
  confirmVariant = 'active',
  testId = 'confirm-action-modal',
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  if (!open) return null;

  const variantClass =
    confirmVariant === 'crimson'
      ? 'btn-iron-crimson'
      : confirmVariant === 'verdant'
        ? 'btn-iron-verdant'
        : 'btn-iron-active';

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090604]/80 p-3"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={testId}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm panel-wood frame-iron frame-iron-rivets overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2">
          <h3 className="font-display text-sm font-bold text-[#f0e2c6] truncate">{title}</h3>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Отменить"
            onClick={onCancel}
            className="btn-iron min-w-[30px] min-h-[30px] flex items-center justify-center text-base leading-none cursor-pointer"
          >
            ×
          </button>
        </div>
        <div className="p-3 space-y-2 text-xs text-[#e5d6b6]">
          <ul className="space-y-1 inset-slot p-2.5">
            {lines.map((line, i) => (
              <li key={i} className="leading-snug">
                • {line}
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              tabIndex={-1}
              data-testid={`${testId}-cancel`}
              onClick={onCancel}
              className="btn-iron min-h-[36px] px-3 text-xs font-semibold cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid={`${testId}-confirm`}
              onClick={onConfirm}
              className={`btn-iron ${variantClass} min-h-[36px] px-3 text-xs font-bold cursor-pointer`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
