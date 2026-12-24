// One board being played. Knows nothing about the page.
import { findMistakes, isSolved } from './rules.js';

const AFTER_TAP = { empty: 'mark', mark: 'coin', coin: 'empty' };
export const STATES = Object.keys(AFTER_TAP);

export class Puzzle {
  constructor(patches, squares) {
    this.patches = patches;
    this.squares = squares ?? Array(patches.length ** 2).fill('empty');
  }

  get coins() {
    return [...this.squares.keys()].filter((index) => this.squares[index] === 'coin');
  }

  get mistakes() {
    return findMistakes(this.patches, this.coins);
  }

  get solved() {
    return isSolved(this.patches, this.coins);
  }

  // Returns the square's new state, or null if the board is already solved.
  tap(index) {
    if (this.solved) return null;
    this.squares[index] = AFTER_TAP[this.squares[index]];
    return this.squares[index];
  }

  clear() {
    this.squares.fill('empty');
  }
}
