// Fitting the screen, reading, and motion, each checked with every art sample
// on. The numbers in the test names are the check numbers in the ticket's plan.
import assert from 'node:assert/strict';
import { ART } from '../data/art.js';
import {
  COMPUTER, PHONE, artShown, clear, coin, middle, openBoard, phone, pickArt, press, refuse, refused, right, solve, square, visit, wrong,
} from './visit.js';

// Check 24's five sizes, then two more small phones.
const SIZES = [[320, 568], [390, 664], [390, 844], [844, 340], [1920, 1080], [375, 553], [568, 320]];

// Everything on the board screen is on the screen, whole, and apart.
const findBoardProblems = (page) => page.evaluate(() => {
  const parts = [...document.querySelectorAll('h1, #game .button, #board, #message')].filter((one) => one.checkVisibility());
  const boxes = parts.map((one) => ({ name: one.id || one.textContent, box: one.getBoundingClientRect(), one }));
  const found = [];
  const { scrollWidth, scrollHeight } = document.documentElement;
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
    for (const one of popUp.querySelectorAll('h2, p, li, .button')) {
      if (!one.checkVisibility()) continue;
      const inner = one.getBoundingClientRect();
      if (inner.left < box.left + 8 || inner.right > box.right - 8 || one.scrollWidth > one.clientWidth + 1) found.push(`${one.textContent} is cut off`);
    }
    for (const button of popUp.querySelectorAll(':scope > .choices .button')) {
      if (button.checkVisibility() && button.getBoundingClientRect().bottom > box.bottom) found.push(`${button.textContent} is out of reach`);
    }
    if (scroll && scroll.scrollWidth > scroll.clientWidth) found.push(`${popUp.id} scrolls sideways`);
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
    if (presses === 6) return [...all, 'More never reaches the end'];
    await page.click('dialog[open] .more');
    await page.waitForTimeout(100);
  }
}

for (const art of ART) {
  for (const [width, height] of SIZES) {
    const options = { ...(width < 1000 ? phone(width, height) : COMPUTER), reducedMotion: 'reduce' };
    visit(`23, 24: ${art.name} fits at ${width}x${height}`, options, async (page) => {
      await pickArt(page, art);
      for (const number of [0, 1, 2]) {
        await openBoard(page, number);
        assert.deepEqual(await findBoardProblems(page), [], `board ${number}`);
        await solve(page, number);
        assert.deepEqual(await findBoardProblems(page), [], `board ${number}, solved`);
      }
      const { width: across, height: down } = await middle(page, 0); // on the 8x8
      const least = width >= 375 && width < height ? 44 : 38;
      assert.ok(across >= least && down >= least - 0.01, `squares are ${across} by ${down}`);

      for (const [button, close] of [['#how-to-play', '#help .close'], ['#open-menu', '#menu .close'], ['#clear', '#clear-board .no']]) {
        await page.click(button);
        await page.waitForTimeout(50);
        assert.deepEqual(await findPopUpProblems(page), []);
        await page.click(close);
      }
    });
  }
}

const PARTS = ['#name', '#how-to-play', '#open-menu', '#boards', '#board', '#clear'];
for (const [width, height] of SIZES) {
  visit(`55: the board and buttons stay put when a coin is refused at ${width}x${height}`, width < 1000 ? phone(width, height) : COMPUTER, async (page) => {
    const places = () => page.evaluate((parts) => parts.map((one) => {
      const { x, y, width: across, height: down } = document.querySelector(one).getBoundingClientRect();
      return [one, x, y, across, down];
    }), PARTS);
    for (const art of ART) {
      await pickArt(page, art);
      for (const number of [0, 1, 2]) {
        await openBoard(page, number);
        const before = await places();
        await refuse(page, wrong(number)[0]);
        assert.equal(await page.textContent('#message'), 'No coin there.');
        assert.deepEqual(await places(), before, art.name);
        assert.deepEqual(await findBoardProblems(page), []);
        await clear(page);
        assert.deepEqual(await places(), before, art.name);
      }
    }
  });
}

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
  const texts = [...document.querySelectorAll('h1, h2, p, li, .button, a')].filter((one) => one.checkVisibility() && one.textContent);
  for (const one of texts) {
    const { color, fontSize } = getComputedStyle(one);
    const [a, b] = [light(color), light(behind(one))];
    const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (contrast < 4.5 || parseFloat(fontSize) < 16) found.push(`${one.textContent}: ${contrast.toFixed(1)}, ${fontSize}`);
    const { width, height } = one.getBoundingClientRect();
    if (one.matches('.button, a') && (width < 44 || height < 44)) found.push(`${one.textContent}: ${width}x${height}`);
  }
  return { found, count: texts.length };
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

