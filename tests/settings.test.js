// The menu: sound, volume and reduced motion. The numbers in the test names are
// the check numbers in the ticket's plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import {
  COMPUTER, HELP, MENU, PHONE, isFocusVisible, isSolved, openBoard, phone, press, pressed, saved, solve, visit,
} from './visit.js';

const motion = (page) => page.getAttribute('html', 'data-motion');

visit('67: the menu has sound, volume and reduced motion, and no looks', PHONE, async (page) => {
  await page.click(MENU);
  assert.deepEqual(await page.$$eval('.setting', (all) => all.map((one) => one.dataset.setting)), ['sound', 'volume', 'motion']);
  assert.doesNotMatch(await page.textContent('body'), /Pixel|Toy World|For Sam/);
});

test('67: Toy World is the only art, and nothing else names a look', async () => {
  const at = (path) => new URL(`../${path}`, import.meta.url);
  assert.deepEqual(await readdir(at('art')), ['toy']);
  for (const file of ['index.html', 'style.css', 'data/text.js', ...(await readdir(at('src'))).map((name) => `src/${name}`)]) {
    assert.doesNotMatch(await readFile(at(file), 'utf8'), /pixel['"/]|data-art|dataset\.art/i, file);
  }
});

test('the page has its name and description before the game starts', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /<title>Penny Patch<\/title>/);
  assert.match(page, /<meta name="description" content="Work out where the coins go on 30 boards of colored blocks, using logic alone\.">/);
});

visit('36: every setting survives closing and reopening', PHONE, async (page, open) => {
  await page.click(MENU);
  const choices = { sound: 'Off', volume: '2', motion: 'On' };
  for (const [setting, words] of Object.entries(choices)) await press(page, setting, words);
  await page.close();
  const again = await open();
  assert.equal(await motion(again), 'reduced');
  for (const [setting, words] of Object.entries(choices)) assert.equal(await pressed(again, setting), words, setting);
  const { muted, volume, reducedMotion } = await saved(again);
  assert.deepEqual({ muted, volume, reducedMotion }, { muted: true, volume: 0.5, reducedMotion: true });
});

visit('32: reduced motion follows the device until the player chooses', { ...PHONE, reducedMotion: 'reduce' }, async (page, open) => {
  assert.equal(await motion(page), 'reduced');
  assert.equal(await pressed(page, 'motion'), 'On');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForSelector('html[data-motion=full]');
  assert.equal(await pressed(page, 'motion'), 'Off');

  await page.click(MENU);
  await press(page, 'motion', 'Off');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await motion(page), 'full');
  const again = await open(); // on a device that asks for reduced motion
  assert.equal(await motion(again), 'full');
});

visit('30: the menu works by keyboard alone, from the list and from a board', COMPUTER, async (page) => {
  for (const [number, choice] of [[null, '1'], [0, '2']]) {
    if (number !== null) await openBoard(page, number);
    await page.focus(MENU);
    await page.keyboard.press('Enter');
    assert.equal(await page.isVisible('#menu'), true);
    for (let i = 0; i < 20 && await page.evaluate(() => document.activeElement.textContent) !== choice; i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    assert.equal(await pressed(page, 'volume'), choice);
    assert.ok(await isFocusVisible(page));
    await page.keyboard.press('Escape');
    assert.equal(await page.isVisible('#menu'), false);
    assert.ok(await page.evaluate(() => document.activeElement.matches('.open-menu')));
  }
}, { board: null });

visit('24: More goes down a panel that does not fit, and hands the focus on at the end', phone(320, 568), async (page) => {
  await page.click(HELP);
  assert.equal(await page.isVisible('#help .more'), true);
  await page.focus('#help .more');
  for (let i = 0; i < 6 && await page.isVisible('#help .more'); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600); // the scroll is smooth
  }
  assert.equal(await page.isVisible('#help .more'), false);
  assert.ok(await page.evaluate(() => document.activeElement.matches('#help .close')));
  await page.click('#help .close');
  await page.waitForTimeout(450); // How to Play may be in the same place
  await page.click(HELP);
  assert.equal(await page.$eval('#help .scroll', (one) => one.scrollTop), 0, 'it opens at the top again');
});

for (const [width, words, other] of [[320, 'Help', 'How to Play'], [390, 'How to Play', 'Help']]) {
  visit(`65: the How to Play button is named "${words}", the words it shows, on a ${width}-pixel phone`, phone(width, 664), async (page) => {
    for (const board of [null, 0]) {
      if (board !== null) await openBoard(page, board);
      const button = page.getByRole('button', { name: words, exact: true });
      assert.equal((await button.innerText()).trim(), words);
      assert.equal(await page.getByRole('button', { name: other, exact: true }).count(), 0);
    }
  }, { board: null });
}

visit('the game starts even if the art never arrives', PHONE, async (page) => {
  await solve(page, 0);
  assert.equal(await isSolved(page), true);
}, { setUp: (context) => context.route('**/art/*/style.css', () => { /* never answered */ }) });
