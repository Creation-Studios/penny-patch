// Puts the game on the page.
import { BOARDS } from '../data/boards.js';
import { TEXT } from '../data/text.js';
import { ignoreDoubleTaps, watchPresses } from './double-tap.js';
import { listen } from './input.js';
import { loadArt } from './look.js';
import { startPanel } from './panel.js';
import { Puzzle } from './puzzle.js';
import { findMistakes } from './rules.js';
import { keepBoard, loadSave, store } from './save.js';
import { startSettings } from './settings.js';
import { send } from './signals.js';
import { drawBoard, drawList, updateSquare, updateTries } from './view.js';

// The page where players choose a game. The Games button opens it.
const GAMES_HUB = 'https://creation-studios.github.io/';

const REFUSAL_TIME = 1000; // milliseconds
const PANEL_WAIT = 500; // Start Again ignores presses that began before this
const SAY_WAIT = 50; // long enough for screen readers to notice that the line was empty

const $ = (selector) => document.querySelector(selector);
const list = $('#list');
const game = $('#game');
const board = $('#board');
const erase = $('#erase');
const clearBoard = $('#clear-board');
const outOfTries = $('#out-of-tries');
const help = startPanel($('#help'));
const menu = startPanel($('#menu'));

const save = loadSave(BOARDS);
const puzzles = BOARDS.map((one) => new Puzzle(one, save.squares[one.id]?.slice(), save.tried[one.id]?.slice()));
const presses = watchPresses(document);

// The open board, counted from 0, and what is on it.
let open;
let puzzle;
let squares;
let erasing = false;

let moment; // the latest update's, so an earlier one can't end it
let refusing = false; // whether a refusal is showing
let refusal; // the timer that ends it
let lastRefused; // the square that used up the last try
let panelOpened; // when "Out of tries" opened
let speech; // the timer for the words about to be read out

const sizeOf = (index) => BOARDS[index].patches.length;
const isLastBoard = () => open === BOARDS.length - 1;

function fillWords() {
  const words = {
    '#list h1': TEXT.name,
    '.how-to-play .long': TEXT.howToPlay,
    '.how-to-play .short': TEXT.howToPlayShort,
    '.open-menu': TEXT.menu,
    '.games': TEXT.games,
    '#open-list': TEXT.boards,
    '#tries .words': TEXT.tries,
    '#erase': TEXT.erase,
    '#clear': TEXT.clear,
    '#next-board': TEXT.nextBoard,
    '#help h2': TEXT.help.title,
    '#help .intro': TEXT.help.intro,
    '#help .refusals': TEXT.help.refusals,
    '#help .restart': TEXT.help.restart,
    '#help .erasing': TEXT.help.erasing,
    '#help .keys': TEXT.help.keys,
    '#help .pictures': TEXT.help.pictures,
    '#help .more': TEXT.more,
    '#help .close': TEXT.help.close,
    '#menu h2': TEXT.settings.title,
    '#menu .more': TEXT.more,
    '#menu .close': TEXT.settings.close,
    '#clear-board h2': TEXT.clearBoard.title,
    '#clear-board p': TEXT.clearBoard.detail,
    '#clear-board .yes': TEXT.clearBoard.yes,
    '#clear-board .no': TEXT.clearBoard.no,
    '#out-of-tries h2': TEXT.outOfTries.title,
    '#out-of-tries p': TEXT.outOfTries.detail,
    '#out-of-tries .start-again': TEXT.outOfTries.startAgain,
  };
  document.title = TEXT.name;
  for (const [selector, text] of Object.entries(words)) {
    for (const one of document.querySelectorAll(selector)) one.textContent = text;
  }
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

// --- The two screens ---

// Moves the focus. Its ring shows only for the keyboard, because on a square it
// could look like a hint. Browsers that don't know `focusVisible` judge for themselves.
const focusOn = (one) => one.focus({ focusVisible: presses.isKey() });

const listButtons = drawList(list, BOARDS, TEXT.boardSize);

// The board that Continue opens, or undefined: the last one played if it's
// unfinished, or else the first unfinished one.
function boardToContinue() {
  const unfinished = [...puzzles.keys()].filter((index) => puzzles[index].isStarted && !puzzles[index].solved);
  return unfinished.find((index) => BOARDS[index].id === save.current) ?? unfinished[0];
}

function showList() {
  listButtons.forEach((button, index) => {
    const solved = save.solved.includes(BOARDS[index].id);
    button.toggleAttribute('data-solved', solved);
    button.setAttribute('aria-label', TEXT.boardInList({ number: index + 1, size: sizeOf(index), solved }));
  });
  const next = boardToContinue();
  $('#continue').hidden = next === undefined;
  if (next !== undefined) $('#continue').textContent = TEXT.continueBoard(next + 1);
  game.hidden = true;
  list.hidden = false;
}

function leaveBoard() {
  if (puzzle.isOut) puzzle.clear(); // it's already saved that way
  erasing = false;
  endRefusal();
  say('');
  showList();
  listButtons[open].scrollIntoView({ block: 'center', behavior: 'instant' });
  focusOn(listButtons[open]);
}

function openBoard(index) {
  open = index;
  puzzle = puzzles[index];
  save.current = BOARDS[index].id;
  store(save);
  $('#game h1').textContent = TEXT.boardName(index + 1);
  squares = drawBoard(board, puzzle.patches, 'button');
  squares.forEach((square, at) => { square.tabIndex = at === 0 ? 0 : -1; });
  erasing = false;
  update();
  list.hidden = true;
  game.hidden = false;
  scrollTo({ top: 0, behavior: 'instant' });
  focusOn(squares[0]);
}

// --- Showing the open board ---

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
  $('#next-board').hidden = !solved || isLastBoard();
  endRefusal();
  endMoment();
  say(justSolved ? message() : '');
}

