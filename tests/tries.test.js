// The three tries, "Out of tries", Erase, the list of boards and Continue.
// The numbers in the test names are the check numbers in the ticket's plan.
import assert from 'node:assert/strict';
import { BOARDS } from '../data/boards.js';
import {
  COMPUTER, FIRST, GOAL, HELP, LAST, MENU, PHONE, assertTries, centre, clear, coin, empty, focused, isFocusVisible, isSolved, listenIn, message, middle,
  openBoard, openPanels, phone, refuse, refused, right, saved, signals, solve, square, states, stopClock, tapAt, visit, withClock, wrong,
} from './visit.js';

const ID = BOARDS[0].id;
const OUT = 'No coin there. No tries left.';
const [ONE, TWO, THREE] = wrong(0);
const isErasing = async (page) => await page.getAttribute('#erase', 'aria-pressed') === 'true';

// Uses up every try on board 1.
const runOut = async (page) => { for (const index of [ONE, TWO, THREE]) await refuse(page, index); };
const panelOpens = (page) => page.waitForSelector('#out-of-tries[open]');
// Waits until Start Again takes presses.
const panelReady = async (page) => { await panelOpens(page); await page.waitForTimeout(600); };

// Board 1 as it should be after a restart.
async function assertStartedOver(page, name) {
  assert.deepEqual([await openPanels(page), await states(page), await message(page), await refused(page)], [[], empty(0), GOAL, []], name);
  await assertTries(page, 3);
}

// --- Tries ---

visit('58, 59: only the first try on each wrong square costs a try, and every count agrees', PHONE, async (page) => {
  await assertTries(page, 3);
  await page.tap(square(ONE));
  await assertTries(page, 3); // marking
  for (let i = 0; i < 3; i++) await page.tap(square(right(0)[0]));
  await assertTries(page, 3); // a coin put down and taken off
  await page.tap(square(ONE));
  await assertTries(page, 2, { isRefused: true });
  await page.tap(square(ONE));
  await assertTries(page, 2, { isRefused: true }); // the same square
  await page.tap('#erase');
  await page.tap(square(ONE));
  await page.tap('#erase');
  await coin(page, ONE);
  await assertTries(page, 2, { isRefused: true }); // erased in between
  await refuse(page, TWO);
  await assertTries(page, 1, { isRefused: true });
  await page.waitForTimeout(100);
  assert.equal(await page.textContent('#status'), await message(page), 'read out word for word');
  await page.waitForTimeout(1000);
  await assertTries(page, 1);
  await refuse(page, THREE);
  await assertTries(page, 0, { isRefused: true });
  await page.waitForTimeout(100);
  assert.equal(await page.textContent('#status'), OUT);
});

visit('60: used tries survive closing the page straight after the refusal, and switching boards', PHONE, async (page, open) => {
  let now = page;
  for (const [index, left] of [[ONE, 2], [TWO, 1]]) {
    await refuse(now, index);
    await now.close();
    now = await open();
    await openBoard(now, 0);
    await assertTries(now, left);
    assert.equal((await states(now))[index], 'mark');
  }
  await openBoard(now, 1);
  await assertTries(now, 3);
  await openBoard(now, 0);
  await assertTries(now, 1);
  assert.deepEqual((await saved(now)).tried, { [ID]: [ONE, TWO] });
});

visit('66: double-tapping every square in order runs out of tries on all 30 boards', PHONE, async (page) => {
  for (const [number, { patches }] of BOARDS.entries()) {
    await openBoard(page, number);
    let index = 0;
    for (; index < patches.length ** 2 && (await page.getAttribute('#tries', 'aria-label')) !== 'No tries left'; index++) {
      const point = await middle(page, index);
      await tapAt(page, point);
      await tapAt(page, point);
    }
    await assertTries(page, 0, { isRefused: true });
    assert.equal(await isSolved(page), false);
  }
  assert.deepEqual((await saved(page)).squares, {}, 'every one of them starts over');
});

// --- The third wrong try ---

