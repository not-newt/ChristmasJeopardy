import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MAX_TEAM_NAME_LENGTH,
  addTeam,
  adjustScore,
  clueId,
  createInitialState,
  isClueUsed,
  leadingTeamIds,
  markClueUnused,
  markClueUsed,
  parseScore,
  removeTeam,
  renameTeam,
  resetGame,
  restoreState,
  setScore,
  showBoard,
} from '../js/state.js';

function stateWithTeams(...names) {
  return names.reduce((state, name) => addTeam(state, name), createInitialState());
}

describe('teams', () => {
  it('adds teams with unique ids and a score of 0', () => {
    const state = stateWithTeams('Elves', 'Reindeer');
    assert.deepEqual(state.teams, [
      { id: 'team-1', name: 'Elves', score: 0 },
      { id: 'team-2', name: 'Reindeer', score: 0 },
    ]);
    assert.equal(state.nextTeamId, 3);
  });

  it('does not mutate the state it was given', () => {
    const before = createInitialState();
    const snapshot = structuredClone(before);
    addTeam(before, 'Elves');
    assert.deepEqual(before, snapshot);
  });

  it('tidies whitespace and caps name length', () => {
    const state = stateWithTeams('  Jingle   Bell  Rockers ', 'x'.repeat(100));
    assert.equal(state.teams[0].name, 'Jingle Bell Rockers');
    assert.equal(state.teams[1].name.length, MAX_TEAM_NAME_LENGTH);
  });

  it('names blank teams "Team N", skipping names already taken', () => {
    const state = stateWithTeams('', 'Team 2', '   ');
    assert.deepEqual(state.teams.map((team) => team.name), ['Team 1', 'Team 2', 'Team 3']);
  });

  it('never reuses an id after a team is removed', () => {
    let state = stateWithTeams('A', 'B');
    state = removeTeam(state, 'team-2');
    state = addTeam(state, 'C');
    assert.deepEqual(state.teams.map((team) => team.id), ['team-1', 'team-3']);
  });

  it('removes a team, and returns the same state for an unknown id', () => {
    const state = stateWithTeams('A', 'B');
    assert.deepEqual(removeTeam(state, 'team-1').teams.map((team) => team.name), ['B']);
    assert.equal(removeTeam(state, 'nope'), state);
  });

  it('renames a team but ignores blank names', () => {
    const state = stateWithTeams('A');
    assert.equal(renameTeam(state, 'team-1', ' Snowmen ').teams[0].name, 'Snowmen');
    assert.equal(renameTeam(state, 'team-1', '   '), state);
    assert.equal(renameTeam(state, 'team-1', 'A'), state);
  });
});

describe('scores', () => {
  it('adds and subtracts points, going below zero if needed', () => {
    let state = stateWithTeams('A');
    state = adjustScore(state, 'team-1', 100);
    state = adjustScore(state, 'team-1', 100);
    state = adjustScore(state, 'team-1', -300);
    assert.equal(state.teams[0].score, -100);
  });

  it('only changes the team it was asked to', () => {
    const state = adjustScore(stateWithTeams('A', 'B'), 'team-2', 500);
    assert.deepEqual(state.teams.map((team) => team.score), [0, 500]);
  });

  it('returns the same state for an unknown team or a zero/invalid delta', () => {
    const state = stateWithTeams('A');
    assert.equal(adjustScore(state, 'nope', 100), state);
    assert.equal(adjustScore(state, 'team-1', 0), state);
    assert.equal(adjustScore(state, 'team-1', Number.NaN), state);
  });

  it('sets a score to any whole number', () => {
    const state = stateWithTeams('A');
    assert.equal(setScore(state, 'team-1', 1250).teams[0].score, 1250);
    assert.equal(setScore(state, 'team-1', -400).teams[0].score, -400);
  });

  it('ignores scores that are not whole numbers', () => {
    const state = stateWithTeams('A');
    for (const bad of [12.5, Number.NaN, Infinity, '300', null]) {
      assert.equal(setScore(state, 'team-1', bad), state, `accepted ${bad}`);
    }
  });

  it('reads scores typed by the host', () => {
    assert.equal(parseScore('1200'), 1200);
    assert.equal(parseScore(' -300 '), -300);
    assert.equal(parseScore('+50'), 50);
    assert.equal(parseScore('1,200'), 1200);
    assert.equal(parseScore('−200'), -200);
    assert.ok(Object.is(parseScore('-0'), 0));
  });

  it('rejects anything that is not a whole number', () => {
    for (const bad of ['', '   ', 'abc', '12.5', '1e3', '--5', '100 points', null, undefined]) {
      assert.equal(parseScore(bad), null, `accepted ${JSON.stringify(bad)}`);
    }
  });

  it('finds the leader, including ties', () => {
    const teams = [
      { id: 'a', name: 'A', score: 300 },
      { id: 'b', name: 'B', score: 500 },
      { id: 'c', name: 'C', score: 500 },
    ];
    assert.deepEqual([...leadingTeamIds(teams)], ['b', 'c']);
  });

  it('has no leader until someone scores', () => {
    assert.equal(leadingTeamIds([]).size, 0);
    assert.equal(leadingTeamIds([{ id: 'a', name: 'A', score: 0 }]).size, 0);
    assert.equal(leadingTeamIds([{ id: 'a', name: 'A', score: -100 }]).size, 0);
  });
});

