// The rules. Squares are numbered row by row from the top left.

// Every coin that shares a row, column or patch with another, or touches one.
// Play never needs this, because wrong squares refuse coins. It's for the How to
// Play pictures and the tests.
export function findMistakes(patches, coins) {
  const size = patches.length;
  const placed = coins.map((index) => {
    const row = Math.floor(index / size);
    const column = index % size;
    return { index, row, column, patch: patches[row][column] };
  });
  const clash = (a, b) => a.row === b.row || a.column === b.column || a.patch === b.patch
    || (Math.abs(a.row - b.row) === 1 && Math.abs(a.column - b.column) === 1);
  return new Set(placed.filter((a) => placed.some((b) => a !== b && clash(a, b))).map(({ index }) => index));
}

// Whether every one of the board's coin spots has its coin.
export const isSolved = (spots, squares) => spots.every((index) => squares[index] === 'coin');
