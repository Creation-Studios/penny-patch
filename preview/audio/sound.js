// Sample sound effects: mark, coin, clear, mistake and solved. No music.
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

// A tone that dies away. `to` slides the pitch over `length` seconds.
function tone(out, rate, { at = 0, from, to = from, length, level, attack = 0.002, decay }) {
  const start = Math.round(at * rate);
  const count = Math.min(Math.round(length * rate), out.length - start);
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    phase += (TURN * (from + (to - from) * (i / count))) / rate;
    const envelope = Math.min(1, t / attack) * Math.exp(-t / decay) * Math.min(1, (length - t) / 0.008);
    out[start + i] += level * envelope * Math.sin(phase);
  }
}

// A soft rustle, like a finger on fabric: noise kept near one pitch.
function rustle(out, rate, { from, to = from, length, level, attack, decay }) {
  const count = Math.min(Math.round(length * rate), out.length);
  let seed = 12345;
  let low = 0;
  let band = 0;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    seed = (seed * 48271) % 2147483647; // the same noise every time
    const noise = (seed / 2147483647) * 2 - 1;
    const f = 2 * Math.sin((Math.PI * (from + (to - from) * (i / count))) / rate);
    low += f * band;
    band += f * (noise - low - 1.2 * band);
    const envelope = Math.min(1, t / attack) * Math.exp(-t / decay) * Math.min(1, (length - t) / 0.008);
    out[i] += level * envelope * band;
  }
}

// A small metal ring: a pitch with two out-of-tune overtones.
function ring(out, rate, { at, pitch, length, level, decay }) {
  [[1, 1, 1], [1.51, 0.55, 0.7], [2.36, 0.25, 0.4]].forEach(([times, share, lasts]) => {
    tone(out, rate, { at, from: pitch * times, length, level: level * share, attack: 0.001, decay: decay * lasts });
  });
}

// length in seconds; peak is the loudest point, out of 1.
const SOUNDS = {
  mark: {
    length: 0.07,
    peak: 0.26,
    make(out, rate) {
      rustle(out, rate, { from: 1500, to: 1100, length: 0.05, level: 0.5, attack: 0.002, decay: 0.012 });
      tone(out, rate, { from: 520, to: 390, length: 0.07, level: 0.6, decay: 0.018 });
    },
  },
  coin: {
    length: 0.26,
    peak: 0.36,
    make(out, rate) {
      ring(out, rate, { at: 0, pitch: 1870, length: 0.2, level: 1, decay: 0.05 });
      ring(out, rate, { at: 0.065, pitch: 2490, length: 0.195, level: 0.6, decay: 0.055 });
    },
  },
  clear: {
    length: 0.13,
    peak: 0.24,
    make(out, rate) {
      rustle(out, rate, { from: 2400, to: 700, length: 0.13, level: 0.8, attack: 0.02, decay: 0.05 });
      tone(out, rate, { from: 470, to: 300, length: 0.11, level: 0.25, attack: 0.01, decay: 0.04 });
    },
  },
  // Two soft, round notes stepping down. Quieter than the coin and with no buzz.
  mistake: {
    length: 0.3,
    peak: 0.17,
    make(out, rate) {
      [[0, 440], [0.11, 370]].forEach(([at, pitch]) => {
        tone(out, rate, { at, from: pitch, length: 0.19, level: 1, attack: 0.015, decay: 0.07 });
        tone(out, rate, { at, from: pitch * 2, length: 0.15, level: 0.18, attack: 0.015, decay: 0.04 });
      });
    },
  },
  // Four chimes climbing, then the top one rings out.
  solved: {
    length: 0.95,
    peak: 0.36,
    make(out, rate) {
      [[0, 659.25], [0.095, 830.61], [0.19, 987.77], [0.285, 1318.51]].forEach(([at, pitch], i) => {
        const last = i === 3;
        const length = last ? 0.66 : 0.3;
        tone(out, rate, { at, from: pitch, length, level: 1, attack: 0.004, decay: last ? 0.2 : 0.09 });
        tone(out, rate, { at, from: pitch * 2.01, length, level: 0.3, attack: 0.004, decay: last ? 0.1 : 0.05 });
      });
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
