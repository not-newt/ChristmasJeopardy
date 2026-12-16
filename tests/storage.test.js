import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { addTeam, adjustScore, createInitialState, markClueUsed } from '../js/state.js';
import { STORAGE_KEY, loadState, saveState } from '../js/storage.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

describe('storage', () => {
  it('saves and loads a game', () => {
    let state = addTeam(createInitialState(), 'Elves');
    state = adjustScore(state, 'team-1', 300);
    state = markClueUsed(state, '0-0-0');

    const storage = memoryStorage();
    assert.equal(saveState(storage, state), true);
    assert.deepEqual(loadState(storage), state);
  });

  it('returns null when nothing has been saved', () => {
    assert.equal(loadState(memoryStorage()), null);
  });

  it('returns null for a corrupt save', () => {
    assert.equal(loadState(memoryStorage({ [STORAGE_KEY]: '{ not json' })), null);
  });

  it('copes without storage at all', () => {
    assert.equal(loadState(null), null);
    assert.equal(saveState(null, createInitialState()), false);
  });

  it('reports failure instead of throwing when storage is full', () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    assert.equal(saveState(full, createInitialState()), false);
  });
});
