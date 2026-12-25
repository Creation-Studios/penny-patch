// Retro game sound effects: mark, coin, clear, mistake and solved. No music.
// Every sound is worked out here in code; there are no audio files.
//
//   import { createSound } from '../audio/sound.js';
//   const sound = createSound();
//   sound.connect(document);  // once, at start: the five game signals and the first tap
//   sound.setMuted(true);     // true or false
//   sound.setVolume(0.5);     // 0 to 1
//
// Nothing plays, and no audio is set up, until a tap, click or key press.
// If the browser has no audio or blocks it, the game carries on silently.

export const NAMES = ['mark', 'coin', 'clear', 'mistake', 'solved'];

const FADE = 0.006;      // seconds to fade out a sound that is being replaced
const RAMP = 0.008;      // seconds for a change of volume or mute
const LATE_MS = 300;     // audio that starts later than this after a signal skips it
const STUCK_MS = 1000;   // audio still not working this long after a tap is rebuilt
const SOLVED_WAIT = 0.14; // lets the last coin be heard before the solved sound

// A new sound replaces the one playing in its group, so quick taps never pile up.
const GROUP = { mark: 'tap', coin: 'tap', clear: 'tap', mistake: 'mistake', solved: 'solved' };

// --- Making the sounds ---

const TURN = 2 * Math.PI;

const envelope = (t, length, attack, decay) =>
  Math.min(1, t / attack) * Math.exp(-t / decay) * Math.min(1, (length - t) / 0.012);

// The buzzy square-edged note of an old game machine. `duty` 0.5 is hollow and
// smaller values are thinner. Overtones above `top` are left out to keep it from
// turning harsh. `flicker` is how many times a second the note pulses.
function pulse(out, rate, { at = 0, pitch, length, level, attack = 0.003, decay, duty = 0.5, top = 7000, flicker = 0 }) {
  const start = Math.round(at * rate);
  const count = Math.min(Math.round(length * rate), out.length - start);
  const overtones = [];
  for (let n = 1; n * pitch < Math.min(top, rate * 0.45); n++) {
    const share = Math.sin(Math.PI * n * duty) / n;
    if (Math.abs(share) > 1e-6) overtones.push([n, share]);
  }
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    let wave = 0;
    for (const [n, share] of overtones) wave += share * Math.cos(TURN * n * pitch * t);
    const beat = flicker ? 0.6 + 0.4 * Math.cos(TURN * flicker * t) : 1;
    out[start + i] += level * beat * envelope(t, length, attack, decay) * wave;
  }
}

// Grainy noise: a random value held for a moment. It is taken `from` times a
// second at the start and `to` times a second at the end, so it grows duller.
function crunch(out, rate, { from, to = from, length, level, attack = 0.002, decay }) {
  const count = Math.min(Math.round(length * rate), out.length);
  const soften = 1 - Math.exp((-TURN * 5000) / rate);
  let seed = 12345;
  let held = 0;
  let due = 1;
  let smooth = 0;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    due += (from + (to - from) * (i / count)) / rate;
    if (due >= 1) {
      due -= 1;
      seed = (seed * 48271) % 2147483647; // the same noise every time
      held = (seed / 2147483647) * 2 - 1;
    }
    smooth += soften * (held - smooth);
    out[i] += level * envelope(t, length, attack, decay) * smooth;
  }
}

// length in seconds; peak is the loudest point, out of 1.
const SOUNDS = {
  // A small dry tick.
  mark: {
    length: 0.06,
    peak: 0.2,
    make(out, rate) {
      pulse(out, rate, { pitch: 392, length: 0.06, level: 1, decay: 0.016, duty: 0.25, top: 4000 });
      crunch(out, rate, { from: 9000, length: 0.015, level: 0.5, decay: 0.004 });
    },
  },
  // One bright note that flickers like a spinning coin. The pitch never moves.
  coin: {
    length: 0.24,
    peak: 0.26,
    make(out, rate) {
      pulse(out, rate, { pitch: 1568, length: 0.24, level: 1, decay: 0.09, duty: 0.25, flicker: 24 });
      pulse(out, rate, { pitch: 2 * 1568, length: 0.1, level: 0.3, decay: 0.03 });
    },
  },
  // A grainy brush-off with no tune.
  clear: {
    length: 0.16,
    peak: 0.17,
    make(out, rate) {
      crunch(out, rate, { from: 11000, to: 1800, length: 0.16, level: 1, attack: 0.012, decay: 0.07 });
    },
  },
  // "Nuh-uh": the same low note twice. Quiet and rounded.
  mistake: {
    length: 0.2,
    peak: 0.15,
    make(out, rate) {
      [[0, 0.075], [0.095, 0.105]].forEach(([at, length]) => {
        pulse(out, rate, { at, pitch: 233.08, length, level: 1, attack: 0.01, decay: 0.08, top: 1400 });
      });
    },
  },
  // A high note, a drop, a step back up, then two notes held together.
  solved: {
    length: 0.86,
    peak: 0.24,
    make(out, rate) {
      pulse(out, rate, { at: 0, pitch: 880, length: 0.17, level: 1, decay: 0.12, duty: 0.25 });
      pulse(out, rate, { at: 0.18, pitch: 659.25, length: 0.085, level: 0.8, decay: 0.08, duty: 0.25 });
      pulse(out, rate, { at: 0.27, pitch: 739.99, length: 0.13, level: 0.8, decay: 0.1, duty: 0.25 });
      pulse(out, rate, { at: 0.42, pitch: 587.33, length: 0.44, level: 0.8, decay: 0.22 });
      pulse(out, rate, { at: 0.42, pitch: 880, length: 0.44, level: 0.6, decay: 0.22, duty: 0.25, flicker: 12 });
    },
  },
};

