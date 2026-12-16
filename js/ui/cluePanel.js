/**
 * The panel that covers the board to show one clue, then its answer.
 * It covers only the board, so the scoreboard stays usable while it's open.
 *
 * Like on the show, the panel zooms out of the tile that was clicked and
 * shrinks back into it when you return to the board.
 */
import { transformBetween } from '../layout.js';

const INTERACTIVE = 'button, a[href], input, textarea, select, [contenteditable="true"]';
const TEXT_ENTRY = 'input, textarea, select, [contenteditable="true"]';

const ZOOM_IN = { duration: 450, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' };
const ZOOM_OUT = { duration: 350, easing: 'cubic-bezier(0.5, 0, 0.75, 0.3)' };

/** How far a long clue's text may shrink to fit (see fitText), and in what steps. */
const MIN_FIT = 0.5;
const FIT_STEP = 0.05;

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * @param {object} options
 * @param {HTMLElement} options.root the panel element (see index.html)
 * @param {HTMLElement[]} [options.inertWhileOpen] can't be clicked or focused
 *   while a clue is open or shrinking away (the board, the Final button)
 */
export function createCluePanel({ root, inertWhileOpen = [] }) {
  const setBackgroundInert = (inert) => {
    for (const element of inertWhileOpen) element.inert = inert;
  };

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

  /** The running zoom animation, if any. */
  let zoom = null;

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
    fitText();
  }

  /**
   * Text is sized from the board area in CSS. If a clue is too long for
   * that, shrink it (via --fit) until it fits. While the clue is showing,
   * measure with its answer too, so revealing the answer never resizes it.
   */
  function fitText() {
    if (!current || root.hidden) return;
    const measureAnswer = current.stage === 'clue';
    if (measureAnswer) answer.hidden = false;

    let fit = 1;
    root.style.setProperty('--fit', '1');
    while (root.scrollHeight > root.clientHeight && fit > MIN_FIT) {
      fit = Math.round((fit - FIT_STEP) * 100) / 100;
      root.style.setProperty('--fit', String(fit));
    }

    if (measureAnswer) answer.hidden = true;
  }

  /**
   * The transform that shrinks the panel onto `element`, or null if there
   * is nothing to zoom from (no element, it isn't showing, or the person
   * prefers reduced motion).
   */
  function transformOnto(element) {
    if (prefersReducedMotion() || !element?.isConnected) return null;
    // The panel's untransformed box: offset* ignore any running transform.
    const parent = root.offsetParent;
    if (!parent) return null;
    const container = parent.getBoundingClientRect();
    const panel = {
      // offset* are measured from the parent's padding edge, inside any border.
      left: container.left + parent.clientLeft + root.offsetLeft,
      top: container.top + parent.clientTop + root.offsetTop,
      width: root.offsetWidth,
      height: root.offsetHeight,
    };
    return transformBetween(element.getBoundingClientRect(), panel);
  }

  function stopZoom() {
    const running = zoom;
    zoom = null;
    running?.cancel();
  }

  /**
   * @param {object} options
   * @param {string} options.heading e.g. "Geography · 300"
   * @param {string} [options.intro] shown before the clue (Final Jeopardy's category)
   * @param {string} options.clue
   * @param {string} options.answer
   * @param {() => void} [options.onPutBack] offers "put it back" when given
   * @param {HTMLElement} [options.returnFocusTo] the tile or button that opened
   *   the clue: the panel zooms out of it, and focus returns to it on close
   */
  function open(options) {
    const alreadyOpen = current !== null;
    current = { ...options, stage: options.intro ? 'intro' : 'clue' };
    root.hidden = false; // must be on screen before render() measures the text
    root.inert = false;
    render();
    setBackgroundInert(true);
    revealButton.focus({ preventScroll: true });

    if (alreadyOpen) return; // just swap the content, no second zoom
    stopZoom(); // e.g. still shrinking back into the previous tile
    const start = transformOnto(options.returnFocusTo);
    if (start) zoom = root.animate([{ transform: start }, { transform: 'none' }], ZOOM_IN);
  }

  function close() {
    if (!current) return;
    const { returnFocusTo } = current;
    current = null;
    root.inert = true; // ignore clicks while it shrinks away

    // The board stays locked until the card has landed, and only then gets
    // focus back: otherwise a quick second Space would reopen this clue.
    const finish = () => {
      root.hidden = true;
      setBackgroundInert(false);
      if (returnFocusTo?.isConnected && !returnFocusTo.closest('[hidden]')) {
        returnFocusTo.focus({ preventScroll: true });
      }
    };

    const end = transformOnto(returnFocusTo);
    // Start from wherever the panel is now, in case it's still zooming in.
    const from = getComputedStyle(root).transform;
    stopZoom();
    if (!end) {
      finish();
      return;
    }

    const shrink = root.animate(
      [{ transform: from === 'none' ? 'none' : from }, { transform: end }],
      { ...ZOOM_OUT, fill: 'forwards' },
    );
    zoom = shrink;
    shrink.finished.then(
      () => {
        if (zoom !== shrink) return; // a new clue opened mid-shrink
        zoom = null;
        finish(); // hides first, so the full-size panel never flashes
        shrink.cancel();
      },
      () => {}, // cancelled by stopZoom
    );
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
    (current.stage === 'answer' ? closeButton : revealButton).focus({ preventScroll: true });
  }

  function putBack() {
    const onPutBack = current?.onPutBack;
    close();
    onPutBack?.();
  }

  revealButton.addEventListener('click', advance);
  closeButton.addEventListener('click', close);
  putBackButton.addEventListener('click', putBack);

  // Re-fit if the window (or the scoreboard below the board) changes size.
  // Transforms from the zoom don't count as resizes.
  new ResizeObserver(() => fitText()).observe(root);
  document.fonts?.addEventListener('loadingdone', () => fitText());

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
