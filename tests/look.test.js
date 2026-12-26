// Fitting the screen, reading, and motion, all in Toy World. The numbers in the
// test names are the check numbers in the ticket's plan.
import assert from 'node:assert/strict';
import { BOARDS } from '../data/boards.js';
import {
  COMPUTER, FIRST, HELP, LAST, MENU, PHONE, artShown, clear, coin, message, middle, openBoard, phone, press, refuse, refused, right, solve, square, visit, wrong,
} from './visit.js';

// Check 24's five sizes, with check 55's board widths, then two more small phones.
const SIZES = [[320, 568, 304], [390, 664, 374], [390, 844, 374], [844, 340, 324], [1920, 1080, 640], [375, 553, 359], [568, 320, 304]];
const screenOf = (width, height) => (width < 1000 ? phone(width, height) : COMPUTER);

// Everything on the board screen is on the screen, whole, and apart.
const findBoardProblems = (page) => page.evaluate(() => {
  const parts = [...document.querySelectorAll('#game h1, #game .button, #tries, #board, #message')].filter((one) => one.checkVisibility());
  const boxes = parts.map((one) => ({ name: one.id || one.textContent, box: one.getBoundingClientRect(), one }));
  const found = [];
  const { scrollWidth, scrollHeight } = document.documentElement;
  if (boxes.length < 9) found.push(`only ${boxes.length} parts`);
  if (scrollWidth > innerWidth || scrollHeight > innerHeight) found.push(`page is ${scrollWidth}x${scrollHeight}`);
  boxes.forEach(({ name, box, one }, i) => {
    if (box.left < 0 || box.top < 0 || box.right > innerWidth + 0.01 || box.bottom > innerHeight + 0.01) found.push(`${name} is off the screen`);
    if (one.scrollWidth > one.clientWidth + 1 && one.id !== 'board') found.push(`${name} is cut off`);
    for (const other of boxes.slice(i + 1)) {
      const apart = box.right <= other.box.left + 0.01 || other.box.right <= box.left + 0.01
        || box.bottom <= other.box.top + 0.01 || other.box.bottom <= box.top + 0.01;
      if (!apart) found.push(`${name} overlaps ${other.name}`);
    }
  });
  return found;
});

// The list may be taller than the screen, but not wider, and nothing in it is cut
// off or overlaps.
const findListProblems = (page) => page.evaluate(() => {
  const boxes = [...document.querySelectorAll('#list h1, #list h2, #list .button')].filter((one) => one.checkVisibility())
    .map((one) => ({ name: one.textContent, box: one.getBoundingClientRect(), one }));
  const found = [];
  if (document.documentElement.scrollWidth > innerWidth) found.push('it scrolls sideways');
  boxes.forEach(({ name, box, one }, i) => {
    if (box.left < 0 || box.right > innerWidth || one.scrollWidth > one.clientWidth + 1) found.push(`${name} is cut off`);
    for (const { name: other, box: next } of boxes.slice(i + 1)) {
      if (box.right > next.left && next.right > box.left && box.bottom > next.top && next.bottom > box.top) found.push(`${name} overlaps ${other}`);
    }
  });
  return found;
});

// An open pop-up is on the screen, nothing in it is cut off at the sides, and
// anything below can be reached with More, which goes away at the end.
async function findPopUpProblems(page) {
  const look = () => page.evaluate(() => {
    const popUp = document.querySelector('dialog[open]');
    const scroll = popUp.querySelector('.scroll');
    const more = popUp.querySelector('.more');
    const box = popUp.getBoundingClientRect();
    const found = [];
    if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) found.push(`${popUp.id} is off the screen`);
    if (!scroll && popUp.scrollHeight > popUp.clientHeight) found.push(`${popUp.id} is cut off below`);
    for (const one of popUp.querySelectorAll('h2, p, li, .button')) {
      if (!one.checkVisibility()) continue;
      const inner = one.getBoundingClientRect();
      if (inner.left < box.left + 8 || inner.right > box.right - 8 || one.scrollWidth > one.clientWidth + 1) found.push(`${one.textContent} is cut off`);
    }
    for (const button of popUp.querySelectorAll(':scope > .choices .button')) {
      if (button.checkVisibility() && button.getBoundingClientRect().bottom > box.bottom) found.push(`${button.textContent} is out of reach`);
    }
    if (scroll && scroll.scrollWidth > scroll.clientWidth) found.push(`${popUp.id} scrolls sideways`);
    if (scroll) {
      // The bottom of the title's drawn letters, tails and all, which can hang below its box.
      const title = popUp.querySelector('h2');
      const line = document.createRange();
      line.selectNodeContents(title);
      const pen = document.createElement('canvas').getContext('2d');
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(title);
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const { fontBoundingBoxAscent, actualBoundingBoxDescent } = pen.measureText(title.textContent);
      const over = line.getBoundingClientRect().top + fontBoundingBoxAscent + actualBoundingBoxDescent - scroll.getBoundingClientRect().top;
      if (over > 0) found.push(`${popUp.id} title is ${over.toFixed(1)}px into the scrolling text`);
    }
    const left = scroll ? scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop : 0;
    const hasMore = Boolean(more?.checkVisibility({ visibilityProperty: true }));
    if (hasMore !== left > 1) found.push(`${popUp.id} has ${left}px below, More shows: ${hasMore}`);
    return { found, hasMore };
  });
  const all = [];
  for (let presses = 0; ; presses++) {
    const { found, hasMore } = await look();
    all.push(...found);
    if (!hasMore) return all;
    if (presses === 8) return [...all, 'More never reaches the end'];
    await page.click('dialog[open] .more');
    await page.waitForTimeout(100);
  }
}

