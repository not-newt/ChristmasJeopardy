/**
 * Pure functions for the game's state: teams, scores and which clues have
 * been played. None of these touch the DOM or mutate their input; each
 * returns a new state, or the same state object when nothing changed, so
 * callers can skip work with a simple identity check.
 *
 * @typedef {{ id: string, name: string, score: number }} Team
 * @typedef {{
 *   teams: Team[],
 *   nextTeamId: number,
 *   usedClues: string[],
 *   activeBoard: number,
 * }} GameState
 */

export const MAX_TEAM_NAME_LENGTH = 30;

/** @returns {GameState} */
export function createInitialState() {
  return { teams: [], nextTeamId: 1, usedClues: [], activeBoard: 0 };
}

/** Stable id for the clue on a given board, column (category) and row. */
export function clueId(boardIndex, categoryIndex, clueIndex) {
  return `${boardIndex}-${categoryIndex}-${clueIndex}`;
}

/** Switches which board is on screen. */
export function showBoard(state, boardIndex) {
  if (!Number.isSafeInteger(boardIndex) || boardIndex < 0 || boardIndex === state.activeBoard) {
    return state;
  }
  return { ...state, activeBoard: boardIndex };
}

function normalizeName(name) {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, MAX_TEAM_NAME_LENGTH)
    .trim();
}

function defaultTeamName(teams) {
  const taken = new Set(teams.map((team) => team.name.toLowerCase()));
  let number = 1;
  while (taken.has(`team ${number}`)) number += 1;
  return `Team ${number}`;
}

function updateTeam(state, id, update) {
  let changed = false;
  const teams = state.teams.map((team) => {
    if (team.id !== id) return team;
    const next = update(team);
    if (next !== team) changed = true;
    return next;
  });
  return changed ? { ...state, teams } : state;
}

/** Adds a team with a score of 0. A blank name becomes "Team N". */
export function addTeam(state, name) {
  const team = {
    id: `team-${state.nextTeamId}`,
    name: normalizeName(name) || defaultTeamName(state.teams),
    score: 0,
  };
  return { ...state, teams: [...state.teams, team], nextTeamId: state.nextTeamId + 1 };
}

export function removeTeam(state, id) {
  const teams = state.teams.filter((team) => team.id !== id);
  return teams.length === state.teams.length ? state : { ...state, teams };
}

/** Renames a team. A blank name is ignored so a team can never lose its name. */
export function renameTeam(state, id, name) {
  const cleanName = normalizeName(name);
  if (!cleanName) return state;
  return updateTeam(state, id, (team) =>
    team.name === cleanName ? team : { ...team, name: cleanName },
  );
}

/** Adds `delta` (which may be negative) to a team's score. */
export function adjustScore(state, id, delta) {
  if (!Number.isSafeInteger(delta) || delta === 0) return state;
  return updateTeam(state, id, (team) => ({ ...team, score: team.score + delta }));
}

/** Sets a team's score outright. Anything but a whole number is ignored. */
export function setScore(state, id, score) {
  if (!Number.isSafeInteger(score)) return state;
  return updateTeam(state, id, (team) => (team.score === score ? team : { ...team, score }));
}

/**
 * Reads a score typed by the host: whole numbers, optionally negative, with
 * commas or spaces allowed as separators ("1,200"). Returns null otherwise.
 */
export function parseScore(text) {
  const cleaned = String(text ?? '')
    .trim()
    .replace(/[−–]/g, '-') // typographic minus and en dash
    .replace(/[,\s]/g, '');
  if (!/^[-+]?\d{1,9}$/.test(cleaned)) return null;
  return Number(cleaned) + 0; // + 0 turns -0 into 0
}

export function isClueUsed(state, id) {
  return state.usedClues.includes(id);
}

export function markClueUsed(state, id) {
  return isClueUsed(state, id) ? state : { ...state, usedClues: [...state.usedClues, id] };
}

export function markClueUnused(state, id) {
  return isClueUsed(state, id)
    ? { ...state, usedClues: state.usedClues.filter((used) => used !== id) }
    : state;
}

/**
 * Puts every clue back on every board, returns to the first board and sets
 * every score to 0. Teams stay.
 */
export function resetGame(state) {
  return {
    ...state,
    usedClues: [],
    activeBoard: 0,
    teams: state.teams.map((team) => (team.score === 0 ? team : { ...team, score: 0 })),
  };
}

/** Ids of the team(s) in first place. Empty until someone has points. */
export function leadingTeamIds(teams) {
  if (teams.length === 0) return new Set();
  const top = Math.max(...teams.map((team) => team.score));
  if (top <= 0) return new Set();
  return new Set(teams.filter((team) => team.score === top).map((team) => team.id));
}

function isValidTeam(team) {
  return (
    team !== null &&
    typeof team === 'object' &&
    typeof team.id === 'string' &&
    team.id !== '' &&
    typeof team.name === 'string' &&
    Number.isSafeInteger(team.score)
  );
}

/**
 * Rebuilds a GameState from untrusted data (e.g. parsed from localStorage),
 * dropping anything malformed. Returns null if it isn't usable at all.
 *
 * @returns {GameState | null}
 */
export function restoreState(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const seenIds = new Set();
  const teams = [];
  for (const team of Array.isArray(raw.teams) ? raw.teams : []) {
    if (!isValidTeam(team) || seenIds.has(team.id)) continue;
    seenIds.add(team.id);
    teams.push({ id: team.id, name: normalizeName(team.name) || 'Team', score: team.score });
  }

  const usedClues = Array.isArray(raw.usedClues)
    ? [...new Set(raw.usedClues.filter((id) => typeof id === 'string').map(migrateClueId))]
    : [];

  // Never hand out an id that is already in use, whatever nextTeamId says.
  const highestId = teams.reduce((max, team) => {
    const number = Number(team.id.replace(/^team-/, ''));
    return Number.isSafeInteger(number) ? Math.max(max, number) : max;
  }, 0);
  const storedNext = Number.isSafeInteger(raw.nextTeamId) ? raw.nextTeamId : 1;

  const activeBoard =
    Number.isSafeInteger(raw.activeBoard) && raw.activeBoard >= 0 ? raw.activeBoard : 0;

  return { teams, nextTeamId: Math.max(storedNext, highestId + 1), usedClues, activeBoard };
}

/** Saves from the one-board version used "category-row" ids; they belong to board 0. */
function migrateClueId(id) {
  return /^\d+-\d+$/.test(id) ? `0-${id}` : id;
}
