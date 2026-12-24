// Solves a board the way a careful player would, using only these five steps.
// It never guesses: when no step helps, it stops.
//   1. A coin rules out its row, column, patch and the eight squares around it.
//   2. If a row, column or patch has one open square left, the coin goes there.
//   3. If a patch's open squares all sit in one row or column, the rest of that
//      row or column is ruled out. The reverse also holds.
//   4. A square is ruled out if a coin there would leave some row, column or
//      patch with no open square.
//   5. If two or three patches fit within the same number of rows or columns,
//      other patches are ruled out there. The reverse also holds.
// It always takes the easiest step that helps. Squares are numbered row by row.
export function solveByLogic(patches) {
  const size = patches.length;
  const squares = patches.flatMap((line, row) => [...line].map((patch, column) => ({ row, column, patch })));
  const open = new Set(squares.keys());
  const coins = [];
  const uses = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; // how often each step helped

  // Each group needs exactly one coin.
  const groupsBy = (key) => {
    const groups = new Map();
    squares.forEach((square, index) => {
      if (!groups.has(square[key])) groups.set(square[key], []);
      groups.get(square[key]).push(index);
    });
    return [...groups.values()];
  };
  const kinds = { row: groupsBy('row'), column: groupsBy('column'), patch: groupsBy('patch') };
  const allGroups = Object.values(kinds).flat();

  const conflicts = squares.map((a, i) => new Set([...squares.keys()].filter((j) => {
    const b = squares[j];
    return i !== j && (a.row === b.row || a.column === b.column || a.patch === b.patch
      || (Math.abs(a.row - b.row) < 2 && Math.abs(a.column - b.column) < 2));
  })));

  const waiting = (groups) => groups.filter((group) => !group.some((index) => coins.includes(index)));
  const openIn = (group) => group.filter((index) => open.has(index));
  const ruleOut = (indexes) => {
    const before = open.size;
    indexes.forEach((index) => open.delete(index));
    return open.size < before;
  };

  const stepOne = () => coins.some((coin) => ruleOut([...conflicts[coin]]));

  const stepTwo = () => {
    const group = waiting(allGroups).find((one) => openIn(one).length === 1);
    if (!group) return false;
    coins.push(openIn(group)[0]);
    return true;
  };

  // Where `count` groups of one kind only reach `count` groups of the other
  // kind, those take all the coins there, so everything else there goes.
  const confine = (count) => {
    for (const line of ['row', 'column']) {
      for (const [from, to] of [['patch', line], [line, 'patch']]) {
        for (const chosen of combinations(waiting(kinds[from]), count)) {
          const inside = chosen.flatMap(openIn);
          const reached = new Set(inside.map((index) => squares[index][to]));
          if (reached.size !== count) continue;
          const others = [...open].filter((index) => reached.has(squares[index][to]) && !inside.includes(index));
          if (ruleOut(others)) return true;
        }
      }
    }
    return false;
  };

  const stepFour = () => {
    const groups = waiting(allGroups);
    const bad = [...open].filter((index) => !coins.includes(index)).find((index) => groups.some((group) => (
      !group.includes(index) && openIn(group).every((other) => conflicts[index].has(other))
    )));
    return bad !== undefined && ruleOut([bad]);
  };

  const steps = [stepOne, stepTwo, () => confine(1), stepFour, () => confine(2) || confine(3)];
  const stuck = () => waiting(allGroups).some((group) => openIn(group).length === 0);

  while (!stuck()) {
    const used = steps.findIndex((step) => step());
    if (used < 0) break;
    uses[used + 1]++;
  }

  return {
    solved: coins.length === size && !stuck(),
    coins: [...coins].sort((a, b) => a - b),
    open: [...open], // squares not ruled out, coins included
    uses,
    hardest: Math.max(0, ...Object.keys(uses).filter((step) => uses[step] > 0).map(Number)),
  };
}

function combinations(items, count, start = 0) {
  if (count === 0) return [[]];
  const found = [];
  for (let i = start; i <= items.length - count; i++) {
    for (const rest of combinations(items, count - 1, i + 1)) found.push([items[i], ...rest]);
  }
  return found;
}
