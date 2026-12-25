// Tells the rest of the page what just happened, for sounds. Listen with
// document.addEventListener('game:coin', ...). The signals are game:mark,
// game:coin, game:clear, game:mistake (a wrong square refused a coin) and
// game:solved.
export const send = (name) => document.dispatchEvent(new CustomEvent(`game:${name}`));
