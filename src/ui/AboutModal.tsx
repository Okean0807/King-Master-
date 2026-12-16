import { APP_VERSION } from '../data/worldConfig';

export function AboutModal({
  open,
  onClose,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/80 p-3"
      role="dialog"
      aria-modal="true"
      data-testid="about-modal"
    >
      <div className="surface-parchment w-full max-w-lg max-h-[85dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#8a6a42]/40">
          <h2 className="font-display text-lg font-bold text-[#2a1c12]">О проекте King-Master</h2>
          <button
            type="button"
            onClick={onClose}
            data-testid="about-close-btn"
            className="btn-wax-seal min-w-[32px] min-h-[32px] px-2 text-sm font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
        <div className="p-4 overflow-y-auto space-y-2.5 text-sm text-[#2a1c12] font-prose leading-relaxed">
          <p>
            <strong>King-Master</strong> — историческая 2D-стратегия о выживании, хозяйстве и династической политике в Континентальной Саксонии IX–XI веков. Проведите свой род от скромного выселка до укреплённого бурга и герцогского пфальца.
          </p>
          <div className="parchment-slot p-2.5 text-xs space-y-1">
            <div><strong>Управление (ПК):</strong> перетаскивание мышью — камера, колесо — масштаб, Пробел — пауза.</div>
            <div><strong>Управление (Смартфон):</strong> 1 палец — перемещение карты, 2 пальца — масштаб, тап — выбор.</div>
          </div>
          <p className="text-xs text-[#5d4327]">
            Физические меры: килограммы (кг), штуки (шт.), литры (л), пфенниги (пф.). Исторический год равен 180 суткам (4 сезона по 45 дней).
          </p>
          <div className="pt-1 text-right font-mono-num text-xs font-bold text-[#6b4d2b]">
            Версия {APP_VERSION}
          </div>
        </div>
      </div>
    </div>
  );
}
