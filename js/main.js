/** Entry point: loads saved progress and the questions, then wires up the page. */
import { QUESTIONS_URL, SCORE_STEP } from './config.js';
import { loadQuestions } from './questions.js';
import {
  createInitialState,
  markClueUnused,
  markClueUsed,
  resetGame,
  showBoard,
} from './state.js';
import { getBrowserStorage, loadState, saveState } from './storage.js';
import { createStore } from './store.js';
import { createBoard } from './ui/board.js';
import { createCluePanel } from './ui/cluePanel.js';
import { createElement } from './ui/dom.js';
import { createRoundSwitch } from './ui/roundSwitch.js';
import { createScoreboard } from './ui/scoreboard.js';

const byId = (id) => document.getElementById(id);

async function main() {
  const storage = getBrowserStorage();
  const store = createStore(loadState(storage) ?? createInitialState());
  store.subscribe((state) => saveState(storage, state));

  // The scoreboard and Reset don't depend on the questions, so they keep
  // working even if the question file fails to load.
  createScoreboard({
    form: byId('team-form'),
    list: byId('teams'),
    emptyMessage: byId('teams-empty'),
    store,
    step: SCORE_STEP,
    confirm: (message) => window.confirm(message),
  });

  let cluePanel = null; // created once the questions are in
  byId('reset-button').addEventListener('click', () => {
    const ok = window.confirm(
      'Start over? Every clue goes back on both boards and all scores go to 0. Teams are kept.',
    );
    if (!ok) return;
    cluePanel?.close();
    store.update(resetGame);
  });

  const status = byId('status');
  let game;
  try {
    game = await loadQuestions(QUESTIONS_URL);
  } catch (error) {
    console.error(error);
    status.textContent = `Couldn't load the questions. ${error.message}`;
    status.classList.add('is-error');
    return;
  }
  status.hidden = true;

  document.title = game.title;
  byId('game-title').textContent = game.title;

  const boardsElement = byId('boards');
  const finalButton = byId('final-button');
  // Final Jeopardy is locked while a clue is open, so it can't replace that
  // clue and take away its "put it back" option.
  cluePanel = createCluePanel({ root: byId('clue'), inertWhileOpen: [boardsElement, finalButton] });

  const boards = game.boards.map(({ name, categories }, boardIndex) => {
    const container = createElement('div', 'board');
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', `${name} board`);
    boardsElement.append(container);

    const board = createBoard({
      container,
      boardIndex,
      categories,
      onSelect: ({ id, category, clue, tile }) => {
        store.update((state) => markClueUsed(state, id));
        cluePanel.open({
          heading: `${category.name} · ${clue.value}`,
          clue: clue.clue,
          answer: clue.answer,
          onPutBack: () => store.update((state) => markClueUnused(state, id)),
          returnFocusTo: tile,
        });
      },
    });
    return { container, board };
  });

  const roundSwitch = createRoundSwitch({
    container: byId('round-switch'),
    names: game.boards.map((board) => board.name),
    onSelect: (boardIndex) => {
      store.update((state) => showBoard(state, boardIndex));
      cluePanel.close();
    },
  });

  function renderBoards(state) {
    // A save can name a board the question file no longer has.
    const active = Math.min(state.activeBoard, boards.length - 1);
    boards.forEach(({ container, board }, index) => {
      container.hidden = index !== active;
      board.update(state);
    });
    roundSwitch.update(active);
  }
  store.subscribe(renderBoards);
  renderBoards(store.getState());

  if (game.final) {
    const { category, clue, answer } = game.final;
    finalButton.hidden = false;
    finalButton.addEventListener('click', () => {
      cluePanel.open({
        heading: 'Final Jeopardy',
        intro: category,
        clue,
        answer,
        returnFocusTo: finalButton,
      });
    });
  }
}

main();
