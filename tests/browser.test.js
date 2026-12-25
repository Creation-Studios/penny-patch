// Playing the preview in a real browser. See visit.js for how it is opened.
// The numbers in the test names are the check numbers in the ticket's plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ART } from '../data/art.js';
import { BOARDS } from '../data/boards.js';
import {
  ANSWERS, COMPUTER, KEY, PHONE, artShown, clear, coin, isChromium, isSolved, listenIn, middle, openBoard, phone, pickArt, pressed, refuse, refused, right, saved,
  signals, solve, square, startWith, states, visit, wrong,
} from './visit.js';

// Sends real touches through the browser. points: [{ x, y }], [] to lift.
// `radius` is how wide the fingertip is.
async function touchscreen(page) {
  const session = await page.context().newCDPSession(page);
  return (type, points) => session.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(({ x, y, radius = 1 }, id) => ({ id, x, y, radiusX: radius, radiusY: radius })),
  });
}
const chromiumOnly = isChromium ? visit : (name) => test(name, { skip: 'needs Chromium touch control' }, () => {});

// --- Playing all three boards, one way at a time ---

visit('30: all three boards can be solved by touch alone', PHONE, async (page) => {
  await page.tap('#help .close');
  for (const [number, answer] of ANSWERS.entries()) {
    for (const index of answer) {
      assert.equal(await isSolved(page), false);
      const { x, y } = await middle(page, index);
      await page.touchscreen.tap(x, y);
      await page.touchscreen.tap(x, y);
    }
    assert.equal(await isSolved(page), true);
    if (number < 2) await page.tap('#next-board');
  }
}, { firstVisit: true });

visit('30: all three boards can be solved by mouse alone', COMPUTER, async (page) => {
  await page.click('#help .close');
  for (const [number, answer] of ANSWERS.entries()) {
    for (const index of answer) {
      const { x, y } = await middle(page, index);
      await page.mouse.click(x, y);
      await page.mouse.click(x, y);
    }
    assert.equal(await isSolved(page), true);
    if (number < 2) await page.click('#next-board');
  }
}, { firstVisit: true });

const focused = (page) => page.evaluate(() => {
  const one = document.activeElement;
  return one.classList.contains('square') ? [...one.parentElement.children].indexOf(one) : one.id || one.className;
});
async function tabTo(page, target) {
  for (let i = 0; i < 12; i++) {
    if (await focused(page) === target) return;
    await page.keyboard.press('Tab');
  }
  assert.fail(`Tab never reached ${target}`);
}

visit('30: all three boards can be solved by keyboard alone, with a visible focus', COMPUTER, async (page) => {
  const assertVisible = async () => assert.ok(await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement);
    return document.activeElement.matches(':focus-visible') && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
  }), `focus shows on ${await focused(page)}`);
  await assertVisible();
  await page.keyboard.press('Enter'); // closes How to Play
  await tabTo(page, 0);
  for (const [number, answer] of ANSWERS.entries()) {
    const size = answer.length;
    let row = 0;
    let column = 0;
    for (const index of answer) {
      const [toRow, toColumn] = [Math.floor(index / size), index % size];
      for (; row < toRow; row++) await page.keyboard.press('ArrowDown');
      for (; column < toColumn; column++) await page.keyboard.press('ArrowRight');
      for (; column > toColumn; column--) await page.keyboard.press('ArrowLeft');
      assert.equal(await focused(page), index);
      await assertVisible();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Space');
    }
    assert.equal(await isSolved(page), true);
    if (number === 2) break;
    await tabTo(page, 'next-board');
    await assertVisible();
    await page.keyboard.press('Enter');
    assert.equal(await focused(page), 0);
  }
}, { firstVisit: true });

visit('the arrow keys stop at the edges, and Tab comes back to the last square used', COMPUTER, async (page) => {
  await page.focus(square(0));
  for (const key of ['ArrowUp', 'ArrowLeft']) await page.keyboard.press(key);
  assert.equal(await focused(page), 0);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  assert.equal(await focused(page), 'clear');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await focused(page), 6);
});