const PANELS = [[HELP, '#help .close'], [MENU, '#menu .close'], ['#clear', '#clear-board .no']];
const runOut = async (page, number) => { for (const index of wrong(number).slice(0, 3)) await refuse(page, index); };

for (const [width, height, board] of SIZES) {
  visit(`23, 24, 55: every screen and panel fits at ${width}x${height}`, { ...screenOf(width, height), reducedMotion: 'reduce' }, async (page) => {
    await artShown(page);
    for (const number of [...FIRST, LAST]) {
      await openBoard(page, number);
      const size = BOARDS[number].patches.length;
      assert.deepEqual(await findBoardProblems(page), [], `board ${number + 1}`);
      assert.equal(await page.$eval('#board', (one) => one.getBoundingClientRect().width), board, 'the board is as wide as in the preview');
      const { width: across, height: down } = await middle(page, 0);
      const least = width >= 375 && width < height ? 44 : 38;
      assert.ok(size < 7 || (across >= least && down >= least - 0.01), `squares are ${across} by ${down}`);
      await solve(page, number);
      assert.deepEqual(await findBoardProblems(page), [], `board ${number + 1}, solved`);
    }
    for (const [button, close] of PANELS) {
      await page.press(button, 'Enter');
      await page.waitForTimeout(50);
      assert.deepEqual(await findPopUpProblems(page), []);
      await page.press(close, 'Enter');
    }
    await clear(page);
    await runOut(page, LAST);
    await page.waitForSelector('#out-of-tries[open]');
    assert.deepEqual(await findPopUpProblems(page), []);
    await page.keyboard.press('Escape');

    await coin(page, right(LAST)[0]);
    await page.press('#open-list', 'Enter');
    assert.equal(await page.isVisible('#continue'), true);
    assert.deepEqual(await findListProblems(page), []);
    assert.equal(await page.$eval('.numbers', (one) => getComputedStyle(one).gridTemplateColumns.split(' ').length), width < 560 ? 4 : 8);
  });

  visit(`55: the board and buttons stay put whatever the message says and when it is solved at ${width}x${height}`, screenOf(width, height), async (page) => {
    await artShown(page);
    const parts = ['#game .how-to-play', '#game .open-menu', '#open-list', '#tries', '#erase', '#board', '#clear'];
    const places = () => page.evaluate((all) => all.map((one) => {
      const { x, y, width: across, height: down } = document.querySelector(one).getBoundingClientRect();
      return [one, x, y, across, down];
    }), parts);
    for (const number of [...FIRST, LAST]) {
      await openBoard(page, number);
      const before = await places();
      const check = async (words) => {
        assert.match(await message(page), words);
        assert.deepEqual(await places(), before, `board ${number + 1}: ${words}`);
        assert.deepEqual(await findBoardProblems(page), []);
      };
      await check(/^One coin/);
      for (const [index, words] of wrong(number).slice(0, 3).map((one, at) => [one, [/2 tries left/, /1 try left/, /No tries left/][at]])) {
        await refuse(page, index);
        await check(words);
      }
      await openBoard(page, number); // leaves before the panel opens
      await page.click('#erase');
      await check(/^Erasing/);
      await page.click('#erase');
      await solve(page, number);
      await check(/^Solved/);
    }
  });
}

visit('24: the test catches a title touching the scrolling text at 844x340', { ...phone(844, 340), reducedMotion: 'reduce' }, async (page) => {
  await artShown(page);
  await page.addStyleTag({ content: '.title { height: 20px; } .panel h2 { padding-bottom: 0 !important; }' }); // no taller than the title
  await page.press(HELP, 'Enter');
  await page.waitForTimeout(50);
  const problems = await findPopUpProblems(page);
  assert.ok(problems.some((problem) => /^help title is/.test(problem)), `found only: ${problems.join('; ') || 'nothing'}`);
});

