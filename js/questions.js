/**
 * Loads and checks the question file (data/questions.json), so a typo in it
 * shows a clear message instead of a half-drawn board.
 *
 * @typedef {{ value: number, clue: string, answer: string }} Clue
 * @typedef {{ name: string, clues: Clue[] }} Category
 * @typedef {{ name: string, categories: Category[] }} Board
 * @typedef {{ category: string, clue: string, answer: string }} FinalClue
 * @typedef {{ title: string, boards: Board[], final: FinalClue | null }} Game
 */

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function checkText(errors, owner, field, where) {
  if (!isNonEmptyString(owner?.[field])) errors.push(`${where} needs a "${field}".`);
}

function validateCategory(errors, category, where) {
  checkText(errors, category, 'name', where);
  if (!Array.isArray(category?.clues) || category.clues.length === 0) {
    errors.push(`${where} needs a "clues" list with at least one clue.`);
    return;
  }
  category.clues.forEach((clue, q) => {
    const clueWhere = `${where}, clue ${q + 1}`;
    if (!Number.isSafeInteger(clue?.value) || clue.value <= 0) {
      errors.push(`${clueWhere} needs a "value" that is a positive whole number.`);
    }
    checkText(errors, clue, 'clue', clueWhere);
    checkText(errors, clue, 'answer', clueWhere);
  });
}

function validateBoard(errors, board, where) {
  checkText(errors, board, 'name', where);
  if (!Array.isArray(board?.categories) || board.categories.length === 0) {
    errors.push(`${where} needs a "categories" list with at least one category.`);
    return;
  }
  board.categories.forEach((category, c) => {
    validateCategory(errors, category, `${where}, category ${c + 1}`);
  });
}

/**
 * @returns {string[]} problems found; an empty list means the data is valid
 */
export function validateQuestions(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return ['The question file must contain a JSON object.'];
  }

  const errors = [];
  if (data.title !== undefined && !isNonEmptyString(data.title)) {
    errors.push('"title" must be some text.');
  }

  if (!Array.isArray(data.boards) || data.boards.length === 0) {
    errors.push('"boards" must be a list with at least one board.');
  } else {
    data.boards.forEach((board, b) => validateBoard(errors, board, `Board ${b + 1}`));
  }

  if (data.final !== undefined) {
    for (const field of ['category', 'clue', 'answer']) {
      checkText(errors, data.final, field, 'Final Jeopardy');
    }
  }

  return errors;
}

export class QuestionsError extends Error {
  constructor(message, problems = []) {
    super(message);
    this.name = 'QuestionsError';
    this.problems = problems;
  }
}

/**
 * Fetches, parses and validates the question file.
 * @returns {Promise<Game>}
 * @throws {QuestionsError} when it can't be loaded or isn't valid
 */
export async function loadQuestions(url, fetchImpl = globalThis.fetch) {
  let response;
  try {
    // no-cache: revalidate with the server so edits show up after a redeploy
    response = await fetchImpl(url, { cache: 'no-cache' });
  } catch (cause) {
    throw new QuestionsError(`Couldn't reach ${url}. ${cause?.message ?? ''}`.trim());
  }
  if (!response.ok) {
    throw new QuestionsError(`Couldn't load ${url} (HTTP ${response.status}).`);
  }

  let data;
  try {
    data = await response.json();
  } catch (cause) {
    throw new QuestionsError(`${url} isn't valid JSON: ${cause?.message ?? 'parse error'}`);
  }

  const problems = validateQuestions(data);
  if (problems.length > 0) {
    throw new QuestionsError(`${url} has ${problems.length} problem(s): ${problems.join(' ')}`, problems);
  }
  return {
    title: data.title ?? 'Jeopardy',
    boards: data.boards,
    final: data.final ?? null,
  };
}
