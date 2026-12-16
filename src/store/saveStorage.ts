import {
  SAVE_STORAGE_KEY,
  deserializeSavePayload,
  serializeSavePayload,
  type SavePayload,
} from '../sim/persistence';

function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function writeSaveToStorage(payload: SavePayload): boolean {
  const storage = getSafeStorage();
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(SAVE_STORAGE_KEY, serializeSavePayload(payload));
    return true;
  } catch {
    return false;
  }
}

export function readSaveFromStorage(): SavePayload | null {
  const storage = getSafeStorage();
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = deserializeSavePayload(raw);
    if (!parsed) {
      clearSaveFromStorage();
      return null;
    }
    return parsed;
  } catch {
    clearSaveFromStorage();
    return null;
  }
}

export function clearSaveFromStorage(): void {
  const storage = getSafeStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted iframe or private contexts
  }
}

const DEV_MODE_STORAGE_KEY = 'king-master-dev-mode-v1';

export function readDevModeFromStorage(): boolean {
  if (typeof window !== 'undefined') {
    try {
      if (new URLSearchParams(window.location.search).get('dev') === '1') {
        return true;
      }
    } catch {
      // ignore URL parsing errors
    }
  }
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    return storage.getItem(DEV_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeDevModeToStorage(enabled: boolean): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(DEV_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage access errors in restricted iframe or private contexts
  }
}

const ONBOARDING_STORAGE_KEY = 'king-master-onboarding-v1';

export function readOnboardingVisibleFromStorage(): boolean {
  const storage = getSafeStorage();
  if (!storage) return true;
  try {
    const val = storage.getItem(ONBOARDING_STORAGE_KEY);
    return val !== '0';
  } catch {
    return true;
  }
}

export function writeOnboardingVisibleToStorage(visible: boolean): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(ONBOARDING_STORAGE_KEY, visible ? '1' : '0');
  } catch {
    // Ignore storage access errors
  }
}