for (const art of ART) {
  visit(`31: text and buttons are big and clear enough on every screen in ${art.name}`, phone(320, 568), async (page) => {
    const check = async (name) => {
      const { found, count } = await readable(page);
      assert.deepEqual(found, [], name);
      assert.ok(count >= 6, name);
    };
    await pickArt(page, art);
    await check('board');
    for (const [button, close] of [['#how-to-play', '#help .close'], ['#open-menu', '#menu .close'], ['#clear', '#clear-board .no']]) {
      await page.click(button);
      await check(button);
      await page.click(close);
    }
    await refuse(page, wrong(0)[0]);
    await check('refused');
    await solve(page, 0);
    await check('solved');
  });

  visit(`32: reduced motion removes the bump and the coin and solved animations in ${art.name}`, PHONE, async (page) => {
    const moved = await watchMoves(page);
    await pickArt(page, art);
    await refuse(page, wrong(0)[0]);
    assert.ok((await moved(100)).includes('piece'), 'the refused square bumps');
    await coin(page, right(0)[0]);
    assert.ok((await moved()).includes('piece'), 'the coin lands');
    await page.click(square(right(0)[0]));
    await solve(page, 0);
    await page.waitForTimeout(100);
    assert.ok((await moved()).length > 5, 'the board celebrates');

    await page.click('#open-menu');
    await press(page, 'motion', 'On');
    await page.click('#menu .close');
    await moved();
    await openBoard(page, 1);
    await refuse(page, wrong(1)[0]);
    assert.deepEqual(await moved(500), []);
    assert.deepEqual(await refused(page), [wrong(1)[0]], 'the sign still shows');
    assert.equal(await page.$eval('#board [data-refused] .sign', (one) => getComputedStyle(one).opacity), '1');
    await coin(page, right(1)[0]);
    await page.click(square(right(1)[0]));
    await solve(page, 1);
    assert.deepEqual(await moved(), []);
  });

  const moments = {
    'a coin landing plays': { play: (page) => coin(page, right(0)[0]), least: 1 },
    'the solved moment plays': { play: (page) => solve(page, 0), least: 6 },
  };
  for (const [name, { play, least }] of Object.entries(moments)) {
    visit(`${name} only once, even if the look or motion changes later, in ${art.name}`, PHONE, async (page) => {
      const moved = await watchMoves(page);
      await pickArt(page, art);
      await play(page);
      assert.ok((await moved(1500)).length >= least, 'it plays');

      for (const [reducedMotion, motion] of [['reduce', 'reduced'], ['no-preference', 'full']]) {
        await page.emulateMedia({ reducedMotion });
        await page.waitForSelector(`html[data-motion=${motion}]`);
        assert.deepEqual(await moved(), [], `the device changes to ${motion} motion`);
      }
      for (const other of [...ART.filter((one) => one !== art), art]) {
        await pickArt(page, other);
        assert.deepEqual(await moved(), [], `the look changes to ${other.name}`);
      }
      await page.click('#open-menu');
      for (const words of ['On', 'Off']) {
        await press(page, 'motion', words);
        assert.deepEqual(await moved(), [], `reduced motion is turned ${words}`);
      }
    });
  }
}

// --- The front page ---

for (const [width, height] of SIZES) {
  visit(`42: the front page says coming soon, fits ${width}x${height} and leads to the preview`, { viewport: { width, height } }, async (page) => {
    assert.match(await page.textContent('body'), /coming soon/i);
    assert.deepEqual((await readable(page)).found, []);
    assert.deepEqual(await page.evaluate(() => {
      const { scrollWidth, scrollHeight } = document.documentElement;
      return [scrollWidth <= innerWidth, scrollHeight <= innerHeight];
    }), [true, true]);
    await page.click('a');
    await page.waitForSelector('#board .square');
    assert.match(page.url(), /\/penny-patch\/preview\/$/);
    await artShown(page, ART[0].id);
  }, { path: '../' });
}
