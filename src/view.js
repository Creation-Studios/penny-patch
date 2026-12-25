// Draws a board of squares, for play and for the How to Play pictures. The look
// comes only from the stylesheets, which read these from the page:
//   .board    --size (squares per side), data-solved, data-just-solved
//   .square   data-patch="a" to "h", data-edges (sides where the patch ends),
//             data-state="empty|mark|coin", data-mistake, data-just-placed
//             data-refused (for one second, on a wrong square that was tried)
//   .piece    inside each square, for drawing the mark or the coin
//   .sign     on top of the piece, for drawing the refusal sign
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
