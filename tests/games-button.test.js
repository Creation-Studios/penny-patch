// The Games button, which goes back to the games hub (ticket #18). A small page
// stands in for the hub, so these tests need no internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import {
  COMPUTER, HELP, HUB, MENU, PHONE, artShown, centre, coin, isFocusVisible, openPanels, phone, press, refuse, right, saved, solve, square, states, tapAt, visit, wrong,
} from './visit.js';

const GAMES = '.games >> visible=true';
const OPEN_GAMES = 'dialog[open] .games'; // the one that works while a pop-up is open

// Every state the game can be in, and how to get there from the open board 1.
const STATES = {
  'the list': (page) => page.press('#open-list', 'Enter'),
  'an empty board': () => {},
  'a board with a coin': (page) => coin(page, right(0)[0]),
  'Erase on': (page) => page.press('#erase', 'Enter'),
  'a refusal': (page) => refuse(page, wrong(0)[0]),
  'the last refusal': async (page) => { for (const index of wrong(0).slice(0, 3)) await refuse(page, index); },
  'a solved board': (page) => solve(page, 0),
  'How to Play': (page) => page.press(HELP, 'Enter'),
  Settings: (page) => page.press(MENU, 'Enter'),
  'the Clear question': (page) => page.press('#clear', 'Enter'),
  'Out of tries': async (page) => {
    for (const index of wrong(0).slice(0, 3)) await refuse(page, index);
    await page.waitForSelector('#out-of-tries[open]');
  },
};
const current = async (page) => ((await openPanels(page)).length ? OPEN_GAMES : GAMES);

const WAYS = {
  touch: [PHONE, async (page, button) => tapAt(page, await centre(page, button))],
  mouse: [COMPUTER, async (page, button) => tapAt(page, await centre(page, button))],
  Enter: [COMPUTER, (page, button) => page.press(button, 'Enter')],
  Space: [COMPUTER, (page, button) => page.press(button, 'Space')],
};
for (const [way, [screen, use]] of Object.entries(WAYS)) {
  for (const [state, reach] of Object.entries(STATES)) {
    visit(`Games opens the hub in the same tab from ${state} by ${way}`, screen, async (page) => {
      let asked = false;
      page.on('dialog', (question) => { asked = true; question.accept(); });
      await reach(page);
      await use(page, await current(page));
      await page.waitForURL(HUB);
      assert.deepEqual([page.url(), page.context().pages().length, asked], [HUB, 1, false]);
    }, { hub: true });
  }
}

visit('Games works on the first visit, with How to Play open', PHONE, async (page) => {
  await tapAt(page, await centre(page, OPEN_GAMES));
  await page.waitForURL(HUB);
}, { hub: true, firstVisit: true });

visit('Games keeps the progress, and browser Back gives a working game', PHONE, async (page, open) => {
  await solve(page, 0);
  await page.press('#next-board', 'Enter');
  await coin(page, right(1)[0]);
  await refuse(page, wrong(1)[0]);
  await page.press(MENU, 'Enter');
  await press(page, 'sound', 'Off');
  await page.press('#menu .close', 'Enter');
  const [before, board] = [await saved(page), await states(page)];
  assert.deepEqual([before.solved.length, before.muted, Object.values(before.tried)[0].length], [1, true, 1]);
  await tapAt(page, await centre(page, GAMES));
  await page.waitForURL(HUB);

  const again = await open();
  assert.deepEqual(await saved(again), before);
  await again.press('#continue', 'Enter');
  assert.equal(await again.textContent('#game h1'), 'Board 2');
  assert.deepEqual(await states(again), board);
  await again.close();

  await page.goBack();
  if (!await page.isVisible('#game')) await page.press('#continue', 'Enter');
  assert.deepEqual(await states(page), board);
  await coin(page, right(1)[1]);
  assert.equal((await states(page))[right(1)[1]], 'coin');
}, { hub: true });

visit('leaving with Games during the last refusal starts that board over', PHONE, async (page, open) => {
  for (const index of wrong(0).slice(0, 3)) await refuse(page, index);
  await tapAt(page, await centre(page, GAMES));
  await page.waitForURL(HUB);
  const { squares, tried } = await saved(await open());
  assert.deepEqual([squares, tried], [{}, {}]);
}, { hub: true });

for (const key of ['Enter', 'Space']) {
  visit(`holding ${key} on Games opens the hub once, however slow it is`, COMPUTER, async (page) => {
    let opened = 0;
    await page.route(HUB, async (route) => {
      opened += 1;
      await new Promise((resolve) => { setTimeout(resolve, 500); });
      await route.fulfill({ contentType: 'text/html', body: 'Games hub' }).catch(() => {}); // replaced by a later one
    });
    await page.focus(GAMES);
    for (let i = 0; i < 6; i++) await page.keyboard.down(key);
    await page.keyboard.up(key);
    await page.waitForURL(HUB);
    assert.equal(opened, 1);
  }, { hub: true });
}