// Shows everything that goes with the tries and Erase, so it always agrees.
function updateAround() {
  const { solved, tries } = puzzle;
  updateTries($('#tries'), tries, TEXT.triesLeft(tries));
  $('#tries').toggleAttribute('data-away', solved);
  erase.toggleAttribute('data-away', solved);
  erase.setAttribute('aria-pressed', erasing);
  board.setAttribute('aria-label', TEXT.openBoard({ number: open + 1, size: sizeOf(open), solved, tries }));
  $('#message').textContent = message();
}

function message() {
  if (puzzle.solved) return isLastBoard() ? TEXT.lastSolved : TEXT.solved;
  if (refusing || puzzle.isOut) return TEXT.refused(puzzle.tries);
  return erasing ? TEXT.erasing : TEXT.goal;
}

// Shows for a moment that a square won't take a coin. Only one square shows it
// at a time, and trying the same one again starts it over.
function refuse(index) {
  endRefusal();
  squares[index].getBoundingClientRect(); // without this, the browser wouldn't restart the bump
  squares[index].toggleAttribute('data-refused', true);
  refusing = true;
  updateAround();
  say(message());
  if (puzzle.isOut) lastRefused = index;
  refusal = setTimeout(puzzle.isOut ? openOutOfTries : endRefusal, REFUSAL_TIME);
}

function endRefusal() {
  clearTimeout(refusal);
  refusing = false;
  for (const square of squares) square.removeAttribute('data-refused');
  updateAround();
}

// Reads words out to screen readers. The line is emptied first, so that the
// same words are read again.
function say(words) {
  clearTimeout(speech);
  $('#status').textContent = '';
  if (words) speech = setTimeout(() => { $('#status').textContent = words; }, SAY_WAIT);
}

// Takes the "just" attributes off once their animations finish or are cut short.
// Left on, they would play again whenever the motion setting changes.
async function endMoment() {
  const mine = {};
  moment = mine;
  await Promise.allSettled(board.getAnimations({ subtree: true }).map(({ finished }) => finished));
  if (moment !== mine) return; // another tap has started its own
  board.removeAttribute('data-just-solved');
  for (const square of squares) square.removeAttribute('data-just-placed');
}

// --- Playing ---

function keep() {
  keepBoard(save, BOARDS[open].id, puzzle);
  store(save);
}

function tap(index) {
  const state = erasing ? puzzle.erase(index) : puzzle.tap(index);
  if (!state) return;
  const { solved } = puzzle;
  if (solved && !save.solved.includes(save.current)) save.solved.push(save.current);
  keep();
  if (state === 'refused') {
    refuse(index);
    send('mistake');
    return;
  }
  update({ placed: state === 'coin' ? index : undefined, justSolved: solved });
  send(state === 'empty' ? 'clear' : state);
  if (solved) send('solved');
}

function startOver() {
  puzzle.clear();
  keep();
  erasing = false;
  update();
  send('clear');
}

function openOutOfTries() {
  endRefusal(); // the message stays, because there are still no tries left
  panelOpened = performance.now();
  outOfTries.showModal();
}

function openHelp() {
  help.open();
  save.seenHelp = true;
  store(save);
}

// While the last refusal shows, only Boards and Games work.
const whenPlaying = (run) => () => { if (!puzzle?.isOut) run(); };

const loading = loadArt();
startSettings($('#settings'), save, () => store(save));
fillWords();
drawRules();
listen(board, tap);
ignoreDoubleTaps(document);

for (const one of document.querySelectorAll('.games')) {
  one.setAttribute('aria-label', TEXT.gamesName);
  one.addEventListener('click', () => location.assign(GAMES_HUB)); // every change is already saved
}
for (const one of document.querySelectorAll('.how-to-play')) one.addEventListener('click', whenPlaying(openHelp));
for (const one of document.querySelectorAll('.open-menu')) one.addEventListener('click', whenPlaying(menu.open));
listButtons.forEach((button, index) => button.addEventListener('click', () => openBoard(index)));
$('#continue').addEventListener('click', () => openBoard(boardToContinue()));
$('#open-list').addEventListener('click', leaveBoard);
$('#next-board').addEventListener('click', () => openBoard(open + 1));
erase.addEventListener('click', whenPlaying(() => {
  erasing = !erasing;
  endRefusal();
  say(erasing ? message() : '');
}));
$('#clear').addEventListener('click', whenPlaying(() => clearBoard.showModal()));
$('#clear-board .no').addEventListener('click', () => clearBoard.close());
$('#clear-board .yes').addEventListener('click', () => {
  clearBoard.close();
  startOver();
});
$('#out-of-tries .start-again').addEventListener('click', () => {
  if (presses.began() >= panelOpened + PANEL_WAIT) outOfTries.close();
});
outOfTries.addEventListener('close', () => { // by Start Again or Escape
  startOver();
  focusOn(squares[lastRefused]);
});

await loading;
showList();
if (!save.seenHelp) openHelp();
