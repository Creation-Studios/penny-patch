// What the browser remembers between visits. If it blocks saving, the game
// plays on with the same values in memory.
import { ART } from '../data/art.js';
import { STATES } from './puzzle.js';
import { isSolved } from './rules.js';

const KEY = 'penny-patch-preview'; // the full game shares this web address and has its own key
export const VOLUMES = [0.25, 0.5, 0.75, 1];

// Returns the saved values, with anything missing or damaged left at its default.
// The first preview let coins sit on wrong squares: those become marks.
export function loadSave(boards) {
  const save = {
    current: boards[0].id,
    squares: {}, // each started board's squares, by board id
    solved: [], // ids of boards solved at least once
    seenHelp: false,
    art: ART[0].id,
    muted: false,
    volume: 1,
    reducedMotion: null, // null follows the device
  };
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(KEY));
  } catch { /* blocked or unreadable: start fresh */ }
  if (!stored || typeof stored !== 'object') return save;

  for (const { id, patches, coins } of boards) {
    const squares = stored.squares?.[id];
    if (stored.current === id) save.current = id;
    if (Array.isArray(stored.solved) && stored.solved.includes(id)) save.solved.push(id);
    if (Array.isArray(squares) && squares.length === patches.length ** 2
      && squares.every((state) => STATES.includes(state))) {
      save.squares[id] = squares.map((state, index) => (state === 'coin' && !coins.includes(index) ? 'mark' : state));
      if (isSolved(coins, save.squares[id]) && !save.solved.includes(id)) save.solved.push(id);
    }
  }
  save.seenHelp = stored.seenHelp === true;
  if (ART.some(({ id }) => id === stored.art)) save.art = stored.art;
  save.muted = stored.muted === true;
  if (VOLUMES.includes(stored.volume)) save.volume = stored.volume;
  if (typeof stored.reducedMotion === 'boolean') save.reducedMotion = stored.reducedMotion;
  return save;
}

export function store(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch { /* the game works without it */ }
}
