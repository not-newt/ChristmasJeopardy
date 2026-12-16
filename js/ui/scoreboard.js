/** The team cards along the bottom of the screen. */
import { balancedColumns } from '../layout.js';
import {
  MAX_TEAM_NAME_LENGTH,
  addTeam,
  adjustScore,
  leadingTeamIds,
  parseScore,
  removeTeam,
  renameTeam,
  setScore,
} from '../state.js';
import { createButton, createElement } from './dom.js';

/** Narrowest a team card may get before the cards wrap onto another row. */
const MIN_CARD_WIDTH_PX = 176;

/**
 * Cards are created once per team and then updated in place, so typing in
 * one card's score box isn't interrupted when another card changes.
 *
 * @param {object} options
 * @param {HTMLFormElement} options.form the "add team" form
 * @param {HTMLElement} options.list
 * @param {HTMLElement} options.emptyMessage shown while there are no teams
 * @param {ReturnType<import('../store.js').createStore>} options.store
 * @param {number} options.step points added or removed by + and −
 * @param {(message: string) => boolean} options.confirm asks before removing a team
 */
export function createScoreboard({ form, list, emptyMessage, store, step, confirm }) {
  const cards = new Map();
  const newTeamInput = form.elements.namedItem('teamName');
  newTeamInput.maxLength = MAX_TEAM_NAME_LENGTH;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    store.update((state) => addTeam(state, newTeamInput.value));
    newTeamInput.value = '';
    newTeamInput.focus();
  });

  const findTeam = (id) => store.getState().teams.find((team) => team.id === id);

  function createCard(id) {
    const item = createElement('li', 'team-card');
    const removeButton = createButton('team-remove', '×');

    // The name shows as wrapping text; clicking it swaps in a text box to rename.
    const nameButton = createButton('team-name');
    const nameInput = createElement('input', 'team-name-input');
    nameInput.type = 'text';
    nameInput.maxLength = MAX_TEAM_NAME_LENGTH;
    nameInput.autocomplete = 'off';
    nameInput.spellcheck = false;
    nameInput.hidden = true;
    nameInput.setAttribute('aria-label', 'Team name');

    const minusButton = createButton('score-button score-minus', '−');
    const plusButton = createButton('score-button score-plus', '+');
    const scoreInput = createElement('input', 'team-score');
    scoreInput.type = 'text';
    scoreInput.autocomplete = 'off';

    const scoreRow = createElement('div', 'team-score-row');
    scoreRow.append(minusButton, scoreInput, plusButton);
    item.append(removeButton, nameButton, nameInput, scoreRow);

    removeButton.addEventListener('click', () => {
      const team = findTeam(id);
      if (team && confirm(`Remove ${team.name}? Their score will be lost.`)) {
        store.update((state) => removeTeam(state, id));
      }
    });

    // A mouse click must not leave focus on + or −: Space and → drive the
    // question panel, and a focused + would award the points a second time.
    // Keyboard users can still Tab to these buttons. Any score or name still
    // being typed is committed first, so it can't overwrite this click later.
    for (const button of [minusButton, plusButton]) {
      button.addEventListener('mousedown', (event) => {
        if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
        event.preventDefault();
      });
    }
    minusButton.addEventListener('click', () => store.update((state) => adjustScore(state, id, -step)));
    plusButton.addEventListener('click', () => store.update((state) => adjustScore(state, id, step)));

    nameButton.addEventListener('click', () => {
      nameInput.value = findTeam(id)?.name ?? '';
      nameButton.hidden = true;
      nameInput.hidden = false;
      nameInput.focus();
      nameInput.select();
    });
    // Edits are committed on Enter or when the box loses focus. Invalid or
    // blank input snaps back to the saved value.
    nameInput.addEventListener('change', () => {
      store.update((state) => renameTeam(state, id, nameInput.value));
    });
    nameInput.addEventListener('blur', () => {
      nameInput.hidden = true;
      nameButton.hidden = false;
    });
    scoreInput.addEventListener('change', () => {
      const score = parseScore(scoreInput.value);
      if (score !== null) store.update((state) => setScore(state, id, score));
      const team = findTeam(id);
      if (team) scoreInput.value = String(team.score);
    });
    scoreInput.addEventListener('focus', () => scoreInput.select());
    bindEditKeys(nameInput, () => findTeam(id)?.name);
    bindEditKeys(scoreInput, () => {
      const team = findTeam(id);
      return team ? String(team.score) : undefined;
    });

    return { item, removeButton, nameButton, scoreInput, minusButton, plusButton, lastScore: null };
  }

  function updateCard(card, team, isLeading) {
    card.nameButton.textContent = team.name;
    card.nameButton.title = `${team.name} (click to rename)`;
    setValueUnlessEditing(card.scoreInput, String(team.score));
    card.item.classList.toggle('is-leading', isLeading);
    card.removeButton.setAttribute('aria-label', `Remove ${team.name}`);
    card.minusButton.setAttribute('aria-label', `Take ${step} points from ${team.name}`);
    card.plusButton.setAttribute('aria-label', `Give ${step} points to ${team.name}`);
    card.scoreInput.setAttribute('aria-label', `${team.name} score`);

    if (card.lastScore !== null && card.lastScore !== team.score) {
      flash(card.item, team.score > card.lastScore ? 'is-gaining' : 'is-losing');
    }
    card.lastScore = team.score;
  }

  function render(state) {
    const leaders = leadingTeamIds(state.teams);
    const liveIds = new Set(state.teams.map((team) => team.id));

    for (const [id, card] of cards) {
      if (!liveIds.has(id)) {
        card.item.remove();
        cards.delete(id);
      }
    }

    state.teams.forEach((team, index) => {
      let card = cards.get(team.id);
      if (!card) {
        card = createCard(team.id);
        cards.set(team.id, card);
      }
      // Only move a card that is out of place: moving the card being edited would drop focus.
      const occupant = list.children[index];
      if (occupant !== card.item) list.insertBefore(card.item, occupant ?? null);
      updateCard(card, team, leaders.has(team.id));
    });

    emptyMessage.hidden = state.teams.length > 0;
    layOutColumns();
  }

  function layOutColumns() {
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    const fits = Math.floor((list.clientWidth + gap) / (MIN_CARD_WIDTH_PX + gap));
    list.style.setProperty('--team-columns', String(balancedColumns(cards.size, fits)));
  }

  store.subscribe(render);
  render(store.getState());
  new ResizeObserver(layOutColumns).observe(list);
}

function setValueUnlessEditing(input, value) {
  if (document.activeElement !== input && input.value !== value) input.value = value;
}

/** Enter commits the edit; Escape throws it away. */
function bindEditKeys(input, savedValue) {
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      input.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      input.value = savedValue() ?? input.value;
      input.blur();
    }
  });
}

/** Restarts a short CSS animation on the card so the room sees the score move. */
function flash(element, className) {
  element.classList.remove('is-gaining', 'is-losing');
  void element.offsetWidth; // force a reflow so the animation can replay
  element.classList.add(className);
}
