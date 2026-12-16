/** The "Round 1 | Round 2" switch in the top bar. */
import { createButton } from './dom.js';

/**
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {string[]} options.names one per board
 * @param {(boardIndex: number) => void} options.onSelect
 */
export function createRoundSwitch({ container, names, onSelect }) {
  const buttons = names.map((name, index) => {
    const button = createButton('round-button', name);
    button.addEventListener('click', () => onSelect(index));
    return button;
  });
  container.replaceChildren(...buttons);
  container.hidden = names.length < 2; // nothing to switch between

  return {
    /** Highlights the board on screen. */
    update(activeIndex) {
      buttons.forEach((button, index) => {
        button.setAttribute('aria-pressed', String(index === activeIndex));
      });
    },
  };
}
