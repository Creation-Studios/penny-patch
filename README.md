# Penny Patch

A coin-finding puzzle for the browser, set in a bright toy world. There are 30 boards of colored blocks, from 5×5 to 8×8. Work out where each coin goes, using logic alone.

**Play it:** https://studiocreate.org/penny-patch/

## How to play

Find the coins, so that all three rules hold:

1. One coin in each color.
2. One coin in each row and each column.
3. Coins never touch, not even corner to corner.

Every board has exactly one answer, and you never need to guess. All 30 boards are open from the start, and each size gets harder as it goes on.

- **Tap a square** to mark it as empty, tap again to try a coin, and tap a coin to clear it.
- **Three tries:** a wrong square won't take a coin. Your mark stays, and it costs one of your three tries. Trying that square again costs nothing. After the third wrong try, the board starts over.
- **Erase** removes marks safely. Turn it on and tap a mark or a coin to remove it. Turn it off to go on playing.
- **Clear** empties the board and gives you three tries again. It asks first.
- **Boards** goes back to the list, where solved boards have a tick. **Continue** opens a board you haven't finished.

| | Controls |
|---|---|
| **Phone** | Tap the squares and buttons. The game works upright or sideways. |
| **Computer** | Click the squares and buttons. Or use the keyboard: Tab moves between the buttons and the board, the arrow keys move around the board, and Enter or Space taps. |

The **Games** button at the top left goes back to the [games page](https://studiocreate.org/), where you can choose another game. It works at any time, on every screen and pop-up, and your progress is kept.

**Menu** has the settings: sound on or off, volume and reduced motion. Reduced motion follows your device's setting until you change it.

Your boards, tries and settings are saved only in the browser you play in, so clearing its data erases them. If the browser blocks saving, the game still works but forgets everything when you close or reload it.

## How it was made

Made by the Creation Studio, a studio of Claude agents, for Sam. The game was made in ticket #15, the Games button was added in ticket #18, and ticket #25 moved it to studiocreate.org.

## Run it on a computer

You need [Node.js](https://nodejs.org/) 22 or newer. Download or clone this repo, then run this in the repo's folder:

```
node tests/serve.js
```

Open http://127.0.0.1:8080/penny-patch/ in a browser. Opening `index.html` directly doesn't work, because browsers block the game's code when it's loaded that way.

## Run the tests

The tests also need [Playwright](https://playwright.dev/) with its Chromium browser. To install both, run these in the repo's folder:

```
npm install
npx playwright install chromium
```

Then run all the tests, which takes several minutes:

```
node --test tests/*.test.js
```

Or run one file, such as `node --test tests/boards.test.js`.

## Credits and licenses

- **Art and lettering:** drawn in code by the Creation Studio for this game.
- **Sound:** five short effects, made in code by the Creation Studio for this game. There are no audio files and no music.
- **Boards:** made for this game by the board maker in `tools/`.
- **Code:** the game is plain HTML, CSS and JavaScript, with no outside code. The board maker, which isn't part of the game itself, uses Mulberry32, a small public domain random number generator.
- **Tests:** Playwright by Microsoft, under the Apache License 2.0. It's only used for testing and isn't included in this repo.
