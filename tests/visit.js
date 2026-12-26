// Opens the game in a real browser for the tests. Uses Chromium; set
// BROWSER=webkit to use WebKit.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { BOARDS } from '../data/boards.js';
import { findAnswers } from '../tools/exhaustive.js';
import { serve } from './serve.js';

const playwright = createRequire(import.meta.url)('playwright');
const browserType = playwright[process.env.BROWSER || 'chromium'];
export const isChromium = browserType.name() === 'chromium';
export const KEY = 'penny-patch';
export const HUB = 'https://creation-studios.github.io/'; // where the Games button goes

export const phone = (width, height) => ({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
export const PHONE = phone(390, 664);
export const COMPUTER = { viewport: { width: 1920, height: 1080 } };

export const ANSWERS = BOARDS.map(({ patches }) => (
  findAnswers(patches)[0].map((column, row) => row * patches.length + column)
));
// One board of each size, counted from 0 like every board number in the tests.
export const FIRST = [5, 6, 7, 8].map((size) => BOARDS.findIndex(({ patches }) => patches.length === size));
export const LAST = BOARDS.length - 1;

let browser;
let site;
before(async () => {
  site = await serve();
  // Phones allow no sound before a tap, so the tests don't either.
  browser = await browserType.launch(isChromium ? { args: ['--autoplay-policy=user-gesture-required'] } : {});
});
after(async () => {
  await browser?.close();
  site?.close();
});

// Opens the game, runs the test, and fails on any page error or request to
// another site. How to Play is closed and board 1 opened first, or another
// `board`. With `board: null` the test starts on the list of boards, and with
// `firstVisit` it starts with How to Play open over the list. With `hub`, it may
// open the games hub, where a small page stands in for the real one.
export function visit(name, options, run, { firstVisit = false, board = 0, setUp, hub = false } = {}) {
  test(name, async () => {
    const context = await browser.newContext(options);
    try {
      const problems = [];
      context.on('page', (page) => {
        page.on('pageerror', (error) => problems.push(error.message));
        page.on('console', (entry) => { if (entry.type() === 'error') problems.push(entry.text()); });
        page.on('request', (request) => {
          if (hub && request.url() === HUB) return;
          if (!request.url().startsWith(site.url) && !request.url().startsWith('data:')) problems.push(`outside request: ${request.url()}`);
        });
      });
      // Never the real hub, even if a test opens it by mistake.
      await context.route(HUB, (route) => route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">Games hub' }));
      await setUp?.(context);
      const open = async () => {
        const page = await context.newPage();
        await page.goto(site.url, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#list');
        return page;
      };
      const page = await open();
      if (!firstVisit) {
        if (await page.isVisible('#help')) await page.press('#help .close', 'Enter');
        if (board !== null) await openBoard(page, board);
      }
      await run(page, open);
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });
}

// These helpers use the keyboard, because the game ignores a quick second tap in
// the same place after a button.
export async function openBoard(page, number) {
  if (await page.isVisible('#game')) await page.press('#open-list', 'Enter');
  await page.press(`.number >> nth=${number}`, 'Enter');
}
export async function clear(page) {
  await page.press('#clear', 'Enter');
  await page.press('#clear-board .yes', 'Enter');
}

export const square = (index) => `#board .square >> nth=${index}`;
export const states = (page) => page.$$eval('#board .square', (all) => all.map((one) => one.dataset.state));
export const empty = (number) => Array(BOARDS[number].patches.length ** 2).fill('empty');
export const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
export const isSolved = (page) => page.$eval('#board', (board) => 'solved' in board.dataset);
export const coin = async (page, index) => { await page.click(square(index)); await page.click(square(index)); };
export const right = (number) => ANSWERS[number]; // a board's coin spots
export const wrong = (number) => [...empty(number).keys()].filter((index) => !ANSWERS[number].includes(index));
// The squares showing a refusal: none, or the one just tried.
export const refused = (page) => page.$$eval('#board .square', (all) => all.flatMap((one, index) => ('refused' in one.dataset ? [index] : [])));
export const refuse = async (page, index) => { await coin(page, index); assert.deepEqual(await refused(page), [index]); };
export const solve = async (page, number) => { for (const index of ANSWERS[number]) await coin(page, index); };

// The tries in every place they appear. `words` is null unless a refusal shows.
export const tries = (page) => page.evaluate(() => ({
  shapes: document.querySelectorAll('#tries .try:not([data-used])').length,
  label: document.querySelector('#tries').getAttribute('aria-label'),
  board: document.querySelector('#board').getAttribute('aria-label').split(', ')[2],
  words: document.querySelector('#message').textContent.match(/^No coin there\. (.*)\.$/)?.[1] ?? null,
}));
export async function assertTries(page, left, { isRefused = false } = {}) {
  const words = ['No tries left', '1 try left', '2 tries left', '3 tries left'][left];
  assert.deepEqual(await tries(page), { shapes: left, label: words, board: words, words: isRefused ? words : null });
}
export const openPanels = (page) => page.$$eval('dialog[open]', (all) => all.map(({ id }) => id));
export const message = (page) => page.textContent('#message');
export const GOAL = 'One coin per color, row and column. No touching.';

export async function middle(page, index) {
  const { x, y, width, height } = await page.locator(square(index)).boundingBox();
  return { x: x + width / 2, y: y + height / 2, width, height };
}
export const centre = async (page, selector) => {
  const { x, y, width, height } = await page.locator(selector).boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
};
export const tapAt = (page, { x, y }) => (page.viewportSize().width < 1000 ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));

// The focused square's number, or the id or class of anything else.
export const focused = (page) => page.evaluate(() => {
  const one = document.activeElement;
  return one.classList.contains('square') ? [...one.parentElement.children].indexOf(one) : one.id || one.className;
});
export const isFocusVisible = (page) => page.evaluate(() => {
  const style = getComputedStyle(document.activeElement);
  return document.activeElement.matches(':focus-visible') && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
});

// Puts a save in the browser before the game opens, unless it has one.
export const startWith = (save) => (context) => context.addInitScript(([key, text]) => {
  if (location.protocol === 'http:') localStorage[key] ??= text; // not on the blank page before it
}, [KEY, save]);

// Lets the test stop the clock, so that only page.clock.runFor moves it.
export const withClock = { setUp: (context) => context.clock.install() };
export const stopClock = async (page) => page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));

// Notes every signal the game sends, for signals() to read back.
export const listenIn = (page) => page.evaluate(() => {
  window.heard = [];
  for (const name of ['mark', 'coin', 'clear', 'mistake', 'solved']) {
    document.addEventListener(`game:${name}`, () => window.heard.push(name));
  }
});
export const signals = (page) => page.evaluate(() => window.heard.splice(0));

// Presses a setting's button by its words, with the menu open.
export const press = (page, setting, words) => page.locator(`[data-setting=${setting}] .button`, { hasText: words }).click();
export const pressed = (page, setting) => page.textContent(`[data-setting=${setting}] [aria-pressed=true]`);

// The open screen's How to Play and Menu buttons.
export const HELP = '.how-to-play >> visible=true';
export const MENU = '.open-menu >> visible=true';

// Waits for Toy World's style and lettering.
export const artShown = (page) => page.waitForFunction(async () => {
  await document.fonts.ready;
  return [...document.styleSheets].some(({ href }) => href?.endsWith('/art/toy/style.css'))
    && [...document.fonts].some(({ family, status }) => family.includes('Penny Toy') && status === 'loaded');
});
