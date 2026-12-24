// Tries every way to place the coins and collects the answers.
// Shares no code with logic.js, so a mistake in one can't hide in the other.
// An answer lists the coin's column in each row.
export function findAnswers(patches, limit = Infinity) {
  const size = patches.length;
  const answers = [];
  const columns = [];
  const usedColumns = new Set();
  const usedPatches = new Set();

  const tryRow = (row) => {
    if (row === size) {
      answers.push([...columns]);
      return;
    }
    for (let column = 0; column < size && answers.length < limit; column++) {
      const patch = patches[row][column];
      const touches = row > 0 && Math.abs(columns[row - 1] - column) < 2;
      if (touches || usedColumns.has(column) || usedPatches.has(patch)) continue;
      columns.push(column);
      usedColumns.add(column);
      usedPatches.add(patch);
      tryRow(row + 1);
      columns.pop();
      usedColumns.delete(column);
      usedPatches.delete(patch);
    }
  };
  tryRow(0);
  return answers;
}
