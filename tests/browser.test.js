// Playing the game in a real browser. See visit.js for how it is opened, and
// tries.test.js for the tries, Erase and the list of boards.
// The numbers in the test names are the check numbers in the ticket's plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS } from '../data/boards.js';
import {
  ANSWERS, COMPUTER, FIRST, GOAL, HELP, KEY, LAST, MENU, PHONE, assertTries, centre, clear, coin, empty, focused, isChromium, isFocusVisible, isSolved,
  listenIn, message, middle, openBoard, openPanels, phone, refuse, refused, right, saved, signals, solve, square, startWith, states, stopClock, tapAt, visit,
  withClock, wrong,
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

// --- Playing all 30 boards, one way at a time ---

for (const [way, screen] of [['touch', PHONE], ['mouse', COMPUTER]]) {
  visit(`17, 20, 30: all 30 boards can be solved one after another by ${way} alone`, screen, async (page) => {
    await tapAt(page, await centre(page, '#help .close'));
    await tapAt(page, await centre(page, '.number >> nth=0'));
    for (const [number, answer] of ANSWERS.entries()) {
      assert.equal(await page.textContent('#game h1'), `Board ${number + 1}`);
      for (const index of answer) {
        assert.equal(await isSolved(page), false);
        const spot = await middle(page, index);
        await tapAt(page, spot);
        await tapAt(page, spot);
      }
      assert.equal(await isSolved(page), true, `board ${number + 1}`);
      assert.match(await message(page), /^Solved!/);
      if (number < LAST) await tapAt(page, await centre(page, '#next-board'));
    }
    assert.equal(await page.isVisible('#next-board'), false);
    assert.equal(await message(page), 'Solved! Go to Boards to pick another.');
    await tapAt(page, await centre(page, '#open-list'));
    assert.equal(await page.locator('.number[data-solved]').count(), 30);
    assert.equal(await page.isVisible('#continue'), false);
  }, { firstVisit: true });
}

async function tabTo(page, target) {
  for (let i = 0; i < 12; i++) {
    if (await focused(page) === target) return;
    await page.keyboard.press('Tab');
  }
  assert.fail(`Tab never reached ${target}`);
}

visit('17, 30: all 30 boards can be solved by keyboard alone, with a visible focus', COMPUTER, async (page) => {
  const assertVisible = async () => assert.ok(await isFocusVisible(page), `focus shows on ${await focused(page)}`);
  await assertVisible();
  await page.keyboard.press('Enter'); // closes How to Play
  await tabTo(page, 'button number');
  await assertVisible();
  await page.keyboard.press('Enter');
  for (const [number, answer] of ANSWERS.entries()) {
    assert.equal(await focused(page), 0, 'the first square has the focus');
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
    assert.equal(await isSolved(page), true, `board ${number + 1}`);
    if (number === LAST) break;
    await tabTo(page, 'next-board');
    await assertVisible();
    await page.keyboard.press('Enter');
  }
}, { firstVisit: true });

visit('the arrow keys stop at the edges, and Tab goes Boards, Erase, the last square used, Clear', COMPUTER, async (page) => {
  await page.focus(square(0));
  for (const key of ['ArrowUp', 'ArrowLeft']) await page.keyboard.press(key);
  assert.equal(await focused(page), 0);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.focus('#open-list');
  for (const next of ['erase', 6, 'clear']) {
    await page.keyboard.press('Tab');
    assert.equal(await focused(page), next);
  }
  await page.keyboard.press('Shift+Tab');
  assert.equal(await focused(page), 6);
});

visit('52: holding Enter or Space counts as one tap, on an empty square and on a mark', COMPUTER, async (page) => {
  await listenIn(page);
  for (const [number, key] of ['Enter', 'Space'].entries()) {
    await page.focus(square(wrong(0)[number]));
    for (const signal of ['mark', 'mistake']) {
      for (let i = 0; i < 5; i++) await page.keyboard.down(key); // repeats after the first
      await page.keyboard.up(key);
      assert.deepEqual(await signals(page), [signal], key);
    }
  }
});

visit('64: holding Enter counts as one press on every button', COMPUTER, async (page) => {
  const hold = async (selector) => {
    await page.focus(selector);
    for (let i = 0; i < 6; i++) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
  };
  await page.click(square(3));
  await hold('#clear');
  assert.deepEqual(await openPanels(page), ['clear-board'], 'the question opens and nothing in it is pressed');
  await hold('#clear-board .yes');
  assert.deepEqual([await openPanels(page), await states(page)], [[], empty(0)], 'the question does not open again');
  await hold('#erase');
  assert.equal(await page.getAttribute('#erase', 'aria-pressed'), 'true');
  await hold('#open-list');
  assert.equal(await page.isVisible('#list'), true, 'no board opens');
  await hold('.number >> nth=1');
  assert.deepEqual(await states(page), empty(1), 'no square is marked');
  await solve(page, 1);
  await hold('#next-board');
  assert.deepEqual([await page.textContent('#game h1'), await states(page)], ['Board 3', empty(2)]);
});

// --- Tapping ---

visit('14: a right square goes mark, coin, empty, a wrong one stays marked, and no other square changes', PHONE, async (page) => {
  const steps = [[right(0)[1], ['mark', 'coin', 'empty']], [wrong(0)[4], ['mark', 'mark', 'mark']]];
  for (const [index, after] of steps) {
    for (const state of after) {
      await page.tap(square(index));
      assert.deepEqual(await states(page), empty(0).with(index, state));
    }
  }
});

chromiumOnly('15, 58: a touch that slides off its square does nothing, even if it comes back', PHONE, async (page) => {
  const touch = await touchscreen(page);
  const index = wrong(0)[5];
  const beside = index % 5 === 4 ? index - 1 : index + 1;
  const from = await middle(page, index);
  const next = await middle(page, beside);
  const slides = [[next], [next, from], [{ x: from.x, y: 5 }], [{ x: from.x + from.width * 0.6 * Math.sign(next.x - from.x), y: from.y }]];
  for (const state of ['empty', 'mark']) {
    for (const path of slides) {
      await touch('touchStart', [from]);
      for (const point of path) await touch('touchMove', [point]);
      await touch('touchEnd', []);
      assert.deepEqual(await states(page), empty(0).with(index, state));
      await assertTries(page, 3);
    }
    if (state === 'mark') break;
    await touch('touchStart', [from]);
    await touch('touchMove', [{ x: from.x + 12, y: from.y + 12 }]);
    await touch('touchEnd', []);
    assert.equal((await states(page))[index], 'mark', 'a wobble inside the square still counts');
  }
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
  assert.deepEqual(await states(page), empty(0));
});

chromiumOnly('16: ten quick taps on one square count as ten, and cost a wrong square one try', PHONE, async (page) => {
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
  await assertTries(page, 3);
  assert.deepEqual(await tenTaps(wrong(0)[4]), ['mark', ...Array(9).fill('mistake')]);
  await assertTries(page, 2, { isRefused: true });
});

// Taps on both sides of every line of a 7x7 and an 8x8, where four squares meet.
// Each has to change, or be refused by, the square it is in and no other. The
// board is cleared before a third wrong try would lock it.
async function tapBesideLines(page, tap) {
  const next = { empty: 'mark', mark: 'coin', coin: 'empty' };
  for (const number of FIRST.slice(2)) {
    const size = BOARDS[number].patches.length;
    await openBoard(page, number);
    const { x, y, width } = await page.locator('#board').boundingBox();
    const cell = width / size;
    let expected = empty(number);
    let tried = new Set();
    let refusals = 0;
    for (let line = 1; line < size; line++) {
      for (const [across, down] of [[-0.9, -0.9], [-0.3, -0.3], [-0.6, 0.6], [0.6, -0.6], [0.3, 0.3]]) {
        const column = across < 0 ? line - 1 : line;
        const row = down < 0 ? line - 1 : line;
        const index = row * size + column;
        const isWrong = () => expected[index] === 'mark' && !ANSWERS[number].includes(index);
        if (isWrong() && tried.size === 2 && !tried.has(index)) {
          await clear(page);
          expected = empty(number);
          tried = new Set();
        }
        const isRefused = isWrong();
        if (isRefused) { tried.add(index); refusals++; } else expected[index] = next[expected[index]];
        await tap({ x: x + line * cell + across, y: y + line * cell + down });
        const where = `${size}x${size}: ${across}, ${down} from line ${line}`;
        assert.deepEqual(await states(page), expected, where);
        assert.deepEqual(await refused(page), isRefused ? [index] : [], where);
      }
    }
    assert.ok(refusals > 1, `some were refused: ${refusals}`);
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
  for (const number of [FIRST[0], FIRST[2]]) {
    await openBoard(page, number);
    const { x, y, width } = await middle(page, 1);
    const line = x + width / 2;
    for (const [from, to] of [[line - 0.5, line + 0.5], [line + 0.5, line - 0.5]]) {
      await touch('touchStart', [{ x: from, y, radius: 12 }]);
      await touch('touchMove', [{ x: line + (from < line ? 10 : -10), y, radius: 12 }]);
      await touch('touchMove', [{ x: to, y, radius: 12 }]);
      await touch('touchEnd', []);
      assert.deepEqual(await states(page), empty(number));
    }
  }
});

// --- Double taps on buttons ---

async function doubleTap(page, selector, gap) {
  await page.locator(selector).scrollIntoViewIfNeeded(); // the list can be longer than the screen
  const point = await centre(page, selector);
  await tapAt(page, point);
  if (gap) await page.waitForTimeout(gap);
  await tapAt(page, point);
  await page.waitForTimeout(50);
}
const SCREENS = { '390x664': PHONE, '320x568': phone(320, 568), '844x340': phone(844, 340), '1920x1080': COMPUTER };

for (const [size, screen] of Object.entries(SCREENS)) {
  visit(`double-tapping Next Board only opens the next board at ${size}`, screen, async (page) => {
    await solve(page, 0);
    await doubleTap(page, '#next-board', 100);
    assert.deepEqual([await openPanels(page), await page.textContent('#game h1'), await states(page)], [[], 'Board 2', empty(1)]);
  });

  visit(`double-tapping Boards, a board in the list or Continue does only that at ${size}`, screen, async (page) => {
    await openBoard(page, 16);
    await page.click(square(48));
    const before = await states(page);
    await page.waitForTimeout(450);
    await doubleTap(page, '#open-list', 100);
    assert.deepEqual([await page.isVisible('#list'), await openPanels(page)], [true, []]);
    await page.waitForTimeout(450);
    await doubleTap(page, '#continue', 100);
    assert.deepEqual([await page.textContent('#game h1'), await openPanels(page), await states(page)], ['Board 17', [], before]);
    for (const number of [0, 9, 17, 25, 29]) {
      await page.press('#open-list', 'Enter');
      await doubleTap(page, `.number >> nth=${number}`, 100);
      assert.deepEqual([await page.textContent('#game h1'), await openPanels(page), await states(page)], [`Board ${number + 1}`, [], empty(number)]);
    }
  });

  visit(`double-tapping a button that opens or closes a panel does only that at ${size}`, screen, async (page) => {
    const check = async (panels) => {
      for (const [open, close] of panels) {
        await doubleTap(page, open, 100);
        assert.deepEqual(await openPanels(page), [close.slice(1).split(' ')[0]], open);
        await page.waitForTimeout(400);
        await doubleTap(page, close, 100);
        assert.deepEqual(await openPanels(page), [], close);
        await page.waitForTimeout(400);
      }
    };
    const panels = [[HELP, '#help .close'], [MENU, '#menu .close']];
    const before = [await states(page), await saved(page)];
    await check([...panels, ['#clear', '#clear-board .no']]);
    assert.deepEqual([await states(page), await saved(page)], before);
    await page.press('#open-list', 'Enter');
    await check(panels);
    assert.equal(await page.isVisible('#list'), true);
  }, { board: LAST });
}

visit('64: after a board opens or a panel closes, taps in the same place count again after 0.4 seconds, but elsewhere at once', PHONE, async (page) => {
  // Taps where the button was, at these times after it. `counts` says which do.
  const check = async (selector, times, counts, name) => {
    const point = await centre(page, selector);
    await tapAt(page, point);
    const start = Date.now();
    const seen = [];
    for (const time of times) {
      await page.waitForTimeout(Math.max(0, start + time - Date.now()));
      const before = await states(page);
      await tapAt(page, point);
      seen.push(JSON.stringify(await states(page)) !== JSON.stringify(before) || (await refused(page)).length > 0);
    }
    assert.deepEqual(seen, counts, name);
  };
  // Ignored taps don't start the wait over, and a quick double tap after it counts as two.
  const [times, counts] = [[120, 260, 430, 480], [false, false, true, true]];
  await page.press('#open-list', 'Enter');
  await check('.number >> nth=17', times, counts, 'a board in the list');
  await openBoard(page, 25);
  await page.press('#clear', 'Enter');
  await check('#clear-board .no', times, counts, 'closing a panel');

  await openBoard(page, 28);
  await page.press('#open-list', 'Enter');
  await tapAt(page, await centre(page, '.number >> nth=1'));
  await tapAt(page, await middle(page, 24)); // far from the button
  assert.deepEqual(await states(page), empty(1).with(24, 'mark'));
  await solve(page, 1);
  await tapAt(page, await centre(page, '#next-board'));
  await tapAt(page, await middle(page, 22)); // the bottom row, nearest the button
  assert.equal((await states(page))[22], 'mark');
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

  const spread = async (from, reach) => {
    const fingers = (gap) => [{ x: from.x - gap, y: from.y }, { x: from.x + gap, y: from.y }];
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

const REFUSED = 'No coin there. 2 tries left.';

visit('22: a wrong square refuses a coin, keeps its mark and costs a try only the first time', PHONE, async (page) => {
  await coin(page, right(0)[0]);
  const index = wrong(0)[6];
  await page.tap(square(index));
  const [before, kept, label] = [await states(page), await saved(page), await page.getAttribute(square(index), 'aria-label')];
  assert.deepEqual(kept.tried, {});
  for (let i = 0; i < 3; i++) {
    await page.tap(square(index));
    assert.deepEqual(await refused(page), [index]);
    assert.equal(await message(page), REFUSED);
    assert.deepEqual(await states(page), before);
    assert.deepEqual(await saved(page), { ...kept, tried: { [BOARDS[0].id]: [index] } });
  }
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
  assert.deepEqual([await refused(page), await message(page)], [[second], 'No coin there. 1 try left.'], 'only one shows');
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
  const presses = { Enter: () => page.keyboard.press('Enter'), Space: () => page.keyboard.press('Space'), mouse: () => page.click(square(index)) };
  for (const [name, tryIt] of Object.entries(presses)) {
    await tryIt();
    assert.deepEqual([await refused(page), await signals(page), await focused(page)], [[index], ['mistake'], index], name);
    if (name !== 'mouse') assert.ok(await isFocusVisible(page), name);
  }
  await page.waitForTimeout(1100);
  assert.deepEqual([await refused(page), await focused(page)], [[], index]);
});

visit('53: the hidden line says every refusal in full, repeats too, and the solved message, but never the usual one', PHONE, async (page) => {
  await page.evaluate(() => {
    window.said = [];
    const line = document.querySelector('#status');
    new MutationObserver(() => window.said.push(line.textContent)).observe(line, { childList: true });
  });
  const said = () => page.evaluate(() => window.said.splice(0));
  assert.deepEqual(await page.$eval('#status', (one) => [one.getAttribute('role'), Boolean(one.closest('main')), one.offsetWidth]), ['status', false, 1]);
  assert.equal(await page.getAttribute('#message', 'role'), null, 'the message on the screen is not read out too');

  const [index, other] = wrong(0);
  await page.click(square(index));
  await page.click(square(index));
  await page.waitForTimeout(1300);
  assert.deepEqual((await said()).filter(Boolean), [REFUSED]);
  await page.click(square(index));
  await page.waitForTimeout(200);
  await page.click(square(index));
  await page.waitForTimeout(1300);
  assert.deepEqual(await said(), ['', REFUSED, '', REFUSED], 'emptied before each repeat');
  await coin(page, other);
  await page.waitForTimeout(200);
  assert.deepEqual((await said()).filter(Boolean), ['No coin there. 1 try left.']);
  await solve(page, 0);
  await page.waitForTimeout(300);
  assert.deepEqual((await said()).filter(Boolean), ['Solved!']);
});

// --- Solving, clearing, moving between boards ---

visit('54: a solved board reopens solved and silent, ignores taps, and can be played again after Clear', PHONE, async (page, open) => {
  await page.click(square(wrong(0)[0]));
  await solve(page, 0);
  const before = await states(page);
  const again = await open();
  await listenIn(again);
  await openBoard(again, 0);
  assert.deepEqual([await message(again), await again.isVisible('#next-board')], ['Solved!', true]);
  assert.equal(await again.getAttribute('#board', 'aria-label'), 'Board 1, 5×5, solved');
  await openBoard(again, 1);
  await openBoard(again, 0);
  for (const index of [wrong(0)[0], wrong(0)[1], right(0)[0]]) await again.click(square(index));
  assert.deepEqual([await states(again), await refused(again), await signals(again)], [before, [], []]);
  assert.equal(await again.textContent('#status'), '');
  assert.equal(await again.locator('[data-just-placed]').count(), 0);
  assert.equal(await isSolved(again), true);
  assert.equal(await again.locator('#board[data-just-solved]').count(), 0, 'the solved moment is not repeated');
  await clear(again);
  assert.equal(await isSolved(again), false);
  await assertTries(again, 3);
  await again.press('#open-list', 'Enter');
  assert.equal(await again.getAttribute('.number >> nth=0', 'aria-label'), 'Board 1, 5×5, solved', 'it stays marked as solved');
  assert.equal(await again.locator('.number[data-solved]').count(), 1);
  await openBoard(again, 0);
  await solve(again, 0);
  assert.equal(await isSolved(again), true);
});

visit('18: Clear asks first, No keeps everything, and Yes empties only this board and gives three tries', PHONE, async (page) => {
  await page.click(square(3));
  await refuse(page, wrong(0)[0]);
  const first = await states(page);
  await openBoard(page, 1);
  await coin(page, right(1)[0]);
  await refuse(page, wrong(1)[0]);
  const before = await states(page);
  for (const leave of [() => page.click('#clear-board .no'), () => page.keyboard.press('Escape')]) {
    await page.click('#clear');
    assert.equal(await page.isVisible('#clear-board'), true);
    assert.match(await page.textContent('#clear-board p'), /three tries again/);
    await leave();
    assert.equal(await page.isVisible('#clear-board'), false);
    assert.deepEqual(await states(page), before);
    await page.waitForTimeout(1050); // until the refusal is over
    await assertTries(page, 2);
  }
  await page.click('#clear');
  await page.click('#clear-board .yes');
  assert.deepEqual(await states(page), empty(1));
  await assertTries(page, 3);
  await refuse(page, wrong(1)[0]);
  await assertTries(page, 2, { isRefused: true }); // no square counts as tried any more
  await openBoard(page, 0);
  assert.deepEqual(await states(page), first);
  await assertTries(page, 2);
});

visit('21: How to Play opens on the first visit only, and explains touching, refusals, tries, the restart and Erase', PHONE, async (page, open) => {
  assert.equal(await page.isVisible('#help'), true);
  assert.equal(await page.isVisible('#list'), true, 'over the list');
  assert.equal(await page.locator('#help .rules li').count(), 3);
  assert.match(await page.textContent('#help .rules li >> nth=2'), /corner to corner/);
  assert.equal(await page.locator('#help .rules li >> nth=2 >> .square[data-state=coin][data-mistake]').count(), 2);
  for (const words of [/A wrong square won't take a coin/, /one of your three tries/, /After three wrong tries, the board starts over/, /turn on Erase/]) {
    assert.match(await page.textContent('#help .scroll'), words);
  }
  await page.click('#help .close');
  const again = await open();
  assert.equal(await again.isVisible('#help'), false);
}, { firstVisit: true });

visit('21: How to Play can be reopened from the list and every size of board without losing progress', PHONE, async (page) => {
  for (const number of FIRST) {
    await openBoard(page, number);
    await coin(page, right(number)[0]);
    await refuse(page, wrong(number)[0]);
    const before = [await states(page), await saved(page)];
    await page.click(HELP);
    assert.equal(await page.isVisible('#help'), true);
    await page.click('#help .close');
    assert.equal(await page.isVisible('#help'), false);
    assert.deepEqual([await states(page), await saved(page)], before);
  }
  await page.press('#open-list', 'Enter');
  const before = await saved(page);
  await page.click(HELP);
  await page.click('#help .close');
  assert.deepEqual([await page.isVisible('#list'), await saved(page)], [true, before]);
});

visit("65: every button's name includes the words it shows", phone(320, 568), async (page) => {
  const check = async (least) => {
    const names = await page.evaluate(() => [...document.querySelectorAll('.button')]
      .filter((one) => one.checkVisibility({ visibilityProperty: true }))
      .map((one) => [one.innerText.replaceAll('\n', '').trim(), one.getAttribute('aria-label') ?? one.innerText.trim()]));
    assert.ok(names.length >= least, `${names.length} buttons`);
    // Voice control ignores capitals, so "Games" matches "Back to games".
    for (const [shown, name] of names) assert.ok(shown && name.toLowerCase().includes(shown.toLowerCase()), `"${shown}" is named "${name}"`);
  };
  await solve(page, 0);
  await check(5);
  await clear(page);
  await page.click(square(0));
  await check(5);
  await page.press('#open-list', 'Enter');
  await check(33);
  assert.equal(await page.textContent('#continue'), 'Continue Board 1');
  await page.press(HELP, 'Enter');
  await check(33);
});

// --- Patch edges ---

visit('squares show the sides where their patch ends', PHONE, async (page) => {
  const { patches } = BOARDS[0];
  const edges = await page.$$eval('#board .square', (all) => all.map((one) => one.dataset.edges));
  assert.deepEqual(patches, ['aaaaa', 'bcaac', 'bcccc', 'bdddc', 'dddec']);
  assert.equal(edges[0], 'top bottom left');
  assert.equal(edges[2], 'top');
  assert.equal(edges[5], 'top right left');
  assert.equal(edges[12], 'top bottom');
  assert.equal(edges[23], 'top right bottom left');
});

// --- Saving ---

visit('36: every board, used tries, tried squares and the solved list survive closing and reopening', PHONE, async (page, open) => {
  await solve(page, 0);
  await openBoard(page, 1);
  await page.click(square(wrong(1)[3]));
  await openBoard(page, LAST);
  await coin(page, right(LAST)[1]);
  await refuse(page, wrong(LAST)[0]);
  const third = await states(page);
  await page.close();
  const again = await open();
  assert.deepEqual(await again.$$eval('.number[data-solved]', (all) => all.map((one) => one.textContent)), ['1']);
  await openBoard(again, LAST);
  assert.deepEqual(await states(again), third);
  await assertTries(again, 2);
  await again.click(square(wrong(LAST)[0]));
  await assertTries(again, 2, { isRefused: true }); // this square was already tried
  await openBoard(again, 1);
  assert.equal((await states(again))[wrong(1)[3]], 'mark');
  await assertTries(again, 3);
  await openBoard(again, 0);
  assert.equal(await isSolved(again), true);
});

visit("37: only the game's own save key is ever written, and the preview's is never read", PHONE, async (page) => {
  const theirs = { 'brick-breaker': 'theirs', 'penny-patch-preview': `{"solved":["${BOARDS[4].id}"],"seenHelp":true,"muted":true}` };
  await solve(page, 0);
  await clear(page);
  await refuse(page, wrong(0)[0]);
  assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), { ...theirs, [KEY]: JSON.stringify(await saved(page)) });
  assert.deepEqual([(await saved(page)).current, (await saved(page)).muted], [BOARDS[0].id, false]);
  await page.press('#open-list', 'Enter');
  assert.deepEqual(await page.$$eval('.number[data-solved]', (all) => all.map((one) => one.textContent)), ['1']);
}, {
  setUp: (context) => context.addInitScript((id) => {
    if (location.protocol !== 'http:') return;
    localStorage['brick-breaker'] ??= 'theirs';
    localStorage['penny-patch-preview'] ??= `{"solved":["${id}"],"seenHelp":true,"muted":true}`;
  }, BOARDS[4].id),
});

visit('38: the game plays on when the browser blocks saving', PHONE, async (page) => {
  assert.equal(await page.evaluate(() => { try { return Boolean(localStorage); } catch { return 'blocked'; } }), 'blocked');
  await solve(page, 0);
  assert.equal(await isSolved(page), true);
  await page.click('#next-board');
  await refuse(page, wrong(1)[0]);
  await openBoard(page, 0);
  assert.equal(await isSolved(page), true, 'kept until the page closes');
  await openBoard(page, 1);
  await assertTries(page, 2);
}, {
  setUp: (context) => context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  }),
});

visit('38: the game opens and plays with a save that is cut short', PHONE, async (page) => {
  await solve(page, 0);
  assert.equal(await isSolved(page), true);
}, { setUp: startWith(`{"squares":{"${BOARDS[0].id}":["coin"`) });

visit('38: damaged tries go back to three, and the board stays and plays', PHONE, async (page) => {
  const [first, second, third] = wrong(0);
  assert.deepEqual(await states(page), empty(0).with(first, 'mark').with(right(0)[0], 'coin'));
  await assertTries(page, 3);
  for (const [index, left] of [[first, 2], [second, 1]]) {
    if ((await states(page))[index] === 'empty') await page.click(square(index));
    await page.click(square(index));
    await assertTries(page, left, { isRefused: true });
  }
  assert.equal((await states(page))[third], 'empty');
}, {
  setUp: startWith(JSON.stringify({
    seenHelp: true,
    squares: { [BOARDS[0].id]: empty(0).with(wrong(0)[0], 'mark').with(right(0)[0], 'coin') },
    tried: { [BOARDS[0].id]: wrong(0).slice(0, 3) },
  })),
});
