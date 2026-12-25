// Opens the preview in a real browser for the tests. Uses Chromium; set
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
export const KEY = 'penny-patch-preview';

export const phone = (width, height) => ({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
export const PHONE = phone(390, 664);
export const COMPUTER = { viewport: { width: 1920, height: 1080 } };

export const ANSWERS = BOARDS.map(({ patches }) => (
  findAnswers(patches)[0].map((column, row) => row * patches.length + column)
));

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

// Opens the preview, runs the test, and fails on any page error or request to
// another site. How to Play is closed first unless `firstVisit` is set. `path`
// opens another page, counted from the preview.
export function visit(name, options, run, { firstVisit = false, setUp, path = '' } = {}) {
  test(name, async () => {
    const context = await browser.newContext(options);
    try {
      const problems = [];
      const home = new URL('..', site.url).href;
      context.on('page', (page) => {
        page.on('pageerror', (error) => problems.push(error.message));
        page.on('console', (entry) => { if (entry.type() === 'error') problems.push(entry.text()); });
        page.on('request', (request) => {
          if (!request.url().startsWith(home) && !request.url().startsWith('data:')) problems.push(`outside request: ${request.url()}`);
        });
      });
      await setUp?.(context);
      const open = async () => {
        const page = await context.newPage();
        await page.goto(new URL(path, site.url).href, { waitUntil: 'domcontentloaded' });
        if (!path) await page.waitForSelector('#board .square');
        return page;
      };
      const page = await open();
      if (!firstVisit && !path) await page.click('#help .close');
      await run(page, open);
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });
}

export const square = (index) => `#board .square >> nth=${index}`;
export const states = (page) => page.$$eval('#board .square', (all) => all.map((one) => one.dataset.state));
export const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
export const openBoard = (page, number) => page.click(`#boards button >> nth=${number}`);
export const isSolved = (page) => page.$eval('#board', (board) => 'solved' in board.dataset);
export const coin = async (page, index) => { await page.click(square(index)); await page.click(square(index)); };
export const right = (number) => ANSWERS[number]; // a board's coin spots
export const wrong = (number) => [...Array(BOARDS[number].patches.length ** 2).keys()].filter((index) => !ANSWERS[number].includes(index));
// The squares showing a refusal: none, or the one just tried.
export const refused = (page) => page.$$eval('#board .square', (all) => all.flatMap((one, index) => ('refused' in one.dataset ? [index] : [])));
export const refuse = async (page, index) => { await coin(page, index); assert.deepEqual(await refused(page), [index]); };
// Clears the board, then waits until a tap where the button was counts again.
export async function clear(page) {
  await page.click('#clear');
  await page.click('#clear-board .yes');
  await page.waitForTimeout(450);
}
export const solve = async (page, number) => { for (const index of ANSWERS[number]) await coin(page, index); };

export async function middle(page, index) {
  const { x, y, width, height } = await page.locator(square(index)).boundingBox();
  return { x: x + width / 2, y: y + height / 2, width, height };
}

// Puts a save in the browser before the preview opens, unless it has one.
export const startWith = (save) => (context) => context.addInitScript(([key, text]) => {
  if (location.protocol === 'http:') localStorage[key] ??= text; // not on the blank page before it
}, [KEY, save]);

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

// Opens the menu and takes a moment, as a person does. On an upright phone a look
// can be right under the Menu button, so a press at once would be a double tap.
export async function openMenu(page) {
  await page.click('#open-menu');
  await page.waitForTimeout(450);
}

// Picks an art sample in the menu, and waits for its cloth and lettering.
export async function pickArt(page, { id, name }) {
  await openMenu(page);
  await press(page, 'look', name);
  await artShown(page, id);
  await page.click('#menu .close');
}
export const artShown = (page, id) => page.waitForFunction(async (art) => {
  await document.fonts.ready;
  return [...document.styleSheets].some(({ href }) => href?.endsWith(`/art/${art}/style.css`))
    && [...document.fonts].some(({ family, status }) => family.toLowerCase().includes(art) && status === 'loaded');
}, id);
