// Puts the game on the page.
import { BOARDS } from '../data/boards.js';
import { TEXT } from '../data/text.js';
import { ignoreDoubleTaps } from './double-tap.js';
import { listen } from './input.js';
import { artLoaded } from './look.js';
import { startPanel } from './panel.js';
import { Puzzle } from './puzzle.js';
import { loadSave, store } from './save.js';
import { startSettings } from './settings.js';
import { send } from './signals.js';
import { drawBoard, updateSquare } from './view.js';
import { findMistakes } from './rules.js';

const REFUSAL_TIME = 1000; // milliseconds
const SAY_WAIT = 50; // long enough for screen readers to notice that the line was empty

const $ = (selector) => document.querySelector(selector);
const board = $('#board');
const help = startPanel($('#help'));
const menu = startPanel($('#menu'));
const clearBoard = $('#clear-board');

const save = loadSave(BOARDS);
const puzzles = new Map(BOARDS.map((one) => [one.id, new Puzzle(one, save.squares[one.id])]));
let puzzle;
let squares;
let moment; // the latest update's, so an earlier one can't end it
let refusal; // the timer that ends the one showing
let speech; // the timer for the words about to be read out

function fillWords() {
  const words = {
    '#name': TEXT.name,
    '#how-to-play .long': TEXT.howToPlay,
    '#how-to-play .short': TEXT.howToPlayShort,
    '#open-menu': TEXT.menu,
    '#clear': TEXT.clear,
    '#next-board': TEXT.nextBoard,
    '#help h2': TEXT.help.title,
    '#help .intro': TEXT.help.intro,
    '#help .refusals': TEXT.help.refusals,
    '#help .keys': TEXT.help.keys,
    '#help .pictures': TEXT.help.pictures,
    '#help .more': TEXT.more,
    '#help .close': TEXT.help.close,
    '#menu-title': TEXT.settings.title,
    '#to-try h2': TEXT.toTry.title,
    '#menu .more': TEXT.more,
    '#menu .close': TEXT.settings.close,
    '#clear-board h2': TEXT.clearBoard.title,
    '#clear-board p': TEXT.clearBoard.detail,
    '#clear-board .yes': TEXT.clearBoard.yes,
    '#clear-board .no': TEXT.clearBoard.no,
  };
  document.title = TEXT.name;
  for (const [selector, text] of Object.entries(words)) $(selector).textContent = text;
  $('#how-to-play').setAttribute('aria-label', TEXT.howToPlay);
  $('#boards').setAttribute('aria-label', TEXT.pickBoard);
  $('#to-try ol').append(...TEXT.toTry.list.map((text) => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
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
  squares = drawBoard(board, puzzle.patches, 'button');
  squares.forEach((square, index) => { square.tabIndex = index === 0 ? 0 : -1; });
  board.setAttribute('aria-label', TEXT.boardSize(puzzle.patches.length));
  update();
}

// Shows the board as it stands. `placed` is the coin that has just landed.
function update({ placed, justSolved = false } = {}) {
  const { patches, solved } = puzzle;
  const size = patches.length;
  squares.forEach((square, index) => {
    const state = puzzle.squares[index];
    updateSquare(square, { state, justPlaced: index === placed });
    square.setAttribute('aria-label', TEXT.square({
      row: Math.floor(index / size) + 1, column: (index % size) + 1, patch: square.dataset.patch, state,
    }));
  });
  board.toggleAttribute('data-solved', solved);
  board.toggleAttribute('data-just-solved', justSolved);
  endRefusal();
  endMoment();
  $('#next-board').hidden = !solved || isLastBoard();
  say(justSolved ? usualMessage() : '');

  for (const button of $('#boards').children) {
    const { id, patches: { length } } = BOARDS.find((one) => one.id === button.dataset.board);
    const done = save.solved.includes(id);
    button.textContent = TEXT.boardSize(length);
    button.setAttribute('aria-label', done ? TEXT.boardSolved(length) : TEXT.boardSize(length));
    button.setAttribute('aria-pressed', id === save.current);
    button.toggleAttribute('data-solved', done);
  }
}

const isLastBoard = () => save.current === BOARDS.at(-1).id;

function usualMessage() {
  if (!puzzle.solved) return TEXT.goal;
  return isLastBoard() ? TEXT.allSolved : TEXT.solved;
}

// Shows for a moment that a square won't take a coin. Only one square shows it
// at a time, and trying the same one again starts it over.
function refuse(index) {
  endRefusal();
  squares[index].getBoundingClientRect(); // without this, the browser wouldn't restart the bump
  squares[index].toggleAttribute('data-refused', true);
  $('#message').textContent = TEXT.refused;
  say(TEXT.refused);
  refusal = setTimeout(endRefusal, REFUSAL_TIME);
}

function endRefusal() {
  clearTimeout(refusal);
  for (const square of squares) square.removeAttribute('data-refused');
  $('#message').textContent = usualMessage();
}

// Reads words out to screen readers. The line is emptied first, so that the
// same words are read again.
function say(words) {
  clearTimeout(speech);
  $('#status').textContent = '';
  if (words) speech = setTimeout(() => { $('#status').textContent = words; }, SAY_WAIT);
}

// Takes the "just" attributes off once their animations finish or are cut short.
// Left on, they would play again whenever the look or the motion setting changes.
async function endMoment() {
  const mine = {};
  moment = mine;
  await Promise.allSettled(board.getAnimations({ subtree: true }).map(({ finished }) => finished));
  if (moment !== mine) return; // another tap has started its own
  board.removeAttribute('data-just-solved');
  for (const square of squares) square.removeAttribute('data-just-placed');
}

function keep() {
  save.squares[save.current] = puzzle.squares;
  store(save);
}

function tap(index) {
  const state = puzzle.tap(index);
  if (!state) return;
  if (state === 'refused') {
    refuse(index);
    send('mistake');
    return;
  }
  const { solved } = puzzle;
  if (solved && !save.solved.includes(save.current)) save.solved.push(save.current);
  keep();
  update({ placed: state === 'coin' ? index : undefined, justSolved: solved });
  send(state === 'empty' ? 'clear' : state);
  if (solved) send('solved');
}

function openHelp() {
  help.open();
  save.seenHelp = true;
  store(save);
}

startSettings($('#settings'), save, () => store(save));
fillWords();
drawRules();
drawBoardButtons();
listen(board, tap);
ignoreDoubleTaps(document);

$('#how-to-play').addEventListener('click', openHelp);
$('#open-menu').addEventListener('click', menu.open);
$('#clear').addEventListener('click', () => clearBoard.showModal());
$('#clear-board .no').addEventListener('click', () => clearBoard.close());
$('#clear-board .yes').addEventListener('click', () => {
  clearBoard.close();
  puzzle.clear();
  keep();
  update();
  send('clear');
});
$('#next-board').addEventListener('click', () => {
  openBoard(BOARDS[BOARDS.findIndex(({ id }) => id === save.current) + 1].id);
  squares[0].focus(); // the button is gone, so keyboard players carry on here
});

openBoard(save.current);
await artLoaded();
$('#game').hidden = false;
if (!save.seenHelp) openHelp();
