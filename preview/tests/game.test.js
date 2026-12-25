// The rules, one board being played, and saving, without a browser. The numbers
// in the test names are the check numbers in the ticket's plan.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS } from '../data/boards.js';
import { TEXT } from '../data/text.js';
import { findMistakes } from '../src/rules.js';
import { Puzzle } from '../src/puzzle.js';
import { loadSave, store } from '../src/save.js';

const STRIPES = ['aaaaa', 'bbbbb', 'ccccc', 'ddddd', 'eeeee'];
const PILLARS = Array(5).fill('abcde');
const at = (...columns) => columns.map((column, row) => row * columns.length + column);
const GOOD = at(0, 2, 4, 1, 3);
const BOARD = { patches: STRIPES, coins: GOOD };
const wrongSquares = ({ patches, coins }) => [...Array(patches.length ** 2).keys()].filter((index) => !coins.includes(index));
const countSquares = ({ patches }) => patches.length ** 2;
const KEY = 'penny-patch-preview';

// Plays a board at random, clearing it now and then, and checks it after every tap.
function playAtRandom(board, taps, check) {
  let state = 15;
  const random = (below) => { state = (state * 48271) % 2147483647; return state % below; };
  const puzzle = new Puzzle(board);
  for (let i = 0; i < taps; i++) {
    // Half the taps go to a coin's spot, so boards fill up and get solved.
    puzzle.tap(random(2) ? board.coins[random(board.coins.length)] : random(puzzle.squares.length));
    check(puzzle);
    if (puzzle.solved || random(400) === 0) puzzle.clear();
  }
}

for (const board of BOARDS) {
  test(`1, 2, 3: however board ${board.id} is played, its coins never break a rule`, () => {
    const size = board.patches.length;
    let most = 0;
    playAtRandom(board, 20000, ({ squares }) => {
      const coins = [...squares.keys()].filter((index) => squares[index] === 'coin')
        .map((index) => ({ row: Math.floor(index / size), column: index % size }));
      most = Math.max(most, coins.length);
      for (const key of [({ row, column }) => board.patches[row][column], ({ row }) => row, ({ column }) => column]) {
        assert.equal(new Set(coins.map(key)).size, coins.length);
      }
      coins.forEach((a, i) => coins.slice(i + 1).forEach((b) => {
        assert.ok(Math.abs(a.row - b.row) > 1 || Math.abs(a.column - b.column) > 1);
      }));
    });
    assert.ok(most >= size - 1, `the board filled up: ${most}`);
  });

  test(`4: board ${board.id} is solved exactly when every spot has a coin, whatever is marked`, () => {
    let solved = 0;
    playAtRandom(board, 20000, (puzzle) => {
      const full = board.coins.every((index) => puzzle.squares[index] === 'coin');
      assert.equal(puzzle.solved, full);
      if (full) solved++;
    });
    assert.ok(solved > 0, 'it was solved along the way');
    for (const missing of board.coins) {
      for (const other of ['empty', 'mark']) {
        const squares = Array(countSquares(board)).fill(other);
        for (const index of board.coins) if (index !== missing) squares[index] = 'coin';
        assert.equal(new Puzzle(board, squares).solved, false, 'one coin short');
        assert.equal(new Puzzle(board, squares.with(missing, 'coin')).solved, true);
      }
    }
  });

  test(`50: on board ${board.id}, every wrong square refuses a coin and every spot takes one`, () => {
    for (let index = 0; index < countSquares(board); index++) {
      const puzzle = new Puzzle(board);
      const isSpot = board.coins.includes(index);
      assert.equal(puzzle.tap(index), 'mark');
      assert.equal(puzzle.tap(index), isSpot ? 'coin' : 'refused');
      assert.deepEqual(puzzle.squares, Array(countSquares(board)).fill('empty').with(index, isSpot ? 'coin' : 'mark'));
    }
  });
}

test('6: of every way to put one coin in each row, only the saved spots break no rule', () => {
  for (const { id, patches, coins } of BOARDS.filter((one) => one.patches.length < 8)) {
    const size = patches.length;
    const good = [];
    for (let n = 0; n < size ** size; n++) {
      const tried = at(...Array.from({ length: size }, (_, row) => Math.floor(n / size ** row) % size));
      if (findMistakes(patches, tried).size === 0) good.push(tried);
    }
    assert.deepEqual(good, [coins], id);
  }
});

test('14: a right square goes empty, mark, coin, empty, and no other square changes', () => {
  const puzzle = new Puzzle(BOARD);
  for (const state of ['mark', 'coin', 'empty', 'mark']) {
    assert.equal(puzzle.tap(GOOD[1]), state);
    assert.deepEqual(puzzle.squares, Array(25).fill('empty').with(GOOD[1], state));
  }
});