visit('52: holding Enter counts as one tap, on an empty square and on a mark', COMPUTER, async (page) => {
  const [index] = wrong(0);
  await listenIn(page);
  await page.focus(square(index));
  for (const signal of ['mark', 'mistake']) {
    for (let i = 0; i < 5; i++) await page.keyboard.down('Enter'); // repeats after the first
    await page.keyboard.up('Enter');
    assert.deepEqual(await signals(page), [signal]);
  }
});

// --- Tapping ---

visit('14: a right square goes mark, coin, empty, a wrong one stays marked, and no other square changes', PHONE, async (page) => {
  const steps = [[right(0)[1], ['mark', 'coin', 'empty']], [wrong(0)[4], ['mark', 'mark', 'mark']]];
  for (const [index, after] of steps) {
    for (const state of after) {
      await page.tap(square(index));
      assert.deepEqual(await states(page), Array(25).fill('empty').with(index, state));
    }
  }
});

chromiumOnly('15: a touch that slides off its square does nothing, even if it comes back', PHONE, async (page) => {
  const touch = await touchscreen(page);
  const from = await middle(page, 7);
  const next = await middle(page, 8);
  const outside = { x: from.x, y: 5 };
  for (const path of [[next], [next, from], [outside], [{ x: from.x + from.width * 0.6, y: from.y }]]) {
    await touch('touchStart', [from]);
    for (const point of path) await touch('touchMove', [point]);
    await touch('touchEnd', []);
    assert.deepEqual(await states(page), Array(25).fill('empty'));
  }
  await touch('touchStart', [from]);
  await touch('touchMove', [{ x: from.x + 12, y: from.y + 12 }]);
  await touch('touchEnd', []);
  assert.equal((await states(page))[7], 'mark', 'a wobble inside the square still counts');
});

visit('15: a mouse press that slides off its square does nothing', COMPUTER, async (page) => {
  const from = await middle(page, 0);
  for (const to of [await middle(page, 1), { x: 5, y: 5 }]) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y);
    await page.mouse.up();
  }
  await page.mouse.click(from.x, from.y, { button: 'right' });
  assert.deepEqual(await states(page), Array(25).fill('empty'));
});

chromiumOnly('16: ten quick taps on one square count as ten', PHONE, async (page) => {
  await listenIn(page);
  const touch = await touchscreen(page);
  const tenTaps = async (index) => {
    const point = await middle(page, index);
    const taps = [];
    for (let i = 0; i < 10; i++) taps.push(touch('touchStart', [point]), touch('touchEnd', []));
    await Promise.all(taps);
    assert.equal((await states(page))[index], 'mark');
    return signals(page);
  };
  const round = ['mark', 'coin', 'clear'];
  assert.deepEqual(await tenTaps(right(0)[1]), [...round, ...round, ...round, 'mark']);
  assert.deepEqual(await tenTaps(wrong(0)[4]), ['mark', ...Array(9).fill('mistake')]);
});

// Taps on both sides of every line of the 8x8, where four squares meet, in
// every look. Each has to change, or be refused by, the square it is in and no other.
async function tapBesideLines(page, tap) {
  const next = { empty: 'mark', mark: 'coin', coin: 'empty' };
  await openBoard(page, 2);
  for (const art of ART) {
    await clear(page);
    await pickArt(page, art);
    const { x, y, width } = await page.locator('#board').boundingBox();
    const cell = width / 8;
    const expected = await states(page);
    for (let line = 1; line < 8; line++) {
      for (const [across, down] of [[-0.9, -0.9], [-0.3, -0.3], [-0.6, 0.6], [0.6, -0.6], [0.3, 0.3]]) {
        const column = across < 0 ? line - 1 : line;
        const row = down < 0 ? line - 1 : line;
        const index = row * 8 + column;
        const isRefused = expected[index] === 'mark' && !ANSWERS[2].includes(index);
        if (!isRefused) expected[index] = next[expected[index]];
        await tap({ x: x + line * cell + across, y: y + line * cell + down });
        const where = `${art.name}: ${across}, ${down} from line ${line}`;
        assert.deepEqual(await states(page), expected, where);
        assert.deepEqual(await refused(page), isRefused ? [index] : [], where);
      }
    }
  }
}
for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 664], [393, 720], [412, 780], [430, 800], [844, 340]]) {
  chromiumOnly(`14: a touch beside a line counts for the square it is in at ${width}x${height}`, phone(width, height), async (page) => {
    const touch = await touchscreen(page);
    await tapBesideLines(page, async (point) => {
      await touch('touchStart', [{ ...point, radius: 12 }]);
      await touch('touchEnd', []);
    });
  });
}
for (const [width, height] of [[1001, 777], [1003, 700]]) {
  visit(`14: a click beside a line counts for the square it is in at ${width}x${height}`, { viewport: { width, height } }, async (page) => {
    await tapBesideLines(page, ({ x, y }) => page.mouse.click(x, y));
  });
}

