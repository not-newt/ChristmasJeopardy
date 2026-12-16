import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createStore } from '../js/store.js';

describe('createStore', () => {
  it('notifies subscribers with the new state', () => {
    const store = createStore({ count: 0 });
    const seen = [];
    store.subscribe((state) => seen.push(state.count));

    store.update((state) => ({ count: state.count + 1 }));
    assert.deepEqual(seen, [1]);
    assert.equal(store.getState().count, 1);
  });

  it('stays quiet when a transform changes nothing', () => {
    const store = createStore({ count: 0 });
    let calls = 0;
    store.subscribe(() => {
      calls += 1;
    });
    store.update((state) => state);
    assert.equal(calls, 0);
  });

  it('stops notifying after unsubscribe', () => {
    const store = createStore({ count: 0 });
    let calls = 0;
    const unsubscribe = store.subscribe(() => {
      calls += 1;
    });
    unsubscribe();
    store.update(() => ({ count: 1 }));
    assert.equal(calls, 0);
  });
});
