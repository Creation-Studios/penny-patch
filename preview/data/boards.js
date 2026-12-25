// Made by tools/build.js. Don't edit it by hand. Saved games use the ids.
//   patches  one letter per square: the patch it belongs to
//   coins    the squares that hold a coin, counted row by row from 0 at the top left
export const BOARDS = [
  {
    id: '5-20',
    patches: [
      'aaaaa',
      'baacc',
      'baadc',
      'eeadd',
      'edddd',
    ],
    coins: [2, 5, 14, 16, 23],
  },
  {
    id: '6-17',
    patches: [
      'aaabbb',
      'abbbbb',
      'aabbbc',
      'aaddcc',
      'eaedcc',
      'eeeeff',
    ],
    coins: [1, 9, 17, 20, 24, 34],
  },
  {
    id: '8-25',
    patches: [
      'aaaaabbb',
      'aaaaaaab',
      'aaaccacb',
      'ddddccce',
      'ddfcccee',
      'dfffeeee',
      'gghheeee',
      'gggeeeee',
    ],
    coins: [7, 12, 22, 24, 34, 45, 51, 57],
  },
];
