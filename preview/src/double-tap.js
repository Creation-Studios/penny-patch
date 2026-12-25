// Keeps a double tap on a button from reaching what the first tap uncovered, such
// as the board under "Yes, clear it". Only a quick tap in the same place is
// ignored, so the player's first tap anywhere else counts at once.
const QUICK = 400; // milliseconds
const NEAR = 40; // pixels

export function ignoreDoubleTaps(page) {
  let last; // the latest tap on a button that then went away or was covered
  let ignoring = false;

  page.addEventListener('click', (event) => {
    const button = event.target.closest('.button');
    if (!button || event.detail === 0) return; // detail is 0 for the keyboard
    const { clientX: x, clientY: y, timeStamp: time } = event;
    if (!button.contains(page.elementFromPoint(x, y))) last = { x, y, time };
  });

  // These run before any other part of the game sees the tap.
  page.addEventListener('pointerdown', (event) => {
    ignoring = Boolean(last) && event.timeStamp - last.time < QUICK
      && Math.hypot(event.clientX - last.x, event.clientY - last.y) < NEAR;
    if (ignoring) event.stopPropagation();
    else last = undefined; // a tap in between means it's no longer a double tap
  }, true);
  page.addEventListener('keydown', () => { last = undefined; }, true);
  page.addEventListener('click', (event) => {
    if (!ignoring || event.detail === 0) return;
    event.stopPropagation();
    event.preventDefault();
  }, true);
}
