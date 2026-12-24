// The rules. They read only the patches and the coins on the board, never an answer.
// Squares are numbered row by row from the top left.

// Every coin that shares a row, column or patch with another, or touches one.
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

// With one coin for every row and no clashes, each row, column and patch has
// exactly one coin.
export const isSolved = (patches, coins) => (
  coins.length === patches.length && findMistakes(patches, coins).size === 0
);
