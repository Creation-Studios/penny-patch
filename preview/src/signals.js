// Tells the rest of the page what just happened, for sounds. Listen with
// document.addEventListener('game:coin', ...). The signals are game:mark,
// game:coin, game:clear, game:mistake and game:solved.
export const send = (name) => document.dispatchEvent(new CustomEvent(`game:${name}`));

const MISTAKE_WAIT = 1000; // so tapping through a coin to clear a mark stays quiet

// Sends the mistake signal once for a coin that is still clashing after the wait.
export class MistakeWatch {
  #waiting = new Map(); // square number to timer

  placed(index, mistakes) {
    if (!mistakes.has(index)) return;
    this.#waiting.set(index, setTimeout(() => {
      this.#waiting.delete(index);
      send('mistake');
    }, MISTAKE_WAIT));
  }

  // Drops every coin that no longer clashes. With no mistakes, drops them all.
  update(mistakes = new Set()) {
    for (const [index, timer] of this.#waiting) {
      if (mistakes.has(index)) continue;
      clearTimeout(timer);
      this.#waiting.delete(index);
    }
  }
}
