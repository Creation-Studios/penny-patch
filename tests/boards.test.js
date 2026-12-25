// The boards, the board maker and both solvers. The numbers in the test names
// are the check numbers in the ticket's plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { BOARDS } from '../data/boards.js';
import { findMistakes } from '../src/rules.js';
import { findAnswers } from '../tools/exhaustive.js';
import { solveByLogic } from '../tools/logic.js';
import { makeBoard, shapeOf } from '../tools/make.js';
import { boardsFile, buildBoards } from '../tools/build.js';

// Only two 4x4 placements keep coins apart: columns 1 3 0 2 and 2 0 3 1.
// Stripes allow both. Each changed square puts two coins of one in one patch.
const TWO = ['aaaa', 'bbbb', 'cccc', 'dddd'];
const ONE = ['aaaa', 'bbbb', 'cccd', 'dddd'];
const NONE = ['aaaa', 'bbba', 'cccd', 'dddd'];

const toSquares = (answer) => answer.map((column, row) => row * answer.length + column);

// Counts the separate pieces of each patch by flooding out from every square.
function piecesOf(patches) {
  const size = patches.length;
  const seen = new Set();
  const pieces = {};
  const flood = (row, column, patch) => {
    if (patches[row]?.[column] !== patch || seen.has(row * size + column)) return;
    seen.add(row * size + column);
    for (const [r, c] of [[row - 1, column], [row + 1, column], [row, column - 1], [row, column + 1]]) flood(r, c, patch);
  };
  patches.forEach((line, row) => [...line].forEach((patch, column) => {
    if (seen.has(row * size + column)) return;
    pieces[patch] = (pieces[patch] ?? 0) + 1;
    flood(row, column, patch);
  }));
  return pieces;
}

// What the boards are ordered by: size, hardest step, how often it's needed, seed.
const RANKS = BOARDS.map(({ id, patches }) => {
  const { hardest, uses } = solveByLogic(patches);
  return [patches.length, hardest, uses[hardest], Number(id.split('-')[1])];
});

test('10: there are 30 boards: six 5x5, eight 6x6, eight 7x7 and eight 8x8, each with its own id', () => {
  const counts = {};
  for (const { patches } of BOARDS) counts[patches.length] = (counts[patches.length] ?? 0) + 1;
  assert.deepEqual(counts, { 5: 6, 6: 8, 7: 8, 8: 8 });
  assert.equal(new Set(BOARDS.map(({ id }) => id)).size, 30);
});

test('11: the boards go by size, then hardest step, then how often it is needed, then seed', () => {
  for (let i = 1; i < RANKS.length; i++) {
    const [before, after] = [RANKS[i - 1], RANKS[i]];
    const differs = before.findIndex((value, part) => value !== after[part]);
    assert.ok(differs >= 0 && before[differs] < after[differs], `board ${i} (${before}) comes before board ${i + 1} (${after})`);
  }
});

test('11: every size starts with a board that needs step 2 at most and ends with one that needs step 5', () => {
  for (const size of [5, 6, 7, 8]) {
    const hardest = RANKS.filter((rank) => rank[0] === size).map((rank) => rank[1]);
    assert.deepEqual([hardest[0], hardest.at(-1)], [2, 5], `${size}x${size}`);
  }
});

for (const { id, patches, coins } of BOARDS) {
  test(`5: board ${id} is square, with one connected patch per row`, () => {
    for (const line of patches) assert.equal(line.length, patches.length);
    const pieces = piecesOf(patches);
    assert.equal(Object.keys(pieces).length, patches.length);
    assert.ok(Object.values(pieces).every((count) => count === 1), JSON.stringify(pieces));
  });

  test(`1, 2, 3: the saved spots of board ${id} follow all three rules`, () => {
    assert.equal(coins.length, patches.length);
    assert.ok(coins.every((index) => Number.isInteger(index) && index >= 0 && index < patches.length ** 2));
    assert.deepEqual([...findMistakes(patches, coins)], []);
  });

  test(`6: board ${id} has exactly one answer, the saved spots`, () => {
    assert.deepEqual(findAnswers(patches).map(toSquares), [coins]);
  });

  test(`7: board ${id} is finished by the five steps, which reach the saved spots`, () => {
    const logic = solveByLogic(patches);
    assert.equal(logic.solved, true);
    assert.deepEqual(logic.coins, coins);
  });
}