chromiumOnly('15: a touch that starts beside a line and slides over it does nothing', PHONE, async (page) => {
  const touch = await touchscreen(page);
  const { x, y, width } = await middle(page, 7);
  const line = x + width / 2;
  for (const [from, to] of [[line - 0.5, line + 0.5], [line + 0.5, line - 0.5]]) {
    await touch('touchStart', [{ x: from, y, radius: 12 }]);
    await touch('touchMove', [{ x: x + (from < line ? 30 : 10), y, radius: 12 }]);
    await touch('touchMove', [{ x: to, y, radius: 12 }]);
    await touch('touchEnd', []);
    assert.deepEqual(await states(page), Array(25).fill('empty'));
  }
});

// --- Double taps on buttons ---

const centre = async (page, selector) => {
  const { x, y, width, height } = await page.locator(selector).boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
};
const inBoard = async (page, { x, y }) => {
  const box = await page.locator('#board').boundingBox();
  return x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
};
const tapAt = (page, { x, y }) => (page.viewportSize().width < 1000 ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
async function doubleTap(page, selector, gap) {
  const point = await centre(page, selector);
  await tapAt(page, point);
  if (gap) await page.waitForTimeout(gap);
  await tapAt(page, point);
  await page.waitForTimeout(50);
}
const openPanels = (page) => page.$$eval('dialog[open]', (all) => all.map(({ id }) => id));
const SCREENS = { '390x664': PHONE, '320x568': phone(320, 568), '844x340': phone(844, 340), '1920x1080': COMPUTER };

for (const [size, screen] of Object.entries(SCREENS)) {
  visit(`18: double-tapping Yes only clears the board at ${size}`, screen, async (page) => {
    await openBoard(page, 2);
    for (const art of ART) {
      await pickArt(page, art);
      for (const gap of [0, 100, 250]) {
        await page.click(square(0));
        await page.click('#clear');
        await doubleTap(page, '#clear-board .yes', gap);
        assert.deepEqual(await states(page), Array(64).fill('empty'), `${art.name}, ${gap} ms apart`);
        assert.deepEqual(await openPanels(page), []);
      }
    }
  });

  visit(`double-tapping Next Board only opens the next board at ${size}`, screen, async (page) => {
    for (const art of ART) {
      await pickArt(page, art);
      await openBoard(page, 0);
      if (!await isSolved(page)) await solve(page, 0);
      await doubleTap(page, '#next-board', 100);
      assert.deepEqual(await openPanels(page), [], art.name);
      assert.deepEqual(await states(page), Array(36).fill('empty'), art.name);
    }
  });

  visit(`double-tapping a button that opens or closes a panel does only that at ${size}`, screen, async (page) => {
    await openBoard(page, 2);
    for (const art of ART) {
      await pickArt(page, art);
      const before = [await states(page), await saved(page)];
      for (const [open, close] of [['#how-to-play', '#help .close'], ['#open-menu', '#menu .close'], ['#clear', '#clear-board .no']]) {
        await doubleTap(page, open, 100);
        assert.deepEqual(await openPanels(page), [close.slice(1).split(' ')[0]], `${art.name}: ${open}`);
        await page.waitForTimeout(400);
        await doubleTap(page, close, 100);
        assert.deepEqual(await openPanels(page), [], `${art.name}: ${close}`);
        await page.waitForTimeout(400);
      }
      assert.deepEqual([await states(page), await saved(page)], before, art.name);
    }
  });
}

visit('a quick first tap on the board counts right after a button, unless it is in the same place', PHONE, async (page) => {
  await openBoard(page, 2);
  await page.click('#clear');
  const yes = await centre(page, '#clear-board .yes');
  assert.ok(await inBoard(page, yes), 'the board is under the button');
  // The first coin spot that isn't under the button.
  const far = [];
  for (const index of right(2)) {
    const { x, y } = await middle(page, index);
    if (Math.hypot(x - yes.x, y - yes.y) > 60) far.push({ index, x, y });
  }
  const [{ index, x, y }] = far;
  await page.touchscreen.tap(yes.x, yes.y);
  for (const state of ['mark', 'coin', 'empty', 'mark']) {
    await page.touchscreen.tap(x, y);
    assert.equal((await states(page))[index], state);
  }
  await page.waitForTimeout(450);
  await page.touchscreen.tap(yes.x, yes.y);
  assert.equal((await states(page)).filter((state) => state === 'mark').length, 2, 'the same place counts again after a moment');

  await openBoard(page, 0);
  await solve(page, 0);
  await page.tap('#next-board');
  await page.tap(square(30)); // the bottom row, nearest the button
  assert.equal((await states(page))[30], 'mark');
});

chromiumOnly('29: double taps, drags and pinches on the board never scroll or zoom', PHONE, async (page) => {
  const touch = await touchscreen(page);
  // Even on a page tall enough to scroll.
  await page.addStyleTag({ content: 'body { height: 3000px; }' });
  const view = () => page.evaluate(() => ({ zoom: visualViewport.scale, top: scrollY + visualViewport.offsetTop, left: scrollX + visualViewport.offsetLeft }));
  const still = { zoom: 1, top: 0, left: 0 };
  const a = await middle(page, 6);
  const b = await middle(page, 18);

  await page.touchscreen.tap(a.x, a.y);
  await page.touchscreen.tap(a.x, a.y);
  await page.waitForTimeout(400);
  assert.deepEqual(await view(), still, 'double tap');

  const drag = async (from, to) => {
    await touch('touchStart', [from]);
    for (let i = 1; i <= 8; i++) await touch('touchMove', [{ x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 }]);
    await touch('touchEnd', []);
    await page.waitForTimeout(100);
  };
  await drag(b, a);
  assert.deepEqual(await view(), still, 'drag');

  const spread = async (centre, reach) => {
    const fingers = (gap) => [{ x: centre.x - gap, y: centre.y }, { x: centre.x + gap, y: centre.y }];
    await touch('touchStart', fingers(15));
    for (let gap = 20; gap <= reach; gap += 10) await touch('touchMove', fingers(gap));
    await touch('touchEnd', []);
    await page.waitForTimeout(100);
  };
  await spread(await middle(page, 12), 120);
  assert.deepEqual(await view(), still, 'pinch');

  // The same drag below the board does scroll, so this test can fail.
  await drag({ x: 195, y: 650 }, { x: 195, y: 560 });
  assert.ok((await view()).top > 0, 'the page itself can scroll');
});

// --- Refusals and signals ---

visit('one signal each for mark, coin, clear, a refusal and solved', PHONE, async (page) => {
  await listenIn(page);
  for (const name of ['mark', 'coin', 'clear']) {
    await page.tap(square(right(0)[0]));
    assert.deepEqual(await signals(page), [name]);
  }
  await refuse(page, wrong(0)[0]);
  assert.deepEqual(await signals(page), ['mark', 'mistake'], 'a refusal sends no coin signal');
  await solve(page, 0);
  const all = await signals(page);
  assert.deepEqual(all.slice(-3), ['mark', 'coin', 'solved']);
  assert.equal(all.filter((name) => name === 'solved').length, 1);
});

const REFUSED = 'No coin there.';
const GOAL = 'One coin per color, row and column. No touching.';
const message = (page) => page.textContent('#message');
const withClock = { setUp: (context) => context.clock.install() };
// Stops the clock where it is, so that only runFor moves it.
const stopClock = async (page) => page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));

