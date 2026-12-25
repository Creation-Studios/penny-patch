// Makes boards. The same size and seed always give the same board.
import { findAnswers } from './exhaustive.js';
import { solveByLogic } from './logic.js';

const LETTERS = 'abcdefgh';
const REPAIRS = 60; // squares to try moving before starting a board afresh

// Returns { patches, coins, attempts }. Each patch is one letter, one string per
// row. The coins are square numbers, counted row by row from 0 at the top left.
export function makeBoard(size, seed) {
  const random = randomFrom(seed);
  for (let attempts = 1; ; attempts++) {
    const columns = placeCoins(size, random);
    const grid = growPatches(columns, random);
    if (!leaveOneAnswer(grid, columns, random)) continue;
    const patches = relabel(grid);
    if (!solveByLogic(patches).solved) continue;
    return { patches, coins: columns.map((column, row) => row * size + column), attempts };
  }
}

// The same for boards that match when rotated, mirrored or recolored.
export function shapeOf(patches) {
  const forms = [];
  let grid = patches.map((line) => [...line]);
  for (let turn = 0; turn < 4; turn++) {
    grid = grid[0].map((_, column) => grid.map((line) => line[column]).reverse());
    forms.push(relabel(grid).join('/'), relabel(grid.map((line) => [...line].reverse())).join('/'));
  }
  return forms.sort()[0];
}

// Letters in the order the patches appear, reading from the top left.
function relabel(grid) {
  const names = new Map();
  return grid.map((line) => line.map((patch) => {
    if (!names.has(patch)) names.set(patch, LETTERS[names.size]);
    return names.get(patch);
  }).join(''));
}

// A random answer: the coin's column in each row.
function placeCoins(size, random) {
  for (;;) {
    const columns = shuffle([...Array(size).keys()], random);
    if (columns.every((column, row) => row === 0 || Math.abs(column - columns[row - 1]) > 1)) return columns;
  }
}

// Starts a patch at each coin and grows them until the board is full.
function growPatches(coins, random) {
  const size = coins.length;
  const grid = coins.map((coin, row) => Array.from({ length: size }, (_, column) => (column === coin ? row : null)));
  for (let left = size * size - size; left > 0;) {
    const row = pickIndex(size, random);
    const column = pickIndex(size, random);
    if (grid[row][column] !== null) continue;
    const near = neighbors(size, row, column).map(([r, c]) => grid[r][c]).filter((patch) => patch !== null);
    if (near.length === 0) continue;
    grid[row][column] = near[pickIndex(near.length, random)];
    left--;
  }
  return grid;
}

// While there is a second answer, breaks it by giving one of its squares to
// the patch next door. Returns whether one answer is left.
function leaveOneAnswer(grid, coins, random) {
  for (let repair = 0; repair < REPAIRS; repair++) {
    const other = findAnswers(grid, 2).find((answer) => answer.some((column, row) => column !== coins[row]));
    if (!other) return true;
    const moves = other.flatMap((column, row) => {
      if (column === coins[row] || !staysWhole(grid, row, column)) return [];
      return neighbors(grid.length, row, column)
        .map(([r, c]) => grid[r][c])
        .filter((patch) => patch !== grid[row][column])
        .map((patch) => ({ row, column, patch }));
    });
    if (moves.length === 0) return false;
    const { row, column, patch } = moves[pickIndex(moves.length, random)];
    grid[row][column] = patch;
  }
  return false;
}

// Whether a square's patch is still one piece without that square.
function staysWhole(grid, row, column) {
  const patch = grid[row][column];
  const isRest = ([r, c]) => grid[r][c] === patch && !(r === row && c === column);
  const total = grid.flat().filter((one) => one === patch).length - 1;
  const queue = neighbors(grid.length, row, column).filter(isRest).slice(0, 1);
  const seen = new Set(queue.map(String));
  for (const [r, c] of queue) {
    for (const next of neighbors(grid.length, r, c)) {
      if (!isRest(next) || seen.has(String(next))) continue;
      seen.add(String(next));
      queue.push(next);
    }
  }
  return seen.size === total;
}

const neighbors = (size, row, column) => [[row - 1, column], [row + 1, column], [row, column - 1], [row, column + 1]]
  .filter(([r, c]) => r >= 0 && c >= 0 && r < size && c < size);

const pickIndex = (length, random) => Math.floor(random() * length);

function shuffle(items, random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = pickIndex(i + 1, random);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Mulberry32, a small public domain random number generator.
function randomFrom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
