// The rules, one board being played, and saving, without a browser. The numbers
// in the test names are the check numbers in the ticket's plan.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS } from '../data/boards.js';
import { TEXT } from '../data/text.js';
import { findMistakes } from '../src/rules.js';
import { Puzzle } from '../src/puzzle.js';
import { keepBoard, loadSave, store } from '../src/save.js';

const STRIPES = ['aaaaa', 'bbbbb', 'ccccc', 'ddddd', 'eeeee'];
const PILLARS = Array(5).fill('abcde');
const at = (...columns) => columns.map((column, row) => row * columns.length + column);
const GOOD = at(0, 2, 4, 1, 3);
const BOARD = { patches: STRIPES, coins: GOOD };
const wrongSquares = ({ patches, coins }) => [...Array(patches.length ** 2).keys()].filter((index) => !coins.includes(index));
const countSquares = ({ patches }) => patches.length ** 2;
const KEY = 'penny-patch';

// Plays a board at random, starting over when it's solved or out of tries, and
// checks it after every tap.
function playAtRandom(board, taps, check) {
  let state = 15;
  const random = (below) => { state = (state * 48271) % 2147483647; return state % below; };
  const pick = (all) => all[random(all.length)];
  const puzzle = new Puzzle(board);
  let restarts = 0;
  for (let i = 0; i < taps; i++) {
    // Most taps go to a spot that needs its coin, so boards fill up and get solved.
    const kind = random(10);
    if (kind === 0) puzzle.erase(random(puzzle.squares.length));
    else if (kind < 3) {
      const index = random(puzzle.squares.length);
      puzzle.tap(index);
      check(puzzle);
      puzzle.tap(index);
    } else puzzle.tap(pick(board.coins.filter((index) => puzzle.squares[index] !== 'coin')));
    check(puzzle);
    if (puzzle.isOut) restarts++;
    if (puzzle.solved || puzzle.isOut) puzzle.clear();
  }
  assert.ok(restarts > 0, 'it ran out of tries along the way');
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

test('58: only the first try on each wrong square costs a try', () => {
  const [first, second] = wrongSquares(BOARD);
  const puzzle = new Puzzle(BOARD);
  const free = (run) => { const before = puzzle.tries; run(); assert.equal(puzzle.tries, before); };
  assert.equal(puzzle.tries, 3);
  free(() => { puzzle.tap(first); puzzle.erase(first); puzzle.tap(first); }); // marking and erasing
  free(() => { for (let i = 0; i < 3; i++) puzzle.tap(GOOD[0]); }); // a coin put down and taken off
  puzzle.tap(first);
  assert.equal(puzzle.tries, 2);
  free(() => { puzzle.tap(first); puzzle.erase(first); puzzle.tap(first); puzzle.tap(first); });
  puzzle.tap(second);
  puzzle.tap(second);
  assert.equal(puzzle.tries, 1);
  puzzle.clear();
  assert.equal(puzzle.tries, 3);
  puzzle.tap(first);
  puzzle.tap(first);
  assert.equal(puzzle.tries, 2, 'after Clear no square counts as tried');
});

test('61: after the third wrong try nothing works until the board is cleared', () => {
  const puzzle = new Puzzle(BOARD);
  for (const index of wrongSquares(BOARD).slice(0, 3)) {
    assert.equal(puzzle.isOut, false);
    puzzle.tap(index);
    assert.equal(puzzle.tap(index), 'refused');
  }
  assert.equal(puzzle.isOut, true);
  const before = [...puzzle.squares];
  for (let index = 0; index < 25; index++) {
    assert.equal(puzzle.tap(index), null);
    assert.equal(puzzle.erase(index), null);
  }
  assert.deepEqual(puzzle.squares, before);
  puzzle.clear();
  assert.deepEqual([puzzle.squares, puzzle.tries, puzzle.tap(0)], [Array(25).fill('mark', 0, 1).fill('empty', 1), 3, 'mark']);
});

test('63: erasing empties a mark or a coin, and does nothing to an empty square or a solved board', () => {
  const [index] = wrongSquares(BOARD);
  const puzzle = new Puzzle(BOARD);
  assert.equal(puzzle.erase(index), null);
  puzzle.tap(index);
  puzzle.tap(GOOD[0]);
  puzzle.tap(GOOD[0]);
  assert.equal(puzzle.erase(index), 'empty');
  assert.equal(puzzle.erase(GOOD[0]), 'empty');
  assert.deepEqual([puzzle.squares, puzzle.tries], [Array(25).fill('empty'), 3]);
  for (const coin of GOOD) { puzzle.tap(coin); puzzle.tap(coin); }
  assert.equal(puzzle.erase(GOOD[0]), null);
  assert.equal(puzzle.solved, true);
});

for (const board of BOARDS) {
  test(`66: double-tapping every square of board ${board.id} in order runs out of tries`, () => {
    const puzzle = new Puzzle(board);
    for (let index = 0; index < countSquares(board) && !puzzle.isOut; index++) { puzzle.tap(index); puzzle.tap(index); }
    assert.equal(puzzle.isOut, true);
    assert.equal(puzzle.solved, false);
  });
}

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
const fresh = { current: null, squares: {}, tried: {}, solved: [], seenHelp: false, muted: false, volume: 1, reducedMotion: null };

test('36: what is stored comes back', () => {
  const [first, second] = wrongSquares(BOARDS[0]);
  const squares = Array(25).fill('empty').with(BOARDS[0].coins[1], 'coin').with(first, 'mark');
  const save = {
    current: BOARDS[2].id, squares: { [BOARDS[0].id]: squares }, tried: { [BOARDS[0].id]: [first, second] }, solved: [BOARDS[1].id],
    seenHelp: true, muted: true, volume: 0.5, reducedMotion: false,
  };
  store(save);
  assert.deepEqual(loadSave(BOARDS), save);
});

test('36, 62: a started board is kept, and an empty one or one out of tries is not', () => {
  const [board] = BOARDS;
  const [first, second, third] = wrongSquares(board);
  const save = structuredClone(fresh);
  const puzzle = new Puzzle(board);
  const kept = () => { keepBoard(save, board.id, puzzle); return [save.squares[board.id], save.tried[board.id]]; };
  assert.deepEqual(kept(), [undefined, undefined]);
  puzzle.tap(first);
  assert.deepEqual(kept(), [Array(25).fill('empty').with(first, 'mark'), undefined]);
  puzzle.tap(first);
  puzzle.erase(first);
  assert.deepEqual(kept(), [Array(25).fill('empty'), [first]], 'a used try is enough');
  for (const index of [second, third]) { puzzle.tap(index); puzzle.tap(index); }
  assert.equal(puzzle.isOut, true);
  assert.deepEqual(kept(), [undefined, undefined], 'saved as started over at once');
  assert.deepEqual(save, fresh);
});

test('36: a board saved with every right coin counts as solved, once', () => {
  for (const board of BOARDS) {
    const squares = Array(countSquares(board)).fill('empty');
    for (const index of board.coins) squares[index] = 'coin';
    for (const solved of [[], [board.id]]) {
      localStorage.setItem(KEY, JSON.stringify({ squares: { [board.id]: squares }, solved }));
      assert.deepEqual(loadSave(BOARDS).solved, [board.id]);
    }
    localStorage.setItem(KEY, JSON.stringify({ squares: { [board.id]: squares.with(board.coins[0], 'mark') } }));
    assert.deepEqual(loadSave(BOARDS).solved, [], 'one coin short');
  }
});

test('38: a damaged board opens empty with three tries, and damaged tries go back to three', () => {
  const [board] = BOARDS;
  const [first, second, third] = wrongSquares(board);
  const good = Array(25).fill('empty').with(first, 'mark').with(board.coins[0], 'coin');
  const load = (squares, tried) => {
    localStorage.setItem(KEY, JSON.stringify({ squares: { [board.id]: squares }, tried: { [board.id]: tried } }));
    const save = loadSave(BOARDS);
    return [save.squares[board.id], save.tried[board.id]];
  };
  assert.deepEqual(load(good, [first, second]), [good, [first, second]]);
  for (const squares of [good.slice(1), [...good, 'empty'], good.with(4, 'dragon'), good.with(second, 'coin'), 'coin', null, undefined]) {
    assert.deepEqual(load(squares, [first]), [undefined, undefined], JSON.stringify(squares));
  }
  for (const tried of [[first, second, third], [first, first], [board.coins[0]], [-1], [25], [1.5], [String(first)], [null], { 0: first, length: 1 }, 2, 'x', null, undefined]) {
    assert.deepEqual(load(good, tried), [good, undefined], JSON.stringify(tried));
  }
});

test('38: damaged saves fall back to a fresh start, keeping the good parts', () => {
  for (const text of ['', '{', 'null', '7', '"x"', '[]', '{"squares":null,"tried":null,"solved":3,"current":{}}', '{"squares":5,"tried":"x"}']) {
    localStorage.setItem(KEY, text);
    assert.deepEqual(loadSave(BOARDS), fresh, text);
  }
  const good = Array(countSquares(BOARDS[1])).fill('mark');
  localStorage.setItem(KEY, JSON.stringify({
    current: 'gone',
    squares: { [BOARDS[0].id]: ['coin'], [BOARDS[1].id]: good, [BOARDS[2].id]: Array(countSquares(BOARDS[2])).fill('dragon'), other: [] },
    tried: { other: [1] },
    solved: ['gone', BOARDS[1].id],
    seenHelp: 'yes',
    look: '../secret',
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