visit('22: a wrong square refuses a coin, keeps its mark and costs nothing', PHONE, async (page) => {
  await coin(page, right(0)[0]);
  const index = wrong(0)[6];
  await page.tap(square(index));
  const [before, kept, label] = [await states(page), await saved(page), await page.getAttribute(square(index), 'aria-label')];
  await page.tap(square(index));
  assert.deepEqual(await refused(page), [index]);
  assert.equal(await message(page), REFUSED);
  assert.deepEqual(await states(page), before);
  assert.deepEqual(await saved(page), kept);
  assert.equal(await page.getAttribute(square(index), 'aria-label'), label);
  assert.match(label, /^Row \d, column \d, color [A-H], mark$/);
  assert.equal(await page.locator('#board [data-mistake]').count(), 0);
  // The sign is there to see, on top of a mark that still shows.
  assert.ok(await page.locator(`${square(index)} >> .piece`).isVisible());
  const picture = (at) => page.locator(`${square(at)} >> .sign`).evaluate((one) => getComputedStyle(one).backgroundImage);
  assert.notEqual(await picture(index), 'none');
  assert.equal(await picture(right(0)[0]), 'none');
});

visit('51: a refusal is gone after a second, and trying again starts it over', PHONE, async (page) => {
  await stopClock(page);
  const [first, second] = wrong(0);
  await refuse(page, first);
  await page.clock.runFor(990);
  assert.deepEqual([await refused(page), await message(page)], [[first], REFUSED]);
  await page.click(square(first)); // again, just before the end
  await page.clock.runFor(990);
  assert.deepEqual([await refused(page), await message(page)], [[first], REFUSED]);
  await page.clock.runFor(10);
  assert.deepEqual([await refused(page), await message(page)], [[], GOAL]);

  await page.click(square(second)); // a mark
  await page.click(square(first));
  await page.click(square(second));
  assert.deepEqual(await refused(page), [second], 'only one shows');
  await page.clock.runFor(1000);
  assert.deepEqual(await refused(page), []);
}, withClock);

