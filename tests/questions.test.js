import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';

import { QuestionsError, loadQuestions, validateQuestions } from '../js/questions.js';

const validData = () => ({
  title: 'Test Game',
  boards: [
    {
      name: 'Round 1',
      categories: [
        {
          name: 'Science',
          clues: [{ value: 100, clue: 'Known as the Red Planet', answer: 'What is Mars?' }],
        },
      ],
    },
  ],
  final: { category: 'History', clue: 'A clue', answer: 'What is an answer?' },
});

function fakeFetch({ ok = true, status = 200, body, rejectWith } = {}) {
  return async () => {
    if (rejectWith) throw rejectWith;
    return {
      ok,
      status,
      json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
    };
  };
}

describe('validateQuestions', () => {
  it('accepts a well-formed file', () => {
    assert.deepEqual(validateQuestions(validData()), []);
  });

  it('treats title and Final Jeopardy as optional', () => {
    const data = validData();
    delete data.title;
    delete data.final;
    assert.deepEqual(validateQuestions(data), []);
  });

  it('rejects things that are not objects', () => {
    for (const bad of [null, [], 'text', 3]) {
      assert.equal(validateQuestions(bad).length, 1);
    }
  });

  it('requires at least one board', () => {
    assert.match(validateQuestions({ boards: [] }).join(), /at least one board/);
    assert.match(validateQuestions({}).join(), /at least one board/);
  });

  it('requires every board to have a name and a category', () => {
    assert.deepEqual(validateQuestions({ boards: [{ categories: [] }] }), [
      'Board 1 needs a "name".',
      'Board 1 needs a "categories" list with at least one category.',
    ]);
  });

  it('points at the exact clue that is broken, on any board', () => {
    const data = validData();
    data.boards.push(structuredClone(data.boards[0]));
    data.boards[1].categories[0].clues.push({ value: -5, clue: '', answer: 'x' });
    assert.deepEqual(validateQuestions(data), [
      'Board 2, category 1, clue 2 needs a "value" that is a positive whole number.',
      'Board 2, category 1, clue 2 needs a "clue".',
    ]);
  });

  it('checks every Final Jeopardy field', () => {
    const data = validData();
    data.final = { category: 'History' };
    assert.equal(validateQuestions(data).length, 2);
  });
});

describe('loadQuestions', () => {
  it('returns the parsed game', async () => {
    const game = await loadQuestions('q.json', fakeFetch({ body: validData() }));
    assert.equal(game.title, 'Test Game');
    assert.equal(game.boards.length, 1);
    assert.equal(game.boards[0].categories[0].clues[0].answer, 'What is Mars?');
    assert.equal(game.final.clue, 'A clue');
  });

  it('fills in defaults for optional fields', async () => {
    const data = validData();
    delete data.title;
    delete data.final;
    const game = await loadQuestions('q.json', fakeFetch({ body: data }));
    assert.equal(game.title, 'Jeopardy');
    assert.equal(game.final, null);
  });

  it('reports HTTP errors', async () => {
    await assert.rejects(
      loadQuestions('q.json', fakeFetch({ ok: false, status: 404 })),
      (error) => error instanceof QuestionsError && /HTTP 404/.test(error.message),
    );
  });

  it('reports network failures', async () => {
    await assert.rejects(
      loadQuestions('q.json', fakeFetch({ rejectWith: new TypeError('Failed to fetch') })),
      /Couldn't reach q\.json\. Failed to fetch/,
    );
  });

  it('reports broken JSON', async () => {
    await assert.rejects(loadQuestions('q.json', fakeFetch({ body: '{ nope' })), /isn't valid JSON/);
  });

  it('reports invalid content with the list of problems', async () => {
    await assert.rejects(loadQuestions('q.json', fakeFetch({ body: { boards: [] } })), (error) => {
      assert.ok(error instanceof QuestionsError);
      assert.equal(error.problems.length, 1);
      return true;
    });
  });
});

describe('data/questions.json', () => {
  it('is valid', async () => {
    const text = await readFile(new URL('../data/questions.json', import.meta.url), 'utf8');
    assert.deepEqual(validateQuestions(JSON.parse(text)), []);
  });
});
