/**
 * The panel that covers the board to show one clue, then its answer.
 * It covers only the board, so the scoreboard stays usable while it's open.
 */

const INTERACTIVE = 'button, a[href], input, textarea, select, [contenteditable="true"]';
const TEXT_ENTRY = 'input, textarea, select, [contenteditable="true"]';

/**
 * @param {object} options
 * @param {HTMLElement} options.root the panel element (see index.html)
 * @param {HTMLElement} [options.background] made inert while the panel is open
 */
export function createCluePanel({ root, background }) {
  const part = (name) => root.querySelector(`[data-clue="${name}"]`);
  const heading = part('heading');
  const text = part('text');
  const answer = part('answer');
  const revealButton = part('reveal');
  const closeButton = part('close');
  const putBackButton = part('put-back');

  /**
   * The clue on screen, or null. `stage` moves intro → clue → answer;
   * clues without an intro start at "clue".
   */
  let current = null;

  function render() {
    const { stage } = current;
    heading.textContent = current.heading;
    text.textContent = stage === 'intro' ? current.intro : current.clue;
    text.classList.toggle('is-intro', stage === 'intro');
    answer.textContent = current.answer;
    answer.hidden = stage !== 'answer';
    revealButton.hidden = stage === 'answer';
    revealButton.textContent = stage === 'intro' ? 'Show clue' : 'Show answer';
    putBackButton.hidden = typeof current.onPutBack !== 'function';
  }

  /**
   * @param {object} options
   * @param {string} options.heading e.g. "Geography · 300"
   * @param {string} [options.intro] shown before the clue (Final Jeopardy's category)
   * @param {string} options.clue
   * @param {string} options.answer
   * @param {() => void} [options.onPutBack] offers "put it back" when given
   * @param {HTMLElement} [options.returnFocusTo] focused again on close
   */
  function open(options) {
    current = { ...options, stage: options.intro ? 'intro' : 'clue' };
    render();
    root.hidden = false;
    if (background) background.inert = true;
    revealButton.focus();
  }

  function close() {
    if (!current) return;
    const { returnFocusTo } = current;
    current = null;
    root.hidden = true;
    if (background) background.inert = false;
    if (returnFocusTo?.isConnected && !returnFocusTo.closest('[hidden]')) returnFocusTo.focus();
  }

  /** Shows the next part of the clue, or goes back to the board after the answer. */
  function advance() {
    if (!current) return;
    if (current.stage === 'answer') {
      close();
      return;
    }
    current.stage = current.stage === 'intro' ? 'clue' : 'answer';
    render();
    (current.stage === 'answer' ? closeButton : revealButton).focus();
  }

  function putBack() {
    const onPutBack = current?.onPutBack;
    close();
    onPutBack?.();
  }

  revealButton.addEventListener('click', advance);
  closeButton.addEventListener('click', close);
  putBackButton.addEventListener('click', putBack);

  // Keyboard and presentation-clicker support (clickers send →/PageDown).
  document.addEventListener('keydown', (event) => {
    if (!current || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(TEXT_ENTRY)) return; // typing a score or team name

    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        close();
        break;
      case 'ArrowRight':
      case 'PageDown':
        event.preventDefault();
        advance();
        break;
      case ' ':
      case 'Enter':
        if (target?.closest(INTERACTIVE)) return; // let the focused button handle it
        event.preventDefault();
        advance();
        break;
      default:
        break;
    }
  });

  return {
    open,
    close,
    isOpen: () => current !== null,
  };
}
