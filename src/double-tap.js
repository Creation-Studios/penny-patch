// Keeps stray presses from doing something the player didn't mean: the second half
// of a double tap, and a key held down too long.

// A double tap on a button mustn't reach what the first tap uncovered, such as the
// board under "Yes, clear it". Only a quick tap in the same place is ignored, so
// the player's first tap anywhere else counts at once.
const QUICK = 400; // milliseconds
const NEAR = 40; // pixels

// After a button marked data-long-guard, tapping on for a while could cost tries.
// So the wait is longer, and each ignored tap starts it over, up to a limit.
const LONG = 1000;
const LONGEST = 2000; // counted from the press on the button

export function ignoreDoubleTaps(page) {
  let last; // the latest tap on a button that then went away or was covered
  let ignoring = false;

  page.addEventListener('click', (event) => {
    const button = event.target.closest('.button');
    if (!button || event.detail === 0) return; // detail is 0 for the keyboard
    const { clientX: x, clientY: y, timeStamp: time } = event;
    if (button.contains(page.elementFromPoint(x, y))) return;
    const isLong = 'longGuard' in button.dataset;
    last = { x, y, until: time + (isLong ? LONG : QUICK), limit: isLong ? time + LONGEST : null };
  });

  // These run before any other part of the game sees the tap.
  page.addEventListener('pointerdown', (event) => {
    ignoring = Boolean(last) && event.timeStamp < last.until
      && Math.hypot(event.clientX - last.x, event.clientY - last.y) < NEAR;
    if (!ignoring) {
      last = undefined; // a tap in between means it's no longer a double tap
      return;
    }
    event.stopPropagation();
    if (last.limit) last.until = Math.min(event.timeStamp + LONG, last.limit);
  }, true);
  page.addEventListener('keydown', () => { last = undefined; }, true);
  page.addEventListener('click', (event) => {
    if (!ignoring || event.detail === 0) return;
    event.stopPropagation();
    event.preventDefault();
  }, true);
}

// Makes holding Enter or Space count as one press on every button and square, even
// when the focus moves in the meantime. Returns what it knows of the latest press.
export function watchPresses(page) {
  let press; // `used` once it has clicked something
  let began = 0;

  page.addEventListener('pointerdown', ({ timeStamp }) => { press = { time: timeStamp, isKey: false, used: false }; }, true);
  page.addEventListener('keydown', (event) => {
    if (!event.repeat || !press?.isKey) {
      press = { time: event.timeStamp, isKey: true, used: false };
    } else {
      press.used = false; // still the same press
    }
    if (event.repeat && ['Enter', ' '].includes(event.key) && event.target.closest('button')) event.preventDefault();
  }, true);
  page.addEventListener('click', ({ timeStamp }) => {
    // Screen readers can click without a press.
    began = press && !press.used ? press.time : timeStamp;
    if (press) press.used = true;
  }, true);

  return {
    began: () => began, // when the press behind the current click began
    isKey: () => Boolean(press?.isKey),
  };
}
