import { useSyncExternalStore } from 'react';

const AUTO_PAUSE_STORAGE_KEY = 'king-master-autopause-events-v1';

let autoPauseEnabled = readInitialAutoPause();
const listeners = new Set<() => void>();

function readInitialAutoPause(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(AUTO_PAUSE_STORAGE_KEY);
    if (raw === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function getAutoPauseOnEvents(): boolean {
  return autoPauseEnabled;
}

export function setAutoPauseOnEvents(enabled: boolean): void {
  autoPauseEnabled = enabled;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AUTO_PAUSE_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }
  for (const l of listeners) l();
}

export function toggleAutoPauseOnEvents(): void {
  setAutoPauseOnEvents(!autoPauseEnabled);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAutoPauseOnEvents(): readonly [boolean, () => void] {
  const enabled = useSyncExternalStore(subscribe, getAutoPauseOnEvents, () => true);
  return [enabled, toggleAutoPauseOnEvents] as const;
}