const WAYS = {
  touch: { screen: PHONE, start: async (page) => tapAt(page, await centre(page, '.start-again')) },
  mouse: { screen: COMPUTER, start: async (page) => tapAt(page, await centre(page, '.start-again')) },
  Enter: { screen: COMPUTER, start: (page) => page.keyboard.press('Enter') },
  Space: { screen: COMPUTER, start: (page) => page.keyboard.press('Space') },
  Escape: { screen: COMPUTER, start: (page) => page.keyboard.press('Escape') },
};
for (const [way, { screen, start }] of Object.entries(WAYS)) {
  const isKey = !['touch', 'mouse'].includes(way);
  visit(`52, 61: the third wrong try by ${way} opens "Out of tries", which starts only that board over`, screen, async (page) => {
    // The same board, solved before, with another one started.
    await openBoard(page, 1);
    await coin(page, right(1)[0]);
    await refuse(page, wrong(1)[0]);
    const other = await states(page);
    await openBoard(page, 0);
    await solve(page, 0);
    await clear(page);
    await coin(page, right(0)[1]);

    const key = way === 'Escape' ? 'Enter' : way;
    const tryIt = async (index) => {
      if (isKey) await page.focus(square(index));
      for (let i = 0; i < 2; i++) await (isKey ? page.keyboard.press(key) : tapAt(page, await middle(page, index)));
    };
    await tryIt(ONE);
    await tryIt(TWO);
    await listenIn(page);
    await tryIt(THREE);
    const before = await states(page);
    assert.deepEqual([await refused(page), await message(page)], [[THREE], OUT]);
    assert.deepEqual([before[THREE], before[right(0)[1]]], ['mark', 'coin'], 'the old board still shows');
    if (isKey) assert.equal(await focused(page), THREE);
    await tryIt(THREE);
    await tryIt(right(0)[2]);
    assert.deepEqual([await states(page), await openPanels(page)], [before, []], 'taps do nothing');
    if (isKey) await page.focus(square(THREE));

    await panelOpens(page);
    assert.deepEqual([await refused(page), await message(page), await states(page)], [[], OUT, before]);
    await assertTries(page, 0, { isRefused: true });
    assert.equal(await focused(page), 'button start-again');
    if (isKey) assert.ok(await isFocusVisible(page));
    assert.deepEqual(await page.$$eval('#out-of-tries h2, #out-of-tries > p, #out-of-tries .button', (all) => all.map((one) => one.textContent)), [
      'Games', 'Out of tries', 'That was your third wrong try, so this board starts over.', 'Start Again',
    ]);
    if (!isKey) await tapAt(page, { x: 5, y: 5 });
    assert.deepEqual(await openPanels(page), ['out-of-tries'], 'a tap outside does nothing');
    await page.waitForTimeout(600);
    assert.deepEqual(await signals(page), ['mark', 'mistake']);
    await start(page);
    await page.waitForFunction(() => window.heard.length);
    await assertStartedOver(page);
    assert.deepEqual(await signals(page), ['clear'], 'once');
    assert.equal(await focused(page), THREE);
    assert.equal(await isFocusVisible(page), isKey);
    assert.equal(await page.textContent('#status'), '');

    const kept = await saved(page);
    assert.deepEqual([Object.keys(kept.squares), kept.tried, kept.solved], [[BOARDS[1].id], { [BOARDS[1].id]: [wrong(1)[0]] }, [ID]]);
    await openBoard(page, 1);
    assert.deepEqual(await states(page), other);
    await assertTries(page, 2);
  });
}

visit('62: closing the page during the third refusal or its panel leaves the board empty with three tries', PHONE, async (page, open) => {
  let now = page;
  for (const wait of [0, 1200]) {
    await runOut(now);
    await now.waitForTimeout(wait);
    assert.deepEqual(await openPanels(now), wait ? ['out-of-tries'] : []);
    await now.close();
    now = await open();
    assert.equal(await now.isVisible('#continue'), false);
    await openBoard(now, 0);
    await assertStartedOver(now, `after ${wait} ms`);
  }
});

visit('62: leaving with Boards during the third refusal cancels the panel silently and starts the board over', PHONE, async (page) => {
  await listenIn(page);
  await runOut(page);
  await signals(page);
  await page.tap('#open-list');
  assert.equal(await page.isVisible('#continue'), false);
  await page.waitForTimeout(1300);
  assert.deepEqual([await openPanels(page), await signals(page), await page.textContent('#status')], [[], [], '']);
  await openBoard(page, 0);
  await assertStartedOver(page);
  await page.waitForTimeout(1200);
  assert.deepEqual([await openPanels(page), await signals(page)], [[], []]);
  await refuse(page, ONE);
  await assertTries(page, 2, { isRefused: true });
});