visit('51: a mark, coin, clear or board change ends a refusal at once, and its timer changes nothing later', PHONE, async (page) => {
  await stopClock(page);
  const [no, other] = wrong(0);
  const [spot] = right(0);
  await page.click(square(no));
  const ends = {
    mark: () => page.click(square(other)),
    'mark on a coin spot': () => page.click(square(spot)),
    coin: () => page.click(square(spot)),
    'coin cleared': () => page.click(square(spot)),
    'board opened': () => openBoard(page, 1),
    'board cleared': () => clear(page),
  };
  for (const [name, end] of Object.entries(ends)) {
    await openBoard(page, 0);
    await page.click(square(no));
    assert.deepEqual([await refused(page), await message(page)], [[no], REFUSED], name);
    await end();
    assert.deepEqual([await refused(page), await message(page), await page.textContent('#status')], [[], GOAL, ''], name);
  }
  // The last coin goes down while a refusal is showing.
  for (const index of right(0).slice(1)) await coin(page, index);
  await page.click(square(spot));
  await refuse(page, no);
  await page.click(square(spot));
  assert.deepEqual([await refused(page), await message(page)], [[], 'Solved!']);
  await page.clock.runFor(5000);
  assert.equal(await message(page), 'Solved!');
}, withClock);

visit('51: each refusal bumps the piece again, by at most a tenth of the square, and never moves the square', PHONE, async (page) => {
  const index = wrong(0)[0];
  await page.click(square(index));
  const { bumps, most, squareMoved } = await page.evaluate(async (at) => {
    const one = document.querySelectorAll('#board .square')[at];
    const piece = one.querySelector('.piece');
    const left = (part) => { const box = part.getBoundingClientRect(); return box.left + box.width / 2; };
    const [home, squareHome] = [left(piece), left(one)];
    const result = { bumps: 0, most: 0, squareMoved: 0 };
    piece.addEventListener('animationstart', () => { result.bumps++; });
    for (let i = 0; i < 3; i++) {
      one.click();
      const until = performance.now() + 120; // each try cuts the last one short
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame);
        result.most = Math.max(result.most, Math.abs(left(piece) - home) / one.offsetWidth);
        result.squareMoved = Math.max(result.squareMoved, Math.abs(left(one) - squareHome));
      }
    }
    return result;
  }, index);
  assert.equal(bumps, 3);
  assert.ok(most > 0.02 && most <= 0.1, `moved ${most} of a square`);
  assert.equal(squareMoved, 0);
});

