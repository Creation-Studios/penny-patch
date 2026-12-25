// The menu: art switch, sound, volume, reduced motion and the list for Sam. The
// numbers in the test names are the check numbers in the ticket's plan.
import assert from 'node:assert/strict';
import { ART } from '../data/art.js';
import { TEXT } from '../data/text.js';
import {
  COMPUTER, PHONE, artShown, coin, isSolved, openMenu, phone, pickArt, press, pressed, right, saved, solve, square, startWith, states, visit, wrong,
} from './visit.js';

const ground = (page) => page.$eval('#board .square', (one) => getComputedStyle(one).backgroundColor);
const motion = (page) => page.getAttribute('html', 'data-motion');

visit('42: the menu has exactly two looks, Pixel first, and each looks different', PHONE, async (page) => {
  await artShown(page, 'pixel');
  assert.deepEqual(await page.$$eval('[data-setting=look] .button', (all) => all.map((one) => one.textContent)), ['Pixel', 'Toy World']);
  assert.equal(await pressed(page, 'look'), 'Pixel');
  const seen = new Set();
  for (const art of ART) {
    await pickArt(page, art);
    assert.equal(await pressed(page, 'look'), art.name);
    seen.add(await ground(page));
  }
  assert.equal(seen.size, 2);
});

visit('switching art keeps the board as it is, even part way through', PHONE, async (page) => {
  const [spot] = right(0);
  await page.click(square(wrong(0)[0]));
  await coin(page, spot);
  const before = await states(page);
  for (const art of [...ART].reverse()) {
    await pickArt(page, art);
    assert.deepEqual(await states(page), before);
  }
  await page.click(square(spot)); // so that solving starts from an empty square
  await solve(page, 0);
  assert.equal(await isSolved(page), true);
});

visit('36: every setting survives closing and reopening', PHONE, async (page, open) => {
  await openMenu(page);
  const choices = { look: 'Toy World', sound: 'Off', volume: '2', motion: 'On' };
  for (const [setting, words] of Object.entries(choices)) await press(page, setting, words);
  await page.close();
  const again = await open();
  await artShown(again, 'toy');
  assert.equal(await motion(again), 'reduced');
  for (const [setting, words] of Object.entries(choices)) assert.equal(await pressed(again, setting), words, setting);
  const { art, muted, volume, reducedMotion } = await saved(again);
  assert.deepEqual({ art, muted, volume, reducedMotion }, { art: 'toy', muted: true, volume: 0.5, reducedMotion: true });
});

visit('32: reduced motion follows the device until the player chooses', { ...PHONE, reducedMotion: 'reduce' }, async (page, open) => {
  assert.equal(await motion(page), 'reduced');
  assert.equal(await pressed(page, 'motion'), 'On');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForSelector('html[data-motion=full]');
  assert.equal(await pressed(page, 'motion'), 'Off');

  await page.click('#open-menu');
  await press(page, 'motion', 'Off');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await motion(page), 'full');
  const again = await open(); // on a device that asks for reduced motion
  assert.equal(await motion(again), 'full');
});

visit('30: the menu works by keyboard alone', COMPUTER, async (page) => {
  await page.focus('#open-menu');
  await page.keyboard.press('Enter');
  assert.equal(await page.isVisible('#menu'), true);
  for (let i = 0; i < 20 && await page.evaluate(() => document.activeElement.textContent) !== 'Toy World'; i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await artShown(page, 'toy');
  assert.ok(await page.evaluate(() => document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'));
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#menu'), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'open-menu');
});

visit('the menu has the list for Sam to try', PHONE, async (page) => {
  await page.click('#open-menu');
  assert.equal(await page.textContent('#to-try h2'), 'For Sam to try');
  assert.deepEqual(await page.$$eval('#to-try li', (all) => all.map((one) => one.textContent)), TEXT.toTry.list);
  assert.equal(TEXT.toTry.list.length, 6);
});

visit('24: More goes down a panel that does not fit, and hands the focus on at the end', phone(320, 568), async (page) => {
  await page.click('#how-to-play');
  assert.equal(await page.isVisible('#help .more'), true);
  await page.focus('#help .more');
  for (let i = 0; i < 6 && await page.isVisible('#help .more'); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600); // the scroll is smooth
  }
  assert.equal(await page.isVisible('#help .more'), false);
  assert.ok(await page.evaluate(() => document.activeElement.matches('#help .close')));
  await page.click('#help .close');
  await page.click('#how-to-play');
  assert.equal(await page.$eval('#help .scroll', (one) => one.scrollTop), 0, 'it opens at the top again');
});

visit('How to Play keeps its name for screen readers when it shrinks to a question mark', phone(320, 568), async (page) => {
  const button = page.getByRole('button', { name: 'How to Play', exact: true });
  assert.equal((await button.innerText()).trim(), '?');
});

visit('the game starts even if the art never arrives', PHONE, async (page) => {
  await solve(page, 0);
  assert.equal(await isSolved(page), true);
}, { setUp: (context) => context.route('**/art/*/style.css', () => { /* never answered */ }) });

visit('a save with an unknown sample falls back to the first', PHONE, async (page) => {
  await artShown(page, 'pixel');
}, { setUp: startWith('{"art":"gone"}') });
