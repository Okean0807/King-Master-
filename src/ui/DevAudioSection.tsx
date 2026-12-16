import { useState } from 'react';
import { playSound, soundEngine, type MusicThemeId, type SfxId } from '../audio/soundEngine';

const THEME_BUTTONS: ReadonlyArray<{ readonly id: MusicThemeId | null; readonly label: string }> = [
  { id: null, label: 'Авто' },
  { id: 'peace_day', label: 'Мир' },
  { id: 'winter_night', label: 'Зима/Ночь' },
  { id: 'combat', label: 'Бой' },
  { id: 'fair_feast', label: 'Ярмарка' },
  { id: 'triumph', label: 'Триумф' },
];

const SFX_TEST_BUTTONS: ReadonlyArray<{ readonly id: SfxId; readonly label: string }> = [
  { id: 'ui_seal', label: 'Печать' },
  { id: 'build_complete', label: 'Стройка' },
  { id: 'coin_trade', label: 'Монеты' },
  { id: 'forge_anvil', label: 'Наковальня' },
  { id: 'war_horn', label: 'Боевой рог' },
  { id: 'sword_clash', label: 'Мечи' },
  { id: 'cavalry_charge', label: 'Конница' },
  { id: 'church_bell', label: 'Колокол' },
  { id: 'pagan_drum', label: 'Бубен' },
  { id: 'spy_caught', label: 'Шпион' },
  { id: 'achievement_unlock', label: 'Веха' },
  { id: 'victory_fanfare', label: 'Победа' },
];

export function DevAudioSection({
  onFeedback,
}: {
  readonly onFeedback: (msg: string) => void;
}) {
  const [overrideTheme, setOverrideTheme] = useState<MusicThemeId | null>(null);

  return (
    <section className="space-y-1.5" data-testid="dev-audio-section">
      <h3 className="text-[10px] font-display font-bold uppercase tracking-wider text-[#d9a85e]">
        Аудио-тестер (v1.2.0)
      </h3>

      <div className="flex flex-wrap gap-1">
        {THEME_BUTTONS.map((t) => {
          const active = overrideTheme === t.id;
          return (
            <button
              key={t.label}
              type="button"
              tabIndex={-1}
              data-testid={`dev-audio-theme-${t.id ?? 'auto'}`}
              onClick={(e) => {
                soundEngine.unlock();
                setOverrideTheme(t.id);
                soundEngine.setThemeOverride(t.id);
                onFeedback(`Тема музыки: ${t.label}`);
                e.currentTarget.blur();
              }}
              className={`btn-iron min-h-[30px] px-2 text-[10px] font-semibold cursor-pointer ${
                active ? 'btn-iron-active' : ''
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-1">
        {SFX_TEST_BUTTONS.map((s) => (
          <button
            key={s.id}
            type="button"
            tabIndex={-1}
            data-testid={`dev-audio-sfx-${s.id}`}
            onClick={(e) => {
              soundEngine.unlock();
              playSound(s.id);
              onFeedback(`SFX: ${s.label}`);
              e.currentTarget.blur();
            }}
            className="btn-iron min-h-[28px] px-1.5 text-[10px] font-medium cursor-pointer truncate"
          >
            {s.label}
          </button>
        ))}
      </div>
    </section>
  );
}