visit('52: Enter, Space and the mouse are refused alike, and the focus stays, with its ring, on the square', COMPUTER, async (page) => {
  await listenIn(page);
  const index = wrong(0)[0];
  await page.focus(square(index));
  await page.keyboard.press('Enter');
  await signals(page);
  const tries = { Enter: () => page.keyboard.press('Enter'), Space: () => page.keyboard.press('Space'), mouse: () => page.click(square(index)) };
  for (const [name, tryIt] of Object.entries(tries)) {
    await tryIt();
    assert.deepEqual([await refused(page), await signals(page), await focused(page)], [[index], ['mistake'], index], name);
    if (name !== 'mouse') assert.ok(await page.evaluate(() => document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle === 'solid'), name);
  }
  await page.waitForTimeout(1100);
  assert.deepEqual([await refused(page), await focused(page)], [[], index]);
});

visit('53: the hidden line says every refusal, repeats too, and the solved message, but never the usual one', PHONE, async (page) => {
  await page.evaluate(() => {
    window.said = [];
    const line = document.querySelector('#status');
    new MutationObserver(() => window.said.push(line.textContent)).observe(line, { childList: true });
  });
  const said = () => page.evaluate(() => window.said.splice(0));
  assert.deepEqual(await page.$eval('#status', (one) => [one.getAttribute('role'), Boolean(one.closest('#game')), one.offsetWidth]), ['status', false, 1]);
  assert.equal(await page.getAttribute('#message', 'role'), null, 'the message on the screen is not read out too');

  const [index] = wrong(0);
  await page.click(square(index));
  await page.click(square(index));
  await page.waitForTimeout(1300);
  assert.deepEqual((await said()).filter(Boolean), [REFUSED]);
  await page.click(square(index));
  await page.waitForTimeout(200);
  await page.click(square(index));
  await page.waitForTimeout(1300);
  assert.deepEqual(await said(), ['', REFUSED, '', REFUSED], 'emptied before each repeat');
  await solve(page, 0);
  await page.waitForTimeout(300);
  assert.deepEqual((await said()).filter(Boolean), ['Solved!']);
});

// --- Solving, clearing, moving between boards ---

visit('20: Next Board follows the 5x5 and 6x6, and the 8x8 points back to the boards', PHONE, async (page) => {
  for (const number of [0, 1, 2]) {
    assert.equal(await page.getAttribute(`#boards button >> nth=${number}`, 'aria-pressed'), 'true');
    assert.equal(await page.isVisible('#next-board'), false);
    await solve(page, number);
    assert.match(await page.textContent('#message'), /^Solved!/);
    assert.equal(await page.isVisible('#next-board'), number < 2);
    if (number < 2) await page.click('#next-board');
  }
  assert.match(await page.textContent('#message'), /Pick a board/);
  await openBoard(page, 0);
  assert.equal((await states(page)).length, 25);
});

