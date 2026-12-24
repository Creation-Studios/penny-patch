// Playing the preview in a real browser. See visit.js for how it is opened.
// The numbers in the test names are the check numbers in the ticket's plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS } from '../data/boards.js';
import {
  ANSWERS, COMPUTER, KEY, PHONE, coin, isChromium, isSolved, listenIn, middle, mistakes, openBoard, saved, signals, solve, square, states, visit,
} from './visit.js';

// Sends real touches through the browser. points: [{ x, y }], [] to lift.
async function touchscreen(page) {
  const session = await page.context().newCDPSession(page);
  return (type, points) => session.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(({ x, y }, id) => ({ id, x, y })),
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

visit('holding Enter counts as one tap', COMPUTER, async (page) => {
  await page.focus(square(0));
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter'); // repeats after the first
  await page.keyboard.up('Enter');
  assert.equal((await states(page))[0], 'mark');
});

// --- Tapping ---

visit('14: tapping goes mark, coin, empty, and changes no other square', PHONE, async (page) => {
  for (const state of ['mark', 'coin', 'empty']) {
    await page.tap(square(7));
    assert.deepEqual(await states(page), Array(25).fill('empty').with(7, state));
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
  const point = await middle(page, 7);
  const taps = [];
  for (let i = 0; i < 10; i++) taps.push(touch('touchStart', [point]), touch('touchEnd', []));
  await Promise.all(taps);
  const round = ['mark', 'coin', 'clear'];
  assert.deepEqual(await signals(page), [...round, ...round, ...round, 'mark']);
  assert.equal((await states(page))[7], 'mark');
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

// --- Mistakes and signals ---

visit('22: every clashing coin is highlighted at once, and the highlight goes when it is fixed', PHONE, async (page) => {
  await coin(page, 0);
  assert.deepEqual(await mistakes(page), []);
  await coin(page, 4); // same row
  assert.deepEqual(await mistakes(page), [0, 4]);
  await coin(page, 20); // same column as the first
  assert.deepEqual(await mistakes(page), [0, 4, 20]);
  await page.tap(square(0));
  assert.deepEqual(await mistakes(page), []);
  assert.equal((await states(page)).filter((state) => state === 'coin').length, 2, 'no other coin is lost');
});

visit('one signal each for mark, coin, clear and solved', PHONE, async (page) => {
  await listenIn(page);
  for (const name of ['mark', 'coin', 'clear']) {
    await page.tap(square(0));
    assert.deepEqual(await signals(page), [name]);
  }
  await solve(page, 0);
  const all = await signals(page);
  assert.deepEqual(all.slice(-3), ['mark', 'coin', 'solved']);
  assert.equal(all.filter((name) => name === 'solved').length, 1);
});

const withClock = { setUp: (context) => context.clock.install() };

visit('the mistake signal waits a second, then comes once per coin placed', PHONE, async (page) => {
  await listenIn(page);
  await coin(page, 0);
  await coin(page, 4);
  await signals(page);
  await page.clock.runFor(950);
  assert.deepEqual(await signals(page), []);
  await page.clock.runFor(5000);
  assert.deepEqual(await signals(page), ['mistake']);
}, withClock);

visit('the mistake signal is dropped if the coin is cleared, the clash is fixed or the board is left', PHONE, async (page) => {
  await listenIn(page);
  await coin(page, 0);
  const cancels = {
    cleared: () => page.click(square(4)),
    fixed: () => page.click(square(0)),
    left: () => openBoard(page, 1),
  };
  for (const [name, cancel] of Object.entries(cancels)) {
    await coin(page, 4);
    assert.deepEqual(await mistakes(page), [0, 4], name);
    await cancel();
    await page.clock.runFor(5000);
    assert.ok(!(await signals(page)).includes('mistake'), name);
    if (name === 'fixed') { await page.click(square(4)); await coin(page, 0); }
  }
}, withClock);

visit('a saved board reopens with its highlights, but sends no signals and lands no coins', PHONE, async (page, open) => {
  await coin(page, 0);
  await coin(page, 4);
  assert.equal(await page.locator('[data-just-placed]').count(), 1);
  const again = await open();
  await listenIn(again);
  assert.deepEqual(await mistakes(again), [0, 4]);
  assert.equal(await again.locator('[data-just-placed]').count(), 0);
  await openBoard(again, 1);
  await openBoard(again, 0);
  await again.clock.runFor(5000);
  assert.deepEqual(await signals(again), []);
}, withClock);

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

visit('a solved board reopens showing its solution, and Clear lets it be played again', PHONE, async (page, open) => {
  await solve(page, 0);
  assert.equal(await page.locator('#board[data-just-solved]').count(), 1);
  const again = await open();
  assert.equal(await isSolved(again), true);
  assert.equal(await again.locator('#board[data-just-solved]').count(), 0, 'the solved moment is not repeated');
  await again.click('#clear');
  await again.click('#clear-board .yes');
  assert.equal(await isSolved(again), false);
  assert.equal(await again.getAttribute('#boards button >> nth=0', 'aria-label'), '5×5, solved', 'it stays marked as solved');
  await again.click(square(0));
  assert.equal((await states(again))[0], 'mark');
});

visit('18: Clear asks first, No keeps everything, and Yes empties only this board', PHONE, async (page) => {
  await page.click(square(3));
  await openBoard(page, 1);
  await coin(page, 5);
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

visit('21: How to Play opens on the first visit only, and shows corner to corner', PHONE, async (page, open) => {
  assert.equal(await page.isVisible('#help'), true);
  assert.equal(await page.locator('#help .rules li').count(), 3);
  assert.match(await page.textContent('#help .rules li >> nth=2'), /corner to corner/);
  assert.equal(await page.locator('#help .rules li >> nth=2 >> .square[data-state=coin][data-mistake]').count(), 2);
  await page.click('#help .close');
  const again = await open();
  assert.equal(await again.isVisible('#help'), false);
}, { firstVisit: true });

visit('21: How to Play can be reopened from every board without losing progress', PHONE, async (page) => {
  for (const number of [0, 1, 2]) {
    await openBoard(page, number);
    await coin(page, 1);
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
  await coin(page, 9);
  const third = await states(page);
  await page.close();
  const again = await open();
  assert.deepEqual(await states(again), third);
  await openBoard(again, 1);
  assert.equal((await states(again))[3], 'mark');
  await openBoard(again, 0);
  assert.equal(await isSolved(again), true);
});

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
