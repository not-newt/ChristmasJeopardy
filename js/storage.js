/**
 * Saves the game to the browser so a page refresh (or a crashed laptop)
 * doesn't wipe the scores mid-party. The storage backend is passed in so
 * tests can use an in-memory stand-in.
 */
import { restoreState } from './state.js';

export const STORAGE_KEY = 'christmas-jeopardy/v1';

/** window.localStorage, or null where the browser blocks it. */
export function getBrowserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** @returns {import('./state.js').GameState | null} */
export function loadState(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? restoreState(JSON.parse(raw)) : null;
  } catch {
    return null; // corrupt or unreadable save: start fresh
  }
}

/** @returns {boolean} whether the state was saved */
export function saveState(storage, state) {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false; // storage full or disabled; the game still works without it
  }
}
