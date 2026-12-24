// Puts the game on the page.
import { BOARDS } from '../data/boards.js';
import { TEXT } from '../data/text.js';
import { listen } from './input.js';
import { startLook } from './look.js';
import { Puzzle } from './puzzle.js';
import { loadSave, store } from './save.js';
import { MistakeWatch, send } from './signals.js';
import { drawBoard, updateSquare } from './view.js';
import { findMistakes } from './rules.js';

const $ = (selector) => document.querySelector(selector);
const board = $('#board');
const help = $('#help');
const clearBoard = $('#clear-board');

const save = loadSave(BOARDS);
const puzzles = new Map(BOARDS.map(({ id, patches }) => [id, new Puzzle(patches, save.squares[id])]));
const mistakeWatch = new MistakeWatch();
let puzzle;
let squares;

function fillWords() {
  const words = {
    '#name': TEXT.name,
    '#how-to-play': TEXT.howToPlay,
    '#clear': TEXT.clear,
    '#next-board': TEXT.nextBoard,
    '#help h2': TEXT.help.title,
    '#help .intro': TEXT.help.intro,
    '#help .keys': TEXT.help.keys,
    '#help .pictures': TEXT.help.pictures,
    '#help .close': TEXT.help.close,
    '#clear-board h2': TEXT.clearBoard.title,
    '#clear-board p': TEXT.clearBoard.detail,
    '#clear-board .yes': TEXT.clearBoard.yes,
    '#clear-board .no': TEXT.clearBoard.no,
  };
  document.title = TEXT.name;
  for (const [selector, text] of Object.entries(words)) $(selector).textContent = text;
  $('#boards').setAttribute('aria-label', TEXT.pickBoard);
}

function drawRules() {
  $('#help .rules').append(...TEXT.help.rules.map(({ text, picture, patches, coins }) => {
    const item = document.createElement('li');
    const image = document.createElement('div');
    image.setAttribute('role', 'img');
    image.setAttribute('aria-label', picture);
    const mistakes = findMistakes(patches, coins);
    drawBoard(image, patches, 'span').forEach((square, index) => {
      updateSquare(square, { state: coins.includes(index) ? 'coin' : 'empty', mistake: mistakes.has(index) });
    });
    const words = document.createElement('p');
    words.textContent = text;
    item.append(image, words);
    return item;
  }));
}

function drawBoardButtons() {
  $('#boards').append(...BOARDS.map(({ id }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.dataset.board = id;
    button.addEventListener('click', () => openBoard(id));
    return button;
  }));
}

function openBoard(id) {
  save.current = id;
  store(save);
  puzzle = puzzles.get(id);
  mistakeWatch.update();
  squares = drawBoard(board, puzzle.patches, 'button');
  squares.forEach((square, index) => { square.tabIndex = index === 0 ? 0 : -1; });
  board.setAttribute('aria-label', TEXT.boardSize(puzzle.patches.length));
  update();
}

// Shows the board as it stands. `placed` is the coin that has just landed.
function update({ placed, justSolved = false } = {}) {
  const { patches, mistakes, solved } = puzzle;
  const size = patches.length;
  squares.forEach((square, index) => {
    const state = puzzle.squares[index];
    const mistake = mistakes.has(index);
    updateSquare(square, { state, mistake, justPlaced: index === placed });
    square.setAttribute('aria-label', TEXT.square({
      row: Math.floor(index / size) + 1, column: (index % size) + 1, patch: square.dataset.patch, state, mistake,
    }));
  });
  board.toggleAttribute('data-solved', solved);
  board.toggleAttribute('data-just-solved', justSolved);

  const isLast = save.current === BOARDS.at(-1).id;
  $('#next-board').hidden = !solved || isLast;
  $('#message').textContent = solved ? (isLast ? TEXT.allSolved : TEXT.solved) : TEXT.goal;
  for (const button of $('#boards').children) {
    const { id, patches: { length } } = BOARDS.find((one) => one.id === button.dataset.board);
    const done = save.solved.includes(id);
    button.textContent = TEXT.boardSize(length);
    button.setAttribute('aria-label', done ? TEXT.boardSolved(length) : TEXT.boardSize(length));
    button.setAttribute('aria-pressed', id === save.current);
    button.toggleAttribute('data-solved', done);
  }
}

function keep() {
  save.squares[save.current] = puzzle.squares;
  store(save);
}

function tap(index) {
  const state = puzzle.tap(index);
  if (!state) return;
  const { mistakes, solved } = puzzle;
  if (solved && !save.solved.includes(save.current)) save.solved.push(save.current);
  keep();
  mistakeWatch.update(mistakes);
  if (state === 'coin') mistakeWatch.placed(index, mistakes);
  update({ placed: state === 'coin' ? index : undefined, justSolved: solved });
  send(state === 'empty' ? 'clear' : state);
  if (solved) send('solved');
}

function openHelp() {
  help.showModal();
  help.querySelector('.scroll').scrollTop = 0;
  save.seenHelp = true;
  store(save);
}

startLook();
fillWords();
drawRules();
drawBoardButtons();
listen(board, tap);

$('#how-to-play').addEventListener('click', openHelp);
$('#help .close').addEventListener('click', () => help.close());
$('#clear').addEventListener('click', () => clearBoard.showModal());
$('#clear-board .no').addEventListener('click', () => clearBoard.close());
$('#clear-board .yes').addEventListener('click', () => {
  clearBoard.close();
  puzzle.clear();
  keep();
  mistakeWatch.update();
  update();
  send('clear');
});
$('#next-board').addEventListener('click', () => {
  openBoard(BOARDS[BOARDS.findIndex(({ id }) => id === save.current) + 1].id);
  squares[0].focus(); // the button is gone, so keyboard players carry on here
});

openBoard(save.current);
if (!save.seenHelp) openHelp();
