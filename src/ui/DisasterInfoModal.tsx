import { DISASTERS_CONFIG } from '../data/disastersConfig';
import { getActiveDisaster, getDisasterFocusTile, getWeather } from '../sim/disasterTypes';
import { useGameStore } from '../store/gameStore';

export function DisasterInfoModal() {
  const open = useGameStore((s) => s.disasterModalOpen);
  const close = useGameStore((s) => s.closeDisasterModal);
  const settlement = useGameStore((s) => s.settlement);
  const map = useGameStore((s) => s.map);
  const requestCenterOn = useGameStore((s) => s.requestCenterOn);
  const toggleMenu = useGameStore((s) => s.toggleMenu);

  if (!open) return null;

  const disaster = getActiveDisaster(settlement);
  const weather = getWeather(settlement);
  const meta = disaster ? DISASTERS_CONFIG[disaster.id] : null;
  const focusSpot = getDisasterFocusTile(map, settlement);

  const actionHint =
    disaster?.id === 'flood'
      ? 'Пристани временно остановлены, затопленные поля не дают урожая. После спада воды плодородие вырастет (+20% урожая).'
      : disaster?.id === 'drought'
        ? 'Посевы страдают от жары (−40% к урожаю, но Колодец снижает потерю до −20%). Риск пожара ×3.'
        : disaster?.id === 'wildfire'
          ? 'Свободные жители тушат очаги водой (в 2× быстрее при наличии Колодца или дождя).'
          : disaster?.id === 'landslide'
            ? 'Завал перекрывает добычу. После расчистки вы получите +180 кг камня и +40 кг болотной руды.'
            : disaster?.id === 'locusts'
              ? 'Саранча губит пашни и сенокос. Ускорьте сбор созревших полей.'
              : weather === 'snowstorm'
                ? 'Метель усиливает расход дров и замедляет передвижение на −20%.'
                : 'Стихийное бедствие затихло.';

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090604]/80 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Сводка стихийного бедствия"
      data-testid="disaster-info-modal"
      onClick={close}
    >
      <div
        className="w-full max-w-sm panel-wood frame-iron frame-iron-rivets overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2">
          <h2 className="font-display text-sm font-bold text-[#f0e2c6] flex items-center gap-1.5">
            <span>{disaster?.id === 'flood' ? '🌊' : meta?.icon ?? '❄️'}</span>
            <span>{meta ? meta.label : 'Метель'}</span>
          </h2>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть карточку бедствия"
            data-testid="disaster-info-close"
            onClick={close}
            className="btn-iron min-w-[32px] min-h-[32px] flex items-center justify-center text-base leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="p-3 space-y-2.5 text-xs text-[#e5d6b6]">
          <div className="inset-slot p-2.5 space-y-1">
            {disaster && (
              <div className="font-mono-num text-[11px] text-[#f0cf88]">
                Осталось: {disaster.id === 'wildfire' ? `очагов ${disaster.burningTiles.length}` : `${disaster.daysRemaining} дн.`}
              </div>
            )}
            <p className="text-[11px] text-[#cbbba0] leading-snug">{meta?.summary ?? actionHint}</p>
            <p className="text-[11px] text-[#a9d888] leading-snug">{actionHint}</p>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {focusSpot && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  requestCenterOn({ x: focusSpot.x, y: focusSpot.y });
                  close();
                }}
                className="btn-iron btn-iron-active min-h-[34px] px-3 text-[11px] font-semibold cursor-pointer"
              >
                Показать на карте
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              onClick={() => {
                close();
                toggleMenu('build');
              }}
              className="btn-iron min-h-[34px] px-3 text-[11px] font-semibold cursor-pointer"
            >
              Открыть стройку
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
