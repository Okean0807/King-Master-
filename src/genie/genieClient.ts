export type GenieMoveKey =
  | 'key_w'
  | 'key_a'
  | 'key_s'
  | 'key_d'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_left'
  | 'arrow_right';

export interface GenieWorldHandle {
  sendKey: (action: 'key_down' | 'key_up', input: GenieMoveKey) => Promise<void>;
  steerWorld: (text: string) => Promise<void>;
  stop: () => Promise<void>;
}

interface SessionResponse {
  interactionId: string;
  authToken: string;
  error?: string;
}

export async function requestGenieSession(): Promise<{
  interactionId: string;
  authToken: string;
}> {
  const res = await fetch('/api/genie/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const payload = (await res.json()) as Partial<SessionResponse>;
  if (!res.ok || !payload.interactionId || !payload.authToken) {
    throw new Error(
      payload.error ?? `Не удалось создать сессию Genie 4 (HTTP ${res.status}).`,
    );
  }
  return {
    interactionId: payload.interactionId,
    authToken: payload.authToken,
  };
}

export async function connectGenieWorld(
  videoEl: HTMLVideoElement,
  interactionId: string,
  authToken: string,
  worldPrompt: string,
  onError: (message: string) => void,
  onEnded: () => void,
): Promise<GenieWorldHandle> {
  const { GoogleGenAI } = await import('@google/genai');
  const clientAi = new GoogleGenAI({
    apiKey: authToken,
    apiVersion: 'v1beta',
  });

  const session = await clientAi.interactions.connect(interactionId, {
    transport: 'webrtc',
  });
  session.transport.setVideoElement(videoEl);

  const ended = (async () => {
    try {
      for await (const event of session.receive()) {
        if (event.event_type === 'error') {
          onError(event.error?.message ?? 'Ошибка сессии Genie 4.');
        } else if (event.event_type === 'interaction.completed') {
          onEnded();
        }
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    }
  })();

  await session.send({
    event_type: 'world_setup',
    world_prompt: { text: worldPrompt },
  });

  const sendKey = async (
    action: 'key_down' | 'key_up',
    input: GenieMoveKey,
  ): Promise<void> => {
    await session.send({ event_type: 'user_action', action, input });
  };

  let cooldownUntil = 0;
  const steerWorld = async (text: string): Promise<void> => {
    if (Date.now() < cooldownUntil) return;
    cooldownUntil = Date.now() + 2000;
    for (let i = 0; i < 10; i += 1) {
      await session.send(text);
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  };

  let stopped = false;
  const stop = async (): Promise<void> => {
    if (stopped) return;
    stopped = true;
    try {
      await session.complete();
      await ended;
    } catch {
      session.detach();
    }
  };

  return { sendKey, steerWorld, stop };
}
