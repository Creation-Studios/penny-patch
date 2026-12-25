// The art, measured from pictures of the drawn page. The numbers in the test names
// are the check numbers in the ticket's plan. Each measurement returns the problems
// it finds. It must find none in the real art, and must find the right one in every
// piece of bad art listed with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS } from '../data/boards.js';
import { COMPUTER, FIRST, KEY, LAST, artShown, openBoard, phone, refuse, right, square, startWith, visit, wrong } from './visit.js';

const SMALL = { ...phone(320, 568), reducedMotion: 'reduce' };
const SCREENS = {
  '320x568': SMALL,
  '390x844, three dots to a pixel': { ...phone(390, 844), deviceScaleFactor: 3, reducedMotion: 'reduce' },
  '844x340': { ...phone(844, 340), reducedMotion: 'reduce' },
  '1920x1080': { ...COMPUTER, reducedMotion: 'reduce' },
};

// --- Colors ---

const LINEAR = Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
// Brightness from 0 to 1, which is all that's left with the color removed.
const light = ([r, g, b]) => 0.2126 * LINEAR[r] + 0.7152 * LINEAR[g] + 0.0722 * LINEAR[b];
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

function toLab(color) {
  const [r, g, b] = color.map((v) => LINEAR[Math.round(v)]);
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// How different two Lab colors look, on the CIEDE2000 scale.
function difference([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180;
  const far = (c) => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
  const stretch = 1 + 0.5 * (1 - far((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2));
  const [C1, C2] = [Math.hypot(a1 * stretch, b1), Math.hypot(a2 * stretch, b2)];
  const angle = (a, b) => (a || b ? (Math.atan2(b, a) / rad + 360) % 360 : 0);
  const [h1, h2] = [angle(a1 * stretch, b1), angle(a2 * stretch, b2)];
  const gray = C1 * C2 === 0;
  let turn = gray ? 0 : h2 - h1;
  if (turn > 180) turn -= 360;
  if (turn < -180) turn += 360;
  const L = (L1 + L2) / 2;
  const C = (C1 + C2) / 2;
  let h = h1 + h2;
  if (!gray) h = Math.abs(h1 - h2) <= 180 ? h / 2 : (h + (h < 360 ? 360 : -360)) / 2;
  const T = 1 - 0.17 * Math.cos((h - 30) * rad) + 0.24 * Math.cos(2 * h * rad)
    + 0.32 * Math.cos((3 * h + 6) * rad) - 0.2 * Math.cos((4 * h - 63) * rad);
  const dL = (L2 - L1) / (1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2));
  const dC = (C2 - C1) / (1 + 0.045 * C);
  const dH = (2 * Math.sqrt(C1 * C2) * Math.sin((turn / 2) * rad)) / (1 + 0.015 * C * T);
  const twist = -2 * far(C) * Math.sin(60 * rad * Math.exp(-(((h - 275) / 25) ** 2)));
  return Math.sqrt(dL ** 2 + dC ** 2 + dH ** 2 + twist * dC * dH);
}

test('27: the color scale gives the published values', () => { // from Sharma, Wu and Dalal's test data
  assert.equal(difference([50, 2.6772, -79.7751], [50, 0, -82.7485]).toFixed(4), '2.0425');
  assert.equal(difference([50, 2.5, 0], [61, -5, 29]).toFixed(4), '22.8977');
});

// --- Pictures ---

// A picture of one element. `at` takes places from 0 to 1 across and down.
async function photo(page, selector) {
  const png = await page.locator(selector).screenshot();
  const { width, height, dots, text } = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
    canvas.drawImage(image, 0, 0);
    const { data } = canvas.getImageData(0, 0, image.width, image.height);
    let bytes = '';
    for (let i = 0; i < data.length; i += 32768) bytes += String.fromCharCode(...data.subarray(i, i + 32768));
    return { width: image.width, height: image.height, dots: devicePixelRatio, text: btoa(bytes) };
  }, png.toString('base64'));
  const data = Buffer.from(text, 'base64');
  return part({ width, height, dots, data }, 0, 0, 1, 1);
}

