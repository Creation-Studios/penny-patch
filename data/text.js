// Every word the player sees or hears read out. The three example pictures sit
// with their rules: coins are square numbers, counted from the top left.
const boardName = (number) => `Board ${number}`;
const boardSize = (size) => `${size}×${size}`;
const triesLeft = (tries) => ['No tries left', '1 try left'][tries] ?? `${tries} tries left`;

export const TEXT = {
  name: 'Penny Patch',
  goal: 'One coin per color, row and column. No touching.',
  solved: 'Solved!',
  lastSolved: 'Solved! Go to Boards to pick another.',
  refused: (tries) => `No coin there. ${triesLeft(tries)}.`,
  erasing: 'Erasing. Tap a mark to remove it.',

  boardName,
  boardSize,
  triesLeft,
  continueBoard: (number) => `Continue ${boardName(number)}`,
  boardInList: ({ number, size, solved }) => `${boardName(number)}, ${boardSize(size)}${solved ? ', solved' : ''}`,
  openBoard: ({ number, size, solved, tries }) => `${boardName(number)}, ${boardSize(size)}, ${solved ? 'solved' : triesLeft(tries)}`,

  games: 'Games',
  gamesName: 'Back to games', // for screen readers
  boards: 'Boards',
  tries: 'Tries',
  erase: 'Erase',
  howToPlay: 'How to Play',
  howToPlayShort: 'Help', // on narrow phones
  menu: 'Menu',
  clear: 'Clear',
  nextBoard: 'Next Board',
  more: 'More', // scrolls a panel that doesn't fit the screen

  settings: {
    title: 'Settings',
    sound: 'Sound',
    volume: 'Volume',
    motion: 'Reduced motion',
    on: 'On',
    off: 'Off',
    close: 'Done',
  },

  help: {
    title: 'How to Play',
    intro: 'Find the coins. Each one already has its spot. Tap a square to mark it as empty, tap again to try a coin, and tap a coin to clear it.',
    refusals: "A wrong square won't take a coin. Your mark stays, and it costs one of your three tries. Trying that square again costs nothing.",
    restart: 'After three wrong tries, the board starts over.',
    erasing: 'To remove a mark safely, turn on Erase and tap the mark.',
    keys: 'On a keyboard, move with the arrow keys and tap with Enter or Space.',
    pictures: 'Each picture shows coins that break the rule.',
    rules: [
      {
        text: 'One coin in each color.',
        picture: 'Two coins in patches of the same color.',
        patches: ['aab', 'cab', 'caa'],
        coins: [0, 8],
      },
      {
        text: 'One coin in each row and each column.',
        picture: 'Two coins in the top row, and two in the left column.',
        patches: ['abb', 'aab', 'ccb'],
        coins: [0, 2, 6],
      },
      {
        text: 'Coins never touch, not even corner to corner.',
        picture: 'Two coins touching corner to corner.',
        patches: ['abb', 'abb', 'ccc'],
        coins: [0, 4],
      },
    ],
    close: 'Play',
  },

  clearBoard: {
    title: 'Clear this board?',
    detail: "All its coins and marks will go, and you'll have three tries again.",
    yes: 'Yes, clear it',
    no: 'No, keep it',
  },

  outOfTries: {
    title: 'Out of tries',
    detail: 'That was your third wrong try, so this board starts over.',
    startAgain: 'Start Again',
  },

  square: ({ row, column, patch, state }) => `Row ${row}, column ${column}, color ${patch.toUpperCase()}, ${state}`,
};
