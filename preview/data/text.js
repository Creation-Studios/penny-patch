// Every word the player sees or hears read out. The three example pictures sit
// with their rules: coins are square numbers, counted from the top left.
export const TEXT = {
  name: 'Penny Patch',
  goal: 'One coin per color, row and column. No touching.',
  solved: 'Solved!',
  allSolved: 'Solved! Pick a board above to play again.',
  refused: 'No coin there.',

  pickBoard: 'Boards',
  boardSize: (size) => `${size}×${size}`,
  boardSolved: (size) => `${size}×${size}, solved`,

  howToPlay: 'How to Play',
  howToPlayShort: 'Help', // on narrow phones
  menu: 'Menu',
  clear: 'Clear',
  nextBoard: 'Next Board',
  more: 'More', // scrolls a panel that doesn't fit the screen

  settings: {
    title: 'Settings',
    look: 'Look',
    sound: 'Sound',
    volume: 'Volume',
    motion: 'Reduced motion',
    on: 'On',
    off: 'Off',
    close: 'Done',
  },

  toTry: {
    title: 'For Sam to try',
    list: [
      'Which look do you like more, Pixel or Toy World? Switch in Menu.',
      'Try a coin on a wrong square. Is it clear that the game said no?',
      "Should a wrong try cost anything? For now it's free.",
      'Do the taps feel right? Do you ever hit the wrong square, or does the page scroll or zoom while you play?',
      'Can you tell all the colors apart, and see the coins on every one?',
      'With silent mode off, do you hear the sounds, and do you like them?',
    ],
  },

  help: {
    title: 'How to Play',
    intro: 'Find the coins. Each one already has its spot. Tap a square to mark it as empty, tap again to try a coin, and tap a coin to clear it.',
    refusals: "A wrong square won't take a coin. Your mark stays, and it costs nothing.",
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
    detail: 'All its coins and marks will go.',
    yes: 'Yes, clear it',
    no: 'No, keep it',
  },

  square: ({ row, column, patch, state }) => `Row ${row}, column ${column}, color ${patch.toUpperCase()}, ${state}`,
};
