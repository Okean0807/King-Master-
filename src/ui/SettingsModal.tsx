import { useRef, useState } from 'react';
import { BIOMES_CONFIG } from '../data/biomesConfig';
import { APP_VERSION } from '../data/worldConfig';
import { useAutoPauseOnEvents } from '../store/autoPausePrefs';
import { useGameStore } from '../store/gameStore';
import { ConfirmActionModal } from './ConfirmActionModal';
import { SettingsAudioSection } from './SettingsAudioSection';
import { SettingsSaveTransferSection } from './SettingsSaveTransferSection';

const SURVIVAL_TIPS: ReadonlyArray<{ readonly title: string; readonly detail: string }> = [
  {
    title: 'Весенний посев до 35-го дня',
    detail:
      'На поле 4×4 нужно 60 кг зерна и 10 чел.-дней. Осенью урожай 240–270 кг; успейте убрать до заморозков после 125-го дня (−25%).',
  },
  {
    title: 'Дрова зимой — 45 кг/дом/день',
    detail:
      'За 45 дней зимы один Длинный дом сжигает 2025 кг дров. Постройте Дровоколку и запасите дрова заранее осенью.',
  },
  {
    title: 'Соль и Погреб/Коптильня',
    detail:
      'Погреб снижает порчу мяса (15%→6%) и автоматически солит его: 10 кг свежего мяса + 1 кг соли → 9 кг солёного (порча 0.3%/день).',
  },
  {
    title: 'Семенной фонд в Амбаре',
    detail:
      'Держите замок семенного запаса включённым (180 кг на 3 поля), чтобы голодные жители не съели семена на будущий год.',
  },
  {
    title: 'Тёплая одежда и охота',
    detail:
      'Без мехового тулупа зимой тепло падает в 2.5× быстрее. Охотники добывают шкуры и кости — тулупы шьются автоматически.',
  },
];

