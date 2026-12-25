// One board being played. Knows nothing about the page.
import { isSolved } from './rules.js';

const AFTER_TAP = { empty: 'mark', mark: 'coin', coin: 'empty' };
export const STATES = Object.keys(AFTER_TAP);

export class Puzzle {
  // `board` is one of BOARDS. Its coins are the only squares that take one.
  constructor({ patches, coins }, squares) {
    this.patches = patches;
    this.spots = coins;
    this.squares = squares ?? Array(patches.length ** 2).fill('empty');
  }

  get solved() {
    return isSolved(this.spots, this.squares);
  }

  // Returns the square's new state, 'refused' if it won't take a coin and stays
  // marked, or null if the board is already solved.
  tap(index) {
    if (this.solved) return null;
    const next = AFTER_TAP[this.squares[index]];
    if (next === 'coin' && !this.spots.includes(index)) return 'refused';
    this.squares[index] = next;
    return next;
  }

  clear() {
    this.squares.fill('empty');
  }
}
