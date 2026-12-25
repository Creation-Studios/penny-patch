// The art sample and whether things move, as two settings on the <html> element.
//   data-art="name"             the sample loaded from art/name/style.css, on top
//                               of the plain shapes in style.css
//   data-motion="full|reduced"  read by the art's animations
const page = document.documentElement;
const sheet = document.createElement('link');
sheet.rel = 'stylesheet';
const device = matchMedia('(prefers-reduced-motion: reduce)');

export function setArt(name) {
  if (page.dataset.art === name) return;
  page.dataset.art = name;
  sheet.href = `art/${name}/style.css`;
  document.head.append(sheet);
}

// Waits for the first sample, so the plain shapes don't flash up before it. If
// it fails or is slow, the game starts anyway.
export function artLoaded() {
  return new Promise((resolve) => {
    sheet.addEventListener('load', resolve);
    sheet.addEventListener('error', resolve);
    setTimeout(resolve, 3000);
  });
}

// `choice` is the player's: true for reduced, false for full, null to follow the device.
export function setReducedMotion(choice) {
  page.dataset.motion = choice ?? device.matches ? 'reduced' : 'full';
}
export const isMotionReduced = () => page.dataset.motion === 'reduced';
export const onDeviceMotion = (run) => device.addEventListener('change', run);
