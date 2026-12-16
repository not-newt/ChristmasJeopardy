/**
 * A minimal observable container for the game state. All changes go through
 * `update`, which takes a pure transform (see state.js); subscribers are only
 * told about real changes.
 */
export function createStore(initialState) {
  let state = initialState;
  const listeners = new Set();

  return {
    getState() {
      return state;
    },

    update(transform) {
      const next = transform(state);
      if (next === state) return;
      state = next;
      for (const listener of listeners) listener(state);
    },

    /** @returns {() => void} a function that unsubscribes */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
