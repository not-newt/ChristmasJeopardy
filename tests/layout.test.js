import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { balancedColumns, transformBetween } from '../js/layout.js';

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

describe('transformBetween', () => {
  const card = { left: 100, top: 50, width: 1200, height: 600 };

  it('maps the card onto a tile', () => {
    const tile = { left: 400, top: 350, width: 200, height: 100 };
    assert.equal(transformBetween(tile, card), 'translate(300px, 300px) scale(0.16666666666666666, 0.16666666666666666)');
  });

  it('leaves the card alone when the boxes match', () => {
    assert.equal(transformBetween(card, card), 'translate(0px, 0px) scale(1, 1)');
  });

  it('scales width and height separately', () => {
    const wide = { left: 100, top: 50, width: 600, height: 150 };
    assert.equal(transformBetween(wide, card), 'translate(0px, 0px) scale(0.5, 0.25)');
  });

  it('gives up when either box has no size, such as a hidden tile', () => {
    const hidden = { left: 0, top: 0, width: 0, height: 0 };
    assert.equal(transformBetween(hidden, card), null);
    assert.equal(transformBetween(card, hidden), null);
    assert.equal(transformBetween(null, card), null);
  });
});