test('14, 22: a wrong square is marked, then refuses every tap and stays marked', () => {
  const [index] = wrongSquares(BOARD);
  const puzzle = new Puzzle(BOARD);
  assert.equal(puzzle.tap(index), 'mark');
  for (let i = 0; i < 9; i++) {
    assert.equal(puzzle.tap(index), 'refused');
    assert.deepEqual(puzzle.squares, Array(25).fill('empty').with(index, 'mark'));
  }
  puzzle.clear();
  assert.equal(puzzle.tap(index), 'mark');
});

test('54: a solved board ignores taps until it is cleared', () => {
  const [marked] = wrongSquares(BOARD);
  const puzzle = new Puzzle(BOARD);
  puzzle.tap(marked);
  for (const coin of GOOD) { puzzle.tap(coin); puzzle.tap(coin); }
  assert.equal(puzzle.solved, true);
  assert.equal(puzzle.tap(marked), null, 'not even a refusal');
  assert.equal(puzzle.tap(GOOD[0]), null);
  assert.equal(puzzle.squares[marked], 'mark');
  puzzle.clear();
  assert.equal(puzzle.solved, false);
  assert.equal(puzzle.tap(marked), 'mark');
});

// --- The rules themselves, which check the boards and the How to Play pictures ---

test('1: two coins in one color break a rule', () => {
  const patches = ['aaaaa', 'bbbba', 'ccccc', 'ddddd', 'eeeee'];
  const coins = at(1, 4, 2, 0, 3); // rows, columns and spacing are all fine
  assert.deepEqual([...findMistakes(STRIPES, coins)], []);
  assert.deepEqual([...findMistakes(patches, coins)], [1, 9]);
});

test('2: two coins in one row or one column break a rule', () => {
  assert.deepEqual([...findMistakes(STRIPES, at(0, 2, 4, 1, 4))], [14, 24]);
  assert.deepEqual([...findMistakes(PILLARS, [0, 3, 11, 19, 22])], [0, 3]);
});

test('3: two coins touching by a side or a corner break a rule', () => {
  assert.deepEqual([...findMistakes(STRIPES, [0, 1])], [0, 1]);
  // Patches, rows and columns all differ here, so only touching is left.
  assert.deepEqual([...findMistakes(STRIPES, [0, 6])], [0, 6]);
  assert.deepEqual([...findMistakes(STRIPES, [0, 7])], []);
});

test('every coin in a clash is a mistake, not only the newest', () => {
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
const fresh = { current: BOARDS[0].id, squares: {}, solved: [], seenHelp: false, art: 'pixel', muted: false, volume: 1, reducedMotion: null };

test('36: what is stored comes back', () => {
  const squares = Array(25).fill('empty').with(BOARDS[0].coins[1], 'coin').with(wrongSquares(BOARDS[0])[0], 'mark');
  const save = { current: BOARDS[2].id, squares: { [BOARDS[0].id]: squares }, solved: [BOARDS[1].id], seenHelp: true, art: 'toy', muted: true, volume: 0.5, reducedMotion: false };
  store(save);
  assert.deepEqual(loadSave(BOARDS), save);
});

test('36: in a save from the first preview, wrong coins become marks, an old look becomes Pixel and everything else stays', () => {
  const [board, , last] = BOARDS;
  const [first, second, third] = wrongSquares(board);
  const old = {
    current: last.id,
    squares: { [board.id]: Array(25).fill('empty').with(first, 'coin').with(second, 'coin').with(third, 'mark').with(board.coins[0], 'coin').with(board.coins[1], 'mark') },
    solved: [BOARDS[1].id], seenHelp: true, muted: true, volume: 0.25, reducedMotion: true,
  };
  for (const art of ['quilt', 'felt', 'twill']) {
    localStorage.setItem(KEY, JSON.stringify({ ...old, art }));
    const save = loadSave(BOARDS);
    assert.deepEqual(save, { ...old, art: 'pixel', squares: { [board.id]: old.squares[board.id].with(first, 'mark').with(second, 'mark') } });
    store(save);
    assert.deepEqual(loadSave(BOARDS), save, 'converting it again changes nothing');
  }
});

test('36: an old board left with every right coin counts as solved, once', () => {
  for (const board of BOARDS) {
    const squares = Array(countSquares(board)).fill('empty');
    for (const index of board.coins) squares[index] = 'coin';
    squares[wrongSquares(board)[0]] = 'coin';
    for (const solved of [[], [board.id]]) {
      localStorage.setItem(KEY, JSON.stringify({ squares: { [board.id]: squares }, solved }));
      const save = loadSave(BOARDS);
      assert.deepEqual(save.solved, [board.id]);
      assert.equal(new Puzzle(board, save.squares[board.id]).solved, true);
    }
    localStorage.setItem(KEY, JSON.stringify({ squares: { [board.id]: squares.with(board.coins[0], 'mark') } }));
    assert.deepEqual(loadSave(BOARDS).solved, [], 'one coin short');
  }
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
