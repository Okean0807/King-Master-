import { useRef, useState } from 'react';
import { useGameStore } from '../store/gameStore';

export function SettingsSaveTransferSection({
  onFeedback,
}: {
  readonly onFeedback: (feedback: { ok: boolean; text: string }) => void;
}) {
  const onboardingVisible = useGameStore((s) => s.onboardingVisible);
  const setOnboardingVisible = useGameStore((s) => s.setOnboardingVisible);
  const exportSaveJson = useGameStore((s) => s.exportSaveJsonAction);
  const importSaveJson = useGameStore((s) => s.importSaveJsonAction);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const handleExport = () => {
    const json = exportSaveJson();
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `king-master-save-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onFeedback({ ok: true, text: 'Сохранение экспортировано в .json файл' });
    } catch {
      onFeedback({ ok: false, text: 'Не удалось скачать файл' });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importSaveJson(String(reader.result ?? ''));
      onFeedback({
        ok: res.ok,
        text: res.ok ? 'Сохранение успешно импортировано!' : (res.reason ?? 'Ошибка импорта'),
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-2 border-t border-[#4a3723] pt-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#d9c8a3]">Подсказки первой зимы</span>
        <button
          type="button"
          data-testid="settings-onboarding-toggle"
          onClick={() => setOnboardingVisible(!onboardingVisible)}
          className={`btn-iron px-2.5 py-1 text-[11px] cursor-pointer ${onboardingVisible ? 'btn-iron-active' : ''}`}
        >
          {onboardingVisible ? 'Вкл' : 'Выкл'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="settings-export-json-btn"
          onClick={handleExport}
          className="btn-iron px-2 py-1.5 text-[11px] font-semibold cursor-pointer"
        >
          Экспорт (.json)
        </button>
        <button
          type="button"
          data-testid="settings-import-json-btn"
          onClick={() => fileInputRef.current?.click()}
          className="btn-iron px-2 py-1.5 text-[11px] font-semibold cursor-pointer"
        >
          Импорт (.json)
        </button>
        <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleFileChange} className="hidden" />
      </div>

      <button
        type="button"
        data-testid="settings-paste-json-toggle"
        onClick={() => setPasteOpen((v) => !v)}
        className="text-[10px] text-[#baa684] underline cursor-pointer"
      >
        {pasteOpen ? 'Скрыть ручной ввод JSON' : 'Вставить JSON сохранения вручную'}
      </button>

      {pasteOpen && (
        <div className="flex flex-col gap-1.5">
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={3}
            placeholder="Вставьте JSON сохранения..."
            className="w-full bg-[#130e09] border border-[#4a3723] rounded p-1.5 text-[10px] text-[#efe2c4] font-mono-num"
            data-testid="settings-paste-json-input"
          />
          <button
            type="button"
            data-testid="settings-paste-json-apply"
            onClick={() => {
              const res = importSaveJson(pasteText);
              onFeedback({
                ok: res.ok,
                text: res.ok ? 'Сохранение загружено из JSON!' : (res.reason ?? 'Ошибка JSON'),
              });
            }}
            className="btn-iron px-2 py-1 text-[11px] cursor-pointer"
          >
            Загрузить JSON
          </button>
        </div>
      )}
    </div>
  );
}
