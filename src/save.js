// What the browser remembers between visits. If it blocks saving, the game
// plays on with the same values in memory.
import { STATES, TRIES } from './puzzle.js';
import { isSolved } from './rules.js';

const KEY = 'penny-patch';
export const VOLUMES = [0.25, 0.5, 0.75, 1];

const isWhole = (squares, { patches, coins }) => Array.isArray(squares) && squares.length === patches.length ** 2
  && squares.every((state, index) => STATES.includes(state) && (state !== 'coin' || coins.includes(index)));

// The last wrong try is never saved: the board is saved as started over instead.
const areTried = (tried, { patches, coins }) => Array.isArray(tried) && tried.length < TRIES
  && new Set(tried).size === tried.length
  && tried.every((index) => Number.isInteger(index) && index >= 0 && index < patches.length ** 2 && !coins.includes(index));

// Returns the saved values, with anything missing or damaged left at its default.
export function loadSave(boards) {
  const save = {
    current: null, // id of the last board opened
    squares: {}, // each started board's squares, by board id
    tried: {}, // the wrong squares already tried on each, if any
    solved: [], // ids of boards solved at least once
    seenHelp: false,
    muted: false,
    volume: 1,
    reducedMotion: null, // null follows the device
  };
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(KEY));
  } catch { /* blocked or unreadable: start fresh */ }
  if (!stored || typeof stored !== 'object') return save;

  for (const board of boards) {
    const { id, coins } = board;
    const squares = stored.squares?.[id];
    const tried = stored.tried?.[id];
    if (stored.current === id) save.current = id;
    if (Array.isArray(stored.solved) && stored.solved.includes(id)) save.solved.push(id);
    if (!isWhole(squares, board)) continue;
    save.squares[id] = squares;
    if (areTried(tried, board) && tried.length) save.tried[id] = tried;
    if (isSolved(coins, squares) && !save.solved.includes(id)) save.solved.push(id);
  }
  save.seenHelp = stored.seenHelp === true;
  save.muted = stored.muted === true;
  if (VOLUMES.includes(stored.volume)) save.volume = stored.volume;
  if (typeof stored.reducedMotion === 'boolean') save.reducedMotion = stored.reducedMotion;
  return save;
}

// Puts one board's progress into the save. A board with nothing on it, or out of
// tries, is left out, so it opens empty with every try.
export function keepBoard(save, id, puzzle) {
  delete save.squares[id];
  delete save.tried[id];
  if (!puzzle.isStarted) return;
  save.squares[id] = [...puzzle.squares];
  if (puzzle.tried.length) save.tried[id] = [...puzzle.tried];
}

export function store(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch { /* the game works without it */ }
}