visit('61: during the third refusal only Boards works', PHONE, async (page) => {
  await stopClock(page);
  await runOut(page);
  const before = await states(page);
  for (const button of ['#erase', '#clear', HELP, MENU]) {
    await page.click(button);
    assert.deepEqual([await openPanels(page), await isErasing(page), await states(page), await refused(page), await message(page)], [[], false, before, [THREE], OUT], button);
  }
  await page.clock.runFor(990);
  assert.deepEqual([await openPanels(page), await refused(page)], [[], [THREE]]);
  await page.clock.runFor(10);
  assert.deepEqual([await openPanels(page), await refused(page)], [['out-of-tries'], []]);
}, withClock);

visit('71: Start Again ignores presses that begin in the first half second, and Escape works at once', COMPUTER, async (page) => {
  await runOut(page);
  await panelOpens(page);
  await page.click('.start-again');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  assert.deepEqual(await openPanels(page), ['out-of-tries'], 'too soon');
  const { x, y } = await centre(page, '.start-again');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  assert.deepEqual(await openPanels(page), ['out-of-tries'], 'pressed too soon and let go later');
  await page.mouse.click(x, y);
  assert.deepEqual(await openPanels(page), []);

  await runOut(page);
  await panelOpens(page);
  await page.keyboard.press('Escape');
  assert.deepEqual(await openPanels(page), []);
});

for (const key of ['Enter', 'Space']) {
  visit(`71: holding ${key} from the third wrong try on never presses Start Again`, COMPUTER, async (page) => {
    for (const index of [ONE, TWO]) await refuse(page, index);
    await page.click(square(THREE));
    await page.focus(square(THREE));
    if (key === 'Space') await page.keyboard.press('Space'); // Space counts when it's let go
    await page.keyboard.down(key);
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(100);
      await page.keyboard.down(key);
    }
    assert.deepEqual(await openPanels(page), ['out-of-tries'], 'held');
    await page.keyboard.up(key);
    assert.deepEqual(await openPanels(page), ['out-of-tries'], 'let go');
    await page.keyboard.press(key);
    assert.deepEqual(await openPanels(page), []);
  });
}

visit('71: a screen reader can press Start Again without a key or a pointer', PHONE, async (page) => {
  await runOut(page);
  await panelReady(page);
  await page.$eval('.start-again', (button) => button.click());
  assert.deepEqual(await openPanels(page), []);
});

// --- Extra taps on Yes and Start Again ---

for (const [size, screen] of Object.entries({ '390x664': PHONE, '320x568': phone(320, 568), '844x340': phone(844, 340), '1920x1080': COMPUTER })) {
  const guarded = {
    'Yes, clear it': async (page) => {
      await page.click(square(ONE));
      await page.press('#clear', 'Enter');
      return centre(page, '#clear-board .yes');
    },
    'Start Again': async (page) => {
      await runOut(page);
      await panelReady(page);
      return centre(page, '.start-again');
    },
  };
  for (const [name, prepare] of Object.entries(guarded)) {
    visit(`18, 64: extra taps on "${name}" leave the board empty for two seconds, then count, at ${size}`, screen, async (page) => {
      const tapOn = async (point, times) => {
        const start = Date.now();
        await tapAt(page, point);
        const seen = [];
        for (const time of times) {
          await page.waitForTimeout(Math.max(0, start + time - Date.now()));
          await tapAt(page, point);
          await page.waitForTimeout(20);
          assert.deepEqual(await openPanels(page), []);
          seen.push((await states(page)).every((state) => state === 'empty'));
        }
        return seen;
      };
      const point = await prepare(page);
      const isOverBoard = await page.evaluate(([x, y]) => {
        const box = document.querySelector('#board').getBoundingClientRect();
        return x > box.left && x < box.right && y > box.top && y < box.bottom;
      }, [point.x, point.y]);
      assert.deepEqual(await tapOn(point, [100, 250, 1100, 1900]), [true, true, true, true], 'quick, then up to 0.9 seconds apart');
      await page.waitForTimeout(300);
      await tapAt(page, point);
      assert.equal((await states(page)).includes('mark'), isOverBoard, 'after two seconds taps there count, though they never stopped');

      await clear(page);
      assert.deepEqual(await tapOn(await prepare(page), [1150]), [!isOverBoard], 'a tap more than a second later counts');
    });
  }
}

