// Two settings on the <html> element that the look depends on.
//   data-art="name"             loads art/name/style.css over the plain shapes.
//                               Empty means plain. It can change at any time.
//   data-motion="full|reduced"  starts from the device and follows it.
const page = document.documentElement;

export function startLook() {
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  const loadArt = () => {
    const { art } = page.dataset;
    if (/^[a-z0-9-]+$/.test(art)) {
      sheet.href = `art/${art}/style.css`;
      document.head.append(sheet);
    } else {
      sheet.remove();
    }
  };
  new MutationObserver(loadArt).observe(page, { attributeFilter: ['data-art'] });
  loadArt();

  const device = matchMedia('(prefers-reduced-motion: reduce)');
  const followDevice = () => { page.dataset.motion = device.matches ? 'reduced' : 'full'; };
  device.addEventListener('change', followDevice);
  followDevice();
}
