// One board being played. Knows nothing about the page.
import { isSolved } from './rules.js';

const AFTER_TAP = { empty: 'mark', mark: 'coin', coin: 'empty' };
export const STATES = Object.keys(AFTER_TAP);
export const TRIES = 3; // how many wrong squares may be tried before the board starts over

export class Puzzle {
  // `board` is one of BOARDS. Its coins are the only squares that take one.
  // `tried` is the wrong squares already tried. Tries are always counted from
  // it, so the two can't disagree.
  constructor({ patches, coins }, squares, tried) {
    this.patches = patches;
    this.spots = coins;
    this.squares = squares ?? Array(patches.length ** 2).fill('empty');
    this.tried = tried ?? [];
  }

  get solved() {
    return isSolved(this.spots, this.squares);
  }

  get tries() {
    return TRIES - this.tried.length;
  }

  // Out of tries: nothing works until the board is cleared.
  get isOut() {
    return this.tries === 0;
  }

  // Whether there is anything on the board to save.
  get isStarted() {
    return !this.isOut && (this.tried.length > 0 || this.squares.some((state) => state !== 'empty'));
  }

  // Returns the square's new state, 'refused' if it won't take a coin and stays
  // marked, or null if the board is solved or out of tries. The first refusal on
  // each square costs a try.
  tap(index) {
    if (this.solved || this.isOut) return null;
    const next = AFTER_TAP[this.squares[index]];
    if (next === 'coin' && !this.spots.includes(index)) {
      if (!this.tried.includes(index)) this.tried.push(index);
      return 'refused';
    }
    this.squares[index] = next;
    return next;
  }

  // Empties a square without costing anything. Returns 'empty', or null if
  // nothing changed.
  erase(index) {
    if (this.solved || this.isOut || this.squares[index] === 'empty') return null;
    this.squares[index] = 'empty';
    return 'empty';
  }

  clear() {
    this.squares.fill('empty');
    this.tried = [];
  }
}