visit('64: a first tap away from Yes or Start Again counts at once, and so does the next one', PHONE, async (page) => {
  for (const prepare of [
    async () => { await page.press('#clear', 'Enter'); return centre(page, '#clear-board .yes'); },
    async () => { await runOut(page); await panelReady(page); return centre(page, '.start-again'); },
  ]) {
    const button = await prepare();
    const point = await middle(page, right(0)[0]); // in the top row
    assert.ok(Math.hypot(point.x - button.x, point.y - button.y) > 60);
    await tapAt(page, button);
    await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    for (const state of ['mark', 'coin', 'empty']) {
      await tapAt(page, point);
      assert.equal((await states(page))[right(0)[0]], state);
    }
  }
});

// --- Erase ---

for (const [way, screen] of [['touch', PHONE], ['mouse', COMPUTER], ['keyboard', COMPUTER]]) {
  visit(`30, 63: Erase by ${way} empties marks and coins, places nothing and stays on until pressed again`, screen, async (page) => {
    const use = async (selector) => {
      if (way !== 'keyboard') return tapAt(page, await centre(page, selector));
      await page.focus(selector);
      return page.keyboard.press('Enter');
    };
    const spot = right(0)[0];
    await coin(page, spot);
    await refuse(page, ONE);
    await page.click(square(TWO));
    await listenIn(page);
    await use('#erase');
    assert.deepEqual([await isErasing(page), await message(page), await refused(page)], [true, 'Erasing. Tap a mark to remove it.', []], 'it ends the refusal');
    if (way === 'keyboard') assert.equal(await focused(page), 'erase');
    await page.waitForTimeout(100);
    assert.equal(await page.textContent('#status'), 'Erasing. Tap a mark to remove it.');
    for (const index of [ONE, spot]) {
      await use(square(index));
      assert.equal((await states(page))[index], 'empty');
      assert.deepEqual(await signals(page), ['clear']);
      await use(square(index));
      assert.equal((await states(page))[index], 'empty', 'an empty square stays empty');
      assert.deepEqual(await signals(page), []);
    }
    assert.deepEqual(await states(page), empty(0).with(TWO, 'mark'));
    assert.equal(await isErasing(page), true);
    await assertTries(page, 2);
    await use('#erase');
    assert.deepEqual([await isErasing(page), await message(page), await page.textContent('#status')], [false, GOAL, '']);
    await use(square(ONE));
    await use(square(ONE));
    await assertTries(page, 2, { isRefused: true }); // still free after erasing
  });
}

visit('63: Erase turns off when a board opens, clears or restarts and when the page closes', PHONE, async (page, open) => {
  const assertOff = async (at, name) => {
    assert.deepEqual([await isErasing(at), await message(at)], [false, GOAL], name);
    await at.click(square(ONE));
    assert.equal((await states(at))[ONE], 'mark', name);
  };
  await page.click('#erase');
  await openBoard(page, 0);
  await assertOff(page, 'opened again');
  await page.click('#erase');
  await clear(page);
  await assertOff(page, 'cleared');
  await clear(page);
  await runOut(page);
  await panelReady(page);
  await page.press('.start-again', 'Enter');
  await assertOff(page, 'restarted');
  await page.click('#erase');
  await page.close();
  const again = await open();
  await openBoard(again, 1);
  assert.equal(await isErasing(again), false, 'the page closed');
});

visit('63: a solved board hides the tries and Erase, but keeps their space', PHONE, async (page) => {
  const look = () => page.evaluate(() => ['#tries', '#erase'].map((one) => {
    const { x, y, width, height } = document.querySelector(one).getBoundingClientRect();
    return { place: [x, y, width, height], shows: document.querySelector(one).checkVisibility({ visibilityProperty: true }) };
  }));
  const before = await look();
  await solve(page, 0);
  assert.deepEqual(await look(), before.map((one) => ({ ...one, shows: false })));
  await clear(page);
  assert.deepEqual(await look(), before);
});

