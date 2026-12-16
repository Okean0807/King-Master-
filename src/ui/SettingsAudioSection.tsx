import { useAudioSettings } from '../audio/useAudioSettings';

interface GainRowProps {
  readonly label: string;
  readonly value: number;
  readonly testId: string;
  readonly ariaLabel: string;
  readonly disabled: boolean;
  readonly onChange: (next: number) => void;
}

function GainSliderRow({
  label,
  value,
  testId,
  ariaLabel,
  disabled,
  onChange,
}: GainRowProps) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#c5b597]">{label}</span>
        <span className="font-mono text-[#e8d9b8]">{Math.round(value * 100)}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        disabled={disabled}
        data-testid={testId}
        aria-label={ariaLabel}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="w-full accent-[#d4a548] cursor-pointer disabled:opacity-45"
      />
    </label>
  );
}

export function SettingsAudioSection() {
  const {
    muted,
    volume,
    musicVolume,
    ambienceVolume,
    sfxVolume,
    toggleMuted,
    setVolume,
    setMusicVolume,
    setAmbienceVolume,
    setSfxVolume,
  } = useAudioSettings();

  return (
    <div className="inset-slot p-2.5 space-y-2.5" data-testid="settings-audio-panel">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#e6d5b2]">
          Звук, музыка и эмбиент (Web Audio)
        </span>
        <button
          type="button"
          data-testid="settings-mute-btn"
          onClick={toggleMuted}
          className={`btn-iron px-2.5 min-h-[34px] text-[11px] font-semibold cursor-pointer ${
            muted ? 'btn-iron-crimson' : 'btn-iron-active'
          }`}
        >
          {muted ? '🔇 Выкл' : '🔊 Вкл'}
        </button>
      </div>

      <GainSliderRow
        label="Общая громкость"
        value={volume}
        testId="settings-volume-slider"
        ariaLabel="Общая громкость звука"
        disabled={muted}
        onChange={setVolume}
      />
      <GainSliderRow
        label="Музыка (средневековый секвенсор)"
        value={musicVolume}
        testId="settings-music-slider"
        ariaLabel="Громкость музыки"
        disabled={muted}
        onChange={setMusicVolume}
      />
      <GainSliderRow
        label="Окружение (погода, ночь, река)"
        value={ambienceVolume}
        testId="settings-ambience-slider"
        ariaLabel="Громкость окружения"
        disabled={muted}
        onChange={setAmbienceVolume}
      />
      <GainSliderRow
        label="Эффекты (SFX)"
        value={sfxVolume}
        testId="settings-sfx-slider"
        ariaLabel="Громкость эффектов"
        disabled={muted}
        onChange={setSfxVolume}
      />
    </div>
  );
}
