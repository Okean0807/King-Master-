import { useCallback, useEffect, useRef, useState } from 'react';
import { SEASON_PALETTES } from '../data/worldConfig';
import {
  connectGenieWorld,
  requestGenieSession,
  type GenieMoveKey,
  type GenieWorldHandle,
} from '../genie/genieClient';
import { useGameStore } from '../store/gameStore';

const CODE_TO_GENIE_KEY: Record<string, GenieMoveKey> = {
  KeyW: 'key_w',
  KeyA: 'key_a',
  KeyS: 'key_s',
  KeyD: 'key_d',
  ArrowUp: 'arrow_up',
  ArrowDown: 'arrow_down',
  ArrowLeft: 'arrow_left',
  ArrowRight: 'arrow_right',
};

const SEASON_PROMPTS: Record<string, string> = {
  spring:
    'Continuous first-person walking POV through a lush 10th-century Continental Saxony oak forest clearing beside a wide navigable river in spring, morning mist, soft footsteps on damp grass and dirt trade path, birdsong and flowing river water, no camera cuts, realistic historical lighting.',
  summer:
    'Continuous first-person walking POV across a sunlit 10th-century Saxon meadow clearing toward a broad river bank and oak woods in high summer, warm breeze rustling leaves, crunching dirt path footsteps, distant river current, no camera cuts.',
  autumn:
    'Continuous first-person walking POV along a muddy 10th-century Saxon caravan track bordered by golden-russet autumn oaks and a broad grey river, crisp fallen leaves crunching underfoot, cool wind, no camera cuts.',
  winter:
    'Continuous first-person walking POV through snow-blanketed 10th-century Continental Saxony woods toward a frozen ice-crusted river in deep winter, heavy crunch of snow underfoot, icy wind through frosted pines, pale winter sun, no camera cuts.',
};

export function GenieScoutModal() {
  const genieOpen = useGameStore((s) => s.genieOpen);
  const season = useGameStore((s) => s.calendar.season);
  const setGenieOpen = useGameStore((s) => s.setGenieOpen);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const handleRef = useRef<GenieWorldHandle | null>(null);
  const pressedKeysRef = useRef<Set<GenieMoveKey>>(new Set());

  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState(120);

  const stopSession = useCallback(async () => {
    const active = handleRef.current;
    handleRef.current = null;
    pressedKeysRef.current.clear();
    if (active) {
      await active.stop();
    }
    setStatus('idle');
    setRemainingSec(120);
  }, []);

  useEffect(() => {
    if (!genieOpen) {
      void stopSession();
    }
    return () => {
      void stopSession();
    };
  }, [genieOpen, stopSession]);

  useEffect(() => {
    if (status !== 'live') return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (status !== 'live') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const mapped = CODE_TO_GENIE_KEY[e.code];
      if (!mapped || !handleRef.current) return;
      e.preventDefault();
      pressedKeysRef.current.add(mapped);
      void handleRef.current.sendKey('key_down', mapped);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = CODE_TO_GENIE_KEY[e.code];
      if (!mapped || !handleRef.current) return;
      pressedKeysRef.current.delete(mapped);
      void handleRef.current.sendKey('key_up', mapped);
    };
    const onBlur = () => {
      if (!handleRef.current) return;
      for (const key of pressedKeysRef.current) {
        void handleRef.current.sendKey('key_up', key);
      }
      pressedKeysRef.current.clear();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [status]);

  if (!genieOpen) {
    return null;
  }

  const handleLaunch = async () => {
    if (!videoRef.current) return;
    setStatus('connecting');
    setErrorMessage(null);
    setRemainingSec(120);

    try {
      const { interactionId, authToken } = await requestGenieSession();
      const prompt = SEASON_PROMPTS[season] ?? SEASON_PROMPTS.spring;
      const handle = await connectGenieWorld(
        videoRef.current,
        interactionId,
        authToken,
        prompt,
        (msg) => {
          setErrorMessage(msg);
          setStatus('error');
        },
        () => {
          handleRef.current = null;
          setStatus('idle');
        },
      );
      handleRef.current = handle;
      setStatus('live');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
      setStatus('error');
    }
  };

  const handleClose = async () => {
    await stopSession();
    setGenieOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090604]/82 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Осмотр земель Genie 4"
      data-testid="genie-modal"
    >
      <div className="w-full max-w-2xl panel-wood frame-iron frame-iron-rivets overflow-hidden flex flex-col">
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#f0e2c6]">
              Осмотр земель · {SEASON_PALETTES[season].label}
            </h2>
            <p className="text-xs text-[#baa98a]">
              Интерактивный мир от первого лица (Genie 4 · до 120 сек)
            </p>
          </div>
          <button
            type="button"
            aria-label="Закрыть осмотр земель"
            onClick={() => void handleClose()}
            className="btn-iron min-w-[38px] min-h-[38px] flex items-center justify-center text-lg leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="p-3 flex flex-col gap-3">
          <div className="relative aspect-video w-full inset-slot overflow-hidden flex items-center justify-center">
            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            {status !== 'live' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-[#130d09]/88 gap-2">
                {status === 'connecting' && (
                  <p className="text-sm text-[#e8dcc4]">Подключение WebRTC к миру Genie 4…</p>
                )}
                {status === 'idle' && (
                  <p className="text-xs text-[#c5b596] max-w-md">
                    Нажмите «Запустить осмотр», чтобы пройтись по саксонской поляне от первого лица
                    (WASD и стрелки). Требуется платный ключ Gemini API.
                  </p>
                )}
                {status === 'error' && errorMessage && (
                  <p className="text-xs text-[#df6a58] max-w-md">{errorMessage}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              {status === 'live' ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      void handleRef.current?.steerWorld(
                        'Walk toward the broad navigable river bank',
                      )
                    }
                    className="btn-iron min-h-[40px] px-3 text-xs font-semibold cursor-pointer"
                  >
                    К реке
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleRef.current?.steerWorld('Walk into the dense ancient oak forest')
                    }
                    className="btn-iron min-h-[40px] px-3 text-xs font-semibold cursor-pointer"
                  >
                    К лесу
                  </button>
                  <span className="font-mono-num text-xs text-[#d8b878] pl-2">
                    {remainingSec} с
                  </span>
                </>
              ) : (
                <span className="text-xs text-[#a59478]">Управление: WASD · Стрелки</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {status === 'live' ? (
                <button
                  type="button"
                  onClick={() => void stopSession()}
                  className="btn-iron btn-iron-crimson min-h-[40px] px-4 text-xs font-semibold cursor-pointer"
                >
                  Завершить
                </button>
              ) : (
                <button
                  type="button"
                  disabled={status === 'connecting'}
                  onClick={() => void handleLaunch()}
                  className="btn-iron btn-iron-active min-h-[40px] px-5 text-xs font-bold cursor-pointer"
                >
                  Запустить осмотр
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