// Part of a picture, also from 0 to 1.
function part({ width, height, dots, data }, left, top, across, down) {
  const at = (x, y) => {
    const column = Math.min(width - 1, Math.max(0, Math.floor((left + x * across) * width)));
    const row = Math.min(height - 1, Math.max(0, Math.floor((top + y * down) * height)));
    const i = (row * width + column) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  return { width, height, dots, data, at, area: (width * across * height * down) / dots ** 2 };
}
const cell = (picture, size, index) => part(picture, (index % size) / size, Math.floor(index / size) / size, 1 / size, 1 / size);

// Places spread evenly over a picture, leaving out `edge` on each side.
function places(edge = 0, steps = 60) {
  const line = Array.from({ length: steps }, (_, i) => edge + ((i + 0.5) / steps) * (1 - 2 * edge));
  return line.flatMap((y) => line.map((x) => [x, y]));
}

// How much of two pictures differs by at least 3 to 1 in brightness, as an area in
// the page's own pixels, so it's the same on every screen.
function changed(one, other) {
  const all = places();
  return one.area * (all.filter(([x, y]) => contrast(light(one.at(x, y)), light(other.at(x, y))) >= 3).length / all.length);
}

const blur = (page) => page.evaluate(() => document.activeElement.blur());
const setOn = (page, name, squares) => page.$$eval('#board .square', (all, [attribute, on]) => {
  all.forEach((one, index) => one.toggleAttribute(attribute, on.includes(index)));
}, [name, squares]);

// Prints the three lowest measurements, so a run shows how much room is left.
const note = (what, all) => console.log(`${what}, lowest: ${all.toSorted((a, b) => a[1] - b[1]).slice(0, 3).map(([name, value]) => `${name} ${value.toFixed(2)}`).join(', ')}`);

// --- Measuring real and bad art ---

const add = (rules) => (css) => `${css}\n${rules}`;
const swap = (from, to) => (css) => css.replaceAll(from, to);

// Tests the real art on every screen, then each piece of bad art on the first.
// `bad` has a name, how to spoil the stylesheet, and the problem to expect.
function measure(name, screens, find, bad, setUp) {
  for (const [size, screen] of Object.entries(screens)) {
    visit(`${name} (${size})`, screen, async (page) => {
      await artShown(page);
      assert.deepEqual(await find(page), []);
    }, { board: null, setUp });
  }
  for (const [what, spoil, expected] of bad) {
    visit(`${name}: the test catches ${what}`, Object.values(screens)[0], async (page) => {
      await artShown(page);
      const problems = await find(page);
      assert.ok(problems.some((problem) => expected.test(problem)), `found only: ${problems.join('; ') || 'nothing'}`);
    }, {
      board: null,
      setUp: async (context) => {
        await setUp?.(context);
        await context.route('**/art/toy/style.css', async (route) => {
          const response = await route.fetch();
          const css = await response.text();
          assert.notEqual(spoil(css), css, 'the art was spoiled');
          await route.fulfill({ response, body: spoil(css) });
        });
      },
    });
  }
}

// --- 25: borders ---

// Looks across every line between two patches, at three places along it.
async function findWeakBorders(page, boards) {
  const found = [];
  const all = [];
  for (const number of boards) {
    await openBoard(page, number);
    await blur(page);
    const picture = await photo(page, '#board');
    const { patches } = BOARDS[number];
    const size = patches.length;
    const step = 0.25 / (picture.width / size);
    patches.forEach((line, row) => [...line].forEach((patch, column) => {
      for (const [down, across] of [[0, 1], [1, 0]]) {
        const other = patches[row + down]?.[column + across];
        if (other === undefined || other === patch) continue;
        for (const along of [0.35, 0.5, 0.65]) {
          // `d` is the distance from the line, in squares.
          const at = (d) => light(picture.at(...(across ? [column + 1 + d, row + along] : [column + along, row + 1 + d]).map((v) => v / size)));
          let border = 1;
          for (let d = -0.08; d <= 0.08; d += step) border = Math.min(border, at(d));
          const weakest = Math.min(...[-0.3, -0.22, 0.22, 0.3].map((d) => contrast(at(d), border)));
          const name = `board ${number + 1}, ${patch} to ${other} ${across ? 'across' : 'down'}`;
          all.push([name, weakest]);
          if (weakest < 3) found.push(`${name}: ${weakest.toFixed(2)}`);
        }
      }
    }));
  }
  note(`contrast at ${all.length} places on borders`, all);
  return found;
}

const BORDERS = '25: every patch border stands out from the squares beside it, without color';
const badBorders = [
  ['borders that are too pale', add('.square { background: #5a5a8a; }'), /^board/],
  ['borders missing between squares side by side', add('.square { --l: 0 !important; --r: 0 !important; }'), /across/],
  ['one color that is too dark', add('[data-patch="e"] { --c: #4a2f8a; }'), /e to|to e/],
];
measure(`${BORDERS}, on all 30 boards`, { '320x568': SMALL }, (page) => findWeakBorders(page, [...BOARDS.keys()]), []);
measure(`${BORDERS}, at every board size`, SCREENS, (page) => findWeakBorders(page, [...FIRST, LAST]), badBorders);

// --- 26, 27 and 28: the squares ---

// The last board's coin spots are one square of each of the eight colors. These are
// pictures of them in every state. Marks and coins are played. The game never shows
// eight signs at once, or the How to Play highlight on a board, so those are set.
async function photographSquares(page) {
  await openBoard(page, LAST);
  await blur(page);
  const size = BOARDS[LAST].patches.length;
  const spots = right(LAST);
  const take = async () => {
    const picture = await photo(page, '#board');
    return spots.map((index) => cell(picture, size, index));
  };
  const tapAll = async () => { for (const index of spots) await page.click(square(index)); await blur(page); };
  const pictures = { empty: await take() };
  await tapAll();
  pictures.mark = await take();
  const hide = await page.addStyleTag({ content: '.piece { visibility: hidden !important; }' });
  pictures.block = await take(); // what's behind a mark or a coin
  await hide.evaluate((one) => one.remove());
  await setOn(page, 'data-refused', spots);
  pictures.refused = await take();
  await setOn(page, 'data-refused', []);
  await tapAll();
  pictures.coin = await take();
  await setOn(page, 'data-mistake', spots);
  pictures.mistake = await take();
  return spots.map((index, i) => ({
    patch: BOARDS[LAST].patches.join('')[index],
    ...Object.fromEntries(Object.entries(pictures).map(([state, all]) => [state, all[i]])),
  }));
}

// The lowest contrast with the block behind, on its darkest and lightest parts.
function against(block) {
  const lights = places(0.15).map(([x, y]) => light(block.at(x, y))).sort((a, b) => a - b);
  const [dark, bright] = [0.01, 0.99].map((share) => lights[Math.floor(lights.length * share)]);
  return (color) => Math.min(contrast(light(color), dark), contrast(light(color), bright));
}

// The best contrast found going out from the middle, in the weakest direction.
function weakestWayOut(picture, block, angles, from, to) {
  const stand = against(block);
  return Math.min(...angles.map((angle) => {
    let best = 1;
    for (let r = from; r <= to; r += 0.005) best = Math.max(best, stand(picture.at(0.5 + r * Math.cos(angle), 0.5 + r * Math.sin(angle))));
    return best;
  }));
}
const AROUND = Array.from({ length: 72 }, (_, i) => (i * Math.PI) / 36);
const ARMS = [1, 3, 5, 7].map((i) => (i * Math.PI) / 4);

// How much of the space that a mark and a coin take up is shared, in percent.
function sharedShape(marked, coin, block) {
  const covers = (picture) => ([x, y]) => picture.at(x, y).reduce((sum, v, i) => sum + Math.abs(v - block.at(x, y)[i]), 0) > 40;
  const [inMark, inCoin] = [covers(marked), covers(coin)];
  const all = places();
  const either = all.filter((place) => inMark(place) || inCoin(place)).length;
  return either ? (100 * all.filter((place) => inMark(place) && inCoin(place)).length) / either : 100;
}

async function findWeakPieces(page) {
  const all = (await photographSquares(page)).map(({ patch, mark: marked, coin, block }) => ({
    patch,
    coin: weakestWayOut(coin, block, AROUND, 0.3, 0.46),
    mark: weakestWayOut(marked, block, ARMS, 0.1, 0.4),
    shared: sharedShape(marked, coin, block),
  }));
  note('coin contrast', all.map((one) => [one.patch, one.coin]));
  note('mark contrast', all.map((one) => [one.patch, one.mark]));
  note('coin and mark, percent not shared', all.map((one) => [one.patch, 100 - one.shared]));
  return all.flatMap(({ patch, coin, mark: marked, shared }) => [
    coin < 3 && `coin on ${patch}: ${coin.toFixed(2)}`,
    marked < 3 && `mark on ${patch}: ${marked.toFixed(2)}`,
    shared > 70 && `shape on ${patch}: ${shared.toFixed(0)}% shared`,
  ].filter(Boolean));
}
measure('26: coins and marks stand out on all eight colors, and differ in shape', SCREENS, findWeakPieces, [
  ['a coin with a pale outline', swap('%233d1c00', '%23ffb913'), /^coin/],
  ['a pale mark', swap("stroke='%231b2559' stroke-width='16'", "stroke='%23cfd8ea' stroke-width='16'"), /^mark/],
  ['a coin shaped like the mark', (css) => css.replace('[data-state="mark"] .piece {', '[data-state="mark"] .piece, [data-state="coin"] .piece {')
    .replace('\n[data-state="coin"] .piece {', '\n[data-unused] .piece {'), /^shape/],
]);

async function findCloseColors(page) {
  const colors = (await photographSquares(page)).map(({ patch, empty }) => {
    const all = places(0.1).map(([x, y]) => empty.at(x, y));
    return { patch, lab: toLab([0, 1, 2].map((i) => all.reduce((sum, color) => sum + color[i], 0) / all.length)) };
  });
  assert.equal(new Set(colors.map(({ patch }) => patch)).size, 8);
  const pairs = colors.flatMap((one, i) => colors.slice(i + 1).map((other) => [one.patch + other.patch, difference(one.lab, other.lab)]));
  note('color difference', pairs);
  assert.equal(pairs.length, 28);
  return pairs.filter(([, apart]) => apart < 15).map(([name, apart]) => `${name}: ${apart.toFixed(1)}`);
}
measure('27: every pair of the eight colors is easy to tell apart', SCREENS, findCloseColors, [
  ['a red too close to the orange', add('[data-patch="a"] { --c: #ff7a3c; }'), /^(af|fa)/],
]);

// --- 28: states ---

const LEAST = 36; // the area that has to change: 6 by 6 pixels in all
function tooAlike(pairs) {
  const areas = pairs.map(([name, one, other]) => [name, changed(one, other)]);
  note('area that changes', areas);
  return areas.filter(([, area]) => area < LEAST).map(([name, area]) => `${name}: only ${area.toFixed(1)} changes`);
}

const findAlikeSquares = async (page) => tooAlike((await photographSquares(page)).flatMap((one) => [
  [`sign on ${one.patch}`, one.mark, one.refused],
  [`highlight on ${one.patch}`, one.coin, one.mistake],
]));
measure('28: without color, the refusal sign and the How to Play highlight still show on all eight colors', SCREENS, findAlikeSquares, [
  ['a missing sign', add('[data-refused] .sign { background: none; }'), /^sign/],
  ['a highlight that only changes color', (css) => css.replace('[data-state="coin"][data-mistake] .piece {', '[data-unused] .piece {')
    .concat('\n[data-mistake] .piece { filter: hue-rotate(-30deg); }'), /^highlight/],
]);

async function findAlikeTools(page) {
  await openBoard(page, 0);
  await blur(page);
  const shots = async () => [await photo(page, '.try >> nth=1'), await photo(page, '.try >> nth=2')];
  const full = await shots();
  const off = await photo(page, '#erase');
  for (const index of wrong(0).slice(0, 2)) await refuse(page, index);
  const used = await shots();
  await page.click('#erase');
  await blur(page);
  const on = await photo(page, '#erase');
  return tooAlike([['second try', full[0], used[0]], ['third try', full[1], used[1]], ['Erase', off, on]]);
}
measure('28: without color, used tries and Erase turned on still show', SCREENS, findAlikeTools, [
  ['used tries that only change color', (css) => css.replace('\n.try[data-used] { background-image', '\n[data-unused] { background-image')
    .replace('\n.try { background-image', '\n.try, .try[data-used] { background-image')
    .concat('\n.try[data-used] { filter: hue-rotate(90deg); }'), /try/],
  ['Erase that only changes color', add('.button[aria-pressed="true"] { background: #fff0d0; color: #1b2559; box-shadow: inset 0 0 0 2px #1b2559, inset 0 -6px 0 1px #e8b9a0; }'), /^Erase/],
]);

const allSolved = JSON.stringify({ current: null, squares: {}, tried: {}, solved: BOARDS.map(({ id }) => id), seenHelp: true, muted: true, volume: 1, reducedMotion: null });
async function findAlikeButtons(page) {
  const numbers = () => page.$$eval('.number', (all) => all.map((one) => 'solved' in one.dataset));
  const shots = async () => { const all = []; for (const i of BOARDS.keys()) all.push(await photo(page, `.number >> nth=${i}`)); return all; };
  assert.deepEqual(await numbers(), BOARDS.map(() => true));
  const solved = await shots();
  // The sign on its own, because the number beside it moves too.
  await page.addStyleTag({ content: '.number::after { visibility: hidden !important; }' });
  const noSign = await shots();
  await page.evaluate((key) => { localStorage[key] = JSON.stringify({ ...JSON.parse(localStorage[key]), solved: [] }); }, KEY);
  await page.reload();
  await page.waitForSelector('#list');
  await artShown(page);
  assert.deepEqual(await numbers(), BOARDS.map(() => false));
  const unsolved = await shots();
  return tooAlike(solved.flatMap((one, i) => [[`board ${i + 1}`, one, unsolved[i]], [`sign on board ${i + 1}`, one, noSign[i]]]));
}
measure('28: without color, solved boards still show in the list', SCREENS, findAlikeButtons, [
  ['solved boards that only change color', add('.number[data-solved]::after { display: none; }'), /^board/],
  ['a pale tick', add('.number[data-solved]::after { filter: invert(1); opacity: 0.4; }'), /^sign/],
], startWith(allSolved));

// --- 56: lettering ---

// Collects the characters in everything that uses the game's lettering, with all 30
// headings and Continue buttons. Then draws each one with two different fonts to
// fall back on. If they come out different, the lettering doesn't have it.
async function findMissingLetters(page) {
  const used = new Set();
  const read = async () => {
    const words = await page.$$eval('h1, h2, .button', (all) => all.map((one) => {
      if (!getComputedStyle(one).fontFamily.includes('Penny Toy')) throw new Error(`${one.textContent} has other lettering`);
      return one.textContent;
    }).join(''));
    for (const letter of words.replace(/\s/g, '')) used.add(letter);
  };
  for (const number of BOARDS.keys()) {
    await openBoard(page, number);
    await page.press(square(0), 'Enter'); // so that Continue names it
    await read();
  }
  await page.press('#open-list', 'Enter');
  await read();
  for (const letter of '0123456789×') assert.ok(used.has(letter), `${letter} is used`);
  return page.evaluate((letters) => {
    const draw = (letter, font) => {
      const canvas = new OffscreenCanvas(80, 80).getContext('2d', { willReadFrequently: true });
      canvas.font = `48px ${font}`;
      canvas.fillText(letter, 10, 56);
      return canvas.getImageData(0, 0, 80, 80).data.join();
    };
    const blank = draw(' ', 'serif');
    return letters.flatMap((letter) => {
      if (draw(letter, 'serif') === draw(letter, 'monospace')) return [`${letter} can't be judged`];
      const drawn = draw(letter, '"Penny Toy", serif');
      return drawn === blank || drawn !== draw(letter, '"Penny Toy", monospace') ? [`${letter} is missing`] : [];
    });
  }, [...used]);
}
measure("56: the lettering has every character in the headings and buttons", { '320x568': SMALL }, findMissingLetters, [
  ['lettering without a 7', swap('font-display: swap;', 'font-display: swap; unicode-range: U+0-36, U+38-FFFF;'), /^7 is missing$/],
]);
