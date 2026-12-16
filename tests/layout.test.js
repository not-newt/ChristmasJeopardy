import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { balancedColumns } from '../js/layout.js';

describe('balancedColumns', () => {
  it('splits items into even rows', () => {
    assert.equal(balancedColumns(10, 8), 5);
    assert.equal(balancedColumns(12, 8), 6);
    assert.equal(balancedColumns(9, 8), 5);
  });

  it('uses one row when everything fits', () => {
    assert.equal(balancedColumns(7, 8), 7);
    assert.equal(balancedColumns(8, 8), 8);
  });

  it('handles narrow screens and empty lists', () => {
    assert.equal(balancedColumns(10, 1), 1);
    assert.equal(balancedColumns(10, 0), 1);
    assert.equal(balancedColumns(0, 8), 1);
  });
});
