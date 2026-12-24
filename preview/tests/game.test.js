// The rules, one board being played, and saving, without a browser. The numbers
// in the test names are the check numbers in the ticket's plan.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS } from '../data/boards.js';
import { TEXT } from '../data/text.js';
import { findMistakes, isSolved } from '../src/rules.js';
import { Puzzle } from '../src/puzzle.js';
import { loadSave, store } from '../src/save.js';
import { findAnswers } from '../tools/exhaustive.js';

const STRIPES = ['aaaaa', 'bbbbb', 'ccccc', 'ddddd', 'eeeee'];
const PILLARS = Array(5).fill('abcde');
const at = (...columns) => columns.map((column, row) => row * columns.length + column);
const GOOD = at(0, 2, 4, 1, 3);
const KEY = 'penny-patch-preview';

test('1: two coins in one color are never solved', () => {
  const patches = ['aaaaa', 'bbbba', 'ccccc', 'ddddd', 'eeeee'];
  const coins = at(1, 4, 2, 0, 3); // rows, columns and spacing are all fine
  assert.equal(isSolved(STRIPES, coins), true);
  assert.equal(isSolved(patches, coins), false);
  assert.deepEqual([...findMistakes(patches, coins)], [1, 9]);
});

test('2: two coins in one row or one column are never solved', () => {
  const sameColumn = at(0, 2, 4, 1, 4);
  assert.equal(isSolved(STRIPES, sameColumn), false);
  assert.deepEqual([...findMistakes(STRIPES, sameColumn)], [14, 24]);
  const sameRow = [0, 3, 11, 19, 22]; // one in each column, but two in the top row
  assert.equal(isSolved(PILLARS, sameRow), false);
  assert.deepEqual([...findMistakes(PILLARS, sameRow)], [0, 3]);
});

test('3: two coins touching by a side or a corner are never solved', () => {
  for (const [name, coins] of [['corner', at(0, 1, 3, 2, 4)], ['side', [0, 1]]]) {
    assert.equal(isSolved(STRIPES, coins), false, name);
    assert.ok(findMistakes(STRIPES, coins).size > 0, name);
  }
  // Patches, rows and columns all differ here, so only touching is left.
  assert.deepEqual([...findMistakes(STRIPES, [0, 6])], [0, 6]);
  assert.deepEqual([...findMistakes(STRIPES, [0, 7])], []);
});

test('4: of every way to put one coin in each row, only the answer is solved', () => {
  for (const { id, patches } of BOARDS.filter((one) => one.patches.length < 8)) {
    const size = patches.length;
    const [answer] = findAnswers(patches);
    let solved = 0;
    for (let n = 0; n < size ** size; n++) {
      const columns = Array.from({ length: size }, (_, row) => Math.floor(n / size ** row) % size);
      if (!isSolved(patches, at(...columns))) continue;
      solved++;
      assert.deepEqual(columns, answer, id);
    }
    assert.equal(solved, 1, id);
  }
});

test('4: a board with a coin missing or one too many is not solved', () => {
  assert.equal(isSolved(STRIPES, GOOD), true);
  assert.equal(isSolved(STRIPES, GOOD.slice(1)), false);
  assert.equal(isSolved(STRIPES, [...GOOD, 24]), false);
  assert.equal(isSolved(STRIPES, []), false);
});

test('14: a square goes empty, mark, coin, empty, and no other square changes', () => {
  const puzzle = new Puzzle(STRIPES);
  for (const state of ['mark', 'coin', 'empty', 'mark']) {
    assert.equal(puzzle.tap(7), state);
    assert.deepEqual(puzzle.squares.filter((_, index) => index !== 7), Array(24).fill('empty'));
  }
});

test('a solved board ignores taps until it is cleared, and marks do not matter', () => {
  const puzzle = new Puzzle(STRIPES);
  puzzle.tap(24);
  for (const coin of GOOD) { puzzle.tap(coin); puzzle.tap(coin); }
  assert.equal(puzzle.solved, true);
  assert.equal(puzzle.tap(24), null);
  assert.equal(puzzle.squares[24], 'mark');
  puzzle.clear();
  assert.equal(puzzle.solved, false);
  assert.equal(puzzle.tap(24), 'mark');
});

test('22: every coin in a clash is a mistake, not only the newest', () => {
  assert.deepEqual([...findMistakes(STRIPES, [0, 20, 7, 14])].sort((a, b) => a - b), [0, 20]);
  assert.deepEqual([...findMistakes(STRIPES, [0, 2, 4])], [0, 2, 4]);
});

test('21: each How to Play picture breaks its own rule and no other', () => {
  const [color, lines, touching] = TEXT.help.rules.map(({ patches, coins }) => {
    assert.equal(findMistakes(patches, coins).size, coins.length);
    const places = coins.map((index) => ({ row: Math.floor(index / 3), column: index % 3, patch: patches[Math.floor(index / 3)][index % 3] }));
    const pairs = places.flatMap((a, i) => places.slice(i + 1).map((b) => [a, b]));
    return {
      color: pairs.some(([a, b]) => a.patch === b.patch),
      row: pairs.some(([a, b]) => a.row === b.row),
      column: pairs.some(([a, b]) => a.column === b.column),
      touching: pairs.some(([a, b]) => Math.abs(a.row - b.row) < 2 && Math.abs(a.column - b.column) < 2),
    };
  });
  assert.deepEqual(color, { color: true, row: false, column: false, touching: false });
  assert.deepEqual(lines, { color: false, row: true, column: true, touching: false });
  assert.deepEqual(touching, { color: false, row: false, column: false, touching: true });
});

// --- Saving ---

beforeEach(() => {
  const kept = new Map();
  globalThis.localStorage = {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, value),
  };
});
const fresh = { current: BOARDS[0].id, squares: {}, solved: [], seenHelp: false, art: 'quilt', muted: false, volume: 1, reducedMotion: null };

test('36: what is stored comes back', () => {
  const squares = Array(25).fill('empty').with(3, 'coin').with(8, 'mark');
  const save = { current: BOARDS[2].id, squares: { [BOARDS[0].id]: squares }, solved: [BOARDS[1].id], seenHelp: true, art: 'twill', muted: true, volume: 0.5, reducedMotion: false };
  store(save);
  assert.deepEqual(loadSave(BOARDS), save);
});

test('38: damaged saves fall back to a fresh start, keeping the good parts', () => {
  for (const text of ['', '{', 'null', '7', '"x"', '[]', '{"squares":null,"solved":3,"current":{}}']) {
    localStorage.setItem(KEY, text);
    assert.deepEqual(loadSave(BOARDS), fresh, text);
  }
  const good = Array(36).fill('mark');
  localStorage.setItem(KEY, JSON.stringify({
    current: 'gone',
    squares: { [BOARDS[0].id]: ['coin'], [BOARDS[1].id]: good, [BOARDS[2].id]: Array(64).fill('dragon'), other: [] },
    solved: ['gone', BOARDS[1].id],
    seenHelp: 'yes',
    art: '../secret',
    muted: 1,
    volume: 40,
    reducedMotion: 'no',
  }));
  assert.deepEqual(loadSave(BOARDS), { ...fresh, squares: { [BOARDS[1].id]: good }, solved: [BOARDS[1].id] });
});

test('38: a browser that blocks saving does not stop the game', () => {
  const blocked = () => { throw new Error('blocked'); };
  globalThis.localStorage = { getItem: blocked, setItem: blocked };
  assert.deepEqual(loadSave(BOARDS), fresh);
  store(fresh);
});