// Text at least 16px and 4.5 to 1 against the color behind it, buttons at least 44x44.
const readable = (page) => page.evaluate(() => {
  const parse = (color) => (color.match(/[\d.]+/g) ?? []).map(Number);
  const light = (color) => {
    const [r, g, b] = parse(color).map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const behind = (one) => {
    for (let at = one; at; at = at.parentElement) {
      const color = getComputedStyle(at).backgroundColor;
      if (parse(color)[3] !== 0) return color;
    }
    return 'rgb(255, 255, 255)';
  };
  const found = [];
  const texts = [...document.querySelectorAll('h1, h2, p, li, .words, .button')].filter((one) => one.checkVisibility() && one.textContent);
  for (const one of texts) {
    const { color, fontSize } = getComputedStyle(one);
    const [a, b] = [light(color), light(behind(one))];
    const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (contrast < 4.5 || parseFloat(fontSize) < 16) found.push(`${one.textContent}: ${contrast.toFixed(1)}, ${fontSize}`);
    const { width, height } = one.getBoundingClientRect();
    if (one.matches('.button') && (width < 44 || height < 44)) found.push(`${one.textContent}: ${width}x${height}`);
  }
  return { found, count: texts.length };
});

visit('31: text and buttons are big and clear enough on every screen and panel', phone(320, 568), async (page) => {
  await artShown(page);
  const check = async (name, least = 8) => {
    const { found, count } = await readable(page);
    assert.deepEqual(found, [], name);
    assert.ok(count >= least, `${name}: ${count} texts`);
  };
  await check('board');
  for (const [button, close] of PANELS) {
    await page.press(button, 'Enter');
    await check(button);
    await page.press(close, 'Enter');
  }
  await refuse(page, wrong(0)[0]);
  await check('refused');
  await page.click('#erase');
  await check('erasing');
  await page.click('#erase');
  await runOut(page, 0);
  await page.waitForSelector('#out-of-tries[open]');
  await check('out of tries', 11);
  await page.keyboard.press('Escape');
  await solve(page, 0);
  await check('solved');
  await openBoard(page, 1);
  await page.click(square(0));
  await page.press('#open-list', 'Enter');
  await check('list', 38);
});

// Notes every animation that starts. The function it returns waits, then hands
// over the new ones: 'board' or the class name of what moved.
async function watchMoves(page) {
  await page.evaluate(() => {
    window.moved = [];
    document.addEventListener('animationstart', ({ target }) => window.moved.push(target.id || target.className));
  });
  return async (wait = 250) => { await page.waitForTimeout(wait); return page.evaluate(() => window.moved.splice(0)); };
}

visit('32: reduced motion removes the bump and the coin and solved animations', PHONE, async (page) => {
  await artShown(page);
  const moved = await watchMoves(page);
  await refuse(page, wrong(0)[0]);
  assert.ok((await moved(100)).includes('piece'), 'the refused square bumps');
  await coin(page, right(0)[0]);
  assert.ok((await moved()).includes('piece'), 'the coin lands');
  await page.click(square(right(0)[0]));
  await solve(page, 0);
  await page.waitForTimeout(100);
  assert.ok((await moved()).length > 5, 'the board celebrates');

  await page.click(MENU);
  await press(page, 'motion', 'On');
  await page.press('#menu .close', 'Enter');
  await moved();
  await openBoard(page, 1);
  await refuse(page, wrong(1)[0]);
  assert.deepEqual(await moved(500), []);
  assert.deepEqual(await refused(page), [wrong(1)[0]], 'the sign still shows');
  assert.equal(await page.$eval('#board [data-refused] .sign', (one) => getComputedStyle(one).opacity), '1');
  await coin(page, right(1)[0]);
  await page.click(square(right(1)[0]));
  await solve(page, 1);
  await openBoard(page, 2);
  await runOut(page, 2);
  await page.waitForSelector('#out-of-tries[open]');
  await page.keyboard.press('Escape');
  assert.deepEqual(await moved(), []);
});

const moments = {
  'a coin landing plays': { play: (page) => coin(page, right(0)[0]), least: 1 },
  'the solved moment plays': { play: (page) => solve(page, 0), least: 6 },
};
for (const [name, { play, least }] of Object.entries(moments)) {
  visit(`${name} only once, even if the motion setting changes or the board is opened again`, PHONE, async (page) => {
    await artShown(page);
    const moved = await watchMoves(page);
    await play(page);
    assert.ok((await moved(1500)).length >= least, 'it plays');

    for (const [reducedMotion, motion] of [['reduce', 'reduced'], ['no-preference', 'full']]) {
      await page.emulateMedia({ reducedMotion });
      await page.waitForSelector(`html[data-motion=${motion}]`);
      assert.deepEqual(await moved(), [], `the device changes to ${motion} motion`);
    }
    await openBoard(page, 0);
    assert.deepEqual(await moved(), [], 'opened again');
    await page.click(MENU);
    for (const words of ['On', 'Off']) {
      await press(page, 'motion', words);
      assert.deepEqual(await moved(), [], `reduced motion is turned ${words}`);
    }
  });
}
