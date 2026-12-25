// Draws the list of boards, a board of squares (for play and for the How to Play
// pictures) and the tries. The look comes only from the stylesheets, which read
// these from the page:
//   #list         the screen with the list of boards
//   .numbers      the buttons for one size, under its <h2>
//   .number       a board in the list, data-solved
//   #tries        data-away (on a solved board: hidden, but its space stays)
//   .try          one of the three tries, data-used
//   #erase        aria-pressed="true|false", data-away (as above)
//   #out-of-tries the panel after the third wrong try
//   .board        --size (squares per side), data-solved, data-just-solved
//   .square       data-patch="a" to "h", data-edges (sides where the patch ends),
//                 data-state="empty|mark|coin", data-mistake, data-just-placed
//                 data-refused (for one second, on a wrong square that was tried)
//   .piece        inside each square, for drawing the mark or the coin
//   .sign         on top of the piece, for drawing the refusal sign

// Fills `box` with a group for each board size. Returns the boards' buttons, in
// order. `nameSize` turns 5 into the words for a 5x5.
export function drawList(box, boards, nameSize) {
  const groups = new Map();
  const buttons = boards.map(({ patches: { length: size } }, index) => {
    if (!groups.has(size)) {
      const title = document.createElement('h2');
      title.id = `size-${size}`;
      title.textContent = nameSize(size);
      const group = document.createElement('div');
      group.className = 'numbers';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', title.id);
      box.append(title, group);
      groups.set(size, group);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button number';
    button.textContent = index + 1;
    groups.get(size).append(button);
    return button;
  });
  return buttons;
}

export function drawBoard(board, patches, tag) {
  const size = patches.length;
  board.classList.add('board');
  board.style.setProperty('--size', size);
  const squares = patches.flatMap((line, row) => [...line].map((patch, column) => {
    const square = document.createElement(tag);
    if (tag === 'button') square.type = 'button';
    square.className = 'square';
    square.dataset.patch = patch;
    const sides = {
      top: patches[row - 1]?.[column], right: line[column + 1], bottom: patches[row + 1]?.[column], left: line[column - 1],
    };
    square.dataset.edges = Object.keys(sides).filter((side) => sides[side] !== patch).join(' ');
    const piece = document.createElement('span');
    piece.className = 'piece';
    const sign = document.createElement('span');
    sign.className = 'sign';
    square.append(piece, sign);
    return square;
  }));
  board.replaceChildren(...squares);
  return squares;
}

export function updateSquare(square, { state, mistake = false, justPlaced = false }) {
  square.dataset.state = state;
  square.toggleAttribute('data-mistake', mistake);
  square.toggleAttribute('data-just-placed', justPlaced);
}

// Shows how many tries are left. The last ones in the row are used up first.
export function updateTries(box, left, words) {
  box.querySelectorAll('.try').forEach((one, index) => one.toggleAttribute('data-used', index >= left));
  box.setAttribute('aria-label', words);
}
