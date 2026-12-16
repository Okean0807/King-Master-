import { useState } from 'react';
import { useAudioSettings } from '../audio/useAudioSettings';
import { BIOMES_CONFIG } from '../data/biomesConfig';
import { APP_VERSION } from '../data/worldConfig';
import { useSpriteAtlas } from '../render/useSpriteAtlas';
import { useGameStore } from '../store/gameStore';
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
  const devModeEnabled = useGameStore((s) => s.devModeEnabled);
  const toggleDevMode = useGameStore((s) => s.toggleDevMode);
  const { muted: audioMuted, volume: audioVolume, toggleMuted: toggleAudioMuted, setVolume: setAudioVolume } = useAudioSettings();
  const { usePngSprites, loadedCount: pngLoadedCount, toggleUsePngSprites } = useSpriteAtlas();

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
            <p className="text-[10px] sm:text-[11px] text-[#baa98a] font-mono-num">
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
          {/* Save & Reset forged action plates */}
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
                className="text-[11px] text-[#89be63] text-center font-medium"
                data-testid="settings-save-feedback"
              >
                {saveFeedback}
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
              Выбрать биом и seed (Новая карта)
            </button>

            {!confirmReset ? (
              <button
                type="button"
                tabIndex={-1}
                data-testid="settings-new-game-btn"
                onClick={() => setConfirmReset(true)}
                className="btn-iron btn-iron-crimson w-full min-h-[40px] px-3 text-xs font-semibold cursor-pointer"
              >
                Новая игра
              </button>
            ) : (
              <div
                className="inset-slot !border-[#9e4436] p-2.5 space-y-2"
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
                    className="btn-iron btn-iron-crimson min-h-[38px] px-2 text-xs font-semibold cursor-pointer"
                  >
                    Да, сбросить
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setConfirmReset(false)}
                    className="btn-iron min-h-[38px] px-2 text-xs font-semibold cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>
              </div>
            )}
            <SettingsSaveTransferSection onFeedback={setSaveFeedback} />
          </div>

          <div className="divider-iron my-1" />

          {/* Procedural Web Audio controls */}
          <div className="inset-slot p-2.5 space-y-2" data-testid="settings-audio-panel">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-display font-bold text-[#f0e2c6] leading-tight">
                  Звук (Web Audio)
                </div>
                <div className="text-[10px] text-[#baa98a] font-mono-num">
                  {audioMuted ? 'Отключён (Mute)' : `Громкость: ${Math.round(audioVolume * 100)}%`}
                </div>
              </div>
              <button
                type="button"
                tabIndex={-1}
                data-no-click-sfx="1"
                data-testid="settings-mute-btn"
                aria-pressed={audioMuted}
                onClick={toggleAudioMuted}
                className={`btn-iron min-h-[34px] px-2.5 text-xs font-semibold cursor-pointer ${
                  audioMuted ? 'btn-iron-crimson' : 'btn-iron-verdant'
                }`}
              >
                {audioMuted ? '🔇 Выкл.' : '🔊 Вкл.'}
              </button>
            </div>
            <label className="flex items-center gap-2 text-[10px] text-[#cbbba0]">
              <span className="shrink-0">Громкость</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={audioMuted ? 0 : Math.round(audioVolume * 100)}
                data-testid="settings-volume-slider"
                aria-label="Громкость звука"
                onChange={(e) => setAudioVolume(Number(e.target.value) / 100)}
                className="w-full accent-[#c89b4b] cursor-pointer"
              />
              <span className="font-mono-num w-8 text-right shrink-0">
                {audioMuted ? '0%' : `${Math.round(audioVolume * 100)}%`}
              </span>
            </label>
          </div>

          {/* Sprite Atlas graphics toggle */}
          <div className="inset-slot p-2.5 flex items-center justify-between gap-2" data-testid="settings-graphics-panel">
            <div className="min-w-0">
              <div className="text-xs font-display font-bold text-[#f0e2c6] leading-tight">
                Графика: {usePngSprites ? 'PNG-спрайты' : 'Процедурная'}
              </div>
              <div className="text-[10px] text-[#baa98a] font-mono-num" data-testid="settings-graphics-count">
                PNG загружено: {pngLoadedCount} · fallback на Canvas
              </div>
            </div>
            <button
              type="button" tabIndex={-1} role="switch" aria-checked={usePngSprites}
              data-testid="settings-graphics-toggle"
              onClick={(e) => { toggleUsePngSprites(); e.currentTarget.blur(); }}
              className={`btn-iron min-h-[34px] px-2.5 text-[11px] font-semibold shrink-0 cursor-pointer ${
                usePngSprites ? 'btn-iron-verdant' : ''
              }`}
            >
              {usePngSprites ? 'PNG-спрайты' : 'Процедурная'}
            </button>
          </div>

          <div className="divider-iron my-1" />

          {/* Developer mode switch */}
          <button
            type="button"
            role="switch"
            aria-checked={devModeEnabled}
            tabIndex={-1}
            data-testid="settings-dev-mode-toggle"
            onClick={(e) => {
              toggleDevMode();
              e.currentTarget.blur();
            }}
            className={`btn-iron w-full min-h-[44px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
              devModeEnabled ? 'btn-iron-active' : ''
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-display font-bold text-[#f0e2c6] leading-tight">
                Режим разработчика (DEV)
              </div>
              <div className="text-[10px] text-[#baa98a] leading-tight mt-0.5">
                Кнопка DEV в HUD (или тройной тап по версии {APP_VERSION})
              </div>
            </div>
            <span
              className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-[2px] border shrink-0 ${
                devModeEnabled
                  ? 'bg-[#6f9e4c] border-[#96c473] text-[#11190c]'
                  : 'bg-[#2c2724] border-[#4e4842] text-[#cbbba0]'
              }`}
            >
              {devModeEnabled ? 'ВКЛ' : 'ВЫКЛ'}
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
        </div>
      </div>
    </div>
  );
}