visit('Games is named for screen readers, comes first for Tab, and shows its focus', COMPUTER, async (page) => {
  await artShown(page);
  const check = async (where) => {
    const button = page.locator(await current(page));
    assert.equal(await button.count(), 1, where);
    assert.deepEqual([await button.textContent(), await button.getAttribute('aria-label')], ['Games', 'Back to games'], where);
    const isFirst = await button.evaluate((one) => {
      const box = one.closest('dialog, main');
      return [...box.querySelectorAll('button, [tabindex]')].find((other) => other.checkVisibility()) === one;
    });
    assert.ok(isFirst, `${where}: first`);
    await page.keyboard.press('Tab'); // so that the browser shows focus
    await button.focus();
    assert.ok(await isFocusVisible(page), `${where}: focus shows`);
  };
  await check('board');
  for (const [open, close] of [[HELP, '#help .close'], [MENU, '#menu .close'], ['#clear', '#clear-board .no']]) {
    await page.press(open, 'Enter');
    await check(open);
    await page.press(close, 'Enter');
  }
  await page.press('#open-list', 'Enter');
  await check('list');
});

// The button is whole, big enough, on one line, at the top left of its screen or
// pop-up, and nothing there touches it.
const findProblems = (page) => page.evaluate(() => {
  const root = document.querySelector('dialog[open]') ?? document.querySelector('main:not([hidden])');
  const button = root.querySelector('.games');
  const box = button.getBoundingClientRect();
  const found = [];
  if (box.width < 44 || box.height < 44 || box.height > 45) found.push(`${box.width}x${box.height}`);
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) found.push('off the screen');
  if (button.scrollWidth > button.clientWidth) found.push('cut off');
  if (parseFloat(getComputedStyle(button).fontSize) < 16) found.push('small text');
  if (document.documentElement.scrollWidth > innerWidth) found.push('the page scrolls sideways');
  if (root.id === 'game' && document.documentElement.scrollHeight > innerHeight) found.push('the page scrolls');
  for (const [x, y] of [[0.02, 0.5], [0.5, 0.02], [0.5, 0.5], [0.98, 0.5], [0.5, 0.98]]) {
    if (document.elementFromPoint(box.left + box.width * x, box.top + box.height * y) !== button) found.push(`covered at ${x}, ${y}`);
  }
  for (const one of root.querySelectorAll('h1, h2, p, .button, .square, #tries')) {
    if (one === button || !one.checkVisibility()) continue;
    const other = one.getBoundingClientRect();
    if (box.right > other.left + 0.01 && other.right > box.left + 0.01 && box.bottom > other.top + 0.01 && other.bottom > box.top + 0.01) found.push(`overlaps ${one.id || one.textContent}`);
    if (!one.matches('.square') && other.top < box.top - 0.01 && other.left < box.right) found.push(`${one.id || one.textContent} is above it`);
  }
  // Every other heading button is whole too.
  for (const one of root.querySelectorAll('header .button, header h1')) {
    if (one.checkVisibility() && one.scrollWidth > one.clientWidth) found.push(`${one.textContent} is cut off`);
  }
  // In the corner of the list, the pop-up or the game. The game is as wide as its
  // board, and on a phone held sideways its buttons are beside the board.
  const board = root.id === 'game' && root.querySelector('#board').getBoundingClientRect();
  const isBeside = board && board.right <= box.left;
  const edge = isBeside ? board.right : (board || root.getBoundingClientRect()).left;
  if (box.left - edge > 24) found.push(`${box.left - edge}px from the left`);
  return found;
});
const SIZES = [
  [320, 568], [360, 640], [375, 553], [375, 667], [390, 664], [390, 844], [430, 800], [500, 700], [516, 666], [600, 600], [768, 1024],
  [568, 320], [667, 331], [844, 340], [844, 390], [1001, 777], [1280, 720], [1920, 1080],
];
for (const [width, height] of SIZES) {
  visit(`Games fits and covers nothing at ${width}x${height}`, width < 1000 ? phone(width, height) : { viewport: { width, height } }, async (page) => {
    await artShown(page);
    for (const [state, reach] of Object.entries(STATES).filter(([name]) => name !== 'the last refusal')) {
      await reach(page);
      assert.deepEqual(await findProblems(page), [], state);
      await page.reload();
      await page.waitForSelector('#list');
      await page.evaluate(() => localStorage.setItem('penny-patch', '{"seenHelp":true}'));
      await page.reload();
      await page.press('.number >> nth=0', 'Enter');
    }
    await page.press('#open-list', 'Enter');
    for (let number = 0; number < 30; number++) { // each heading is a different width
      await page.press(`.number >> nth=${number}`, 'Enter');
      assert.deepEqual(await findProblems(page), [], `board ${number + 1}`);
      await page.press('#open-list', 'Enter');
    }
  });
}

visit('Games stays in place and works after the phone is turned', PHONE, async (page) => {
  await artShown(page);
  await page.click(square(0));
  await page.setViewportSize({ width: 844, height: 340 });
  assert.deepEqual(await findProblems(page), []);
  await page.setViewportSize({ width: 390, height: 664 });
  assert.deepEqual(await findProblems(page), []);
  await tapAt(page, await centre(page, GAMES));
  await page.waitForURL(HUB);
}, { hub: true });

test("the hub's address is in one place in the game's code", async () => {
  const root = new URL('../', import.meta.url);
  let places = 0;
  for (const folder of ['', 'src/', 'data/', 'art/toy/', 'audio/']) {
    for (const name of (await readdir(new URL(folder, root))).filter((one) => /\.(js|html|css)$/.test(one))) {
      places += (await readFile(new URL(folder + name, root), 'utf8')).split(HUB).length - 1;
    }
  }
  assert.equal(places, 1);
});