// The samples for one sound. It starts and ends at silence, so it can't click.
export function renderSound(name, rate) {
  const { length, peak, make } = SOUNDS[name];
  const out = new Float32Array(Math.round(length * rate));
  make(out, rate);
  const edge = Math.round(0.002 * rate);
  for (let i = 0; i < edge; i++) {
    out[i] *= i / edge;
    out[out.length - 1 - i] *= i / edge;
  }
  const loudest = out.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  return out.map((x) => (x / loudest) * peak);
}

// --- Playing them ---

export function createSound() {
  let ctx = null;
  let master = null;
  let buffers = null;
  const voices = new Map(); // group to the sound playing in it
  let volume = 1;
  let muted = false;
  let askedAt = null; // when we first asked stopped audio to start
  let seen = null;    // the audio clock at an earlier tap, to spot a frozen one

  // Squared, so that the middle of a slider sounds about half way.
  const wanted = () => (muted ? 0 : volume * volume);

  function applyLevel() {
    if (!master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    if (!voices.size) {
      master.gain.setValueAtTime(wanted(), now);
      return;
    }
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(wanted(), now + RAMP);
  }

  function build(AudioContext) {
    ctx = new AudioContext();
    voices.clear();
    askedAt = null;
    seen = null;
    master = ctx.createGain();
    master.connect(ctx.destination);
    applyLevel();
    buffers = Object.fromEntries(NAMES.map((name) => {
      const samples = renderSound(name, ctx.sampleRate);
      const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      buffer.getChannelData(0).set(samples);
      return [name, buffer];
    }));
  }

  // Phones can leave audio that never restarts, or that says it is running
  // while its clock stands still. Only a new one gets sound back then.
  function stuck() {
    const now = performance.now();
    if (ctx.state === 'closed') return true;
    if (ctx.state !== 'running') {
      if (askedAt === null) askedAt = now;
      return now - askedAt > STUCK_MS;
    }
    askedAt = null;
    if (seen && seen.clock === ctx.currentTime) return now - seen.at > STUCK_MS;
    seen = { clock: ctx.currentTime, at: now };
    return false;
  }

  // Call from a tap or key press; connect() does this. Safe to repeat.
  function unlock() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      if (!ctx) {
        build(AudioContext);
      } else if (stuck()) {
        if (ctx.state !== 'closed') ctx.close().catch(() => {});
        build(AudioContext);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {}); // the next tap tries again
    } catch {
      ctx = null; // no sound, and the game carries on
    }
  }

  function drop(group) {
    const voice = voices.get(group);
    if (!voice) return;
    voices.delete(group);
    const now = ctx.currentTime;
    const heard = voice.start < now;
    voice.cut.gain.setValueAtTime(heard ? 1 : 0, now);
    if (heard) voice.cut.gain.linearRampToValueAtTime(0, now + FADE);
    voice.source.stop(heard ? now + FADE : now);
  }

  function stop() {
    for (const group of [...voices.keys()]) drop(group);
  }

  function start(name) {
    const group = GROUP[name];
    drop(group);
    if (name === 'clear') drop('solved'); // the solved board has just been emptied
    const source = ctx.createBufferSource();
    const cut = ctx.createGain();
    source.buffer = buffers[name];
    source.connect(cut);
    cut.connect(master);
    const at = ctx.currentTime + (name === 'solved' ? SOLVED_WAIT : 0);
    const voice = { source, cut, start: at };
    source.onended = () => {
      cut.disconnect();
      if (voices.get(group) === voice) voices.delete(group);
    };
    voices.set(group, voice);
    source.start(at);
  }

  // Plays one of NAMES. Does nothing before the first tap, or when muted.
  function play(name) {
    if (!ctx || muted || !Object.hasOwn(SOUNDS, name)) return;
    try {
      if (ctx.state === 'running') {
        start(name);
        return;
      }
      // The very first tap: audio is still starting.
      const asked = performance.now();
      const using = ctx;
      ctx.resume().then(() => {
        if (ctx === using && !muted && performance.now() - asked < LATE_MS) start(name);
      }).catch(() => {});
    } catch {
      // Never let sound break the game.
    }
  }

  return {
    play,
    stop,
    unlock,
    connect(target) {
      // Capture, so audio is ready before the game handles the same tap.
      for (const type of ['pointerup', 'keydown', 'click']) target.addEventListener(type, unlock, true);
      for (const name of NAMES) target.addEventListener(`game:${name}`, () => play(name));
    },
    setMuted(value) {
      muted = Boolean(value);
      if (ctx) {
        applyLevel();
        if (muted) stop(); // so nothing comes back on unmute
      }
    },
    setVolume(value) {
      volume = Math.min(1, Math.max(0, Number(value) || 0));
      applyLevel();
    },
  };
}