test('5: the patch check itself notices a patch in two pieces', () => {
  assert.deepEqual(piecesOf(['aab', 'cca', 'ccc']), { a: 2, b: 1, c: 1 });
});

test('8: the exhaustive solver counts 0, 1 and 2 answers on hand-made boards', () => {
  assert.deepEqual(findAnswers(NONE), []);
  assert.deepEqual(findAnswers(ONE), [[1, 3, 0, 2]]);
  assert.deepEqual(findAnswers(TWO), [[1, 3, 0, 2], [2, 0, 3, 1]]);
});

test('9: the logic solver finishes only the hand-made board with one answer', () => {
  assert.equal(solveByLogic(NONE).solved, false);
  assert.equal(solveByLogic(ONE).solved, true);
  assert.equal(solveByLogic(TWO).solved, false);
});

test('9: the logic solver never rules out a square that belongs to an answer', () => {
  // Every board made by changing one square of a good one to a patch next door.
  const boards = [TWO, ONE, NONE, ...BOARDS.map(({ patches }) => patches)];
  for (const size of [5, 6, 7]) {
    for (let seed = 1; seed <= 4; seed++) {
      const { patches } = makeBoard(size, seed);
      patches.forEach((line, row) => [...line].forEach((patch, column) => {
        const next = line[column + 1] ?? patches[row + 1]?.[column];
        if (!next || next === patch) return;
        boards.push(patches.with(row, line.slice(0, column) + next + line.slice(column + 1)));
      }));
    }
  }
  const counts = { none: 0, one: 0, more: 0 };
  for (const patches of boards) {
    const answers = findAnswers(patches);
    const logic = solveByLogic(patches);
    for (const answer of answers) {
      for (const square of toSquares(answer)) assert.ok(logic.open.includes(square), `${patches.join(' ')} lost ${square}`);
    }
    if (answers.length !== 1) assert.equal(logic.solved, false, patches.join(' '));
    counts[['none', 'one'][answers.length] ?? 'more']++;
  }
  assert.ok(counts.none > 10 && counts.one > 10 && counts.more > 10, `a fair mix: ${JSON.stringify(counts)}`);
});

test('12: no two boards match, even rotated, mirrored or recolored', () => {
  assert.equal(new Set(BOARDS.map(({ patches }) => shapeOf(patches))).size, BOARDS.length);
});

test('12: the match check sees through rotating, mirroring and recoloring', () => {
  const board = ['aab', 'cbb', 'ccc'];
  const same = {
    recolored: ['bba', 'caa', 'ccc'],
    mirrored: ['baa', 'bbc', 'ccc'],
    turned: ['cca', 'cba', 'cbb'],
    'turned and mirrored': ['acc', 'abc', 'bbc'],
  };
  for (const [name, patches] of Object.entries(same)) assert.equal(shapeOf(patches), shapeOf(board), name);
  assert.notEqual(shapeOf(['aab', 'cab', 'ccc']), shapeOf(board));
});

test('49: the same seed always makes the same board, and building again leaves boards.js as it is', async () => {
  assert.deepEqual(buildBoards(), BOARDS);
  assert.equal(await readFile(new URL('../data/boards.js', import.meta.url), 'utf8'), boardsFile());
  assert.notDeepEqual(makeBoard(6, 1).patches, makeBoard(6, 2).patches);
});

test('the board maker makes good boards at every size from 5x5 to 8x8', () => {
  for (const size of [5, 6, 7, 8]) {
    for (let seed = 101; seed <= 110; seed++) {
      const { patches, coins } = makeBoard(size, seed);
      assert.deepEqual(Object.values(piecesOf(patches)), Array(size).fill(1));
      assert.deepEqual(findAnswers(patches).map(toSquares), [coins]);
      assert.deepEqual(solveByLogic(patches).coins, coins);
    }
  }
});
