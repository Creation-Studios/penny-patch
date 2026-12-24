// A pop-up with a part that scrolls when the screen is too small for it. Its
// More button shows only while there is more below, and moves down to it.
import { isMotionReduced } from './look.js';

export function startPanel(panel) {
  const scroll = panel.querySelector('.scroll');
  const more = panel.querySelector('.more');
  const close = panel.querySelector('.close');

  function update() {
    more.hidden = scroll.scrollHeight <= scroll.clientHeight + 1;
    const atEnd = scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 1;
    if (atEnd && document.activeElement === more) close.focus();
    more.toggleAttribute('data-end', atEnd);
  }
  scroll.addEventListener('scroll', update);
  const sizes = new ResizeObserver(update);
  for (const one of [scroll, ...scroll.children]) sizes.observe(one);

  more.addEventListener('click', () => {
    scroll.scrollBy({ top: scroll.clientHeight * 0.8, behavior: isMotionReduced() ? 'instant' : 'smooth' });
  });
  close.addEventListener('click', () => panel.close());

  return {
    open() {
      panel.showModal();
      scroll.scrollTo({ top: 0, behavior: 'instant' });
      update();
    },
  };
}
