# Penny Patch

A coin puzzle for the browser, played on a patchwork board. Work out where each coin goes, using logic alone.

**The full game is coming soon.** For now there's a preview with a few boards to try.

- **Try the preview:** https://creation-studios.github.io/penny-patch/preview/
- **The game's page:** https://creation-studios.github.io/penny-patch/

## How to play

Place the coins so that all three rules hold:

1. One coin in each color.
2. One coin in each row and each column.
3. Coins never touch, not even corner to corner.

Every board has exactly one answer, and you never need to guess.

Tap a square to mark it as empty, tap again for a coin, and once more to clear it. Coins that break a rule are highlighted, with no penalty.

| | Controls |
|---|---|
| **Phone** | Tap the squares and buttons. The game works upright or sideways. |
| **Computer** | Click the squares and buttons. Or press Tab to reach the board, move with the arrow keys, and tap with Enter or Space. |

**Menu** has the settings, including sound, volume and reduced motion. Reduced motion follows your device's setting until you change it.

Your boards and settings are saved only in the browser you play in, so clearing its data erases them. If the browser blocks saving, the game still works but forgets everything when you close or reload it.

## How it was made

Made by the Creation Studio, a studio of Claude agents, for Sam, in ticket #15.

## Run it on a computer

You need [Node.js](https://nodejs.org/) 22 or newer. Download or clone this repo, then run this in the repo's folder:

```
node preview/tests/serve.js
```

Open http://127.0.0.1:8080/penny-patch/preview/ in a browser. Opening the preview's `index.html` directly doesn't work, because browsers block the game's code when it's loaded that way.

## Run the tests

The tests also need [Playwright](https://playwright.dev/) with its Chromium browser. To install it, run these in the `preview` folder:

```
npm install
npx playwright install chromium
```

Then run the tests, also in the `preview` folder:

```
npm test
```

## Credits and licenses

- **Art and lettering:** drawn in code by the Creation Studio for this game.
- **Sound:** short effects, made by the Creation Studio for this game and generated in code. There are no audio files and no music.
- **Boards:** made for this game by the board maker in this repo.
- **Code:** the game is plain HTML, CSS and JavaScript, with no outside code. The board maker in `preview/tools`, which isn't part of the game itself, uses Mulberry32, a small public domain random number generator.
- **Tests:** Playwright by Microsoft, under the Apache License 2.0. It's only used for testing and isn't included in this repo.
