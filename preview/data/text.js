// Every word the player sees or hears read out. The three example pictures sit
// with their rules: coins are square numbers, counted from the top left.
export const TEXT = {
  name: 'Penny Patch',
  goal: 'One coin per color, row and column. None touching.',
  solved: 'Solved!',
  allSolved: 'Solved! Pick a board above to play again.',

  pickBoard: 'Boards',
  boardSize: (size) => `${size}×${size}`,
  boardSolved: (size) => `${size}×${size}, solved`,

  howToPlay: 'How to Play',
  clear: 'Clear',
  nextBoard: 'Next Board',

  help: {
    title: 'How to Play',
    intro: 'Find the coins. Tap a square to mark it as empty, tap again for a coin, and once more to clear it.',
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

  square: ({ row, column, patch, state, mistake }) => (
    `Row ${row}, column ${column}, color ${patch.toUpperCase()}, ${state}${mistake ? ', breaks a rule' : ''}`
  ),
};