export function SettingsModal() {
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const closeSettings = useGameStore((s) => s.closeSettings);
  const saveNow = useGameStore((s) => s.saveNow);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const openNewSettlementModal = useGameStore((s) => s.openNewSettlementModal);
  const openChronicleModal = useGameStore((s) => s.openChronicleModal);
  const biomeId = useGameStore((s) => s.biomeId);
  const mapSeed = useGameStore((s) => s.mapSeed);
  const calendar = useGameStore((s) => s.calendar);
  const toggleDevMode = useGameStore((s) => s.toggleDevMode);
  const showVillagerBarks = useGameStore((s) => s.showVillagerBarks);
  const toggleVillagerBarks = useGameStore((s) => s.toggleVillagerBarks);
  const [autoPauseOnEvents, toggleAutoPause] = useAutoPauseOnEvents();

  const [confirmResetModalOpen, setConfirmResetModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);
  const [saveFeedback, setSaveFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const secretTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  if (!settingsOpen) {
    return null;
  }

  const handleClose = () => {
    setConfirmResetModalOpen(false);
    setSaveFeedback(null);
    closeSettings();
  };

  const handleSave = () => {
    const ok = saveNow();
    setSaveFeedback({
      ok,
      text: ok
        ? 'Сохранено в браузере (localStorage)'
        : 'Не удалось сохранить — проверьте доступ к localStorage',
    });
  };

  const handleSecretVersionTap = () => {
    const now = Date.now();
    const prev = secretTapRef.current;
    const nextCount = now - prev.lastAt <= 800 ? prev.count + 1 : 1;
    if (nextCount >= 5) {
      secretTapRef.current = { count: 0, lastAt: 0 };
      toggleDevMode();
    } else {
      secretTapRef.current = { count: nextCount, lastAt: now };
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#090604]/80 p-2 sm:p-3"
        role="dialog"
        aria-modal="true"
        aria-label="Настройки и сохранение"
        data-testid="settings-modal"
        onClick={handleClose}
      >
        <div
          className="w-full max-w-md max-h-[86vh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2 shrink-0">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#f0e2c6] leading-tight">
                Меню поселения
              </h2>
              <p
                onClick={handleSecretVersionTap}
                className="text-[10px] sm:text-[11px] text-[#baa98a] font-mono-num select-none"
                data-testid="settings-version-line"
              >
                {APP_VERSION} · {BIOMES_CONFIG[biomeId].shortName} #{mapSeed} · Год {calendar.year}, Д.{calendar.dayOfYear}/180
              </p>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Закрыть настройки"
              onClick={handleClose}
              className="btn-iron min-w-[36px] min-h-[36px] flex items-center justify-center text-lg leading-none cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="flex-1 overflow-y-auto iron-scroll p-3 space-y-2.5">
            {/* Save & Campaign actions */}
            <div className="space-y-2">
              <button
                type="button"
                tabIndex={-1}
                data-testid="settings-save-now-btn"
                onClick={handleSave}
                className="btn-iron btn-iron-verdant w-full min-h-[42px] px-3 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Сохранить сейчас
              </button>
              {saveFeedback && (
                <p
                  className={`text-[11px] text-center font-medium ${saveFeedback.ok ? 'text-[#89be63]' : 'text-[#f28b7d]'}`}
                  data-testid="settings-save-feedback"
                >
                  {saveFeedback.text}
                </p>
              )}
              <p className="text-[10px] text-[#a59478] text-center">
                Автосохранение срабатывает каждые 3 игровых дня и при смене сезона.
              </p>

              <button
                type="button"
                tabIndex={-1}
                data-testid="settings-chronicle-btn"
                onClick={openChronicleModal}
                className="btn-iron w-full min-h-[40px] px-3 text-xs font-semibold text-[#f0d89e] cursor-pointer"
              >
                📜 Летопись и Итоги поселения
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="settings-open-mapgen-btn"
                onClick={openNewSettlementModal}
                className="btn-iron btn-iron-active w-full min-h-[40px] px-3 text-xs font-semibold cursor-pointer"
              >
                Настроить кампанию (Биом, культура и seed)
              </button>

              <SettingsSaveTransferSection onFeedback={setSaveFeedback} />
            </div>

            <div className="divider-iron my-1" />

            <SettingsAudioSection />

            <button
              type="button"
              role="switch"
              aria-checked={autoPauseOnEvents}
              tabIndex={-1}
              data-testid="settings-autopause-toggle"
              onClick={(e) => {
                toggleAutoPause();
                e.currentTarget.blur();
              }}
              className={`btn-iron w-full min-h-[42px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
                autoPauseOnEvents ? 'btn-iron-verdant' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-display font-bold text-[#f0e2c6] leading-tight">
                  Автопауза при событиях
                </div>
                <div className="text-[10px] text-[#baa98a] leading-tight mt-0.5">
                  Купцы, набеги, стихии, визиты знати и угроза голода
                </div>
              </div>
              <span
                className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-[2px] border shrink-0 ${
                  autoPauseOnEvents
                    ? 'bg-[#6f9e4c] border-[#96c473] text-[#11190c]'
                    : 'bg-[#2c2724] border-[#4e4842] text-[#cbbba0]'
                }`}
              >
                {autoPauseOnEvents ? 'ВКЛ' : 'ВЫКЛ'}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={showVillagerBarks}
              tabIndex={-1}
              data-testid="settings-barks-toggle"
              onClick={(e) => {
                toggleVillagerBarks();
                e.currentTarget.blur();
              }}
              className={`btn-iron w-full min-h-[42px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
                showVillagerBarks ? 'btn-iron-verdant' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-display font-bold text-[#f0e2c6] leading-tight">
                  Реплики жителей на карте
                </div>
                <div className="text-[10px] text-[#baa98a] leading-tight mt-0.5">
                  Облачка мыслей и сплетен при приближении камеры (1×–2×)
                </div>
              </div>
              <span
                className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-[2px] border shrink-0 ${
                  showVillagerBarks
                    ? 'bg-[#6f9e4c] border-[#96c473] text-[#11190c]'
                    : 'bg-[#2c2724] border-[#4e4842] text-[#cbbba0]'
                }`}
              >
                {showVillagerBarks ? 'ВКЛ' : 'ВЫКЛ'}
              </span>
            </button>

            <div className="divider-iron my-1" />

            {/* Survival cheat-sheet */}
            <div>
              <button
                type="button"
                tabIndex={-1}
                data-testid="settings-guide-toggle"
                aria-expanded={guideOpen}
                onClick={() => setGuideOpen((v) => !v)}
                className="btn-iron w-full min-h-[36px] px-2.5 flex items-center justify-between text-xs font-display font-bold text-[#e6be76] cursor-pointer"
              >
                <span>Справка по выживанию (180 дней)</span>
                <span className="font-mono-num">{guideOpen ? '−' : '+'}</span>
              </button>

              {guideOpen && (
                <div className="mt-2 space-y-1.5" data-testid="survival-guide-content">
                  {SURVIVAL_TIPS.map((tip) => (
                    <div key={tip.title} className="inset-slot px-2.5 py-1.5">
                      <div className="text-[11px] font-semibold text-[#f0e2c6]">{tip.title}</div>
                      <p className="text-[10px] text-[#baa98a] leading-snug mt-0.5">{tip.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Danger Zone: separated at bottom with mandatory ConfirmActionModal */}
            <div
              className="mt-4 pt-3 border-t border-[#5a2b24] space-y-2"
              data-testid="settings-danger-zone"
            >
              <div className="text-[10px] uppercase tracking-wider font-bold text-[#d98476]">
                Опасная зона
              </div>
              <button
                type="button"
                tabIndex={-1}
                data-testid="settings-new-game-btn"
                onClick={() => setConfirmResetModalOpen(true)}
                className="btn-iron btn-iron-crimson w-full min-h-[40px] px-3 text-xs font-semibold cursor-pointer"
              >
                Новая игра (Сброс поселения)
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmActionModal
        open={confirmResetModalOpen}
        title="Начать новую игру?"
        lines={[
          'Текущее поселение, династия и автосохранение в браузере будут удалены.',
          'Вы начнёте новую кампанию с 1-го дня на паузе.',
        ]}
        confirmLabel="Да, начать заново"
        confirmVariant="crimson"
        testId="settings-confirm-reset-modal"
        onConfirm={() => {
          setConfirmResetModalOpen(false);
          startNewGame();
        }}
        onCancel={() => setConfirmResetModalOpen(false)}
      />
    </>
  );
}
