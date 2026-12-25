// The sound effects: the samples themselves, how they mix, and the real game
// with its mute and volume controls. Adapted from the sound designer's checks.
// The numbers in the test names are the check numbers in the ticket's plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NAMES, renderSound } from '../audio/sound.js';
import {
  MENU, PHONE, clear, coin, openBoard, press, refuse, right, solve, square, startWith, states, visit, wrong,
} from './visit.js';

test('34: five effects, each short, different, unclipped and free of clicks', () => {
  assert.deepEqual(NAMES, ['mark', 'coin', 'clear', 'mistake', 'solved']);
  for (const rate of [44100, 48000]) {
    const seen = new Set();
    for (const name of NAMES) {
      const samples = renderSound(name, rate);
      const peak = samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
      assert.ok(peak > 0.1 && peak < 0.99, `${name} peaks at ${peak}`);
      assert.ok(samples.every(Number.isFinite), name);
      assert.equal(Math.abs(samples[0]), 0, name);
      assert.equal(Math.abs(samples.at(-1)), 0, name);
      assert.ok(samples.length < rate, `${name} is under a second`);
      seen.add(samples.length);
    }
    assert.equal(seen.size, 5);
  }
});

test('34, 39: the sound code has no loop, audio files or web addresses', async () => {
  const code = await readFile(new URL('../audio/sound.js', import.meta.url), 'utf8');
  assert.doesNotMatch(code, /https?:|fetch\(|XMLHttpRequest|\.(mp3|wav|ogg|m4a)\b|\.loop\b/);
});

// Mixes a plan of [seconds, call, value] and measures what comes out.
const mix = (page, plan, seconds = 2) => page.evaluate(async ({ plan, seconds }) => {
  const rate = 48000;
  const ctx = new OfflineAudioContext(1, rate * seconds, rate);
  Object.defineProperty(ctx, 'state', { get: () => 'running' });
  window.AudioContext = function () { return ctx; };
  const { createSound } = await import('./audio/sound.js');
  const sound = createSound();
  sound.unlock();
  const at = new Map();
  for (const [time, call, value] of plan) {
    const key = (Math.round((time * rate) / 128) * 128) / rate;
    if (!at.has(key)) at.set(key, []);
    at.get(key).push([call, value]);
  }
  for (const [time, calls] of at) {
    const apply = () => calls.forEach(([call, value]) => sound[call](value));
    if (time === 0) apply();
    else ctx.suspend(time).then(() => { apply(); ctx.resume(); });
  }
  const data = (await ctx.startRendering()).getChannelData(0);
  const loudest = (from) => data.slice(from).reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  let jump = 0;
  for (let i = 1; i < data.length; i++) jump = Math.max(jump, Math.abs(data[i] - data[i - 1]));
  return { peak: loudest(0), jump, soonAfter: loudest(Math.round(0.02 * rate)) };
}, { plan, seconds });

visit('35: quick taps do not pile up or click, and mute and volume change every effect', PHONE, async (page) => {
  const alone = {};
  for (const name of NAMES) alone[name] = await mix(page, [[0, 'play', name]]);
  const smooth = Math.max(...Object.values(alone).map(({ jump }) => jump)) * 1.25;

  for (const gap of [0.005, 0.02, 0.05, 0.1]) {
    const taps = Array.from({ length: 30 }, (_, i) => [i * gap, 'play', NAMES[i % 3]]);
    const { peak, jump } = await mix(page, taps, 4);
    assert.ok(peak < 0.99 && jump <= smooth, `30 taps ${gap}s apart: peak ${peak}, step ${jump}`);
  }
  // The same wrong square tried again and again, and one right after its mark.
  for (const gap of [0.02, 0.05, 0.1, 0.15]) {
    const tries = Array.from({ length: 20 }, (_, i) => [i * gap, 'play', i ? 'mistake' : 'mark']);
    const { peak, jump } = await mix(page, tries, 4);
    assert.ok(peak < 0.99 && jump <= smooth, `20 refusals ${gap}s apart: peak ${peak}, step ${jump}`);
  }
  const worst = await mix(page, [[0, 'play', 'solved'], [0.3, 'play', 'mistake'], [0.3, 'play', 'coin']]);
  assert.ok(worst.peak < 0.99);

  for (const name of NAMES) {
    const half = await mix(page, [[0, 'setVolume', 0.5], [0, 'play', name]]);
    assert.ok(Math.abs(half.peak / alone[name].peak - 0.25) < 0.01, `${name} at half volume`);
    const muted = await mix(page, [[0, 'setMuted', true], [0, 'play', name]]);
    assert.equal(muted.peak, 0, `${name} muted`);
  }
  const cut = await mix(page, [[0, 'play', 'solved'], [0.005, 'setMuted', true], [0.5, 'play', 'coin'], [1, 'setMuted', false]]);
  assert.equal(cut.soonAfter, 0, 'mute stops a sound, and nothing comes back on unmute');
  const middle = await mix(page, [[0, 'play', 'solved'], [0.2, 'setMuted', true]]);
  assert.ok(middle.jump <= smooth, 'mute does not click');
});

// Notes each sound the game starts, by its length, and the level it goes out at.
const spy = () => {
  const names = { 60: 'mark', 240: 'coin', 160: 'clear', 200: 'mistake', 860: 'solved' };
  window.audio = { made: 0, started: [], master: null };
  const Real = window.AudioContext;
  window.AudioContext = class extends Real { constructor() { super(); window.audio.made++; window.audio.context = this; } };
  const { start } = AudioBufferSourceNode.prototype;
  AudioBufferSourceNode.prototype.start = function (...args) {
    window.audio.started.push(names[Math.round(this.buffer.duration * 1000)]);
    return start.apply(this, args);
  };
  const { connect } = AudioNode.prototype;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) window.audio.master = this;
    return connect.call(this, to, ...rest);
  };
};
const withSpy = { setUp: (context) => context.addInitScript(spy) };
const started = (page) => page.evaluate(() => window.audio.started.splice(0));
const made = (page) => page.evaluate(() => window.audio.made);
const heard = async (page, ...names) => {
  await page.waitForFunction((count) => window.audio.started.length >= count, names.length);
  assert.deepEqual(await started(page), names);
};
const level = (page) => page.evaluate(() => window.audio.master.gain.value);
const levelIs = (page, wanted) => page.waitForFunction((value) => Math.abs(window.audio.master.gain.value - value) < 0.001, wanted);