describe('clues', () => {
  it('builds ids from the board, category and row', () => {
    assert.equal(clueId(1, 2, 4), '1-2-4');
  });

  it('marks clues played and unplayed, idempotently', () => {
    let state = createInitialState();
    state = markClueUsed(state, '0-0-0');
    assert.ok(isClueUsed(state, '0-0-0'));
    assert.equal(markClueUsed(state, '0-0-0'), state);

    state = markClueUnused(state, '0-0-0');
    assert.ok(!isClueUsed(state, '0-0-0'));
    assert.equal(markClueUnused(state, '0-0-0'), state);
  });

  it('tracks the same tile on different boards separately', () => {
    const state = markClueUsed(createInitialState(), clueId(0, 2, 3));
    assert.ok(isClueUsed(state, clueId(0, 2, 3)));
    assert.ok(!isClueUsed(state, clueId(1, 2, 3)));
  });
});

describe('boards', () => {
  it('starts on the first board', () => {
    assert.equal(createInitialState().activeBoard, 0);
  });

  it('switches boards, ignoring invalid or unchanged choices', () => {
    const state = createInitialState();
    assert.equal(showBoard(state, 1).activeBoard, 1);
    assert.equal(showBoard(state, 0), state);
    for (const bad of [-1, 1.5, Number.NaN, '1']) {
      assert.equal(showBoard(state, bad), state, `accepted ${bad}`);
    }
  });
});

describe('resetGame', () => {
  it('clears every board and score, returns to board 1, and keeps the teams', () => {
    let state = stateWithTeams('A', 'B');
    state = adjustScore(state, 'team-1', 400);
    state = markClueUsed(state, '0-1-1');
    state = markClueUsed(state, '1-1-1');
    state = showBoard(state, 1);
    state = resetGame(state);
    assert.deepEqual(state.usedClues, []);
    assert.equal(state.activeBoard, 0);
    assert.deepEqual(state.teams.map((team) => [team.name, team.score]), [['A', 0], ['B', 0]]);
  });
});

describe('restoreState', () => {
  it('rejects data that is not an object', () => {
    for (const bad of [null, undefined, 42, 'text', []]) {
      assert.equal(restoreState(bad), null);
    }
  });

  it('keeps valid data as it was', () => {
    const saved = stateWithTeams('A', 'B');
    assert.deepEqual(restoreState(structuredClone(saved)), saved);
  });

  it('drops malformed teams, duplicate ids and bad clue ids', () => {
    const restored = restoreState({
      teams: [
        { id: 'team-1', name: 'Good', score: 100 },
        { id: 'team-1', name: 'Duplicate', score: 5 },
        { id: 'team-2', name: 'Bad score', score: '100' },
        { name: 'No id', score: 0 },
        null,
      ],
      nextTeamId: 2,
      usedClues: ['0-0-0', 7, '0-0-0', '1-1-2'],
    });
    assert.deepEqual(restored.teams, [{ id: 'team-1', name: 'Good', score: 100 }]);
    assert.deepEqual(restored.usedClues, ['0-0-0', '1-1-2']);
  });

  it('moves clues saved by the one-board version onto board 1', () => {
    const restored = restoreState({ teams: [], usedClues: ['2-3', '0-2-3', '1-4'] });
    assert.deepEqual(restored.usedClues, ['0-2-3', '0-1-4']);
  });

  it('keeps a valid active board and falls back to the first otherwise', () => {
    assert.equal(restoreState({ activeBoard: 1 }).activeBoard, 1);
    assert.equal(restoreState({}).activeBoard, 0);
    assert.equal(restoreState({ activeBoard: -2 }).activeBoard, 0);
    assert.equal(restoreState({ activeBoard: 'x' }).activeBoard, 0);
  });

  it('moves nextTeamId past every id in use', () => {
    const restored = restoreState({ teams: [{ id: 'team-9', name: 'A', score: 0 }], nextTeamId: 1 });
    assert.equal(restored.nextTeamId, 10);
  });
});
