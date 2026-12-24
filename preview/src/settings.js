// The settings in the menu: look, sound, volume and reduced motion. Each is a
// row of buttons with the chosen one pressed.
import { ART } from '../data/art.js';
import { TEXT } from '../data/text.js';
import { createSound } from '../audio/sound.js';
import { isMotionReduced, onDeviceMotion, setArt, setReducedMotion } from './look.js';
import { VOLUMES } from './save.js';

const { settings: words } = TEXT;

// Puts the saved settings to use and fills `box` with the controls. `keep`
// saves them after a change.
export function startSettings(box, save, keep) {
  const sound = createSound();
  sound.connect(document);

  // `change` runs when the player presses one of the row's buttons.
  const rows = [
    {
      name: 'look',
      options: ART.map(({ id, name }) => [name, id]),
      chosen: () => save.art,
      change: (art) => { save.art = art; },
    },
    {
      name: 'sound',
      options: [[words.on, false], [words.off, true]],
      chosen: () => save.muted,
      change: (muted) => { save.muted = muted; },
      sample: true,
    },
    {
      name: 'volume',
      options: VOLUMES.map((volume, index) => [String(index + 1), volume]),
      chosen: () => save.volume,
      change: (volume) => { save.volume = volume; },
      sample: true,
    },
    {
      name: 'motion',
      options: [[words.on, true], [words.off, false]],
      chosen: isMotionReduced,
      change: (reduced) => { save.reducedMotion = reduced; },
    },
  ];
  const buttons = [];

  function apply() {
    setArt(save.art);
    setReducedMotion(save.reducedMotion);
    sound.setMuted(save.muted);
    sound.setVolume(save.volume);
    for (const { button, value, chosen } of buttons) button.setAttribute('aria-pressed', chosen() === value);
  }

  box.append(...rows.map(({ name, options, chosen, change, sample }) => {
    const row = document.createElement('div');
    row.className = 'setting';
    row.dataset.setting = name;
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', words[name]);
    const label = document.createElement('p');
    label.textContent = words[name];
    row.append(label, ...options.map(([text, value]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button';
      button.textContent = text;
      button.addEventListener('click', () => {
        change(value);
        apply();
        keep();
        if (sample) sound.play('coin'); // so the player hears the new level
      });
      buttons.push({ button, value, chosen });
      return button;
    }));
    return row;
  }));

  apply();
  onDeviceMotion(apply);
}
