// Turns touch, mouse and keyboard into taps on squares.
const STEPS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

export function listen(board, onTap) {
  const pressed = new Map(); // finger or mouse to the square it went down on
  const squares = () => [...board.children];
  const squareAt = (event) => event.target.closest('.square');
  const isOver = (square, { clientX, clientY }) => {
    const { left, right, top, bottom } = square.getBoundingClientRect();
    return clientX >= left && clientX < right && clientY >= top && clientY < bottom;
  };

  // A tap counts when the finger lifts without ever leaving its square. The
  // square is found by position, because near a line the browser can name the
  // neighbor as the target.
  board.addEventListener('pointerdown', (event) => {
    const square = squares().find((one) => isOver(one, event));
    if (!square || event.button !== 0) return;
    square.setPointerCapture(event.pointerId);
    pressed.set(event.pointerId, square);
  });
  board.addEventListener('pointermove', (event) => {
    const square = pressed.get(event.pointerId);
    if (square && !isOver(square, event)) pressed.delete(event.pointerId);
  });
  board.addEventListener('pointercancel', (event) => pressed.delete(event.pointerId));
  board.addEventListener('pointerup', (event) => {
    const square = pressed.get(event.pointerId);
    pressed.delete(event.pointerId);
    if (square?.isConnected && isOver(square, event)) onTap(squares().indexOf(square));
  });

  // Enter, Space and screen readers click without a pointer.
  board.addEventListener('click', (event) => {
    const square = squareAt(event);
    if (square && event.detail === 0) onTap(squares().indexOf(square));
  });

  board.addEventListener('keydown', (event) => {
    if (event.repeat && event.key === 'Enter') event.preventDefault(); // holding it is one tap
    const step = STEPS[event.key];
    const square = squareAt(event);
    if (!step || !square) return;
    event.preventDefault();
    const all = squares();
    const size = Math.sqrt(all.length);
    const index = all.indexOf(square);
    const row = Math.floor(index / size) + step[0];
    const column = (index % size) + step[1];
    if (row >= 0 && column >= 0 && row < size && column < size) all[row * size + column].focus();
  });

  // Tab stops at the board once, on the last square used.
  board.addEventListener('focusin', (event) => {
    const square = squareAt(event);
    if (square) for (const one of squares()) one.tabIndex = one === square ? 0 : -1;
  });
  board.addEventListener('contextmenu', (event) => event.preventDefault());
}