visit('54: a solved board reopens solved and silent, ignores taps, and can be played again after Clear', PHONE, async (page, open) => {
  await page.click(square(wrong(0)[0]));
  await solve(page, 0);
  const before = await states(page);
  const again = await open();
  await listenIn(again);
  assert.deepEqual([await message(again), await again.isVisible('#next-board')], ['Solved!', true]);
  await openBoard(again, 1);
  await openBoard(again, 0);
  for (const index of [wrong(0)[0], wrong(0)[1], right(0)[0]]) await again.click(square(index));
  assert.deepEqual([await states(again), await refused(again), await signals(again)], [before, [], []]);
  assert.equal(await again.textContent('#status'), '');
  assert.equal(await again.locator('[data-just-placed]').count(), 0);
  assert.equal(await isSolved(again), true);
  assert.equal(await again.locator('#board[data-just-solved]').count(), 0, 'the solved moment is not repeated');
  await again.click('#clear');
  await again.click('#clear-board .yes');
  assert.equal(await isSolved(again), false);
  assert.equal(await again.getAttribute('#boards button >> nth=0', 'aria-label'), '5×5, solved', 'it stays marked as solved');
  await solve(again, 0);
  assert.equal(await isSolved(again), true);
});

visit('18: Clear asks first, No keeps everything, and Yes empties only this board', PHONE, async (page) => {
  await page.click(square(3));
  await openBoard(page, 1);
  await coin(page, right(1)[0]);
  const before = await states(page);
  for (const leave of [() => page.click('#clear-board .no'), () => page.keyboard.press('Escape')]) {
    await page.click('#clear');
    assert.equal(await page.isVisible('#clear-board'), true);
    await leave();
    assert.equal(await page.isVisible('#clear-board'), false);
    assert.deepEqual(await states(page), before);
  }
  await page.click('#clear');
  await page.click('#clear-board .yes');
  assert.deepEqual(await states(page), Array(36).fill('empty'));
  await openBoard(page, 0);
  assert.equal((await states(page))[3], 'mark');
});

visit('21: How to Play opens on the first visit only, shows corner to corner and explains refusals', PHONE, async (page, open) => {
  assert.equal(await page.isVisible('#help'), true);
  assert.equal(await page.locator('#help .rules li').count(), 3);
  assert.match(await page.textContent('#help .rules li >> nth=2'), /corner to corner/);
  assert.equal(await page.locator('#help .rules li >> nth=2 >> .square[data-state=coin][data-mistake]').count(), 2);
  assert.equal(await page.isVisible(`text=A wrong square won't take a coin.`), true);
  await page.click('#help .close');
  const again = await open();
  assert.equal(await again.isVisible('#help'), false);
}, { firstVisit: true });

visit('21: How to Play can be reopened from every board without losing progress', PHONE, async (page) => {
  for (const number of [0, 1, 2]) {
    await openBoard(page, number);
    await coin(page, right(number)[0]);
    await refuse(page, wrong(number)[0]);
    const before = await states(page);
    await page.click('#how-to-play');
    assert.equal(await page.isVisible('#help'), true);
    await page.click('#help .close');
    assert.equal(await page.isVisible('#help'), false);
    assert.deepEqual(await states(page), before);
  }
});

// --- Patch edges ---

visit('squares show the sides where their patch ends', PHONE, async (page) => {
  const { patches } = BOARDS[0]; // aaaaa baacc baadc eeadd edddd
  const edges = await page.$$eval('#board .square', (all) => all.map((one) => one.dataset.edges));
  assert.equal(patches[0], 'aaaaa');
  assert.equal(edges[0], 'top bottom left');
  assert.equal(edges[1], 'top');
  assert.equal(edges[6], 'left');
  assert.equal(edges[24], 'right bottom');
});

// --- Saving ---

visit('36: every board, the solved list and the open board survive closing and reopening', PHONE, async (page, open) => {
  await solve(page, 0);
  await openBoard(page, 1);
  await page.click(square(3));
  await openBoard(page, 2);
  await coin(page, right(2)[1]);
  await page.click(square(wrong(2)[0]));
  const third = await states(page);
  await page.close();
  const again = await open();
  assert.deepEqual(await states(again), third);
  await openBoard(again, 1);
  assert.equal((await states(again))[3], 'mark');
  await openBoard(again, 0);
  assert.equal(await isSolved(again), true);
});