visit('35: nothing plays, and no audio is set up, before the first tap', PHONE, async (page) => {
  await page.evaluate(() => { for (const name of ['mark', 'coin', 'solved']) document.dispatchEvent(new CustomEvent(`game:${name}`)); });
  await page.waitForTimeout(300);
  assert.equal(await made(page), 0);
  await page.tap('#help .close');
  await page.waitForTimeout(300);
  assert.equal(await made(page), 1);
  assert.deepEqual(await started(page), [], 'closing How to Play is silent');
}, { ...withSpy, firstVisit: true });

visit('34: each action plays its own effect in the game', PHONE, async (page) => {
  for (const name of ['mark', 'coin', 'clear']) {
    await page.tap(square(right(0)[0]));
    await heard(page, name);
  }
  const [no] = wrong(0);
  await refuse(page, no);
  await heard(page, 'mark', 'mistake');
  await page.click(square(no));
  await page.click(square(no));
  await heard(page, 'mistake', 'mistake');
  await page.waitForTimeout(1300);
  assert.deepEqual(await started(page), [], 'once per refusal, and never late');
  await clear(page);
  await heard(page, 'clear');
  await solve(page, 0);
  await page.waitForFunction(() => window.audio.started.includes('solved'));
  assert.deepEqual((await started(page)).slice(-2), ['coin', 'solved']);
  await page.waitForTimeout(300);
  await openBoard(page, 1);
  await openBoard(page, 0);
  await page.waitForTimeout(300);
  assert.deepEqual(await started(page), [], 'reopening a solved board is silent');
}, withSpy);

visit('34, 61: the third wrong try plays only the mistake effect, and Start Again only the clear effect', PHONE, async (page) => {
  const [first, second, third] = wrong(0);
  await refuse(page, first);
  await refuse(page, second);
  await page.click(square(third));
  await heard(page, 'mark', 'mistake', 'mark', 'mistake', 'mark');
  await page.click(square(third));
  await heard(page, 'mistake');
  await page.waitForSelector('#out-of-tries[open]');
  await page.waitForTimeout(600);
  assert.deepEqual(await started(page), [], 'the panel opens silently');
  await page.click('.start-again');
  await heard(page, 'clear');
  await page.waitForTimeout(300);
  assert.deepEqual(await started(page), []);
}, withSpy);

visit('34, 63: erasing plays the clear effect, and tapping an empty square with Erase on plays nothing', PHONE, async (page) => {
  await page.click(square(0));
  await page.click('#erase');
  await heard(page, 'mark');
  await page.click(square(0));
  await heard(page, 'clear');
  await page.click(square(0));
  await page.waitForTimeout(200);
  assert.deepEqual(await started(page), []);
}, withSpy);

visit('35: the Sound and Volume controls work, and play a coin at the new level', PHONE, async (page) => {
  await page.click(MENU);
  for (const [words, wanted] of [['1', 0.0625], ['2', 0.25], ['3', 0.5625], ['4', 1]]) {
    await press(page, 'volume', words);
    await heard(page, 'coin');
    await levelIs(page, wanted);
  }
  await press(page, 'sound', 'Off');
  await levelIs(page, 0);
  await press(page, 'volume', '2');
  await page.click('#menu .close');
  await coin(page, right(0)[0]);
  await refuse(page, wrong(0)[0]);
  await page.waitForTimeout(300);
  assert.deepEqual(await started(page), []);
  assert.equal(await level(page), 0, 'changing volume does not unmute');

  await page.click(MENU);
  await press(page, 'sound', 'On');
  await heard(page, 'coin');
  await levelIs(page, 0.25);
}, withSpy);

visit('35: a saved mute and volume are in force from the first tap', PHONE, async (page) => {
  await page.click(square(0));
  await page.waitForTimeout(300);
  assert.deepEqual(await started(page), []);
  await page.click(MENU);
  await press(page, 'sound', 'On');
  await heard(page, 'coin');
  await levelIs(page, 0.5625);
}, {
  setUp: async (context) => {
    await context.addInitScript(spy);
    await startWith('{"muted":true,"volume":0.75}')(context);
  },
});

visit('audio the phone has closed comes back on the next tap', PHONE, async (page) => {
  await page.evaluate(() => window.audio.context.close());
  await page.click(square(0));
  await heard(page, 'mark');
  assert.equal(await made(page), 2);
}, withSpy);

for (const [name, script] of [
  ['the browser has no audio', () => { window.AudioContext = undefined; window.webkitAudioContext = undefined; }],
  ['audio is blocked', () => { window.AudioContext = function () { throw new Error('blocked'); }; }],
]) {
  visit(`the game carries on when ${name}`, PHONE, async (page) => {
    const [spot] = right(0);
    await coin(page, spot);
    await refuse(page, wrong(0)[0]);
    await page.click(MENU);
    await press(page, 'volume', '2');
    await press(page, 'sound', 'Off');
    await page.click('#menu .close');
    assert.equal((await states(page))[spot], 'coin');
  }, { setUp: (context) => context.addInitScript(script) });
}