// --- The list and Continue ---

visit('19, 68: the game opens on the list, where all 30 boards can be opened on a first visit', PHONE, async (page) => {
  await page.click('#help .close');
  assert.deepEqual([await page.isVisible('#list'), await page.isVisible('#game'), await page.isVisible('#continue')], [true, false, false]);
  assert.equal(await page.textContent('#list h1'), 'Penny Patch');
  assert.deepEqual(await page.$$eval('.numbers', (all) => all.map((one) => [document.getElementById(one.getAttribute('aria-labelledby')).textContent, one.children.length])), [
    ['5×5', 6], ['6×6', 8], ['7×7', 8], ['8×8', 8],
  ]);
  for (const [number, { patches: { length: size } }] of BOARDS.entries()) {
    const button = page.locator('.number').nth(number);
    assert.deepEqual([await button.textContent(), await button.getAttribute('aria-label')], [String(number + 1), `Board ${number + 1}, ${size}×${size}`]);
    await openBoard(page, number);
    assert.equal((await states(page)).length, size ** 2);
    assert.equal(await page.textContent('#game h1'), `Board ${number + 1}`);
    assert.equal(await page.getAttribute('#board', 'aria-label'), `Board ${number + 1}, ${size}×${size}, 3 tries left`);
  }
}, { firstVisit: true });

visit('68: Continue opens the last board if it is unfinished, or else the first unfinished one', PHONE, async (page, open) => {
  const offers = async (at, number) => {
    if (await at.isVisible('#game')) await at.press('#open-list', 'Enter');
    if (number === null) return assert.equal(await at.isVisible('#continue'), false);
    return assert.equal(await at.textContent('#continue'), `Continue Board ${number + 1}`);
  };
  await offers(page, null); // opened, but nothing on it
  await openBoard(page, 7);
  await page.click(square(0));
  await offers(page, 7);
  await openBoard(page, 3);
  await refuse(page, wrong(3)[0]);
  await page.click('#erase');
  await page.click(square(wrong(3)[0]));
  await offers(page, 3); // only a used try
  await openBoard(page, 7);
  await offers(page, 7);
  await openBoard(page, 20);
  await offers(page, 3); // the last one is empty
  const again = await open();
  await offers(again, 3);
  await again.click('#continue');
  assert.equal(await again.textContent('#game h1'), 'Board 4');
  await assertTries(again, 2);
  await solve(again, 3);
  await offers(again, 7);
  await openBoard(again, 7);
  await clear(again);
  await offers(again, null);
  await openBoard(again, 3);
  await clear(again);
  await coin(again, right(3)[0]);
  await offers(again, 3); // solved before, and unfinished again
});

visit('69: opening a board goes to the top and focuses its first square, and Boards goes back to its button', phone(320, 568), async (page) => {
  for (const number of [0, FIRST[2], LAST]) {
    await openBoard(page, number);
    assert.deepEqual([await focused(page), await page.evaluate(() => scrollY)], [0, 0]);
    assert.equal(await isFocusVisible(page), true, 'by keyboard the ring shows');
    await page.press('#open-list', 'Enter');
    const { index, isInView } = await page.evaluate(() => {
      const one = document.activeElement;
      const { top, bottom } = one.getBoundingClientRect();
      return { index: [...document.querySelectorAll('.number')].indexOf(one), isInView: top >= 0 && bottom <= innerHeight };
    });
    assert.deepEqual([index, isInView], [number, true]);
  }
});

for (const [way, screen] of [['touch', PHONE], ['mouse', COMPUTER]]) {
  visit(`69: opening a board by ${way} shows no ring on its first square`, screen, async (page) => {
    await tapAt(page, await centre(page, '#help .close'));
    await tapAt(page, await centre(page, '.number >> nth=3'));
    assert.deepEqual([await focused(page), await isFocusVisible(page)], [0, false]);
    await solve(page, 3);
    await tapAt(page, await centre(page, '#next-board'));
    assert.deepEqual([await focused(page), await isFocusVisible(page)], [0, false]);
    await page.keyboard.press('ArrowRight');
    assert.deepEqual([await focused(page), await isFocusVisible(page)], [1, true]);
  }, { firstVisit: true });
}
