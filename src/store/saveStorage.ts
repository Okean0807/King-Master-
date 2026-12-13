import {
  SAVE_STORAGE_KEY,
  deserializeSavePayload,
  serializeSavePayload,
  type SavePayload,
} from '../sim/persistence';

export function writeSaveToStorage(payload: SavePayload): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, serializeSavePayload(payload));
    return true;
  } catch {
    return false;
  }
}

export function readSaveFromStorage(): SavePayload | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    return deserializeSavePayload(raw);
  } catch {
    return null;
  }
}

export function clearSaveFromStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in private contexts
  }
}
