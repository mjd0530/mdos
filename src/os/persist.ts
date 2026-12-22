import { createJSONStorage, type StateStorage } from 'zustand/middleware';

/** Every key MDOS saves starts with this, so Reset can find them all. It keeps the old
 *  "mikeos:" spelling on purpose: renaming it would wipe returning visitors' settings (D-030). */
export const STORAGE_PREFIX = 'mikeos:';

/** Keys whose latest save didn't work. */
const unsaved = new Set<string>();

/** Did the last save of this key fail? The Text Editor says so, since text matters more
 *  than where an icon sits (D-044). */
export const saveFailed = (key: string) => unsaved.has(key);

// localStorage can be missing or throw (private windows, blocked site data). Saving is a
// convenience, so failures are silent and the app runs on defaults.
const safeLocalStorage: StateStorage = {
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      // Stores save on every change, even one that isn't saved (a window mid-drag).
      if (window.localStorage.getItem(key) !== value) {
        window.localStorage.setItem(key, value);
      }
      unsaved.delete(key);
    } catch {
      /* storage full or blocked: keep running */
      unsaved.add(key);
    }
  },
  removeItem: (key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

export const storage = createJSONStorage(() => safeLocalStorage);

const FIRST_VISIT_KEY = `${STORAGE_PREFIX}visited`;

/**
 * True only the first time this browser opens MDOS (and again after Reset Desktop).
 * Marks the visit as it answers. Blocked storage counts as a return visit, so nothing
 * reopens on every load.
 */
export function takeFirstVisit(): boolean {
  try {
    if (window.localStorage.getItem(FIRST_VISIT_KEY)) return false;
    window.localStorage.setItem(FIRST_VISIT_KEY, '1');
    return window.localStorage.getItem(FIRST_VISIT_KEY) === '1';
  } catch {
    return false;
  }
}

const clearListeners = new Set<() => void>();

/** Run `listener` when Reset Desktop forgets everything (stores loaded later, like an
 *  app's own preferences, reset themselves this way). Returns an unsubscribe. */
export function onClearSaved(listener: () => void): () => void {
  clearListeners.add(listener);
  return () => clearListeners.delete(listener);
}

const keptOnReset = new Set<string>();

/** Leave this key alone when Reset Desktop forgets everything (the desktop pet, D-040). */
export function keepOnReset(key: string) {
  keptOnReset.add(key);
}

/** Forget everything MDOS has saved in this browser, except keys kept with keepOnReset. */
export function clearSaved() {
  for (const listener of clearListeners) listener();
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(STORAGE_PREFIX) && !keptOnReset.has(key)) {
        keys.push(key);
      }
    }
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Keep only well-formed entries whose values pass `check`; anything else is dropped. */
export function sanitizeRecord<T>(
  value: unknown,
  check: (entry: unknown) => entry is T,
): Record<string, T> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, T] =>
      check(entry[1]),
    ),
  );
}

export const isPoint = (value: unknown): value is { x: number; y: number } =>
  !!value &&
  typeof value === 'object' &&
  isFiniteNumber((value as { x?: unknown }).x) &&
  isFiniteNumber((value as { y?: unknown }).y);

export function isRect(
  value: unknown,
): value is { x: number; y: number; w: number; h: number } {
  if (!isPoint(value)) return false;
  const { w, h } = value as { w?: unknown; h?: unknown };
  return isFiniteNumber(w) && isFiniteNumber(h) && w > 0 && h > 0;
}
