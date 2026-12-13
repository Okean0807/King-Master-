import { useState } from 'react';
import { APP_VERSION } from '../data/worldConfig';
import { useGameStore } from '../store/gameStore';

const SURVIVAL_TIPS: ReadonlyArray<{ readonly title: string; readonly detail: string }> = [
  {
    title: 'Весенний посев до 35-го дня',
    detail: 'На поле 4×4 нужно 60 кг зерна и 10 чел.-дней. Осенью урожай 240–270 кг; успейте убрать до заморозков после 125-го дня (−25%).',
  },
  {
    title: 'Дрова зимой — 45 кг/дом/день',
    detail: 'За 45 дней зимы один Длинный дом сжигает 2025 кг дров. Постройте Дровоколку и запасите дрова заранее осенью.',
  },
  {
    title: 'Соль и Погреб/Коптильня',
    detail: 'Погреб снижает порчу мяса (15%→6%) и автоматически солит его: 10 кг свежего мяса + 1 кг соли → 9 кг солёного (порча 0.3%/день).',
  },
  {
    title: 'Семенной фонд в Амбаре',
    detail: 'Держите замок семенного запаса включённым (180 кг на 3 поля), чтобы голодные жители не съели семена на будущий год.',
  },
  {
    title: 'Тёплая одежда и охота',
    detail: 'Без мехового тулупа зимой тепло падает в 2.5× быстрее. Охотники добывают шкуры и кости — тулупы шьются автоматически.',
  },
];

export function SettingsModal() {
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const closeSettings = useGameStore((s) => s.closeSettings);
  const saveNow = useGameStore((s) => s.saveNow);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const calendar = useGameStore((s) => s.calendar);

  const [confirmReset, setConfirmReset] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  if (!settingsOpen) {
    return null;
  }

  const handleClose = () => {
    setConfirmReset(false);
    setSaveFeedback(null);
    closeSettings();
  };

  const handleSave = () => {
    const ok = saveNow();
    setSaveFeedback(
      ok
        ? 'Сохранено в браузере (localStorage)'
        : 'Не удалось сохранить — проверьте доступ к localStorage',
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#0d0a07]/75 p-2 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Настройки и сохранение"
      data-testid="settings-modal"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md max-h-[86vh] flex flex-col bg-[#1b1510] border border-[#5c4a35] rounded-md shadow-[0_14px_40px_rgba(0,0,0,0.72)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#3f3224] bg-[#221a13]">
          <div>
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#f3e8d2] leading-tight">
              Меню поселения
            </h2>
            <p className="text-[10px] sm:text-[11px] text-[#baa98a] font-mono-num">
              King-Master {APP_VERSION} · Год {calendar.year}, День {calendar.dayOfYear}/180
            </p>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть настройки"
            onClick={handleClose}
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded border border-[#4c3d2d] bg-[#2a2119] text-[#efe4cd] hover:bg-[#382c21] text-lg cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {/* Save & Reset actions */}
          <div className="space-y-2">
            <button
              type="button"
              tabIndex={-1}
              data-testid="settings-save-now-btn"
              onClick={handleSave}
              className="w-full min-h-[42px] px-3 rounded border border-[#6e8a4d] bg-[#24331b] hover:bg-[#2f4323] text-xs sm:text-sm font-semibold text-[#e6f3d8] transition-colors cursor-pointer"
            >
              Сохранить сейчас
            </button>
            {saveFeedback && (
              <p
                className="text-[11px] text-[#9ad17b] text-center"
                data-testid="settings-save-feedback"
              >
                {saveFeedback}
              </p>
            )}
            <p className="text-[10px] text-[#9b8a6c] text-center">
              Автосохранение срабатывает каждые 3 игровых дня и при смене сезона.
            </p>

            {!confirmReset ? (
              <button
                type="button"
                tabIndex={-1}
                data-testid="settings-new-game-btn"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[40px] px-3 rounded border border-[#693a32] bg-[#301b17] hover:bg-[#41241e] text-xs font-semibold text-[#f1d1ca] transition-colors cursor-pointer"
              >
                Новая игра
              </button>
            ) : (
              <div
                className="p-2.5 rounded border border-[#8f4438] bg-[#2c1714] space-y-2"
                data-testid="settings-confirm-reset-box"
              >
                <p className="text-xs text-[#f6d6cf] leading-snug">
                  Начать новую деревню с 1-го дня? Текущее сохранение будет удалено.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="settings-confirm-reset-btn"
                    onClick={() => {
                      setConfirmReset(false);
                      startNewGame();
                    }}
                    className="min-h-[38px] px-2 rounded border border-[#a84d3f] bg-[#66261d] hover:bg-[#7d3025] text-xs font-semibold text-[#fff1ee] cursor-pointer"
                  >
                    Да, сбросить
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[38px] px-2 rounded border border-[#524331] bg-[#261e17] hover:bg-[#34291f] text-xs font-semibold text-[#e6d5b5] cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Survival cheat-sheet */}
          <div className="border-t border-[#3a2e22] pt-2.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="settings-guide-toggle"
              aria-expanded={guideOpen}
              onClick={() => setGuideOpen((v) => !v)}
              className="w-full min-h-[36px] px-2.5 rounded border border-[#4c3e2d] bg-[#231b14] hover:bg-[#2d231a] flex items-center justify-between text-xs font-semibold text-[#e6be76] cursor-pointer"
            >
              <span>Справка по выживанию (180 дней)</span>
              <span className="font-mono-num">{guideOpen ? '−' : '+'}</span>
            </button>

            {guideOpen && (
              <div className="mt-2 space-y-1.5" data-testid="survival-guide-content">
                {SURVIVAL_TIPS.map((tip) => (
                  <div
                    key={tip.title}
                    className="px-2.5 py-1.5 rounded bg-[#211a14] border border-[#382d22]"
                  >
                    <div className="text-[11px] font-semibold text-[#f3e8d2]">{tip.title}</div>
                    <p className="text-[10px] text-[#baa98a] leading-snug mt-0.5">{tip.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