// A board from the first preview, with a coin on each wrong square in `bad`.
const oldBoard = (number, coins, bad) => Array(BOARDS[number].patches.length ** 2).fill('empty')
  .map((state, index) => (coins.includes(index) || bad.includes(index) ? 'coin' : state));
const OLD = {
  current: BOARDS[0].id,
  squares: {
    [BOARDS[0].id]: oldBoard(0, right(0), wrong(0).slice(0, 2)),
    [BOARDS[1].id]: oldBoard(1, right(1).slice(0, 2), wrong(1).slice(3, 6)),
  },
  solved: [BOARDS[2].id],
  seenHelp: true,
  muted: true,
  volume: 0.5,
  reducedMotion: null,
};
for (const art of ['quilt', 'felt', 'twill']) visit(`36: a first-preview save with the ${art} look opens as Pixel with its wrong coins as marks, silently`, PHONE, async (page) => {
  await listenIn(page);
  await artShown(page, 'pixel');
  assert.equal(await pressed(page, 'look'), 'Pixel');
  const first = await states(page);
  assert.equal(await isSolved(page), true, 'every right coin was there');
  assert.deepEqual(wrong(0).slice(0, 3).map((index) => first[index]), ['mark', 'mark', 'empty']);
  assert.equal(await message(page), 'Solved!');
  assert.deepEqual([await refused(page), await page.textContent('#status'), await page.locator('[data-just-solved], [data-just-placed]').count()], [[], '', 0]);
  const kept = await saved(page);
  assert.deepEqual(kept.solved.toSorted(), [BOARDS[0].id, BOARDS[2].id]);
  assert.deepEqual(kept.squares[BOARDS[0].id], first, 'the converted board is stored');
  await openBoard(page, 1);
  const second = await states(page);
  assert.deepEqual(right(1).map((index) => second[index]), ['coin', 'coin', ...Array(4).fill('empty')]);
  assert.deepEqual(wrong(1).slice(2, 7).map((index) => second[index]), ['empty', 'mark', 'mark', 'mark', 'empty']);
  await page.waitForTimeout(1200);
  assert.deepEqual(await signals(page), []);
  for (const index of right(1).slice(2)) await coin(page, index);
  assert.equal(await isSolved(page), true, 'and it can be finished');
}, { firstVisit: true, setUp: startWith(JSON.stringify({ ...OLD, art })) });

visit('37: only the preview\'s own save key is ever written', PHONE, async (page) => {
  await page.evaluate(() => { localStorage.setItem('brick-breaker', 'theirs'); localStorage.setItem('penny-patch', 'full game'); });
  await solve(page, 0);
  await page.click('#clear');
  await page.click('#clear-board .yes');
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).sort()), ['brick-breaker', 'penny-patch', KEY]);
  assert.deepEqual(await page.evaluate(() => [localStorage['brick-breaker'], localStorage['penny-patch']]), ['theirs', 'full game']);
  assert.equal((await saved(page)).current, BOARDS[0].id);
});

visit('38: the game plays on when the browser blocks saving', PHONE, async (page) => {
  assert.equal(await page.evaluate(() => { try { return Boolean(localStorage); } catch { return 'blocked'; } }), 'blocked');
  await solve(page, 0);
  assert.equal(await isSolved(page), true);
  await page.click('#next-board');
  await openBoard(page, 0);
  assert.equal(await isSolved(page), true, 'kept until the page closes');
}, {
  setUp: (context) => context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  }),
});

visit('38: the game opens and plays with a damaged save', PHONE, async (page) => {
  await solve(page, 0);
  assert.equal(await isSolved(page), true);
}, { setUp: (context) => context.addInitScript((key) => { if (location.protocol === 'http:') localStorage.setItem(key, '{"squares":{"5-20":["coin"'); }, KEY) });
