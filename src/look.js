// The art, loaded on top of the plain shapes in style.css, and whether things
// move, as a setting on the <html> element.
//   data-motion="full|reduced"  read by the art's animations
const page = document.documentElement;
const device = matchMedia('(prefers-reduced-motion: reduce)');

// Loads the art, so the plain shapes don't flash up before it. If it fails or is
// slow, the game starts anyway. A link in index.html would hold the game up.
export function loadArt() {
  return new Promise((resolve) => {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = 'art/toy/style.css';
    sheet.addEventListener('load', resolve);
    sheet.addEventListener('error', resolve);
    setTimeout(resolve, 3000);
    document.head.append(sheet);
  });
}

// `choice` is the player's: true for reduced, false for full, null to follow the device.
export function setReducedMotion(choice) {
  page.dataset.motion = choice ?? device.matches ? 'reduced' : 'full';
}
export const isMotionReduced = () => page.dataset.motion === 'reduced';
export const onDeviceMotion = (run) => device.addEventListener('change', run);
