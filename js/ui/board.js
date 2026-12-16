/** The grid of categories and point values. */
import { clueId, isClueUsed } from '../state.js';
import { createButton, createElement } from './dom.js';

/**
 * Draws the board once; call `update(state)` to grey out played clues.
 *
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {number} options.boardIndex which board this is, so its clue ids are unique
 * @param {import('../questions.js').Category[]} options.categories
 * @param {(selection: {id: string, category: object, clue: object, tile: HTMLButtonElement}) => void} options.onSelect
 */
export function createBoard({ container, boardIndex, categories, onSelect }) {
  const rows = Math.max(...categories.map((category) => category.clues.length));
  container.style.setProperty('--columns', String(categories.length));
  container.style.setProperty('--rows', String(rows));

  const headers = categories.map((category) => createElement('div', 'category', category.name));

  // CSS grid fills row by row, so lay tiles out the same way: every
  // category's first clue, then every category's second clue, and so on.
  const tiles = [];
  const cells = [];
  for (let row = 0; row < rows; row += 1) {
    categories.forEach((category, column) => {
      const clue = category.clues[row];
      if (!clue) {
        cells.push(createElement('div', 'tile tile-empty'));
        return;
      }
      const id = clueId(boardIndex, column, row);
      const tile = createButton('tile', String(clue.value));
      tile.addEventListener('click', () => onSelect({ id, category, clue, tile }));
      tiles.push({ id, tile, label: `${category.name} for ${clue.value}` });
      cells.push(tile);
    });
  }

  container.replaceChildren(...headers, ...cells);

  return {
    update(state) {
      for (const { id, tile, label } of tiles) {
        const used = isClueUsed(state, id);
        tile.classList.toggle('is-used', used);
        tile.setAttribute('aria-label', used ? `${label} (already played)` : label);
      }
    },
  };
}
